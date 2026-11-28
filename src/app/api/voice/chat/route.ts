import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { brandConfig } from "@/config/brand";
import { loadStorefrontBootstrapData } from "@/lib/data/storefront-data";
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit";
import { checkDeliveryZone } from "@/lib/services/delivery-service";
import { getOrderTrackingByCode } from "@/lib/services/order-service";
import { formatNaira } from "@/lib/utils";

const VoiceChatRequestSchema = z.object({
  message: z.string().trim().min(1).max(600),
  cartItemCount: z.number().int().min(0).default(0),
});

interface ClientToolAction {
  name: "add_to_cart" | "navigate_ui" | "get_cart_summary";
  args: Record<string, unknown>;
}

const LAGOS_FALLBACK_ZONES = [
  { name: "Lekki Phase 1", feeKobo: 150000, eta: 25 },
  { name: "Victoria Island", feeKobo: 200000, eta: 30 },
  { name: "Ikoyi", feeKobo: 200000, eta: 30 },
  { name: "Oniru / Lekki Right", feeKobo: 180000, eta: 28 },
  { name: "Chevron / Lekki Phase 2", feeKobo: 250000, eta: 35 },
  { name: "Ajah", feeKobo: 300000, eta: 45 },
  { name: "Yaba", feeKobo: 280000, eta: 45 },
  { name: "Surulere", feeKobo: 300000, eta: 50 },
  { name: "Gbagada", feeKobo: 300000, eta: 45 },
  { name: "Ikeja", feeKobo: 350000, eta: 55 },
];

function extractQuantity(text: string): number {
  const numMatch = text.match(/\b(\d{1,2})\b/);
  if (numMatch) return Math.min(20, Math.max(1, Number(numMatch[1])));
  if (/\btwo\b/i.test(text)) return 2;
  if (/\bthree\b/i.test(text)) return 3;
  if (/\bfour\b/i.test(text)) return 4;
  return 1;
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rate = await checkDistributedRateLimit(`voice-chat:${ip}`, 40, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { ok: false, error: "Rate limit exceeded. Please pause briefly." },
        { status: 429 }
      );
    }

    const rawBody: unknown = await req.json();
    const { message } = VoiceChatRequestSchema.parse(rawBody);
    const lower = message.toLowerCase();

    const clientToolCalls: ClientToolAction[] = [];
    const toolActivities: string[] = [];

    // 1. Order status lookup (SV-XXXX)
    const codeMatch = message.toUpperCase().match(/\bSV-[A-Z0-9]{4,8}\b/);
    if (codeMatch) {
      const code = codeMatch[0];
      try {
        const order = await getOrderTrackingByCode(code);
        if (order) {
          clientToolCalls.push({
            name: "navigate_ui",
            args: { target: "tracker", orderCode: order.orderCode },
          });
          toolActivities.push(`Checked status for ${order.orderCode}`);
          return NextResponse.json({
            ok: true,
            replyText: `Order ${order.orderCode} is currently ${order.status.replaceAll("_", " ").toLowerCase()} for ${order.fulfillmentType.toLowerCase()}, totaling ${order.displayTotal}. I've opened the live tracker for you.`,
            clientToolCalls,
            toolActivities,
          });
        }
      } catch {
        // DB not connected yet
      }
      return NextResponse.json({
        ok: true,
        replyText: `I couldn't find order ${code} yet. Please double-check the SV code or place a new order right here.`,
        clientToolCalls,
        toolActivities,
      });
    }

    // 2. Delivery zone inquiry
    if (
      /\b(deliver|delivery|zone|fee|lekki|victoria island|\bvi\b|ikoyi|ajah|ikeja|yaba|surulere|gbagada|abuja|ibadan|niger|port harcourt)\b/i.test(
        lower
      ) &&
      !/\b(add|order|want|give me|plate|get me)\b/i.test(lower)
    ) {
      try {
        const result = await checkDeliveryZone(message);
        toolActivities.push(
          result.deliverable && result.zone
            ? `Verified delivery zone: ${result.zone.zoneName}`
            : "Checked Lagos delivery coverage"
        );
        return NextResponse.json({
          ok: true,
          replyText: result.guidance,
          clientToolCalls,
          toolActivities,
        });
      } catch {
        const fallbackMatch = LAGOS_FALLBACK_ZONES.find(
          (z) =>
            lower.includes(z.name.toLowerCase()) ||
            (z.name === "Victoria Island" && /\bvi\b/i.test(lower))
        );
        const replyText = fallbackMatch
          ? `Delivery to ${fallbackMatch.name} is ${formatNaira(fallbackMatch.feeKobo)} with an estimated arrival of ${fallbackMatch.eta} minutes.`
          : `We deliver across Lagos zones only. For locations outside Lagos, we'd love to prepare your meal for pickup at ${brandConfig.flagshipAddress}.`;
        toolActivities.push("Checked Lagos delivery coverage");
        return NextResponse.json({
          ok: true,
          replyText,
          clientToolCalls,
          toolActivities,
        });
      }
    }

    // 3. Table reservation intent
    if (/\b(book|reserve|table|reservation|seating|dinner for)\b/i.test(lower)) {
      clientToolCalls.push({
        name: "navigate_ui",
        args: { target: "reservations" },
      });
      toolActivities.push("Scrolled to Table Reservations");
      return NextResponse.json({
        ok: true,
        replyText: `I've opened our table reservation section for ${brandConfig.flagshipAddress}. Choose your date, WAT time, party size, and indoor, courtyard lounge, or VIP seating.`,
        clientToolCalls,
        toolActivities,
      });
    }

    // 4. Open cart / checkout intent
    if (/\b(checkout|pay now|finish order|place order|complete order)\b/i.test(lower)) {
      clientToolCalls.push({
        name: "navigate_ui",
        args: { target: "checkout" },
      });
      toolActivities.push("Opened Checkout");
      return NextResponse.json({
        ok: true,
        replyText:
          "Opening your checkout summary now so you can confirm your Lagos zone and pay via Paystack, Stripe, or Pay on Delivery.",
        clientToolCalls,
        toolActivities,
      });
    }

    if (/\b(open|show|view)\b.*\b(bag|cart)\b/i.test(lower)) {
      clientToolCalls.push({ name: "navigate_ui", args: { target: "cart" } });
      toolActivities.push("Opened Order Bag");
      return NextResponse.json({
        ok: true,
        replyText: "I've opened your live order bag.",
        clientToolCalls,
        toolActivities,
      });
    }

    // 5. Category browse ("show me your soups")
    const categoryKeywords: Array<{ pattern: RegExp; slug: string; label: string }> = [
      { pattern: /\b(soup|soups|swallow|swallows|egusi|amala|ewedu)\b/i, slug: "soups-swallows", label: "Soups & Swallows" },
      { pattern: /\b(rice|jollof|ofada|fried rice)\b/i, slug: "rice-dishes", label: "Rice Dishes" },
      { pattern: /\b(grill|suya|croaker|turkey|asun|goat)\b/i, slug: "grilled-suya", label: "Grilled & Suya" },
      { pattern: /\b(small chops|puff|samosa|gizdodo)\b/i, slug: "small-chops", label: "Small Chops" },
      { pattern: /\b(drink|drinks|zobo|chapman)\b/i, slug: "drinks", label: "Drinks & Zobo" },
    ];

    // 6. Dish matching & Add-to-Cart
    const { items } = await loadStorefrontBootstrapData();
    const availableItems = items.filter((item) => item.isAvailable);

    const matchedDish = availableItems.find((dish) => {
      const nameHit = lower.includes(dish.name.toLowerCase());
      const aliasHit = dish.aliases.some((alias) =>
        lower.includes(alias.toLowerCase())
      );
      return nameHit || aliasHit;
    });

    if (matchedDish) {
      const qty = extractQuantity(lower);
      const selectedModifierIds: string[] = [];
      const chosenModNames: string[] = [];

      for (const group of matchedDish.modifierGroups) {
        const availableOpts = group.options.filter((o) => o.isAvailable);
        const mentioned = availableOpts.find((opt) =>
          lower.includes(opt.name.toLowerCase())
        );
        if (mentioned) {
          selectedModifierIds.push(mentioned.id);
          chosenModNames.push(mentioned.name);
        } else if (group.isRequired && availableOpts.length > 0) {
          selectedModifierIds.push(availableOpts[0].id);
          chosenModNames.push(availableOpts[0].name);
        }
      }

      clientToolCalls.push({
        name: "add_to_cart",
        args: {
          menuItemId: matchedDish.id,
          quantity: qty,
          selectedModifierIds,
        },
      });
      toolActivities.push(`Added ${qty}x ${matchedDish.name} to bag`);

      const modSummary =
        chosenModNames.length > 0 ? ` with ${chosenModNames.join(" & ")}` : "";

      return NextResponse.json({
        ok: true,
        replyText: `Added ${qty}x ${matchedDish.name}${modSummary} (${formatNaira(matchedDish.basePriceKobo)}) to your live bag. Would you like fried plantain (dodo), a chilled Zobo, or are you ready for delivery or pickup?`,
        clientToolCalls,
        toolActivities,
      });
    }

    // Check if they asked to browse a category without ordering
    const catMatch = categoryKeywords.find((c) => c.pattern.test(lower));
    if (catMatch) {
      clientToolCalls.push({
        name: "navigate_ui",
        args: { target: "menu", categorySlug: catMatch.slug },
      });
      toolActivities.push(`Scrolled to ${catMatch.label}`);
      return NextResponse.json({
        ok: true,
        replyText: `Here is our ${catMatch.label} selection. Tell me which plate you'd like and I'll add it straight to your bag.`,
        clientToolCalls,
        toolActivities,
      });
    }

    // Default helpful Nigerian concierge prompt
    return NextResponse.json({
      ok: true,
      replyText:
        "I can add dishes straight to your live bag—try saying 'Add 2 Large Smoky Party Jollof with turkey', ask about Lagos delivery zones like Victoria Island or Ikeja, check an SV order code, or book a table at Lekki Phase 1.",
      clientToolCalls,
      toolActivities,
    });
  } catch (error) {
    console.error("[VOICE_CHAT_ERROR]", error);
    return NextResponse.json(
      {
        ok: false,
        error:
          process.env.NODE_ENV === "production"
            ? "Unable to process concierge request."
            : error instanceof Error
              ? error.message
              : "Concierge chat error",
      },
      { status: 400 }
    );
  }
}
