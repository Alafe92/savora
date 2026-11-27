"use client";

import { useCartStore } from "@/store/cart-store";
import {
  AddToCartInputSchema,
  BookTableInputSchema,
  CheckDeliveryZoneInputSchema,
  CheckOrderStatusInputSchema,
  GetCartSummaryInputSchema,
  NavigateUiInputSchema,
  RemoveFromCartInputSchema,
  SearchMenuInputSchema,
  SubmitOrderInputSchema,
  UpdateCartItemInputSchema,
  formatNaira,
} from "@/lib/voice/tool-schemas";

const SERVER_TOOL_ENDPOINTS: Record<string, string> = {
  search_menu: "/api/voice/tools/search-menu",
  check_delivery_zone: "/api/voice/tools/check-delivery-zone",
  submit_order: "/api/voice/tools/submit-order",
  book_table: "/api/voice/tools/book-table",
  check_order_status: "/api/voice/tools/check-order-status",
};

export interface UiNavigationCallbacks {
  onNavigate: (
    target: "menu" | "cart" | "checkout" | "reservations" | "tracker" | "about",
    opts?: { categorySlug?: string; orderCode?: string }
  ) => void;
  onToolActivity?: (label: string) => void;
}

function normalizeToolArgs(
  rawArgs: Record<string, unknown> | undefined | null
): Record<string, unknown> {
  if (!rawArgs || typeof rawArgs !== "object") return {};
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(rawArgs)) {
    if (value === null || value === undefined) continue;
    if (typeof value === "string" && value.trim() === "") continue;
    if (
      (key === "quantity" || key === "partySize") &&
      typeof value === "string"
    ) {
      const parsed = Number.parseInt(value, 10);
      if (Number.isFinite(parsed)) {
        cleaned[key] = parsed;
        continue;
      }
    }
    cleaned[key] = value;
  }
  return cleaned;
}

function wrapTool(
  handler: (args: Record<string, unknown>) => Promise<string>
): (rawArgs: Record<string, unknown>) => Promise<string> {
  return async (rawArgs) => {
    try {
      return await handler(normalizeToolArgs(rawArgs));
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Voice tool execution failed.";
      return JSON.stringify({ ok: false, error: message });
    }
  };
}

async function callServerVoiceTool(
  toolName: string,
  parsedArgs: Record<string, unknown>,
  callbacks: UiNavigationCallbacks
): Promise<string> {
  const endpoint = SERVER_TOOL_ENDPOINTS[toolName];
  if (!endpoint) {
    return JSON.stringify({ ok: false, error: `Unknown tool: ${toolName}` });
  }

  const res = await fetch(endpoint, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(parsedArgs),
  });

  const payload = (await res.json()) as {
    ok?: boolean;
    error?: string;
    orderCode?: string;
    reservationCode?: string;
    zone?: { zoneName?: string } | null;
    items?: Array<{ menuItemId?: string }>;
  };

  if (toolName === "search_menu" && payload.ok) {
    callbacks.onToolActivity?.(
      `Searched menu (${payload.items?.length ?? 0} match${payload.items?.length === 1 ? "" : "es"})`
    );
    if (payload.items?.[0]?.menuItemId) {
      useCartStore.getState().setHighlightedMenuItem(payload.items[0].menuItemId);
    }
  }

  if (toolName === "check_delivery_zone" && payload.ok) {
    callbacks.onToolActivity?.(
      payload.zone?.zoneName
        ? `Verified delivery: ${payload.zone.zoneName}`
        : "Checked Lagos delivery coverage"
    );
  }

  if (toolName === "book_table" && payload.ok && payload.reservationCode) {
    callbacks.onToolActivity?.(`Table booked: ${payload.reservationCode}`);
  }

  if (toolName === "check_order_status" && payload.ok) {
    callbacks.onToolActivity?.("Checked order status");
  }

  if (toolName === "submit_order" && payload.ok && payload.orderCode) {
    useCartStore.getState().clearCart();
    useCartStore.getState().setLastVoiceOrderCode(payload.orderCode);
    callbacks.onToolActivity?.(`Order ${payload.orderCode} confirmed`);
    callbacks.onNavigate("checkout", { orderCode: payload.orderCode });
  }

  return JSON.stringify(payload);
}

/**
 * 1. Pass `createElevenLabsClientTools(callbacks)` directly to
 *    `useConversation({ clientTools })` from `@elevenlabs/react`.
 *    Includes both browser UI tools and server-proxied DB tools (secured via HttpOnly session cookie).
 */
export function createElevenLabsClientTools(callbacks: UiNavigationCallbacks) {
  return {
    add_to_cart: wrapTool(async (rawArgs) => {
      const args = AddToCartInputSchema.parse(rawArgs);
      const result = await useCartStore.getState().addItemById(args);
      useCartStore.getState().setHighlightedMenuItem(args.menuItemId);
      callbacks.onToolActivity?.(`Added ${result.itemName} to bag`);
      return JSON.stringify({
        ok: true,
        cartItemId: result.cartItemId,
        itemName: result.itemName,
        lineTotalDisplay: formatNaira(result.lineTotalKobo),
        cartSubtotalDisplay: formatNaira(result.cartSubtotalKobo),
      });
    }),

    update_cart_item: wrapTool(async (rawArgs) => {
      const args = UpdateCartItemInputSchema.parse(rawArgs);
      const result = await useCartStore.getState().updateItemFromVoice(args);
      callbacks.onToolActivity?.(`Updated ${result.itemName} in bag`);
      return JSON.stringify({
        ok: true,
        cartItemId: result.cartItemId,
        cartSubtotalDisplay: formatNaira(result.cartSubtotalKobo),
      });
    }),

    remove_from_cart: wrapTool(async (rawArgs) => {
      const args = RemoveFromCartInputSchema.parse(rawArgs);
      const removedName = useCartStore.getState().removeItem(args.cartItemId);
      callbacks.onToolActivity?.(`Removed ${removedName ?? "item"} from bag`);
      return JSON.stringify({
        ok: true,
        removed: Boolean(removedName),
        cartSubtotalDisplay: formatNaira(
          useCartStore.getState().getSubtotalKobo()
        ),
      });
    }),

    get_cart_summary: wrapTool(async (rawArgs) => {
      GetCartSummaryInputSchema.parse(rawArgs);
      const summary = useCartStore.getState().getVoiceSummary();
      return JSON.stringify({
        ok: true,
        itemCount: summary.items.length,
        subtotalKobo: summary.subtotalKobo,
        displaySubtotal: formatNaira(summary.subtotalKobo),
        estimatedVatKobo: summary.estimatedVatKobo,
        displayEstimatedTotalBeforeDelivery: formatNaira(
          summary.subtotalKobo + summary.estimatedVatKobo
        ),
        items: summary.items,
      });
    }),

    navigate_ui: wrapTool(async (rawArgs) => {
      const args = NavigateUiInputSchema.parse(rawArgs);
      callbacks.onNavigate(args.target, {
        categorySlug: args.categorySlug,
        orderCode: args.orderCode,
      });
      callbacks.onToolActivity?.(`Navigated to ${args.target}`);
      return JSON.stringify({ ok: true, navigatedTo: args.target });
    }),

    search_menu: wrapTool(async (rawArgs) => {
      const args = SearchMenuInputSchema.parse(rawArgs);
      return callServerVoiceTool("search_menu", args, callbacks);
    }),

    check_delivery_zone: wrapTool(async (rawArgs) => {
      const args = CheckDeliveryZoneInputSchema.parse(rawArgs);
      return callServerVoiceTool("check_delivery_zone", args, callbacks);
    }),

    submit_order: wrapTool(async (rawArgs) => {
      const args = SubmitOrderInputSchema.parse(rawArgs);
      return callServerVoiceTool("submit_order", args, callbacks);
    }),

    book_table: wrapTool(async (rawArgs) => {
      const args = BookTableInputSchema.parse(rawArgs);
      return callServerVoiceTool("book_table", args, callbacks);
    }),

    check_order_status: wrapTool(async (rawArgs) => {
      const args = CheckOrderStatusInputSchema.parse(rawArgs);
      return callServerVoiceTool("check_order_status", args, callbacks);
    }),
  };
}

/**
 * 2. Call `dispatchRealtimeTool(...)` from Gemini Live tool calls (or any
 *    realtime DataChannel/WebSocket client receiving tool name + args).
 */
export async function dispatchRealtimeTool(
  toolName: string,
  rawArgsOrJson: string | Record<string, unknown>,
  callbacks: UiNavigationCallbacks
): Promise<string> {
  const rawParsed: unknown =
    typeof rawArgsOrJson === "string"
      ? rawArgsOrJson
        ? JSON.parse(rawArgsOrJson)
        : {}
      : rawArgsOrJson;

  const parsedArgs = normalizeToolArgs(
    typeof rawParsed === "object" && rawParsed !== null && !Array.isArray(rawParsed)
      ? (rawParsed as Record<string, unknown>)
      : {}
  );

  // A. Route browser/UI tools locally
  if (
    toolName === "add_to_cart" ||
    toolName === "update_cart_item" ||
    toolName === "remove_from_cart" ||
    toolName === "get_cart_summary" ||
    toolName === "navigate_ui"
  ) {
    const clientTools = createElevenLabsClientTools(callbacks);
    return clientTools[toolName](parsedArgs);
  }

  // B. Proxy trusted server tools to Next.js Route Handlers (uses HttpOnly session cookie)
  return callServerVoiceTool(toolName, parsedArgs, callbacks);
}
