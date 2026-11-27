"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  MessageSquare,
  Mic,
  Minus,
  Plus,
  Send,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { brandConfig } from "@/config/brand";
import { cn, formatCurrency } from "@/lib/utils";
import { useCartStore } from "@/store/cart-store";
import type { StoreMenuItem } from "@/types/storefront";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface ConciergePreviewProps {
  items: StoreMenuItem[];
}

interface PreviewMessage {
  id: string;
  role: "assistant" | "user" | "tool";
  text: string;
}

const SAMPLE_PROMPTS = [
  "Add Smoky Party Jollof to my bag",
  "Do you deliver to Victoria Island?",
  "Show me Nigerian soups & swallows",
  "Book a table for 4 tonight",
];

export function ConciergePreview({ items }: ConciergePreviewProps) {
  const [mounted, setMounted] = useState(false);
  const [mode, setMode] = useState<"voice" | "text">("text");
  const [chatInput, setChatInput] = useState("");
  const [messages, setMessages] = useState<PreviewMessage[]>([
    {
      id: "m-welcome",
      role: "assistant",
      text: brandConfig.voiceConcierge.greeting,
    },
  ]);

  const cartItems = useCartStore((s) => s.items);
  const currency = useCartStore((s) => s.currency);
  const addItem = useCartStore((s) => s.addItem);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const removeItem = useCartStore((s) => s.removeItem);
  const openCheckout = useCartStore((s) => s.openCheckout);

  useEffect(() => {
    setMounted(true);
  }, []);

  const subtotalKobo = mounted
    ? cartItems.reduce((sum, item) => {
        const mods = item.selectedModifiers.reduce(
          (mSum, m) => mSum + m.priceDeltaKobo,
          0
        );
        return sum + (item.basePriceKobo + mods) * item.quantity;
      }, 0)
    : 0;
  const vatKobo = Math.round(subtotalKobo * brandConfig.currency.vatRate);

  const handlePromptAction = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed) return;

    const userMsg: PreviewMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
    };

    const lower = trimmed.toLowerCase();
    const additions: PreviewMessage[] = [userMsg];

    if (lower.includes("jollof") || lower.includes("suya") || lower.includes("croaker") || lower.includes("egusi") || lower.includes("zobo")) {
      const matchedDish =
        items.find(
          (d) =>
            d.isAvailable &&
            (lower.includes(d.name.toLowerCase()) ||
              d.aliases.some((a) => lower.includes(a.toLowerCase())))
        ) ?? items.find((d) => d.isAvailable);

      if (matchedDish) {
        const defaultMods = matchedDish.modifierGroups
          .filter((g) => g.isRequired && g.options.length > 0)
          .map((g) => ({
            id: g.options[0].id,
            name: g.options[0].name,
            priceDeltaKobo: g.options[0].priceDeltaKobo,
          }));

        addItem({
          dish: matchedDish,
          quantity: 1,
          selectedModifiers: defaultMods,
          source: "VOICE_AI",
        });

        additions.push({
          id: `t-${Date.now()}`,
          role: "tool",
          text: `Added 1x ${matchedDish.name} to your live bag`,
        });
        additions.push({
          id: `a-${Date.now() + 1}`,
          role: "assistant",
          text: `Done! I've added ${matchedDish.name} (${formatCurrency(matchedDish.basePriceKobo, currency)}) to your order bag on the right. Would you like to customize your portion or add fried plantain (dodo)?`,
        });
      }
    } else if (lower.includes("deliver") || lower.includes("vi") || lower.includes("victoria") || lower.includes("lekki") || lower.includes("abuja")) {
      try {
        const res = await fetch("/api/delivery-zones/check", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ locationQuery: trimmed }),
        });
        const data = (await res.json()) as {
          ok: boolean;
          guidance?: string;
          deliverable?: boolean;
        };
        additions.push({
          id: `t-${Date.now()}`,
          role: "tool",
          text: data.deliverable
            ? "Verified Lagos delivery zone"
            : "Checked Lagos delivery coverage",
        });
        additions.push({
          id: `a-${Date.now() + 1}`,
          role: "assistant",
          text:
            data.guidance ??
            `We deliver across 10 Lagos zones and offer pickup at ${brandConfig.flagshipAddress}.`,
        });
      } catch {
        additions.push({
          id: `a-${Date.now() + 1}`,
          role: "assistant",
          text: `We deliver across 10 Lagos zones (including Lekki Phase 1, Victoria Island, Ikoyi, Ikeja) and offer pickup at ${brandConfig.flagshipAddress}.`,
        });
      }
    } else if (lower.includes("table") || lower.includes("book") || lower.includes("reserve")) {
      additions.push({
        id: `a-${Date.now() + 1}`,
        role: "assistant",
        text: `We'd love to host you at ${brandConfig.flagshipAddress}. Jump to our Table Reservations section below or share your name, phone, date/time, and seating preference.`,
      });
    } else {
      additions.push({
        id: `a-${Date.now() + 1}`,
        role: "assistant",
        text: "I can add dishes directly to your live bag, verify Lagos delivery fees, or help reserve a table. Try asking for Smoky Party Jollof, Egusi Soup, or Victoria Island delivery.",
      });
    }

    setMessages((prev) => [...prev, ...additions]);
    setChatInput("");
  };

  return (
    <section
      id="talk-to-ai"
      className="relative overflow-hidden border-b border-brand-emerald bg-brand-emerald py-16 text-brand-cream lg:py-24"
    >
      {/* Subtle tasteskill.dev-inspired warm ember horizon */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-brand-gold/15 via-brand-gold/5 to-transparent"
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 border-b border-white/15 pb-8 md:flex-row md:items-end">
          <div>
            <p className="font-mono text-xs font-semibold uppercase tracking-widest text-brand-gold">
              02 · Savora Voice &amp; Chat Concierge
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Speak Your Order. Watch Your Bag Update.
            </h2>
          </div>

          <div className="inline-flex rounded-full border border-white/20 bg-white/5 p-1">
            <button
              type="button"
              onClick={() => setMode("voice")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors",
                mode === "voice"
                  ? "bg-brand-gold text-white"
                  : "text-white/75 hover:text-white"
              )}
            >
              <Mic className="h-3.5 w-3.5" />
              Voice Call
            </button>
            <button
              type="button"
              onClick={() => setMode("text")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors",
                mode === "text"
                  ? "bg-brand-gold text-white"
                  : "text-white/75 hover:text-white"
              )}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Text Concierge
            </button>
          </div>
        </div>

        {/* Split-Pane Studio */}
        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          {/* Left Pane: Audio Orb + Prompt Pills + Transcript */}
          <div className="flex flex-col justify-between rounded-3xl border border-white/15 bg-black/25 p-6 backdrop-blur-md lg:col-span-7">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
                <div className="flex items-center gap-4">
                  {/* Ambient glowing ring (harrisonking.com.ng inspired) */}
                  <div className="relative flex h-14 w-14 items-center justify-center rounded-full bg-brand-gold/20 ring-1 ring-brand-gold/50">
                    <span className="absolute inset-1 rounded-full border border-brand-gold/40" />
                    <Mic className="h-6 w-6 text-brand-gold" />
                  </div>
                  <div>
                    <p className="font-display text-lg font-semibold text-white">
                      {brandConfig.voiceConcierge.assistantName} Concierge
                    </p>
                    <p className="text-xs text-white/70">
                      {mode === "voice"
                        ? "WebRTC Voice Studio (Full live audio activates in Phase 4)"
                        : "Interactive Text & Tool-Sync Mode Active"}
                    </p>
                  </div>
                </div>
                <Badge variant="gold">Lagos English &amp; Pidgin Ready</Badge>
              </div>

              {/* Clickable Sample Prompt Pills (tasteskill.dev inspired) */}
              <div className="mt-5">
                <p className="mb-2.5 font-mono text-[11px] uppercase tracking-wider text-white/60">
                  Try a sample command
                </p>
                <div className="flex flex-wrap gap-2">
                  {SAMPLE_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void handlePromptAction(prompt)}
                      className="rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-white/90 transition-colors hover:border-brand-gold hover:bg-brand-gold/15"
                    >
                      &ldquo;{prompt}&rdquo;
                    </button>
                  ))}
                </div>
              </div>

              {/* Transcript Window */}
              <div className="mt-5 max-h-64 space-y-3 overflow-y-auto pr-1">
                {messages.map((msg) => {
                  if (msg.role === "tool") {
                    return (
                      <div
                        key={msg.id}
                        className="inline-flex items-center gap-1.5 rounded-full bg-brand-success/20 px-3 py-1 text-xs font-medium text-emerald-200"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        {msg.text}
                      </div>
                    );
                  }
                  return (
                    <div
                      key={msg.id}
                      className={cn(
                        "max-w-[88%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
                        msg.role === "user"
                          ? "ml-auto bg-brand-gold text-white"
                          : "bg-white/10 text-white/95"
                      )}
                    >
                      {msg.text}
                    </div>
                  );
                })}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handlePromptAction(chatInput);
              }}
              className="mt-5 flex items-center gap-2 border-t border-white/10 pt-4"
            >
              <Input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Type an order or Lagos delivery question..."
                aria-label="Message Savora concierge"
                className="border-white/20 bg-white/10 text-white placeholder:text-white/50"
              />
              <Button
                type="submit"
                variant="gold"
                size="icon"
                aria-label="Send message"
                className="savora-btn shrink-0 rounded-xl"
              >
                <Send className="h-4 w-4" />
              </Button>
            </form>
          </div>

          {/* Right Pane: Live Synchronized Order Bag */}
          <div className="flex flex-col justify-between rounded-3xl border border-border bg-card p-6 text-brand-charcoal shadow-xl lg:col-span-5">
            <div>
              <div className="flex items-center justify-between border-b border-border pb-4">
                <div className="flex items-center gap-2.5">
                  <ShoppingBag className="h-5 w-5 text-brand-emerald" />
                  <h3 className="font-display text-xl font-semibold text-brand-emerald">
                    Live Order Bag
                  </h3>
                </div>
                <Badge variant="secondary">
                  {mounted ? cartItems.reduce((s, i) => s + i.quantity, 0) : 0} items
                </Badge>
              </div>

              {!mounted || cartItems.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="text-sm font-medium text-brand-charcoal">
                    Your bag is empty.
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Click a sample command on the left or pick a dish from the menu above.
                  </p>
                </div>
              ) : (
                <ul className="mt-4 max-h-64 space-y-3 overflow-y-auto pr-1">
                  {cartItems.map((item) => {
                    const unit =
                      item.basePriceKobo +
                      item.selectedModifiers.reduce(
                        (s, m) => s + m.priceDeltaKobo,
                        0
                      );
                    return (
                      <li
                        key={item.cartItemId}
                        className="flex items-start justify-between gap-3 rounded-xl border border-border bg-brand-cream/60 p-3"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-brand-emerald">
                            {item.name}
                          </p>
                          {item.selectedModifiers.length > 0 && (
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {item.selectedModifiers.map((m) => m.name).join(" · ")}
                            </p>
                          )}
                          <p className="mt-1 font-mono text-xs font-semibold text-brand-charcoal">
                            {formatCurrency(unit * item.quantity, currency)}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              updateQuantity(item.cartItemId, item.quantity - 1)
                            }
                            aria-label={`Decrease ${item.name}`}
                            className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card hover:bg-secondary"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-5 text-center font-mono text-xs font-bold">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateQuantity(item.cartItemId, item.quantity + 1)
                            }
                            aria-label={`Increase ${item.name}`}
                            className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card hover:bg-secondary"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeItem(item.cartItemId)}
                            aria-label={`Remove ${item.name}`}
                            className="ml-1 flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="mt-6 space-y-3 border-t border-border pt-4">
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Subtotal</span>
                <span className="font-mono font-semibold text-brand-charcoal">
                  {formatCurrency(subtotalKobo, currency)}
                </span>
              </div>
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Estimated VAT (7.5%)</span>
                <span className="font-mono">
                  {formatCurrency(vatKobo, currency)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  asChild
                  className="savora-btn rounded-full"
                >
                  <Link href="/checkout">Full Checkout</Link>
                </Button>
                <Button
                  type="button"
                  variant="gold"
                  disabled={!mounted || cartItems.length === 0}
                  onClick={openCheckout}
                  className="savora-btn rounded-full"
                >
                  Checkout Now
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
