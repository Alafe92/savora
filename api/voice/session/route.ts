import crypto from "node:crypto";
import { NextResponse } from "next/server";
import realtimeConfig from "@/config/openai-realtime-session.json";
import { signVoiceSessionCookie } from "@/lib/voice/tool-handler";

export async function POST() {
  const response = await fetch("https://api.openai.com/v1/realtime/client_secrets", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(realtimeConfig),
  });

  if (!response.ok) {
    return NextResponse.json({ error: await response.text() }, { status: response.status });
  }

  const data = await response.json();
  const res = NextResponse.json({
    ephemeralKey: data.value,
    expiresAt: data.expires_at,
  });

  res.cookies.set("sv_voice_session", signVoiceSessionCookie(crypto.randomUUID()), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 60 * 15,
    path: "/api/voice",
  });

  return res;
}