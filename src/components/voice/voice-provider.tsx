"use client";

import { createContext, useContext } from "react";
import { MotionConfig } from "framer-motion";
import { ConversationProvider } from "@elevenlabs/react";
import { useVoiceConciergeController } from "@/lib/voice/adapters/use-voice-concierge";

type VoiceConciergeContextValue = ReturnType<typeof useVoiceConciergeController>;

const VoiceConciergeContext = createContext<VoiceConciergeContextValue | null>(
  null
);

function VoiceConciergeBridge({ children }: { children: React.ReactNode }) {
  // Instantiated ONCE across the entire app so ElevenLabs callbacks (onMessage, etc.) never fire twice
  const controller = useVoiceConciergeController();
  return (
    <VoiceConciergeContext.Provider value={controller}>
      {children}
    </VoiceConciergeContext.Provider>
  );
}

export function VoiceClientProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <MotionConfig reducedMotion="user">
      <ConversationProvider>
        <VoiceConciergeBridge>{children}</VoiceConciergeBridge>
      </ConversationProvider>
    </MotionConfig>
  );
}

export function useSharedVoiceConcierge(): VoiceConciergeContextValue {
  const ctx = useContext(VoiceConciergeContext);
  if (!ctx) {
    throw new Error(
      "useSharedVoiceConcierge must be used within VoiceClientProvider"
    );
  }
  return ctx;
}
