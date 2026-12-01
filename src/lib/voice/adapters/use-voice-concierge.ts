"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { useConversation } from "@elevenlabs/react";
import type { VoiceProviderType } from "@/config/brand";
import {
  startGeminiLiveSession,
  type GeminiLiveHandle,
} from "@/lib/voice/adapters/gemini-live-client";
import {
  createElevenLabsClientTools,
  type UiNavigationCallbacks,
} from "@/lib/voice/client-tool-dispatcher";
import { useCartStore } from "@/store/cart-store";
import { useVoiceStore } from "@/store/voice-store";

interface SessionMintResponse {
  ok: boolean;
  provider: VoiceProviderType;
  requestedProvider?: VoiceProviderType;
  fallbackReason?: string;
  sessionId: string;
  conversationToken?: string | null;
  ephemeralKey?: string | null;
  error?: string;
}

interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionResult {
  0: SpeechRecognitionAlternative;
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResult>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function useVoiceConciergeController() {
  const router = useRouter();

  const provider = useVoiceStore((s) => s.provider);
  const activeProvider = useVoiceStore((s) => s.activeProvider);
  const status = useVoiceStore((s) => s.status);
  const isMuted = useVoiceStore((s) => s.isMuted);
  const audioLevel = useVoiceStore((s) => s.audioLevel);
  const transcript = useVoiceStore((s) => s.transcript);
  const fallbackNotice = useVoiceStore((s) => s.fallbackNotice);
  const errorMessage = useVoiceStore((s) => s.errorMessage);
  const setProvider = useVoiceStore((s) => s.setProvider);
  const setActiveProvider = useVoiceStore((s) => s.setActiveProvider);
  const setStatus = useVoiceStore((s) => s.setStatus);
  const setMuted = useVoiceStore((s) => s.setMuted);
  const setAudioLevel = useVoiceStore((s) => s.setAudioLevel);
  const setSessionMeta = useVoiceStore((s) => s.setSessionMeta);
  const setFallbackNotice = useVoiceStore((s) => s.setFallbackNotice);
  const setErrorMessage = useVoiceStore((s) => s.setErrorMessage);
  const setRequestedMenuCategory = useVoiceStore(
    (s) => s.setRequestedMenuCategory
  );
  const appendMessage = useVoiceStore((s) => s.appendMessage);
  const recordToolCall = useVoiceStore((s) => s.recordToolCall);

  const geminiLiveRef = useRef<GeminiLiveHandle | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const callbacks = useMemo<UiNavigationCallbacks>(
    () => ({
      onNavigate: (target, opts) => {
        if (target === "cart") {
          useCartStore.getState().openCart();
          return;
        }
        if (target === "checkout") {
          if (opts?.orderCode) {
            router.push(`/track/${encodeURIComponent(opts.orderCode)}`);
            return;
          }
          useCartStore.getState().openCheckout();
          return;
        }
        if (target === "tracker") {
          router.push(
            opts?.orderCode
              ? `/track/${encodeURIComponent(opts.orderCode)}`
              : "/track"
          );
          return;
        }
        if (target === "menu") {
          if (opts?.categorySlug) {
            setRequestedMenuCategory(opts.categorySlug);
          }
          document.getElementById("menu")?.scrollIntoView({ behavior: "smooth" });
          return;
        }
        if (target === "reservations") {
          document
            .getElementById("reservations")
            ?.scrollIntoView({ behavior: "smooth" });
          return;
        }
        if (target === "about") {
          document.getElementById("story")?.scrollIntoView({ behavior: "smooth" });
        }
      },
      onToolActivity: (label) => {
        appendMessage("tool", label);
        recordToolCall("client_tool", label, true);
      },
    }),
    [appendMessage, recordToolCall, router, setRequestedMenuCategory]
  );

  const elevenLabsClientTools = useMemo(
    () => createElevenLabsClientTools(callbacks),
    [callbacks]
  );

  const conversation = useConversation({
    micMuted: isMuted,
    clientTools: elevenLabsClientTools,
    onConnect: () => {
      setStatus("listening");
    },
    onDisconnect: () => {
      setStatus("idle");
      setAudioLevel(0);
    },
    onModeChange: ({ mode }) => {
      setStatus(mode === "speaking" ? "speaking" : "listening");
    },
    onMessage: ({ message, role }) => {
      appendMessage(role === "user" ? "user" : "assistant", message);
    },
    onError: (message) => {
      setErrorMessage(message);
      setStatus("error");
    },
  });

  // Persist voice call log snapshot when stopping a session
  const persistCallLog = useCallback(async () => {
    const state = useVoiceStore.getState();
    if (!state.sessionId) return;
    const durationSecs = state.startedAtMs
      ? Math.max(1, Math.round((Date.now() - state.startedAtMs) / 1000))
      : 0;

    const lastOrderCode = useCartStore.getState().lastVoiceOrderCode;
    const outcome = lastOrderCode ? "ORDER_PLACED" : "INQUIRY_ONLY";

    try {
      await fetch("/api/voice/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: state.sessionId,
          provider: state.activeProvider,
          durationSecs,
          transcript: state.transcript.map((t) => ({
            role: t.role,
            text: t.text,
            timestamp: t.timestamp,
          })),
          toolCalls: state.toolLog,
          outcome,
          convertedOrderCode: lastOrderCode ?? undefined,
        }),
      });
    } catch {
      // ignore non-critical telemetry failure
    }
  }, []);

  const cleanupGeminiLive = useCallback(() => {
    geminiLiveRef.current?.stop();
    geminiLiveRef.current = null;
    recognitionRef.current?.stop();
    recognitionRef.current = null;
  }, []);

  const stopSession = useCallback(async () => {
    await persistCallLog();
    if (activeProvider === "elevenlabs" && conversation.status === "connected") {
      conversation.endSession();
    }
    cleanupGeminiLive();
    setStatus("idle");
    setAudioLevel(0);
  }, [activeProvider, cleanupGeminiLive, conversation, persistCallLog, setAudioLevel, setStatus]);

  useEffect(() => {
    return () => {
      cleanupGeminiLive();
    };
  }, [cleanupGeminiLive]);

  // ElevenLabs live audio level sampler when connected
  useEffect(() => {
    if (activeProvider !== "elevenlabs" || conversation.status !== "connected") {
      return;
    }
    const id = setInterval(() => {
      const level = conversation.isSpeaking
        ? conversation.getOutputVolume()
        : conversation.getInputVolume();
      setAudioLevel(Math.min(1, Math.max(0.05, level)));
    }, 90);
    return () => clearInterval(id);
  }, [activeProvider, conversation, setAudioLevel]);

  const textQueueRef = useRef<Promise<void>>(Promise.resolve());

  const sendTextMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      setErrorMessage(null);

      // If connected to ElevenLabs live WebRTC, forward directly to live agent
      if (
        activeProvider === "elevenlabs" &&
        conversation.status === "connected"
      ) {
        appendMessage("user", trimmed);
        conversation.sendUserMessage(trimmed);
        return;
      }

      // If connected to Gemini 3.8 Live session, forward directly via sendRealtimeInput
      if (activeProvider === "gemini-live" && geminiLiveRef.current) {
        appendMessage("user", trimmed);
        geminiLiveRef.current.sendText(trimmed);
        return;
      }

      // Otherwise use AI-backed Text / Demo-Text backend (serialized so rapid messages share updated bag + history)
      appendMessage("user", trimmed);

      const run = async () => {
        setStatus("thinking");

        try {
          const recentHistory = useVoiceStore
            .getState()
            .transcript.filter((t) => t.role === "user" || t.role === "assistant")
            .slice(-11, -1)
            .map((t) => ({ role: t.role, text: t.text }));

          const cartSummary = useCartStore.getState().getVoiceSummary();

          const res = await fetch("/api/voice/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              message: trimmed,
              cartItemCount: useCartStore.getState().getItemCount(),
              cartSummary,
              history: recentHistory,
            }),
          });
          const data = (await res.json()) as {
            ok: boolean;
            replyText?: string;
            clientToolCalls?: Array<{
              name:
                | "add_to_cart"
                | "update_cart_item"
                | "remove_from_cart"
                | "get_cart_summary"
                | "navigate_ui"
                | "clear_cart";
              args: Record<string, unknown>;
            }>;
            toolActivities?: string[];
            error?: string;
          };

          if (!res.ok || !data.ok) {
            setErrorMessage(data.error ?? "Concierge request failed");
            setStatus("idle");
            return;
          }

          if (data.clientToolCalls) {
            for (const call of data.clientToolCalls) {
              if (call.name === "clear_cart") {
                useCartStore.getState().clearCart();
                const orderCode =
                  typeof call.args.orderCode === "string"
                    ? call.args.orderCode
                    : null;
                if (orderCode) {
                  useCartStore.getState().setLastVoiceOrderCode(orderCode);
                }
              } else if (call.name in elevenLabsClientTools) {
                await elevenLabsClientTools[call.name](call.args);
              }
            }
          }

          if (data.replyText) {
            appendMessage("assistant", data.replyText);
            if (
              provider === "demo-text" &&
              typeof window !== "undefined" &&
              "speechSynthesis" in window &&
              !useVoiceStore.getState().isMuted &&
              useVoiceStore.getState().status !== "idle"
            ) {
              window.speechSynthesis.cancel();
              const utterance = new SpeechSynthesisUtterance(data.replyText);
              utterance.lang = "en-NG";
              utterance.rate = 1.02;
              setStatus("speaking");
              utterance.onend = () => {
                if (useVoiceStore.getState().status === "speaking") {
                  setStatus("listening");
                }
              };
              window.speechSynthesis.speak(utterance);
              return;
            }
          }
        } catch {
          setErrorMessage("Unable to reach concierge server.");
        }

        setStatus("idle");
      };

      const queued = textQueueRef.current.then(run, run);
      textQueueRef.current = queued;
      await queued;
    },
    [
      activeProvider,
      appendMessage,
      conversation,
      elevenLabsClientTools,
      setErrorMessage,
      setStatus,
    ]
  );

  const startDemoSpeechFallback = useCallback(() => {
    const Recognition = getSpeechRecognitionCtor();
    if (!Recognition) {
      setStatus("listening");
      return;
    }

    const recognition = new Recognition();
    recognition.lang = "en-NG";
    recognition.interimResults = false;
    recognition.continuous = false;

    recognition.onresult = (event) => {
      const last = event.results[event.results.length - 1];
      const spoken = last?.[0]?.transcript;
      if (spoken) {
        void sendTextMessage(spoken);
      }
    };
    recognition.onerror = () => {
      setStatus("listening");
    };
    recognition.onend = () => {
      if (useVoiceStore.getState().status === "listening") {
        setStatus("idle");
      }
    };

    recognitionRef.current = recognition;
    setStatus("listening");
    recognition.start();
  }, [sendTextMessage, setStatus]);

  const startGeminiLive = useCallback(
    async (ephemeralKey: string) => {
      cleanupGeminiLive();
      const handle = await startGeminiLiveSession(ephemeralKey, {
        callbacks,
        currency: useCartStore.getState().currency,
        initialMuted: useVoiceStore.getState().isMuted,
        onStatusChange: (nextStatus) => setStatus(nextStatus),
        onAudioLevel: (level) => setAudioLevel(level),
        onTranscript: (role, text) => appendMessage(role, text),
        onError: (msg) => {
          setErrorMessage(msg);
          setStatus("error");
        },
      });
      geminiLiveRef.current = handle;
    },
    [appendMessage, callbacks, cleanupGeminiLive, setAudioLevel, setErrorMessage, setStatus]
  );

  const startSession = useCallback(
    async (overrideProvider?: VoiceProviderType) => {
      const targetProvider = overrideProvider ?? provider;
      setErrorMessage(null);
      setFallbackNotice(null);
      setStatus("connecting");

      try {
        const res = await fetch("/api/voice/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            provider: targetProvider,
            currency: useCartStore.getState().currency,
          }),
        });
        const data = (await res.json()) as SessionMintResponse;

        if (!res.ok || !data.ok) {
          throw new Error(data.error ?? "Failed to initialize voice session");
        }

        setActiveProvider(data.provider);
        setSessionMeta(data.sessionId, Date.now());
        if (data.fallbackReason) {
          setFallbackNotice(data.fallbackReason);
        }

        if (data.provider === "elevenlabs" && data.conversationToken) {
          conversation.startSession({
            conversationToken: data.conversationToken,
            connectionType: "webrtc",
          });
          return;
        }

        if (data.provider === "gemini-live" && data.ephemeralKey) {
          await startGeminiLive(data.ephemeralKey);
          return;
        }

        startDemoSpeechFallback();
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Could not start voice session"
        );
        setStatus("error");
      }
    },
    [
      conversation,
      provider,
      setActiveProvider,
      setErrorMessage,
      setFallbackNotice,
      setSessionMeta,
      setStatus,
      startDemoSpeechFallback,
      startGeminiLive,
    ]
  );

  const toggleMute = useCallback(() => {
    const next = !isMuted;
    setMuted(next);
    if (activeProvider === "elevenlabs") {
      conversation.setMuted(next);
    }
    if (activeProvider === "gemini-live") {
      geminiLiveRef.current?.setMuted(next);
    }
  }, [activeProvider, conversation, isMuted, setMuted]);

  const switchProvider = useCallback(
    async (next: VoiceProviderType) => {
      if (status !== "idle") {
        await stopSession();
      }
      setProvider(next);
      setActiveProvider(next);
      setFallbackNotice(null);
      setErrorMessage(null);
    },
    [setActiveProvider, setErrorMessage, setFallbackNotice, setProvider, status, stopSession]
  );

  return {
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
  };
}
