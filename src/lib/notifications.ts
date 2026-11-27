import { prisma } from "@/lib/prisma";
import { formatNaira } from "@/lib/utils";
import { brandConfig } from "@/config/brand";

async function dispatchEmail(
  to: string | null | undefined,
  subject: string,
  text: string
): Promise<void> {
  const resendKey = process.env.RESEND_API_KEY;
  if (resendKey && to) {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.RESEND_FROM_EMAIL ?? brandConfig.contact.email,
        to: [to],
        subject,
        text,
      }),
    });
  } else if (process.env.NODE_ENV !== "production") {
    console.info(`[Notification:EmailMock] ${subject} -> ${to ?? "no-email"}: ${text}`);
  }
}

async function dispatchWhatsApp(phone: string, bodyText: string): Promise<void> {
  const twilioSid = process.env.TWILIO_ACCOUNT_SID;
  const twilioToken = process.env.TWILIO_AUTH_TOKEN;
  const twilioFrom = process.env.TWILIO_WHATSAPP_FROM;

  if (twilioSid && twilioToken && twilioFrom) {
    const credentials = Buffer.from(`${twilioSid}:${twilioToken}`).toString("base64");
    const body = new URLSearchParams({
      From: twilioFrom,
      To: `whatsapp:${phone}`,
      Body: bodyText,
    });

    await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${credentials}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body,
      }
    );
    return;
  }

  const cloudToken = process.env.WHATSAPP_CLOUD_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (cloudToken && phoneNumberId) {
    await fetch(
      `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cloudToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: phone.replace(/\D/g, ""),
          type: "text",
          text: { body: bodyText },
        }),
      }
    );
    return;
  }

  if (process.env.NODE_ENV !== "production") {
    console.info(`[Notification:WhatsAppMock] To ${phone}: ${bodyText}`);
  }
}

export async function sendOrderNotifications(orderId: string): Promise<void> {
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true, deliveryZone: true },
    });
    if (!order) return;

    const summaryText = `${brandConfig.name}: Order ${order.orderCode} (${order.fulfillmentType}) received! Total: ${formatNaira(order.totalKobo)}. Track live at /track/${order.orderCode}`;

    await Promise.allSettled([
      dispatchEmail(
        order.customerEmail,
        `${brandConfig.name} — Order ${order.orderCode} Confirmed`,
        summaryText
      ),
      dispatchWhatsApp(order.customerPhone, summaryText),
    ]);
  } catch (error) {
    console.error("[Notifications] Failed to dispatch order alert:", error);
  }
}

export async function sendOrderStatusUpdateNotification(orderId: string): Promise<void> {
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
    });
    if (!order) return;

    const text = `${brandConfig.name}: Order ${order.orderCode} status updated to ${order.status}. Track at /track/${order.orderCode}`;
    await Promise.allSettled([
      dispatchEmail(
        order.customerEmail,
        `${brandConfig.name} — Order ${order.orderCode} Update: ${order.status}`,
        text
      ),
      dispatchWhatsApp(order.customerPhone, text),
    ]);
  } catch (error) {
    console.error("[Notifications] Failed to dispatch status alert:", error);
  }
}

export async function sendReservationNotification(reservationId: string): Promise<void> {
  try {
    const reservation = await prisma.tableReservation.findUnique({
      where: { id: reservationId },
    });
    if (!reservation) return;

    const formattedTime = new Intl.DateTimeFormat("en-NG", {
      timeZone: brandConfig.openingHours.timezone,
      dateStyle: "medium",
      timeStyle: "short",
    }).format(reservation.dateTime);

    const text = `${brandConfig.name}: Table reservation ${reservation.reservationCode} confirmed for ${reservation.partySize} guest(s) on ${formattedTime} at ${brandConfig.flagshipAddress}.`;

    await Promise.allSettled([
      dispatchEmail(
        reservation.customerEmail,
        `${brandConfig.name} — Table Reserved (${reservation.reservationCode})`,
        text
      ),
      dispatchWhatsApp(reservation.customerPhone, text),
    ]);
  } catch (error) {
    console.error("[Notifications] Failed to dispatch reservation alert:", error);
  }
}
