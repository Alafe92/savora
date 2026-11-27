import { NextRequest, NextResponse } from "next/server";
import { OrderStatus } from "@prisma/client";
import { z } from "zod";
import { handleApiError } from "@/lib/api-response";
import { requireStaffApiSession } from "@/lib/auth-guard";
import { sendOrderStatusUpdateNotification } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";

const ACTIVE_KDS_STATUSES: OrderStatus[] = [
  "PENDING",
  "CONFIRMED",
  "PREPARING",
  "READY",
  "OUT_FOR_DELIVERY",
];

const UpdateOrderStatusSchema = z.object({
  orderId: z.string().min(1),
  status: z.enum([
    "PENDING",
    "CONFIRMED",
    "PREPARING",
    "READY",
    "OUT_FOR_DELIVERY",
    "COMPLETED",
    "CANCELLED",
  ]),
});

export async function listActiveKitchenOrders() {
  return prisma.order.findMany({
    where: {
      status: { in: ACTIVE_KDS_STATUSES },
    },
    include: {
      deliveryZone: {
        select: {
          zoneName: true,
          estimatedMins: true,
        },
      },
      items: {
        select: {
          id: true,
          itemNameSnapshot: true,
          quantity: true,
          modifiersJson: true,
          specialNote: true,
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });
}

export async function GET() {
  const guard = await requireStaffApiSession(["ADMIN", "KITCHEN", "STAFF"]);
  if (!guard.ok) return guard.response;

  try {
    const orders = await listActiveKitchenOrders();
    return NextResponse.json({
      ok: true,
      orders: orders.map((o) => ({
        ...o,
        createdAt: o.createdAt.toISOString(),
        updatedAt: o.updatedAt.toISOString(),
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest) {
  const guard = await requireStaffApiSession(["ADMIN", "KITCHEN", "STAFF"]);
  if (!guard.ok) return guard.response;

  try {
    const body: unknown = await req.json();
    const { orderId, status } = UpdateOrderStatusSchema.parse(body);

    const updated = await prisma.order.update({
      where: { id: orderId },
      data: {
        status,
        ...(status === "COMPLETED" ? { paymentStatus: "PAID" } : {}),
      },
    });

    void sendOrderStatusUpdateNotification(updated.id);

    return NextResponse.json({
      ok: true,
      order: {
        id: updated.id,
        orderCode: updated.orderCode,
        status: updated.status,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
