"use client";

import { GoogleGenAI, Modality, type Session } from "@google/genai";
import {
  dispatchRealtimeTool,
  type UiNavigationCallbacks,
} from "@/lib/voice/client-tool-dispatcher";
import {
  GEMINI_LIVE_FUNCTION_DECLARATIONS,
  GEMINI_LIVE_MODEL,
  GEMINI_LIVE_VOICE_NAME,
} from "@/lib/voice/gemini-live-config";
import { buildVoiceSystemPrompt } from "@/lib/voice/system-prompt";
import type { VoiceSessionStatus } from "@/store/voice-store";

export interface GeminiLiveCallbacks {
  callbacks: UiNavigationCallbacks;
  currency: "NGN" | "USD";
  initialMuted: boolean;
  onStatusChange: (status: VoiceSessionStatus) => void;
  onAudioLevel: (level: number) => void;
  onTranscript: (role: "user" | "assistant", text: string) => void;
  onError: (message: string) => void;
}

export interface GeminiLiveHandle {
  sendText: (text: string) => void;
  setMuted: (muted: boolean) => void;
  stop: () => void;
}

function floatToInt16Resampled(
  input: Float32Array,
  fromRate: number,
  toRate: number
): Int16Array {
  if (fromRate === toRate) {
    const out = new Int16Array(input.length);
    for (let i = 0; i < input.length; i += 1) {
      const s = Math.max(-1, Math.min(1, input[i] ?? 0));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }

  const ratio = fromRate / toRate;
  const outputLength = Math.max(1, Math.round(input.length / ratio));
  const out = new Int16Array(outputLength);
  for (let i = 0; i < outputLength; i += 1) {
    const srcPos = i * ratio;
    const idx = Math.floor(srcPos);
    const frac = srcPos - idx;
    const s0 = input[idx] ?? 0;
    const s1 = input[Math.min(input.length - 1, idx + 1)] ?? s0;
    const sample = Math.max(-1, Math.min(1, s0 + (s1 - s0) * frac));
    out[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
  }
  return out;
}

function int16ToBase64(samples: Int16Array): string {
  const bytes = new Uint8Array(
    samples.buffer,
    samples.byteOffset,
    samples.byteLength
  );
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToFloat32Pcm(base64: string): Float32Array {
  const binary = atob(base64);
  const byteLen = binary.length;
  const bytes = new Uint8Array(byteLen);
  for (let i = 0; i < byteLen; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const sampleCount = Math.floor(byteLen / 2);
  const out = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i += 1) {
    out[i] = view.getInt16(i * 2, true) / 32768;
  }
  return out;
}

export async function startGeminiLiveSession(
  ephemeralToken: string,
  options: GeminiLiveCallbacks
): Promise<GeminiLiveHandle> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });

  const inputAudioCtx = new AudioContext();
  const outputAudioCtx = new AudioContext({ sampleRate: 24000 });
  if (inputAudioCtx.state === "suspended") await inputAudioCtx.resume();
  if (outputAudioCtx.state === "suspended") await outputAudioCtx.resume();

  const source = inputAudioCtx.createMediaStreamSource(stream);
  const analyser = inputAudioCtx.createAnalyser();
  analyser.fftSize = 64;
  source.connect(analyser);

  // ScriptProcessorNode provides broad cross-browser compatibility for 16kHz PCM framing
  const processor = inputAudioCtx.createScriptProcessor(2048, 1, 1);
  const silentSink = inputAudioCtx.createGain();
  silentSink.gain.value = 0;
  source.connect(processor);
  processor.connect(silentSink);
  silentSink.connect(inputAudioCtx.destination);

  const freqData = new Uint8Array(analyser.frequencyBinCount);
  let muted = options.initialMuted;
  let closed = false;
  let rafId: number | null = null;
  let sessionRef: Session | null = null;

  let nextPlayTime = 0;
  const activeSources = new Set<AudioBufferSourceNode>();
  let pendingInputText = "";
  let pendingOutputText = "";

  const flushInputTranscript = () => {
    const text = pendingInputText.trim();
    pendingInputText = "";
    if (text) options.onTranscript("user", text);
  };

  const flushOutputTranscript = () => {
    const text = pendingOutputText.trim();
    pendingOutputText = "";
    if (text) options.onTranscript("assistant", text);
  };

  const stopAllPlayback = () => {
    for (const node of activeSources) {
      try {
        node.stop();
      } catch {
        // already ended
      }
    }
    activeSources.clear();
    nextPlayTime = 0;
  };

  const schedulePcmPlayback = (base64Pcm: string) => {
    const floats = base64ToFloat32Pcm(base64Pcm);
    if (floats.length === 0) return;

    const buffer = outputAudioCtx.createBuffer(1, floats.length, 24000);
    buffer.getChannelData(0).set(floats);

    const node = outputAudioCtx.createBufferSource();
    node.buffer = buffer;
    node.connect(outputAudioCtx.destination);

    const now = outputAudioCtx.currentTime;
    // Only add a small jitter buffer at the start of a burst; keep consecutive chunks gapless
    const startAt = nextPlayTime > now ? nextPlayTime : now + 0.05;
    nextPlayTime = startAt + buffer.duration;

    activeSources.add(node);
    node.onended = () => {
      activeSources.delete(node);
      if (activeSources.size === 0 && !closed) {
        options.onStatusChange("listening");
      }
    };
    node.start(startAt);
    options.onStatusChange("speaking");
  };

  const tickLevel = () => {
    if (closed) return;
    analyser.getByteFrequencyData(freqData);
    const avg =
      freqData.reduce((sum, val) => sum + val, 0) / Math.max(1, freqData.length);
    options.onAudioLevel(
      activeSources.size > 0 ? Math.max(0.45, Math.min(1, avg / 110)) : Math.min(1, avg / 140)
    );
    rafId = requestAnimationFrame(tickLevel);
  };
  rafId = requestAnimationFrame(tickLevel);

  const ai = new GoogleGenAI({
    apiKey: ephemeralToken,
    httpOptions: { apiVersion: "v1alpha" },
  });

  const cleanup = () => {
    if (closed) return;
    closed = true;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    stopAllPlayback();
    processor.onaudioprocess = null;
    processor.disconnect();
    silentSink.disconnect();
    source.disconnect();
    stream.getTracks().forEach((t) => t.stop());
    void inputAudioCtx.close().catch(() => undefined);
    void outputAudioCtx.close().catch(() => undefined);
    try {
      sessionRef?.close();
    } catch {
      // ignore close errors
    }
    sessionRef = null;
  };

  try {
    sessionRef = await ai.live.connect({
      model: GEMINI_LIVE_MODEL,
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: GEMINI_LIVE_VOICE_NAME,
            },
          },
        },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        systemInstruction: {
          parts: [{ text: buildVoiceSystemPrompt({ currencyPreference: options.currency }) }],
        },
        tools: [{ functionDeclarations: GEMINI_LIVE_FUNCTION_DECLARATIONS }],
      },
      callbacks: {
        onopen: () => {
          if (!closed) {
            options.onStatusChange("listening");
          }
        },
        onmessage: async (message) => {
          if (closed) return;

          if (message.setupComplete && sessionRef) {
            options.onStatusChange("listening");
          }

          const content = message.serverContent;
          if (content) {
            if (content.interrupted) {
              stopAllPlayback();
              flushOutputTranscript();
              options.onStatusChange("listening");
            }

            if (content.inputTranscription?.text) {
              pendingInputText += content.inputTranscription.text;
            }

            if (content.modelTurn?.parts) {
              flushInputTranscript();
              for (const part of content.modelTurn.parts) {
                if (part.inlineData?.data) {
                  schedulePcmPlayback(part.inlineData.data);
                }
              }
            }

            if (content.outputTranscription?.text) {
              pendingOutputText += content.outputTranscription.text;
            }

            if (content.turnComplete || content.generationComplete) {
              flushInputTranscript();
              flushOutputTranscript();
              if (activeSources.size === 0) {
                options.onStatusChange("listening");
              }
            }
          }

          if (message.toolCall?.functionCalls && sessionRef) {
            flushInputTranscript();
            options.onStatusChange("thinking");

            const functionResponses: Array<{
              id?: string;
              name?: string;
              response: Record<string, unknown>;
            }> = [];

            for (const call of message.toolCall.functionCalls) {
              if (!call.name) continue;
              let parsedResult: Record<string, unknown>;
              try {
                const rawJson = await dispatchRealtimeTool(
                  call.name,
                  (call.args ?? {}) as Record<string, unknown>,
                  options.callbacks
                );
                const parsed = JSON.parse(rawJson) as unknown;
                parsedResult =
                  parsed && typeof parsed === "object" && !Array.isArray(parsed)
                    ? (parsed as Record<string, unknown>)
                    : { result: parsed };
              } catch (err) {
                parsedResult = {
                  ok: false,
                  error:
                    err instanceof Error ? err.message : "Tool execution error",
                };
              }

              functionResponses.push({
                id: call.id,
                name: call.name,
                response: parsedResult,
              });
            }

            if (functionResponses.length > 0 && sessionRef && !closed) {
              sessionRef.sendToolResponse({ functionResponses });
            }
          }
        },
        onerror: (err) => {
          if (closed) return;
          options.onError(
            err instanceof Error
              ? err.message
              : "Gemini Live connection error"
          );
          cleanup();
        },
        onclose: () => {
          flushInputTranscript();
          flushOutputTranscript();
          cleanup();
          options.onAudioLevel(0);
          options.onStatusChange("idle");
        },
      },
    });
  } catch (err) {
    cleanup();
    throw err;
  }

  processor.onaudioprocess = (event) => {
    if (closed || muted || !sessionRef) return;
    const channel = event.inputBuffer.getChannelData(0);
    const resampled = floatToInt16Resampled(
      channel,
      inputAudioCtx.sampleRate,
      16000
    );
    const base64 = int16ToBase64(resampled);
    try {
      sessionRef.sendRealtimeInput({
        audio: {
          data: base64,
          mimeType: "audio/pcm;rate=16000",
        },
      });
    } catch {
      // session closing
    }
  };

  return {
    sendText: (text: string) => {
      if (closed || !sessionRef) return;
      sessionRef.sendRealtimeInput({ text });
    },
    setMuted: (nextMuted: boolean) => {
      muted = nextMuted;
      stream.getAudioTracks().forEach((track) => {
        track.enabled = !nextMuted;
      });
    },
    stop: () => {
      flushInputTranscript();
      flushOutputTranscript();
      cleanup();
    },
  };
}
