import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI, Type, type Content, type FunctionDeclaration } from "@google/genai";
import { z } from "zod";
import { brandConfig } from "@/config/brand";
import { loadStorefrontBootstrapData } from "@/lib/data/storefront-data";
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit";
import { checkDeliveryZone } from "@/lib/services/delivery-service";
import { listMenuCatalog } from "@/lib/services/menu-service";
import { getOrderTrackingByCode } from "@/lib/services/order-service";
import { formatNaira } from "@/lib/utils";
import { buildVoiceSystemPrompt } from "@/lib/voice/system-prompt";

const VoiceChatRequestSchema = z.object({
  message: z.string().trim().min(1).max(600),
  cartItemCount: z.number().int().min(0).default(0),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        text: z.string().max(1000),
      })
    )
    .max(12)
    .default([]),
});

interface ClientToolAction {
  name: "add_to_cart" | "navigate_ui" | "get_cart_summary";
  args: Record<string, unknown>;
}

const CHAT_FUNCTION_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "search_menu",
    description:
      "Search live in-stock menu items, prices in Naira, and available modifier options. Omit query to see available dishes.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: "Optional dish name or keyword." },
        category: { type: Type.STRING, description: "Optional category slug." },
      },
    },
  },
  {
    name: "check_delivery_zone",
    description: "Check Lagos delivery coverage, fee, and ETA for a location.",
    parameters: {
      type: Type.OBJECT,
      required: ["locationQuery"],
      properties: {
        locationQuery: { type: Type.STRING },
      },
    },
  },
  {
    name: "check_order_status",
    description: "Look up live status for an SV order code.",
    parameters: {
      type: Type.OBJECT,
      required: ["orderCode"],
      properties: {
        orderCode: { type: Type.STRING },
      },
    },
  },
  {
    name: "add_to_cart",
    description: "Add a dish from search_menu to the guest's live bag immediately.",
    parameters: {
      type: Type.OBJECT,
      required: ["menuItemId", "quantity"],
      properties: {
        menuItemId: { type: Type.STRING },
        quantity: { type: Type.INTEGER },
        selectedModifierIds: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        specialNote: { type: Type.STRING },
      },
    },
  },
  {
    name: "navigate_ui",
    description: "Scroll to or open menu, cart, checkout, reservations, or tracker.",
    parameters: {
      type: Type.OBJECT,
      required: ["target"],
      properties: {
        target: {
          type: Type.STRING,
          enum: ["menu", "cart", "checkout", "reservations", "tracker", "about"],
        },
        categorySlug: { type: Type.STRING },
        orderCode: { type: Type.STRING },
      },
    },
  },
];

const TEXT_CONCIERGE_MODELS = [
  "gemini-4-hydrogen",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
] as const;

async function generateWithModelFallback(
  ai: GoogleGenAI,
  contents: Content[]
) {
  let lastError: unknown;
  for (const model of TEXT_CONCIERGE_MODELS) {
    try {
      return await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction: buildVoiceSystemPrompt(),
          tools: [{ functionDeclarations: CHAT_FUNCTION_DECLARATIONS }],
          temperature: 0.4,
          maxOutputTokens: 500,
        },
      });
    } catch (err) {
      lastError = err;
      console.warn(`[GEMINI_TEXT_MODEL_RETRY:${model}]`, err);
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error("All Gemini text models failed");
}

async function runGeminiTextConcierge(params: {
  apiKey: string;
  message: string;
  history: Array<{ role: "user" | "assistant"; text: string }>;
}): Promise<{
  replyText: string;
  clientToolCalls: ClientToolAction[];
  toolActivities: string[];
}> {
  const ai = new GoogleGenAI({ apiKey: params.apiKey });
  const clientToolCalls: ClientToolAction[] = [];
  const toolActivities: string[] = [];

  const normalizedHistory = params.history
    .filter((turn) => turn.text.trim().length > 0)
    .map((turn) => ({
      role: turn.role === "assistant" ? ("model" as const) : ("user" as const),
      parts: [{ text: turn.text }],
    }));

  // Gemini generateContent requires conversation contents to start with a user turn
  while (normalizedHistory.length > 0 && normalizedHistory[0].role !== "user") {
    normalizedHistory.shift();
  }

  const contents: Content[] = [
    ...normalizedHistory,
    { role: "user", parts: [{ text: params.message }] },
  ];

  for (let round = 0; round < 3; round += 1) {
    const response = await generateWithModelFallback(ai, contents);

    const calls = response.functionCalls;
    if (!calls || calls.length === 0) {
      return {
        replyText:
          response.text?.trim() ||
          "Welcome to Savora! Tell me what you'd like to order, or ask about our menu and Lagos delivery.",
        clientToolCalls,
        toolActivities,
      };
    }

    const modelParts = response.candidates?.[0]?.content?.parts;
    if (modelParts) {
      contents.push({ role: "model", parts: modelParts });
    }

    const responseParts: NonNullable<Content["parts"]> = [];

    for (const call of calls) {
      const name = call.name ?? "";
      const args = (call.args ?? {}) as Record<string, unknown>;
      let toolResult: Record<string, unknown> = { ok: false };

      if (name === "search_menu") {
        const { items } = await listMenuCatalog({
          query: typeof args.query === "string" ? args.query : undefined,
          category: typeof args.category === "string" ? args.category : undefined,
          includeUnavailable: "false",
        });
        toolActivities.push(`Searched menu (${items.length} matches)`);
        toolResult = {
          ok: true,
          items: items.slice(0, 10).map((item) => ({
            menuItemId: item.id,
            name: item.name,
            category: item.category.name,
            displayPrice: formatNaira(item.basePriceKobo),
            modifierGroups: item.modifierGroups.map((g) => ({
              groupName: g.name,
              isRequired: g.isRequired,
              options: g.options.map((o) => ({
                modifierId: o.id,
                name: o.name,
                displayDelta:
                  o.priceDeltaKobo > 0
                    ? `+${formatNaira(o.priceDeltaKobo)}`
                    : "Included",
              })),
            })),
          })),
        };
      } else if (name === "check_delivery_zone") {
        const locationQuery =
          typeof args.locationQuery === "string" ? args.locationQuery : "";
        const res = await checkDeliveryZone(locationQuery);
        toolActivities.push(
          res.zone ? `Verified zone: ${res.zone.zoneName}` : "Checked Lagos coverage"
        );
        toolResult = { ok: true, ...res };
      } else if (name === "check_order_status") {
        const code =
          typeof args.orderCode === "string" ? args.orderCode.toUpperCase() : "";
        const order = code ? await getOrderTrackingByCode(code) : null;
        toolActivities.push(`Checked order ${code}`);
        toolResult = order
          ? {
              ok: true,
              found: true,
              orderCode: order.orderCode,
              status: order.status,
              displayTotal: order.displayTotal,
            }
          : { ok: true, found: false, orderCode: code };
      } else if (name === "add_to_cart") {
        clientToolCalls.push({ name: "add_to_cart", args });
        toolActivities.push("Added item to bag");
        toolResult = { ok: true, added: true };
      } else if (name === "navigate_ui") {
        clientToolCalls.push({ name: "navigate_ui", args });
        toolResult = { ok: true, navigated: true };
      }

      responseParts.push({
        functionResponse: {
          name,
          response: toolResult,
        },
      });
    }

    contents.push({ role: "user", parts: responseParts });
  }

  return {
    replyText:
      "I've updated that for you. Would you like to add anything else or proceed to checkout?",
    clientToolCalls,
    toolActivities,
  };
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
    const { message, history } = VoiceChatRequestSchema.parse(rawBody);

    // Primary intelligent text concierge when GEMINI_API_KEY is configured
    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    if (geminiKey) {
      try {
        const aiResult = await runGeminiTextConcierge({
          apiKey: geminiKey,
          message,
          history,
        });
        return NextResponse.json({
          ok: true,
          ...aiResult,
        });
      } catch (err) {
        console.error("[GEMINI_TEXT_CHAT_FALLBACK]", err);
      }
    }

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
        // DB unavailable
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
          "Opening your checkout summary now so you can confirm your Lagos zone and pay via Paystack or Pay on Delivery.",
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

    // 5. Dish matching & Add-to-Cart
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

    // 6. Category / keyword search fallback (e.g. "rice", "swallow", "grill", "drinks", "menu")
    const keywordMatches = availableItems.filter((dish) => {
      const hay = [
        dish.name,
        dish.category.name,
        dish.description,
        ...dish.aliases,
      ]
        .join(" ")
        .toLowerCase();
      return lower
        .split(/\s+/)
        .filter((w) => w.length >= 3)
        .some((w) => hay.includes(w));
    });

    if (keywordMatches.length > 0) {
      const top = keywordMatches.slice(0, 4);
      const primaryCategory = top[0].category;
      clientToolCalls.push({
        name: "navigate_ui",
        args: { target: "menu", categorySlug: primaryCategory.slug },
      });
      toolActivities.push(`Scrolled to ${primaryCategory.name}`);
      const list = top
        .map((d) => `${d.name} (${formatNaira(d.basePriceKobo)})`)
        .join(", ");
      return NextResponse.json({
        ok: true,
        replyText: `Here is what we have in ${primaryCategory.name}: ${list}. Tell me which plate and quantity you'd like and I'll add it straight to your bag.`,
        clientToolCalls,
        toolActivities,
      });
    }

    // 7. Greeting / menu overview fallback
    if (
      /\b(hi|hello|hey|good morning|good afternoon|good evening|how far|menu|food|eat|hungry|recommend|popular|best)\b/i.test(
        lower
      )
    ) {
      const highlights = availableItems
        .slice(0, 3)
        .map((d) => `${d.name} (${formatNaira(d.basePriceKobo)})`)
        .join(", ");
      return NextResponse.json({
        ok: true,
        replyText: highlights
          ? `Welcome to Savora! Right now guests are loving ${highlights}. Tell me what you're craving, ask about Lagos delivery zones, or say "book a table" to reserve at Lekki Phase 1.`
          : "Welcome to Savora! Tell me what dish you'd like to order, ask about Lagos delivery, check an SV order code, or book a table.",
        clientToolCalls,
        toolActivities,
      });
    }

    return NextResponse.json({
      ok: true,
      replyText:
        "I'm here to help! Try asking for a dish like 'Smoky Party Jollof' or 'rice', ask about Lagos delivery fees (Lekki, VI, Ikoyi, Ikeja), check an SV order code, or book a table.",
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
