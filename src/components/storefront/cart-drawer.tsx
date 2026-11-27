"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { brandConfig } from "@/config/brand";
import { formatCurrency } from "@/lib/utils";
import { useCartStore } from "@/store/cart-store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  SheetContent,
} from "@/components/ui/dialog";

export function CartDrawer() {
  const [mounted, setMounted] = useState(false);

  const isCartOpen = useCartStore((s) => s.isCartOpen);
  const closeCart = useCartStore((s) => s.closeCart);
  const openCheckout = useCartStore((s) => s.openCheckout);
  const items = useCartStore((s) => s.items);
  const currency = useCartStore((s) => s.currency);
  const channelSource = useCartStore((s) => s.channelSource);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const removeItem = useCartStore((s) => s.removeItem);
  const clearCart = useCartStore((s) => s.clearCart);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  const subtotalKobo = items.reduce((sum, item) => {
    const mods = item.selectedModifiers.reduce((m, opt) => m + opt.priceDeltaKobo, 0);
    return sum + (item.basePriceKobo + mods) * item.quantity;
  }, 0);
  const estimatedVatKobo = Math.round(subtotalKobo * brandConfig.currency.vatRate);

  return (
    <Dialog open={isCartOpen} onOpenChange={(open) => !open && closeCart()}>
      <SheetContent className="p-0">
        <div className="flex h-full flex-col">
          <DialogHeader className="border-b border-border px-6 py-5 pr-12">
            <div className="flex items-center justify-between gap-2">
              <DialogTitle className="flex items-center gap-2 text-brand-emerald">
                <ShoppingBag className="h-5 w-5 text-brand-gold" />
                Your Order Bag
              </DialogTitle>
              {channelSource !== "WEB_DIRECT" && items.length > 0 && (
                <Badge variant="gold">
                  {channelSource === "VOICE_AI" ? "Voice Synced" : "Hybrid Bag"}
                </Badge>
              )}
            </div>
            <DialogDescription>
              Final totals and delivery fees are verified server-side at checkout.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto px-6 py-5">
            {items.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-brand-emerald">
                  <ShoppingBag className="h-6 w-6" />
                </div>
                <p className="mt-4 font-display text-lg font-semibold text-brand-emerald">
                  Your Savora bag is empty
                </p>
                <p className="mt-1 max-w-xs text-sm text-muted-foreground">
                  Browse our Nigerian dishes or tell the Savora Concierge what you&apos;d
                  like to eat.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeCart}
                  className="mt-5 rounded-full"
                >
                  Browse Menu
                </Button>
              </div>
            ) : (
              <ul className="space-y-4">
                {items.map((item) => {
                  const unitPrice =
                    item.basePriceKobo +
                    item.selectedModifiers.reduce((s, m) => s + m.priceDeltaKobo, 0);

                  return (
                    <li
                      key={item.cartItemId}
                      className="flex gap-3.5 rounded-2xl border border-border bg-brand-cream/40 p-3.5"
                    >
                      <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-secondary">
                        <Image
                          src={item.imageUrl}
                          alt={item.name}
                          fill
                          unoptimized={!item.imageUrl.includes("unsplash.com")}
                          sizes="64px"
                          className="object-cover"
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold text-brand-emerald">
                            {item.name}
                          </p>
                          <button
                            type="button"
                            onClick={() => removeItem(item.cartItemId)}
                            aria-label={`Remove ${item.name}`}
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        {item.selectedModifiers.length > 0 && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {item.selectedModifiers.map((m) => m.name).join(" · ")}
                          </p>
                        )}
                        {item.specialNote && (
                          <p className="mt-1 text-xs italic text-muted-foreground">
                            Note: {item.specialNote}
                          </p>
                        )}

                        <div className="mt-3 flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                updateQuantity(item.cartItemId, item.quantity - 1)
                              }
                              aria-label="Decrease quantity"
                              className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card hover:bg-secondary"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-6 text-center font-mono text-xs font-bold">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateQuantity(item.cartItemId, item.quantity + 1)
                              }
                              aria-label="Increase quantity"
                              className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card hover:bg-secondary"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>

                          <span className="font-mono text-sm font-bold text-brand-charcoal">
                            {formatCurrency(unitPrice * item.quantity, currency)}
                          </span>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {items.length > 0 && (
            <div className="border-t border-border bg-card px-6 py-5">
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal</span>
                  <span className="font-mono font-semibold text-brand-charcoal">
                    {formatCurrency(subtotalKobo, currency)}
                  </span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Estimated VAT (7.5%)</span>
                  <span className="font-mono">
                    {formatCurrency(estimatedVatKobo, currency)}
                  </span>
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-2">
                <Button
                  type="button"
                  variant="gold"
                  size="lg"
                  onClick={openCheckout}
                  className="savora-btn w-full rounded-full"
                >
                  Proceed to Checkout
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <div className="flex items-center justify-between pt-1">
                  <Link
                    href="/checkout"
                    onClick={closeCart}
                    className="text-xs font-semibold text-brand-emerald hover:underline"
                  >
                    Open full checkout page
                  </Link>
                  <button
                    type="button"
                    onClick={clearCart}
                    className="text-xs text-muted-foreground hover:text-destructive"
                  >
                    Clear bag
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </SheetContent>
    </Dialog>
  );
}
