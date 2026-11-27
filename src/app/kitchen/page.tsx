import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { listActiveKitchenOrders } from "@/app/api/kitchen/orders/route";
import { KdsBoard, type KitchenTicket } from "@/components/kitchen/kds-board";

export const dynamic = "force-dynamic";

export default async function KitchenPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login?callbackUrl=/kitchen");
  }

  let initialOrders: KitchenTicket[] = [];
  try {
    const rows = await listActiveKitchenOrders();
    initialOrders = rows.map((o) => ({
      id: o.id,
      orderCode: o.orderCode,
      channel: o.channel,
      fulfillmentType: o.fulfillmentType,
      status: o.status,
      customerName: o.customerName,
      customerPhone: o.customerPhone,
      scheduledFor: o.scheduledFor,
      totalKobo: o.totalKobo,
      specialInstructions: o.specialInstructions,
      deliveryZone: o.deliveryZone,
      items: o.items,
      createdAt: o.createdAt.toISOString(),
      updatedAt: o.updatedAt.toISOString(),
    }));
  } catch {
    initialOrders = [];
  }

  return (
    <KdsBoard
      initialOrders={initialOrders}
      userRole={session.user.role}
      userName={session.user.name ?? session.user.email ?? "Kitchen Staff"}
    />
  );
}
