import { NextRequest, NextResponse } from "next/server";
import { VoiceOutcome } from "@prisma/client";
import { z } from "zod";
import { handleApiError } from "@/lib/api-response";
import { requireStaffApiSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";

const OutcomeFilterSchema = z.enum([
  "ALL",
  "ORDER_PLACED",
  "RESERVATION_BOOKED",
  "INQUIRY_ONLY",
  "ABANDONED",
]);

export async function GET(req: NextRequest) {
  const guard = await requireStaffApiSession(["ADMIN"]);
  if (!guard.ok) return guard.response;

  try {
    const rawOutcome = req.nextUrl.searchParams.get("outcome") ?? "ALL";
    const outcome = OutcomeFilterSchema.parse(rawOutcome);

    const logs = await prisma.voiceCallLog.findMany({
      where:
        outcome !== "ALL"
          ? { outcome: outcome as VoiceOutcome }
          : undefined,
      include: {
        convertedOrder: {
          select: {
            orderCode: true,
            totalKobo: true,
            status: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return NextResponse.json({
      ok: true,
      logs: logs.map((l) => ({
        ...l,
        createdAt: l.createdAt.toISOString(),
        updatedAt: l.updatedAt.toISOString(),
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
