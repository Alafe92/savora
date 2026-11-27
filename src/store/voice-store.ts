"use client";

import { create } from "zustand";
import { brandConfig, type VoiceProviderType } from "@/config/brand";

export type VoiceSessionStatus =
  | "idle"
  | "connecting"
  | "listening"
  | "thinking"
  | "speaking"
  | "error";

export interface VoiceTranscriptEntry {
  id: string;
  role: "assistant" | "user" | "tool";
  text: string;
  timestamp: string;
}

interface VoiceState {
  provider: VoiceProviderType;
  activeProvider: VoiceProviderType;
  status: VoiceSessionStatus;
  isMuted: boolean;
  audioLevel: number;
  sessionId: string | null;
  startedAtMs: number | null;
  fallbackNotice: string | null;
  errorMessage: string | null;
  isWidgetOpen: boolean;
  requestedMenuCategory: string | null;
  transcript: VoiceTranscriptEntry[];
  toolLog: Array<{ tool: string; label: string; ok: boolean }>;

  setProvider: (provider: VoiceProviderType) => void;
  setActiveProvider: (provider: VoiceProviderType) => void;
  setStatus: (status: VoiceSessionStatus) => void;
  setMuted: (muted: boolean) => void;
  setAudioLevel: (level: number) => void;
  setSessionMeta: (sessionId: string | null, startedAtMs: number | null) => void;
  setFallbackNotice: (notice: string | null) => void;
  setErrorMessage: (err: string | null) => void;
  setWidgetOpen: (open: boolean) => void;
  setRequestedMenuCategory: (slug: string | null) => void;
  appendMessage: (role: VoiceTranscriptEntry["role"], text: string) => void;
  recordToolCall: (tool: string, label: string, ok?: boolean) => void;
  resetTranscript: () => void;
}

export const useVoiceStore = create<VoiceState>((set) => ({
  provider: brandConfig.voiceConcierge.defaultProvider,
  activeProvider: brandConfig.voiceConcierge.defaultProvider,
  status: "idle",
  isMuted: false,
  audioLevel: 0,
  sessionId: null,
  startedAtMs: null,
  fallbackNotice: null,
  errorMessage: null,
  isWidgetOpen: false,
  requestedMenuCategory: null,
  transcript: [
    {
      id: "welcome-1",
      role: "assistant",
      text: brandConfig.voiceConcierge.greeting,
      timestamp: new Date().toISOString(),
    },
  ],
  toolLog: [],

  setProvider: (provider) => set({ provider }),
  setActiveProvider: (activeProvider) => set({ activeProvider }),
  setStatus: (status) => set({ status }),
  setMuted: (isMuted) => set({ isMuted }),
  setAudioLevel: (audioLevel) => set({ audioLevel }),
  setSessionMeta: (sessionId, startedAtMs) => set({ sessionId, startedAtMs }),
  setFallbackNotice: (fallbackNotice) => set({ fallbackNotice }),
  setErrorMessage: (errorMessage) => set({ errorMessage }),
  setWidgetOpen: (isWidgetOpen) => set({ isWidgetOpen }),
  setRequestedMenuCategory: (requestedMenuCategory) =>
    set({ requestedMenuCategory }),

  appendMessage: (role, text) =>
    set((state) => ({
      transcript: [
        ...state.transcript,
        {
          id: `vt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          role,
          text,
          timestamp: new Date().toISOString(),
        },
      ],
    })),

  recordToolCall: (tool, label, ok = true) =>
    set((state) => ({
      toolLog: [...state.toolLog, { tool, label, ok }],
    })),

  resetTranscript: () =>
    set({
      transcript: [
        {
          id: `welcome_${Date.now()}`,
          role: "assistant",
          text: brandConfig.voiceConcierge.greeting,
          timestamp: new Date().toISOString(),
        },
      ],
      toolLog: [],
    }),
}));
