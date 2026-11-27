import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-response";
import { requireStaffApiSession } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";

const UpdateReservationSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["PENDING", "CONFIRMED", "SEATED", "COMPLETED", "CANCELLED"]),
});

export async function GET() {
  const guard = await requireStaffApiSession(["ADMIN"]);
  if (!guard.ok) return guard.response;

  try {
    const reservations = await prisma.tableReservation.findMany({
      orderBy: { dateTime: "asc" },
      take: 60,
    });

    return NextResponse.json({
      ok: true,
      reservations: reservations.map((r) => ({
        ...r,
        dateTime: r.dateTime.toISOString(),
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest) {
  const guard = await requireStaffApiSession(["ADMIN"]);
  if (!guard.ok) return guard.response;

  try {
    const body: unknown = await req.json();
    const { id, status } = UpdateReservationSchema.parse(body);

    const updated = await prisma.tableReservation.update({
      where: { id },
      data: { status },
    });

    return NextResponse.json({ ok: true, reservation: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
