import crypto from "node:crypto";
import { brandConfig } from "@/config/brand";

export interface InitializeStripeInput {
  orderCode: string;
  amountKobo: number;
  customerEmail?: string | null;
}

export interface InitializeStripeResult {
  sessionId: string;
  checkoutUrl: string;
  isMockMode: boolean;
}

/**
 * Optional Stripe Checkout adapter (converts NGN kobo to USD cents using brandConfig display rate
 * or charges NGN directly via Stripe Checkout API when STRIPE_SECRET_KEY is configured).
 */
export async function initializeStripeCheckout(
  input: InitializeStripeInput
): Promise<InitializeStripeResult> {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ??
    (process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000");

  if (!secretKey) {
    if (
      process.env.NODE_ENV === "production" &&
      process.env.ALLOW_MOCK_PAYMENTS !== "true"
    ) {
      throw new Error("STRIPE_SECRET_KEY is not configured in production.");
    }
    const mockId = `cs_mock_${crypto.randomBytes(6).toString("hex")}`;
    return {
      sessionId: mockId,
      checkoutUrl: `${appUrl}/track/${encodeURIComponent(input.orderCode)}?stripeMockSession=${encodeURIComponent(mockId)}`,
      isMockMode: true,
    };
  }

  const usdCents = Math.max(
    50,
    Math.round((input.amountKobo / brandConfig.currency.usdDisplayRate))
  );

  const params = new URLSearchParams({
    mode: "payment",
    success_url: `${appUrl}/track/${encodeURIComponent(input.orderCode)}?stripeStatus=success`,
    cancel_url: `${appUrl}/track/${encodeURIComponent(input.orderCode)}?stripeStatus=cancelled`,
    "line_items[0][price_data][currency]": "usd",
    "line_items[0][price_data][product_data][name]": `${brandConfig.name} Order ${input.orderCode}`,
    "line_items[0][price_data][unit_amount]": String(usdCents),
    "line_items[0][quantity]": "1",
    "metadata[orderCode]": input.orderCode,
  });

  if (input.customerEmail && input.customerEmail.includes("@")) {
    params.set("customer_email", input.customerEmail);
  }

  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Stripe checkout initialization failed: ${errorText}`);
  }

  const session = (await response.json()) as { id: string; url: string | null };
  if (!session.url) {
    throw new Error("Stripe Checkout did not return a redirect URL.");
  }

  return {
    sessionId: session.id,
    checkoutUrl: session.url,
    isMockMode: false,
  };
}
