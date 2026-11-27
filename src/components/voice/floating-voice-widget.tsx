"use client";

import { useState } from "react";
import { Mic, PhoneCall, PhoneOff, Send, ShoppingBag, X } from "lucide-react";
import { useSharedVoiceConcierge } from "@/components/voice/voice-provider";
import { cn } from "@/lib/utils";
import { useCartStore } from "@/store/cart-store";
import { useVoiceStore } from "@/store/voice-store";
import { AudioWaveform } from "@/components/voice/audio-waveform";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function FloatingVoiceWidget() {
  const [quickInput, setQuickInput] = useState("");
  const isWidgetOpen = useVoiceStore((s) => s.isWidgetOpen);
  const setWidgetOpen = useVoiceStore((s) => s.setWidgetOpen);
  const openCart = useCartStore((s) => s.openCart);
  const itemCount = useCartStore((s) =>
    s.items.reduce((sum, item) => sum + item.quantity, 0)
  );

  const {
    status,
    isMuted,
    audioLevel,
    transcript,
    startSession,
    stopSession,
    sendTextMessage,
  } = useSharedVoiceConcierge();

  const isCallActive = status !== "idle" && status !== "error";

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3 print:hidden">
      {isWidgetOpen && (
        <div className="w-[calc(100vw-2.5rem)] max-w-sm overflow-hidden rounded-3xl border border-white/15 bg-brand-emerald text-brand-cream shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <AudioWaveform
              status={status}
              audioLevel={audioLevel}
              isMuted={isMuted}
              compact
            />
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={openCart}
                aria-label="Open order bag"
                className="inline-flex h-8 items-center gap-1 rounded-full border border-white/20 px-2.5 text-xs font-semibold text-white hover:bg-white/10"
              >
                <ShoppingBag className="h-3.5 w-3.5 text-brand-gold" />
                {itemCount}
              </button>
              <button
                type="button"
                onClick={() => setWidgetOpen(false)}
                aria-label="Collapse voice widget"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-white/75 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="max-h-52 space-y-2 overflow-y-auto p-4 text-xs">
            {transcript.slice(-5).map((entry) => (
              <div
                key={entry.id}
                className={cn(
                  "rounded-xl px-3 py-2 leading-relaxed",
                  entry.role === "user"
                    ? "ml-auto max-w-[85%] bg-brand-gold text-white"
                    : entry.role === "tool"
                      ? "bg-brand-success/25 text-emerald-200"
                      : "max-w-[90%] bg-white/10 text-white"
                )}
              >
                {entry.text}
              </div>
            ))}
          </div>

          <div className="space-y-2 border-t border-white/10 p-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const text = quickInput;
                setQuickInput("");
                void sendTextMessage(text);
              }}
              className="flex items-center gap-2"
            >
              <Input
                value={quickInput}
                onChange={(e) => setQuickInput(e.target.value)}
                placeholder="Ask Savora while browsing..."
                aria-label="Quick message Savora"
                className="h-9 border-white/20 bg-white/10 text-xs text-white placeholder:text-white/50"
              />
              <Button
                type="submit"
                size="icon"
                variant="gold"
                aria-label="Send quick message"
                className="h-9 w-9 shrink-0 rounded-xl"
              >
                <Send className="h-3.5 w-3.5" />
              </Button>
            </form>

            <div className="flex justify-end">
              {isCallActive ? (
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={() => void stopSession()}
                  className="w-full rounded-full"
                >
                  <PhoneOff className="h-3.5 w-3.5" />
                  End Voice Call
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="gold"
                  onClick={() => void startSession()}
                  className="w-full rounded-full"
                >
                  <PhoneCall className="h-3.5 w-3.5" />
                  Start Live Voice
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Persistent Pill / Orb Trigger */}
      <button
        type="button"
        onClick={() => setWidgetOpen(!isWidgetOpen)}
        aria-label={isWidgetOpen ? "Close Savora Voice Widget" : "Open Savora Voice Widget"}
        className="savora-btn flex items-center gap-2.5 rounded-full border border-brand-gold/40 bg-brand-emerald px-4 py-3 text-sm font-semibold text-white shadow-xl hover:bg-brand-emerald/95"
      >
        <span className="relative flex h-3 w-3">
          <span
            className={cn(
              "inline-flex h-3 w-3 rounded-full",
              isCallActive ? "bg-emerald-400" : "bg-brand-gold"
            )}
          />
        </span>
        <Mic className="h-4 w-4 text-brand-gold" />
        <span>{isCallActive ? "Voice Active" : "Talk to Savora"}</span>
      </button>
    </div>
  );
}
