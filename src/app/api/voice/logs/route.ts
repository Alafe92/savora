import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  VOICE_SESSION_COOKIE,
  getVerifiedVoiceSessionId,
} from "@/lib/voice/tool-handler";

const VoiceCallLogPayloadSchema = z.object({
  sessionId: z.string().min(4).max(120).optional(),
  provider: z.string().min(2).max(40),
  durationSecs: z.number().int().min(0).max(7200).default(0),
  transcript: z
    .array(
      z.object({
        role: z.enum(["assistant", "user", "tool"]),
        text: z.string(),
        timestamp: z.string().optional(),
      })
    )
    .default([]),
  toolCalls: z
    .array(
      z.object({
        tool: z.string(),
        label: z.string().optional(),
        ok: z.boolean().default(true),
      })
    )
    .default([]),
  outcome: z
    .enum(["ORDER_PLACED", "RESERVATION_BOOKED", "INQUIRY_ONLY", "ABANDONED"])
    .default("INQUIRY_ONLY"),
  convertedOrderCode: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(VOICE_SESSION_COOKIE)?.value;
    const verifiedSessionId = getVerifiedVoiceSessionId(token);

    if (!verifiedSessionId) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized voice log request." },
        { status: 401 }
      );
    }

    const rawBody: unknown = await req.json();
    const data = VoiceCallLogPayloadSchema.parse(rawBody);

    let convertedOrderId: string | null = null;
    if (data.convertedOrderCode) {
      const order = await prisma.order.findUnique({
        where: { orderCode: data.convertedOrderCode },
        select: { id: true },
      });
      convertedOrderId = order?.id ?? null;
    }

    const saved = await prisma.voiceCallLog.upsert({
      where: { sessionId: verifiedSessionId },
      update: {
        durationSecs: data.durationSecs,
        transcriptJson: data.transcript as Prisma.InputJsonValue,
        toolCallsJson: data.toolCalls as Prisma.InputJsonValue,
        outcome: data.outcome,
        ...(convertedOrderId ? { convertedOrderId } : {}),
      },
      create: {
        sessionId: verifiedSessionId,
        provider: data.provider,
        durationSecs: data.durationSecs,
        transcriptJson: data.transcript as Prisma.InputJsonValue,
        toolCallsJson: data.toolCalls as Prisma.InputJsonValue,
        outcome: data.outcome,
        convertedOrderId,
      },
    });

    return NextResponse.json({ ok: true, id: saved.id });
  } catch (error) {
    console.error("[VOICE_LOG_ERROR]", error);
    return NextResponse.json(
      {
        ok: false,
        error:
          process.env.NODE_ENV === "production"
            ? "Failed to save call log"
            : error instanceof Error
              ? error.message
              : "Failed to save call log",
      },
      { status: 500 }
    );
  }
}
