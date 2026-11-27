import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { loadStorefrontBootstrapData } from "@/lib/data/storefront-data";
import { CartDrawer } from "@/components/storefront/cart-drawer";
import { CheckoutFlow } from "@/components/storefront/checkout-flow";
import { StorefrontFooter } from "@/components/storefront/footer";
import { StorefrontNavbar } from "@/components/storefront/navbar";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const { deliveryZones } = await loadStorefrontBootstrapData();

  return (
    <div className="flex min-h-screen flex-col bg-brand-cream text-brand-charcoal">
      <StorefrontNavbar />

      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <Link
          href="/#menu"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-emerald hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Menu
        </Link>

        <div className="mt-4 mb-8">
          <h1 className="font-display text-3xl font-semibold text-brand-emerald sm:text-4xl">
            Checkout
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Server-verified Naira pricing, 10 Lagos delivery zones, and instant order tracking.
          </p>
        </div>

        <div className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8">
          <CheckoutFlow deliveryZones={deliveryZones} />
        </div>
      </main>

      <StorefrontFooter />
      <CartDrawer />
    </div>
  );
}
