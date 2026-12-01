import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI, type Content, type FunctionDeclaration } from "@google/genai";
import { z } from "zod";
import { brandConfig } from "@/config/brand";
import { loadStorefrontBootstrapData } from "@/lib/data/storefront-data";
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit";
import { checkDeliveryZone } from "@/lib/services/delivery-service";
import { listMenuCatalog } from "@/lib/services/menu-service";
import {
  createServerVerifiedOrder,
  getOrderTrackingByCode,
} from "@/lib/services/order-service";
import { createTableReservation } from "@/lib/services/reservation-service";
import { formatNaira } from "@/lib/utils";
import { GEMINI_LIVE_FUNCTION_DECLARATIONS } from "@/lib/voice/gemini-live-config";
import { buildVoiceSystemPrompt } from "@/lib/voice/system-prompt";
import { BookTableInputSchema, SubmitOrderInputSchema } from "@/lib/voice/tool-schemas";

const CartSummarySchema = z.object({
  subtotalKobo: z.number().int().min(0).default(0),
  estimatedVatKobo: z.number().int().min(0).default(0),
  items: z
    .array(
      z.object({
        cartItemId: z.string(),
        menuItemId: z.string(),
        name: z.string(),
        quantity: z.number().int().min(1),
        unitPriceKobo: z.number().int().min(0),
        lineTotalKobo: z.number().int().min(0),
        modifiers: z.array(z.string()).default([]),
        specialNote: z.string().optional(),
      })
    )
    .default([]),
});

type CartSummaryPayload = z.infer<typeof CartSummarySchema>;

const VoiceChatRequestSchema = z.object({
  message: z.string().trim().min(1).max(600),
  cartItemCount: z.number().int().min(0).default(0),
  cartSummary: CartSummarySchema.optional(),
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
  name:
    | "add_to_cart"
    | "update_cart_item"
    | "remove_from_cart"
    | "get_cart_summary"
    | "navigate_ui"
    | "clear_cart";
  args: Record<string, unknown>;
}

const CHAT_FUNCTION_DECLARATIONS: FunctionDeclaration[] =
  GEMINI_LIVE_FUNCTION_DECLARATIONS.map(({ behavior: _behavior, ...rest }) => rest);

const TEXT_CONCIERGE_MODELS = [
  "gemini-4-hydrogen",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
] as const;

function formatCartSummaryForPrompt(
  cartSummary?: CartSummaryPayload
): string | undefined {
  if (!cartSummary || cartSummary.items.length === 0) {
    return "Bag is currently empty.";
  }
  const lines = cartSummary.items.map(
    (item) =>
      `- cartItemId=${item.cartItemId}, menuItemId=${item.menuItemId}: ${item.quantity}x ${item.name}${
        item.modifiers.length > 0 ? ` (${item.modifiers.join(", ")})` : ""
      } = ${formatNaira(item.lineTotalKobo)}`
  );
  lines.push(
    `Subtotal: ${formatNaira(cartSummary.subtotalKobo)}, Est. VAT (7.5%): ${formatNaira(
      cartSummary.estimatedVatKobo
    )}`
  );
  return lines.join("\n");
}

async function generateWithModelFallback(
  ai: GoogleGenAI,
  contents: Content[],
  systemInstruction: string
) {
  let lastError: unknown;
  for (const model of TEXT_CONCIERGE_MODELS) {
    try {
      return await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction,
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
  cartItemCount: number;
  cartSummary?: CartSummaryPayload;
  history: Array<{ role: "user" | "assistant"; text: string }>;
}): Promise<{
  replyText: string;
  clientToolCalls: ClientToolAction[];
  toolActivities: string[];
}> {
  const ai = new GoogleGenAI({ apiKey: params.apiKey });
  const clientToolCalls: ClientToolAction[] = [];
  const toolActivities: string[] = [];
  const systemInstruction = buildVoiceSystemPrompt({
    currentCartItemCount: params.cartItemCount,
    cartSummaryText: formatCartSummaryForPrompt(params.cartSummary),
  });

  const rawTurns = [
    ...params.history
      .filter((turn) => turn.text.trim().length > 0)
      .map((turn) => ({
        role: turn.role === "assistant" ? ("model" as const) : ("user" as const),
        text: turn.text.trim(),
      })),
    { role: "user" as const, text: params.message.trim() },
  ];

  // Gemini generateContent requires conversation contents to start with a user turn
  while (rawTurns.length > 0 && rawTurns[0].role !== "user") {
    rawTurns.shift();
  }

  // Merge consecutive turns of the same role (e.g. rapid user messages) so roles alternate cleanly
  const contents: Content[] = [];
  for (const turn of rawTurns) {
    const prev = contents[contents.length - 1];
    if (prev && prev.role === turn.role && prev.parts?.[0]?.text) {
      prev.parts[0].text = `${prev.parts[0].text}\n${turn.text}`;
    } else {
      contents.push({ role: turn.role, parts: [{ text: turn.text }] });
    }
  }

  for (let round = 0; round < 5; round += 1) {
    const response = await generateWithModelFallback(
      ai,
      contents,
      systemInstruction
    );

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
        const menuItemId =
          typeof args.menuItemId === "string" ? args.menuItemId : "";
        const quantity =
          typeof args.quantity === "number" && Number.isFinite(args.quantity)
            ? Math.max(1, Math.min(20, Math.round(args.quantity)))
            : 1;
        const requestedModifierIds = Array.isArray(args.selectedModifierIds)
          ? args.selectedModifierIds.filter(
              (id): id is string => typeof id === "string"
            )
          : [];

        const { items: catalog } = await listMenuCatalog({
          includeUnavailable: "false",
        });
        const dish = catalog.find((d) => d.id === menuItemId);

        if (!dish) {
          toolResult = {
            ok: false,
            error: `Menu item '${menuItemId}' not found. Call search_menu first.`,
          };
        } else {
          const validIds = new Set<string>();
          const chosenNames: string[] = [];
          let unitPriceKobo = dish.basePriceKobo;

          for (const group of dish.modifierGroups) {
            const availableOpts = group.options.filter((o) => o.isAvailable);
            const selectedInGroup = availableOpts.filter((o) =>
              requestedModifierIds.includes(o.id)
            );
            if (selectedInGroup.length > 0) {
              for (const opt of selectedInGroup) {
                validIds.add(opt.id);
                chosenNames.push(opt.name);
                unitPriceKobo += opt.priceDeltaKobo;
              }
            } else if (group.isRequired && availableOpts.length > 0) {
              const fallbackOpt = availableOpts[0];
              validIds.add(fallbackOpt.id);
              chosenNames.push(fallbackOpt.name);
              unitPriceKobo += fallbackOpt.priceDeltaKobo;
            }
          }

          const finalArgs: Record<string, unknown> = {
            menuItemId: dish.id,
            quantity,
            selectedModifierIds: Array.from(validIds),
            ...(typeof args.specialNote === "string" && args.specialNote.trim()
              ? { specialNote: args.specialNote.trim() }
              : {}),
          };
          clientToolCalls.push({ name: "add_to_cart", args: finalArgs });
          toolActivities.push(`Added ${quantity}x ${dish.name} to bag`);
          toolResult = {
            ok: true,
            added: true,
            itemName: dish.name,
            quantity,
            chosenModifiers: chosenNames,
            unitPriceDisplay: formatNaira(unitPriceKobo),
            lineTotalDisplay: formatNaira(unitPriceKobo * quantity),
          };
        }
      } else if (name === "update_cart_item") {
        clientToolCalls.push({ name: "update_cart_item", args });
        toolActivities.push("Updated item in bag");
        toolResult = { ok: true, updated: true };
      } else if (name === "remove_from_cart") {
        clientToolCalls.push({ name: "remove_from_cart", args });
        toolActivities.push("Removed item from bag");
        toolResult = { ok: true, removed: true };
      } else if (name === "get_cart_summary") {
        const summary = params.cartSummary ?? {
          subtotalKobo: 0,
          estimatedVatKobo: 0,
          items: [],
        };
        toolResult = {
          ok: true,
          itemCount: summary.items.length,
          subtotalKobo: summary.subtotalKobo,
          displaySubtotal: formatNaira(summary.subtotalKobo),
          estimatedVatKobo: summary.estimatedVatKobo,
          displayEstimatedTotalBeforeDelivery: formatNaira(
            summary.subtotalKobo + summary.estimatedVatKobo
          ),
          items: summary.items,
        };
      } else if (name === "book_table") {
        try {
          const parsed = BookTableInputSchema.parse(args);
          const reservation = await createTableReservation({
            customerName: parsed.customerName,
            customerPhone: parsed.customerPhone,
            partySize: parsed.partySize,
            dateTime: parsed.dateTime,
            seatingPreference: parsed.seatingPreference,
            specialOccasion: parsed.specialOccasion,
            bookedVia: "VOICE_AI",
          });
          toolActivities.push(`Table booked: ${reservation.reservationCode}`);
          toolResult = {
            ok: true,
            reservationCode: reservation.reservationCode,
            customerName: reservation.customerName,
            partySize: reservation.partySize,
            dateTime: reservation.dateTime.toISOString(),
            location: reservation.location,
          };
        } catch (err) {
          toolResult = {
            ok: false,
            error:
              err instanceof Error ? err.message : "Unable to book table.",
          };
        }
      } else if (name === "submit_order") {
        try {
          const parsed = SubmitOrderInputSchema.parse(args);
          const result = await createServerVerifiedOrder({
            channel: "VOICE_AI",
            fulfillmentType: parsed.fulfillmentType,
            customerName: parsed.customerName,
            customerPhone: parsed.customerPhone,
            deliveryZoneId: parsed.deliveryZoneId ?? null,
            deliveryAddress: parsed.deliveryAddress ?? null,
            scheduledFor: parsed.scheduledTime,
            paymentMethod: parsed.paymentMethod,
            specialInstructions: parsed.specialInstructions ?? null,
            items: parsed.items,
          });
          clientToolCalls.push({
            name: "clear_cart",
            args: { orderCode: result.order.orderCode },
          });
          clientToolCalls.push({
            name: "navigate_ui",
            args: { target: "checkout", orderCode: result.order.orderCode },
          });
          toolActivities.push(`Order ${result.order.orderCode} confirmed`);
          toolResult = {
            ok: true,
            orderCode: result.order.orderCode,
            status: result.order.status,
            displayTotal: formatNaira(result.order.totalKobo),
            paymentUrl: result.paymentUrl,
            trackingPath: result.trackingPath,
          };
        } catch (err) {
          toolResult = {
            ok: false,
            error:
              err instanceof Error ? err.message : "Unable to submit order.",
          };
        }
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
    const { message, cartItemCount, cartSummary, history } =
      VoiceChatRequestSchema.parse(rawBody);

    // Primary intelligent text concierge when GEMINI_API_KEY is configured
    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    if (geminiKey) {
      try {
        const aiResult = await runGeminiTextConcierge({
          apiKey: geminiKey,
          message,
          cartItemCount,
          cartSummary,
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
