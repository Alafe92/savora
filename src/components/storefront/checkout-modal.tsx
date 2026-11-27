"use client";

import { useCartStore } from "@/store/cart-store";
import type { StoreDeliveryZone } from "@/types/storefront";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CheckoutFlow } from "@/components/storefront/checkout-flow";

interface CheckoutModalProps {
  deliveryZones: StoreDeliveryZone[];
}

export function CheckoutModal({ deliveryZones }: CheckoutModalProps) {
  const isCheckoutOpen = useCartStore((s) => s.isCheckoutOpen);
  const closeCheckout = useCartStore((s) => s.closeCheckout);

  return (
    <Dialog open={isCheckoutOpen} onOpenChange={(open) => !open && closeCheckout()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="text-2xl text-brand-emerald">
            Complete Your Savora Order
          </DialogTitle>
          <DialogDescription>
            Every item, Lagos delivery fee, and 7.5% VAT is verified server-side.
          </DialogDescription>
        </DialogHeader>
        <CheckoutFlow deliveryZones={deliveryZones} onCompleted={closeCheckout} />
      </DialogContent>
    </Dialog>
  );
}
