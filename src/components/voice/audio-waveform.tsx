"use client";

import { motion } from "framer-motion";
import { Mic, MicOff } from "lucide-react";
import type { VoiceSessionStatus } from "@/store/voice-store";
import { cn } from "@/lib/utils";

interface AudioWaveformProps {
  status: VoiceSessionStatus;
  audioLevel: number;
  isMuted: boolean;
  compact?: boolean;
}

const BAR_WEIGHTS = [0.45, 0.78, 1, 0.86, 0.58, 0.92, 0.68, 0.42];

export function AudioWaveform({
  status,
  audioLevel,
  isMuted,
  compact = false,
}: AudioWaveformProps) {
  const isActive =
    status === "listening" || status === "speaking" || status === "thinking";
  const effectiveLevel = isMuted ? 0.06 : Math.max(0.12, audioLevel);

  return (
    <div className="flex items-center gap-4">
      <div className="relative flex items-center justify-center">
        {isActive && (
          <motion.span
            aria-hidden="true"
            className={cn(
              "absolute rounded-full border",
              status === "speaking"
                ? "border-brand-gold/60"
                : "border-emerald-400/50",
              compact ? "h-12 w-12" : "h-16 w-16"
            )}
            animate={{
              scale: [1, 1 + effectiveLevel * 0.42, 1],
              opacity: [0.55, 0.15, 0.55],
            }}
            transition={{
              duration: status === "speaking" ? 0.9 : 1.6,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />
        )}

        <div
          className={cn(
            "relative flex items-center justify-center rounded-full border transition-colors",
            compact ? "h-10 w-10" : "h-14 w-14",
            status === "speaking"
              ? "border-brand-gold bg-brand-gold text-white"
              : status === "listening"
                ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                : status === "thinking"
                  ? "border-brand-gold/60 bg-brand-gold/20 text-brand-gold"
                  : "border-white/20 bg-white/10 text-brand-gold"
          )}
        >
          {isMuted ? (
            <MicOff className={compact ? "h-4 w-4" : "h-5 w-5"} />
          ) : (
            <Mic className={compact ? "h-4 w-4" : "h-5 w-5"} />
          )}
        </div>
      </div>

      {/* Live Waveform Bars */}
      <div
        aria-hidden="true"
        className={cn("flex items-center gap-1", compact ? "h-6" : "h-9")}
      >
        {BAR_WEIGHTS.map((weight, idx) => {
          const basePx = compact ? 6 : 8;
          const maxPx = compact ? 22 : 34;
          const targetHeight = isActive
            ? Math.round(basePx + (maxPx - basePx) * effectiveLevel * weight)
            : basePx;

          return (
            <motion.span
              key={idx}
              className={cn(
                "w-1 rounded-full",
                status === "speaking"
                  ? "bg-brand-gold"
                  : status === "listening"
                    ? "bg-emerald-400"
                    : "bg-white/30"
              )}
              animate={{
                height: isActive
                  ? [basePx, targetHeight, Math.max(basePx, targetHeight * 0.6)]
                  : basePx,
              }}
              transition={{
                duration: 0.45 + idx * 0.06,
                repeat: isActive ? Infinity : 0,
                repeatType: "reverse",
                ease: "easeInOut",
              }}
            />
          );
        })}
      </div>
    </div>
  );
}
