"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  Mic,
  MicOff,
  Minus,
  PhoneCall,
  PhoneOff,
  Plus,
  Send,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { brandConfig, type VoiceProviderType } from "@/config/brand";
import { useSharedVoiceConcierge } from "@/components/voice/voice-provider";
import { cn, formatCurrency } from "@/lib/utils";
import { useCartStore } from "@/store/cart-store";
import { AudioWaveform } from "@/components/voice/audio-waveform";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const SAMPLE_PROMPTS = [
  "Add 2 Smoky Party Jollof to my bag",
  "Do you deliver to Victoria Island?",
  "Show me Nigerian soups & swallows",
  "Where is my order SV-4821?",
  "Book a table for 4 tonight",
];

const PROVIDER_LABELS: Array<{ id: VoiceProviderType; label: string }> = [
  { id: "elevenlabs", label: "ElevenLabs WebRTC" },
  { id: "gemini-live", label: "Gemini 3.8 Live" },
  { id: "demo-text", label: "Text + Speech" },
];

export function ConciergeStudio() {
  const [mounted, setMounted] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const transcriptContainerRef = useRef<HTMLDivElement | null>(null);

  const {
    provider,
    activeProvider,
    status,
    isMuted,
    audioLevel,
    transcript,
    fallbackNotice,
    errorMessage,
    startSession,
    stopSession,
    toggleMute,
    sendTextMessage,
    switchProvider,
  } = useSharedVoiceConcierge();

  const cartItems = useCartStore((s) => s.items);
  const currency = useCartStore((s) => s.currency);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const removeItem = useCartStore((s) => s.removeItem);
  const openCheckout = useCartStore((s) => s.openCheckout);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    // Only scroll inside the transcript box after new messages arrive;
    // avoid scrollIntoView() on mount so initial page load stays at the top hero.
    if (transcript.length <= 1) return;
    const container = transcriptContainerRef.current;
    if (container) {
      container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
    }
  }, [transcript.length]);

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

  const isCallActive = status !== "idle" && status !== "error";

  const statusLabel: Record<typeof status, string> = {
    idle: "Ready",
    connecting: "Connecting...",
    listening: "Listening",
    thinking: "Thinking...",
    speaking: "Speaking",
    error: "Attention Needed",
  };

  return (
    <section
      id="talk-to-ai"
      className="relative overflow-hidden border-b border-brand-emerald bg-brand-emerald py-16 text-brand-cream lg:py-24"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-60 bg-gradient-to-t from-brand-gold/15 via-brand-gold/5 to-transparent"
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 border-b border-white/15 pb-8 lg:flex-row lg:items-end">
          <div>
            <p className="font-mono text-xs font-semibold uppercase tracking-widest text-brand-gold">
              02 · Savora Voice AI Concierge Studio
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Speak Your Order. Watch Your Bag Update.
            </h2>
          </div>

          {/* Pluggable Adapter Switcher */}
          <div className="inline-flex flex-wrap rounded-full border border-white/20 bg-white/5 p-1">
            {PROVIDER_LABELS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => void switchProvider(item.id)}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
                  provider === item.id
                    ? "bg-brand-gold text-white"
                    : "text-white/75 hover:text-white"
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          {/* Left Pane: Reactive Orb, Call Controls, Transcript */}
          <div className="flex flex-col justify-between rounded-3xl border border-white/15 bg-black/25 p-6 backdrop-blur-md lg:col-span-7">
            <div>
              {/* Voice Control Header */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
                <AudioWaveform
                  status={status}
                  audioLevel={audioLevel}
                  isMuted={isMuted}
                />

                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant={
                      status === "listening"
                        ? "success"
                        : status === "speaking" || status === "thinking"
                          ? "gold"
                          : "secondary"
                    }
                  >
                    {statusLabel[status]} · {activeProvider}
                  </Badge>

                  {isCallActive && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={toggleMute}
                      aria-label={isMuted ? "Unmute microphone" : "Mute microphone"}
                      className="rounded-full border-white/25 bg-white/10 text-white hover:bg-white/20"
                    >
                      {isMuted ? (
                        <>
                          <MicOff className="h-3.5 w-3.5" />
                          Muted
                        </>
                      ) : (
                        <>
                          <Mic className="h-3.5 w-3.5" />
                          Mute
                        </>
                      )}
                    </Button>
                  )}

                  {isCallActive ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      onClick={() => void stopSession()}
                      className="rounded-full px-4"
                    >
                      <PhoneOff className="h-3.5 w-3.5" />
                      End Call
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="gold"
                      onClick={() => void startSession()}
                      className="savora-btn rounded-full px-4"
                    >
                      <PhoneCall className="h-3.5 w-3.5" />
                      Start Voice Call
                    </Button>
                  )}
                </div>
              </div>

              {fallbackNotice && (
                <p className="mt-4 rounded-xl border border-brand-gold/40 bg-brand-gold/10 px-3.5 py-2 text-xs text-amber-100">
                  {fallbackNotice}
                </p>
              )}
              {errorMessage && (
                <p className="mt-4 rounded-xl border border-red-400/40 bg-red-500/15 px-3.5 py-2 text-xs text-red-100">
                  {errorMessage}
                </p>
              )}

              {/* Clickable Sample Prompts */}
              <div className="mt-5">
                <p className="mb-2 font-mono text-[11px] uppercase tracking-wider text-white/60">
                  Click a prompt or speak naturally
                </p>
                <div className="flex flex-wrap gap-2">
                  {SAMPLE_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendTextMessage(prompt)}
                      className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/90 transition-colors hover:border-brand-gold hover:bg-brand-gold/15"
                    >
                      &ldquo;{prompt}&rdquo;
                    </button>
                  ))}
                </div>
              </div>

              {/* Multimodal Transcript */}
              <div
                ref={transcriptContainerRef}
                className="mt-5 max-h-64 space-y-3 overflow-y-auto pr-1"
              >
                {transcript.map((msg) => {
                  if (msg.role === "tool") {
                    return (
                      <motion.div
                        key={msg.id}
                        initial={{ opacity: 0, y: 6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ duration: 0.22 }}
                        className="inline-flex items-center gap-1.5 rounded-full bg-brand-success/20 px-3 py-1 text-xs font-medium text-emerald-200"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        {msg.text}
                      </motion.div>
                    );
                  }
                  return (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.24 }}
                      className={cn(
                        "max-w-[88%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
                        msg.role === "user"
                          ? "ml-auto bg-brand-gold text-white"
                          : "bg-white/10 text-white/95"
                      )}
                    >
                      {msg.text}
                    </motion.div>
                  );
                })}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const current = chatInput;
                setChatInput("");
                void sendTextMessage(current);
              }}
              className="mt-5 flex items-center gap-2 border-t border-white/10 pt-4"
            >
              <Input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Type an order, Lagos area, SV code, or table request..."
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
                    Live Synchronized Bag
                  </h3>
                </div>
                <Badge variant="secondary">
                  {mounted ? cartItems.reduce((s, i) => s + i.quantity, 0) : 0} items
                </Badge>
              </div>

              {!mounted || cartItems.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="text-sm font-medium text-brand-charcoal">
                    Your bag updates in real time as you talk.
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Try &ldquo;Add 2 Smoky Party Jollof to my bag&rdquo; on the left.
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
