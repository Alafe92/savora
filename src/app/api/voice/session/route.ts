import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit";
import { GEMINI_LIVE_MODEL } from "@/lib/voice/gemini-live-config";
import { VOICE_SESSION_COOKIE, signVoiceSessionCookie } from "@/lib/voice/tool-handler";

const SessionRequestSchema = z.object({
  provider: z.enum(["elevenlabs", "gemini-live", "demo-text"]).optional(),
  currency: z.enum(["NGN", "USD"]).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rate = await checkDistributedRateLimit(`voice-session:${ip}`, 15, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          ok: false,
          error: "Too many voice session requests. Please wait a moment and try again.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(Math.ceil((rate.resetAt - Date.now()) / 1000)) },
        }
      );
    }

    const rawBody: unknown = await req.json().catch(() => ({}));
    const { provider: requestedProvider } =
      SessionRequestSchema.parse(rawBody);

    const provider =
      requestedProvider ??
      (process.env.NEXT_PUBLIC_VOICE_DEFAULT_PROVIDER as
        | "elevenlabs"
        | "gemini-live"
        | "demo-text"
        | undefined) ??
      "demo-text";

    const sessionId = `vs_${crypto.randomUUID()}`;
    const cookieToken = signVoiceSessionCookie(sessionId);

    const attachCookie = (res: NextResponse) => {
      res.cookies.set(VOICE_SESSION_COOKIE, cookieToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 60 * 15,
        path: "/api/voice",
      });
      return res;
    };

    // 1. Primary: ElevenLabs Conversational AI WebRTC token
    if (provider === "elevenlabs") {
      const apiKey = process.env.ELEVENLABS_API_KEY;
      const agentId = process.env.NEXT_PUBLIC_ELEVENLABS_AGENT_ID;

      if (!apiKey || !agentId) {
        return attachCookie(
          NextResponse.json({
            ok: true,
            provider: "demo-text",
            requestedProvider: "elevenlabs",
            fallbackReason:
              "ELEVENLABS_API_KEY or NEXT_PUBLIC_ELEVENLABS_AGENT_ID is not configured; switched to interactive Text + Browser Speech mode.",
            sessionId,
          })
        );
      }

      const tokenRes = await fetch(
        `https://api.elevenlabs.io/v1/convai/conversation/token?agent_id=${encodeURIComponent(agentId)}`,
        {
          method: "GET",
          headers: { "xi-api-key": apiKey },
          cache: "no-store",
        }
      );

      if (!tokenRes.ok) {
        const errText = await tokenRes.text();
        console.error("[ELEVENLABS_TOKEN_ERROR]", tokenRes.status, errText);
        return NextResponse.json(
          {
            ok: false,
            error:
              process.env.NODE_ENV === "production"
                ? "Unable to initialize ElevenLabs voice session."
                : `ElevenLabs token error: ${errText}`,
          },
          { status: tokenRes.status }
        );
      }

      const tokenData = (await tokenRes.json()) as { token?: string };
      return attachCookie(
        NextResponse.json({
          ok: true,
          provider: "elevenlabs",
          sessionId,
          conversationToken: tokenData.token ?? null,
          agentId,
        })
      );
    }

    // 2. Secondary: Gemini 3.8 Live WebSocket ephemeral auth token
    if (provider === "gemini-live") {
      const geminiKey = process.env.GEMINI_API_KEY;
      if (!geminiKey) {
        return attachCookie(
          NextResponse.json({
            ok: true,
            provider: "demo-text",
            requestedProvider: "gemini-live",
            fallbackReason:
              "GEMINI_API_KEY is not configured; switched to interactive Text + Browser Speech mode.",
            sessionId,
          })
        );
      }

      const ai = new GoogleGenAI({
        apiKey: geminiKey,
        httpOptions: { apiVersion: "v1alpha" },
      });

      const expireTime = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      const newSessionExpireTime = new Date(Date.now() + 2 * 60 * 1000).toISOString();

      const token = await ai.authTokens.create({
        config: {
          uses: 1,
          expireTime,
          newSessionExpireTime,
        },
      });

      return attachCookie(
        NextResponse.json({
          ok: true,
          provider: "gemini-live",
          sessionId,
          model: GEMINI_LIVE_MODEL,
          ephemeralKey: token.name ?? null,
          expiresAt: expireTime,
        })
      );
    }

    // 3. Fallback: Demo-Text + Web Speech API
    return attachCookie(
      NextResponse.json({
        ok: true,
        provider: "demo-text",
        sessionId,
      })
    );
  } catch (error) {
    console.error("[VOICE_SESSION_ERROR]", error);
    return NextResponse.json(
      {
        ok: false,
        error:
          process.env.NODE_ENV === "production"
            ? "Failed to create voice session"
            : error instanceof Error
              ? error.message
              : "Failed to create voice session",
      },
      { status: 500 }
    );
  }
}
