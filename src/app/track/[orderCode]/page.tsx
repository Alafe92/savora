import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getOrderTrackingByCode } from "@/lib/services/order-service";
import { OrderCodeParamSchema } from "@/lib/validators/commerce";
import { CartDrawer } from "@/components/storefront/cart-drawer";
import { StorefrontFooter } from "@/components/storefront/footer";
import { StorefrontNavbar } from "@/components/storefront/navbar";
import { OrderTracker } from "@/components/storefront/order-tracker";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function OrderTrackingPage(props: {
  params: Promise<{ orderCode: string }>;
  searchParams: Promise<{ paystackMockRef?: string }>;
}) {
  const { orderCode: rawCode } = await props.params;
  const { paystackMockRef } = await props.searchParams;

  const parsed = OrderCodeParamSchema.safeParse(rawCode);
  let order = null;
  let dbError = false;

  if (parsed.success) {
    try {
      order = await getOrderTrackingByCode(parsed.data);
    } catch {
      dbError = true;
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-brand-cream text-brand-charcoal">
      <StorefrontNavbar />

      <main id="main-content" className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <Link
          href="/track"
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-emerald hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Track another order
        </Link>

        {!parsed.success || !order ? (
          <div className="rounded-3xl border border-border bg-card p-10 text-center">
            <h1 className="font-display text-2xl font-semibold text-brand-emerald">
              {dbError
                ? "Database unavailable right now"
                : `Order ${rawCode.toUpperCase()} not found`}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {dbError
                ? "Configure DATABASE_URL and run prisma db push && pnpm db:seed to track persisted orders."
                : "Double-check your SV order code and try again."}
            </p>
            <Button asChild variant="gold" className="mt-6 rounded-full">
              <Link href="/#menu">Return to Menu</Link>
            </Button>
          </div>
        ) : (
          <OrderTracker initialOrder={order} paystackMockRef={paystackMockRef} />
        )}
      </main>

      <StorefrontFooter />
      <CartDrawer />
    </div>
  );
}
