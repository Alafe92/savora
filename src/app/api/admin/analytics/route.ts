import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireStaffApiSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const guard = await requireStaffApiSession(["ADMIN"]);
  if (!guard.ok) return guard.response;

  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [orders, voiceLogs, activeReservations, unavailableCount] =
      await Promise.all([
        prisma.order.findMany({
          where: { status: { not: "CANCELLED" } },
          select: {
            totalKobo: true,
            channel: true,
            createdAt: true,
          },
        }),
        prisma.voiceCallLog.findMany({
          select: {
            outcome: true,
            durationSecs: true,
          },
        }),
        prisma.tableReservation.count({
          where: {
            status: { in: ["PENDING", "CONFIRMED", "SEATED"] },
            dateTime: { gte: startOfToday },
          },
        }),
        prisma.menuItem.count({
          where: { isAvailable: false },
        }),
      ]);

    const todayOrders = orders.filter((o) => o.createdAt >= startOfToday);
    const todayRevenueKobo = todayOrders.reduce((s, o) => s + o.totalKobo, 0);
    const totalRevenueKobo = orders.reduce((s, o) => s + o.totalKobo, 0);

    const voiceOrders = orders.filter((o) => o.channel === "VOICE_AI");
    const avgVoiceOrderValueKobo =
      voiceOrders.length > 0
        ? Math.round(
            voiceOrders.reduce((s, o) => s + o.totalKobo, 0) / voiceOrders.length
          )
        : 0;

    const convertedCalls = voiceLogs.filter(
      (v) => v.outcome === "ORDER_PLACED" || v.outcome === "RESERVATION_BOOKED"
    ).length;
    const voiceConversionRatePct =
      voiceLogs.length > 0
        ? Math.round((convertedCalls / voiceLogs.length) * 100)
        : 0;

    return NextResponse.json({
      ok: true,
      kpis: {
        todayRevenueKobo,
        totalRevenueKobo,
        todayOrderCount: todayOrders.length,
        totalOrderCount: orders.length,
        voiceOrderCount: voiceOrders.length,
        voiceCallCount: voiceLogs.length,
        voiceConversionRatePct,
        avgVoiceOrderValueKobo,
        activeReservations,
        outOfStockCount: unavailableCount,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
