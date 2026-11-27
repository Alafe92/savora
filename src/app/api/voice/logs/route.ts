import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const VoiceCallLogPayloadSchema = z.object({
  sessionId: z.string().min(4).max(120),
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
      where: { sessionId: data.sessionId },
      update: {
        durationSecs: data.durationSecs,
        transcriptJson: data.transcript as Prisma.InputJsonValue,
        toolCallsJson: data.toolCalls as Prisma.InputJsonValue,
        outcome: data.outcome,
        ...(convertedOrderId ? { convertedOrderId } : {}),
      },
      create: {
        sessionId: data.sessionId,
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
    // Non-blocking in case local DB is not yet provisioned
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "Failed to save call log",
      },
      { status: 200 }
    );
  }
}
