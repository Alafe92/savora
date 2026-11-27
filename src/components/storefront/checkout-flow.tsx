"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  MapPin,
  Printer,
  ShieldCheck,
  Store,
  Tag,
  Truck,
} from "lucide-react";
import { brandConfig } from "@/config/brand";
import { cn, formatCurrency, formatNaira } from "@/lib/utils";
import { useCartStore } from "@/store/cart-store";
import type { ServerOrderQuote, StoreDeliveryZone } from "@/types/storefront";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface CheckoutFlowProps {
  deliveryZones: StoreDeliveryZone[];
  onCompleted?: () => void;
}

interface PlacedOrderResult {
  orderCode: string;
  fulfillmentType: "DELIVERY" | "PICKUP";
  totalKobo: number;
  subtotalKobo: number;
  deliveryFeeKobo: number;
  vatKobo: number;
  discountKobo: number;
  paymentMethod: string;
  paymentUrl: string | null;
  isPaymentMock: boolean;
  trackingPath: string;
}

const PICKUP_SLOTS = [
  "ASAP (20–30 mins)",
  "In 45 minutes",
  "In 1 hour",
  "1:30 PM WAT",
  "5:30 PM WAT",
  "7:30 PM WAT",
];

export function CheckoutFlow({ deliveryZones, onCompleted }: CheckoutFlowProps) {
  const router = useRouter();
  const items = useCartStore((s) => s.items);
  const currency = useCartStore((s) => s.currency);
  const channelSource = useCartStore((s) => s.channelSource);
  const clearCart = useCartStore((s) => s.clearCart);
  const lastVoiceOrderCode = useCartStore((s) => s.lastVoiceOrderCode);
  const setLastVoiceOrderCode = useCartStore((s) => s.setLastVoiceOrderCode);

  const [fulfillmentType, setFulfillmentType] = useState<"DELIVERY" | "PICKUP">(
    "DELIVERY"
  );
  const [deliveryZoneId, setDeliveryZoneId] = useState<string>(
    deliveryZones[0]?.id ?? ""
  );
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [scheduledFor, setScheduledFor] = useState("ASAP (20–30 mins)");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [specialInstructions, setSpecialInstructions] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<
    "PAYSTACK_ONLINE" | "STRIPE_ONLINE" | "PAY_ON_DELIVERY" | "PAY_AT_PICKUP"
  >("PAYSTACK_ONLINE");

  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<string | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);

  const [serverQuote, setServerQuote] = useState<ServerOrderQuote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [placedOrder, setPlacedOrder] = useState<PlacedOrderResult | null>(null);

  useEffect(() => {
    if (!deliveryZoneId && deliveryZones.length > 0) {
      setDeliveryZoneId(deliveryZones[0].id);
    }
  }, [deliveryZones, deliveryZoneId]);

  // Switch valid cash method when toggling fulfillment
  useEffect(() => {
    if (fulfillmentType === "PICKUP" && paymentMethod === "PAY_ON_DELIVERY") {
      setPaymentMethod("PAY_AT_PICKUP");
    } else if (
      fulfillmentType === "DELIVERY" &&
      paymentMethod === "PAY_AT_PICKUP"
    ) {
      setPaymentMethod("PAY_ON_DELIVERY");
    }
  }, [fulfillmentType, paymentMethod]);

  // Fetch authoritative server quote whenever cart/zone/promo changes
  useEffect(() => {
    if (items.length === 0) {
      setServerQuote(null);
      return;
    }

    const controller = new AbortController();
    const fetchQuote = async () => {
      setQuoteLoading(true);
      try {
        const res = await fetch("/api/orders/quote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            fulfillmentType,
            deliveryZoneId: fulfillmentType === "DELIVERY" ? deliveryZoneId : null,
            promoCode: appliedPromo,
            items: items.map((item) => ({
              menuItemId: item.menuItemId,
              quantity: item.quantity,
              selectedModifierIds: item.selectedModifiers.map((m) => m.id),
              specialNote: item.specialNote,
            })),
          }),
        });
        const data = (await res.json()) as {
          ok: boolean;
          error?: string;
          subtotalKobo?: number;
          discountKobo?: number;
          appliedPromoCode?: string | null;
          deliveryFeeKobo?: number;
          vatKobo?: number;
          totalKobo?: number;
        };
        if (res.ok && data.ok && data.totalKobo !== undefined) {
          setServerQuote({
            subtotalKobo: data.subtotalKobo ?? 0,
            discountKobo: data.discountKobo ?? 0,
            appliedPromoCode: data.appliedPromoCode ?? null,
            deliveryFeeKobo: data.deliveryFeeKobo ?? 0,
            vatKobo: data.vatKobo ?? 0,
            totalKobo: data.totalKobo,
          });
          setPromoError(null);
        } else if (appliedPromo && data.error) {
          setPromoError(data.error);
          setAppliedPromo(null);
        }
      } catch {
        // Fallback preview calculation while offline/before DB seed
      } finally {
        setQuoteLoading(false);
      }
    };

    void fetchQuote();
    return () => controller.abort();
  }, [items, fulfillmentType, deliveryZoneId, appliedPromo]);

  const localSubtotalKobo = items.reduce((sum, item) => {
    const modDelta = item.selectedModifiers.reduce((s, m) => s + m.priceDeltaKobo, 0);
    return sum + (item.basePriceKobo + modDelta) * item.quantity;
  }, 0);
  const selectedZone = deliveryZones.find((z) => z.id === deliveryZoneId) ?? null;
  const fallbackDeliveryFee =
    fulfillmentType === "DELIVERY" ? selectedZone?.deliveryFeeKobo ?? 0 : 0;
  const fallbackVat = Math.round(localSubtotalKobo * brandConfig.currency.vatRate);

  const displaySubtotal = serverQuote?.subtotalKobo ?? localSubtotalKobo;
  const displayDiscount = serverQuote?.discountKobo ?? 0;
  const displayDelivery = serverQuote?.deliveryFeeKobo ?? fallbackDeliveryFee;
  const displayVat = serverQuote?.vatKobo ?? fallbackVat;
  const displayTotal =
    serverQuote?.totalKobo ?? localSubtotalKobo + fallbackDeliveryFee + fallbackVat;

  const handleApplyPromo = () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setAppliedPromo(null);
      setPromoError(null);
      return;
    }
    setPromoError(null);
    setAppliedPromo(code);
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;

    setSubmitting(true);
    setSubmitError(null);

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: channelSource,
          fulfillmentType,
          customerName,
          customerPhone,
          customerEmail,
          deliveryZoneId: fulfillmentType === "DELIVERY" ? deliveryZoneId : null,
          deliveryAddress: fulfillmentType === "DELIVERY" ? deliveryAddress : null,
          scheduledFor,
          paymentMethod,
          specialInstructions: specialInstructions || null,
          promoCode: appliedPromo,
          items: items.map((item) => ({
            menuItemId: item.menuItemId,
            quantity: item.quantity,
            selectedModifierIds: item.selectedModifiers.map((m) => m.id),
            specialNote: item.specialNote,
          })),
        }),
      });

      const data = (await res.json()) as PlacedOrderResult & {
        ok: boolean;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setSubmitError(data.error ?? "Could not place order. Please review your details.");
        return;
      }

      clearCart();
      setLastVoiceOrderCode(null);
      setPlacedOrder(data);
    } catch {
      setSubmitError("Network error submitting your order. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (placedOrder) {
    return (
      <div className="space-y-6 py-2">
        <div className="rounded-2xl border border-brand-success/30 bg-brand-success/5 p-6">
          <div className="flex items-center gap-2.5 text-brand-success">
            <CheckCircle2 className="h-6 w-6" />
            <h3 className="font-display text-2xl font-semibold">
              Order Placed · {placedOrder.orderCode}
            </h3>
          </div>
          <p className="mt-2 text-sm text-brand-charcoal">
            Your order has been sent to the Savora kitchen in Lekki Phase 1. Total:{" "}
            <strong className="font-mono">{formatNaira(placedOrder.totalKobo)}</strong>.
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-secondary/40 p-5 text-sm space-y-2">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Fulfillment</span>
            <span className="font-semibold">{placedOrder.fulfillmentType}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Subtotal</span>
            <span className="font-mono">{formatNaira(placedOrder.subtotalKobo)}</span>
          </div>
          {placedOrder.discountKobo > 0 && (
            <div className="flex justify-between text-brand-success">
              <span>Promo Discount</span>
              <span className="font-mono">-{formatNaira(placedOrder.discountKobo)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-muted-foreground">Delivery Fee</span>
            <span className="font-mono">{formatNaira(placedOrder.deliveryFeeKobo)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">VAT (7.5%)</span>
            <span className="font-mono">{formatNaira(placedOrder.vatKobo)}</span>
          </div>
          <div className="flex justify-between border-t border-border pt-2 font-bold">
            <span>Total Paid / Due</span>
            <span className="font-mono text-brand-emerald">
              {formatNaira(placedOrder.totalKobo)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          {placedOrder.paymentUrl && (
            <Button
              type="button"
              variant="gold"
              size="lg"
              onClick={() => {
                onCompleted?.();
                window.location.href = placedOrder.paymentUrl!;
              }}
              className="savora-btn rounded-full"
            >
              {placedOrder.isPaymentMock
                ? "Complete Payment (Local Simulator)"
                : "Pay Now via Checkout"}
              <ExternalLink className="h-4 w-4" />
            </Button>
          )}
          <Button
            type="button"
            variant={placedOrder.paymentUrl ? "outline" : "gold"}
            size="lg"
            onClick={() => {
              onCompleted?.();
              router.push(placedOrder.trackingPath);
            }}
            className="savora-btn rounded-full"
          >
            Track Live Order
          </Button>
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={() => window.print()}
            className="rounded-full"
          >
            <Printer className="h-4 w-4" />
            Print Receipt
          </Button>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="py-10 text-center space-y-4">
        {lastVoiceOrderCode ? (
          <div className="space-y-3">
            <Badge variant="gold">Voice Order Confirmed</Badge>
            <p className="font-display text-2xl font-semibold text-brand-emerald">
              Order {lastVoiceOrderCode} is in the kitchen
            </p>
            <Button asChild variant="gold" className="rounded-full">
              <Link href={`/track/${lastVoiceOrderCode}`}>
                Track {lastVoiceOrderCode} Live
              </Link>
            </Button>
          </div>
        ) : (
          <>
            <p className="font-display text-xl font-semibold text-brand-emerald">
              Your bag is empty
            </p>
            <p className="text-sm text-muted-foreground">
              Add dishes from Savora&apos;s menu before checking out.
            </p>
            <Button asChild variant="outline" className="rounded-full" onClick={onCompleted}>
              <Link href="/#menu">Return to Menu</Link>
            </Button>
          </>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmitOrder} className="grid gap-8 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-7">
        {/* Fulfillment Switch */}
        <div className="space-y-2">
          <Label>Fulfillment Option</Label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setFulfillmentType("DELIVERY")}
              className={cn(
                "flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors",
                fulfillmentType === "DELIVERY"
                  ? "border-brand-emerald bg-brand-emerald/5 text-brand-emerald"
                  : "border-border bg-card hover:bg-secondary/60"
              )}
            >
              <Truck className="h-5 w-5 shrink-0 text-brand-gold" />
              <div>
                <p className="text-sm font-semibold">Lagos Delivery</p>
                <p className="text-xs text-muted-foreground">Dispatch rider</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setFulfillmentType("PICKUP")}
              className={cn(
                "flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors",
                fulfillmentType === "PICKUP"
                  ? "border-brand-emerald bg-brand-emerald/5 text-brand-emerald"
                  : "border-border bg-card hover:bg-secondary/60"
              )}
            >
              <Store className="h-5 w-5 shrink-0 text-brand-gold" />
              <div>
                <p className="text-sm font-semibold">Lekki Pickup</p>
                <p className="text-xs text-muted-foreground">Zero delivery fee</p>
              </div>
            </button>
          </div>
        </div>

        {/* Zone & Address OR Pickup Address */}
        {fulfillmentType === "DELIVERY" ? (
          <div className="space-y-4 rounded-2xl border border-border bg-secondary/30 p-4">
            <div className="space-y-1.5">
              <Label htmlFor="checkout-zone">Lagos Delivery Zone</Label>
              <select
                id="checkout-zone"
                value={deliveryZoneId}
                onChange={(e) => setDeliveryZoneId(e.target.value)}
                required
                className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {deliveryZones.map((zone) => (
                  <option key={zone.id} value={zone.id}>
                    {zone.zoneName} — {formatNaira(zone.deliveryFeeKobo)} (~
                    {zone.estimatedMins} mins)
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="checkout-address">Street Address &amp; Landmark</Label>
              <Input
                id="checkout-address"
                required
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="e.g., 24A Freedom Way, near Admiralty Circle, Lekki Phase 1"
              />
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-3 rounded-2xl border border-border bg-secondary/40 p-4 text-sm">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" />
            <div>
              <p className="font-semibold text-brand-emerald">
                Pickup at {brandConfig.flagshipAddress}
              </p>
              <p className="text-xs text-muted-foreground">
                Show your SV order code at the express pickup counter.
              </p>
            </div>
          </div>
        )}

        {/* Contact Details & Time */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="checkout-name">Full Name</Label>
            <Input
              id="checkout-name"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Tunde Bakare"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="checkout-phone">Phone / WhatsApp Number</Label>
            <Input
              id="checkout-phone"
              required
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="+234 803 441 9920"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="checkout-email">Email (For Receipt)</Label>
            <Input
              id="checkout-email"
              type="email"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              placeholder="tunde@example.ng"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="checkout-slot">Preferred Time (WAT)</Label>
            <select
              id="checkout-slot"
              value={scheduledFor}
              onChange={(e) => setScheduledFor(e.target.value)}
              className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {PICKUP_SLOTS.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="checkout-notes">Rider / Kitchen Instructions (Optional)</Label>
          <Input
            id="checkout-notes"
            value={specialInstructions}
            onChange={(e) => setSpecialInstructions(e.target.value)}
            placeholder="Gate code, call on arrival, or packaging request"
          />
        </div>

        {/* Payment Method */}
        <div className="space-y-2">
          <Label>Payment Method</Label>
          <div className="grid gap-2.5 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => setPaymentMethod("PAYSTACK_ONLINE")}
              className={cn(
                "rounded-xl border p-3 text-left text-xs transition-colors",
                paymentMethod === "PAYSTACK_ONLINE"
                  ? "border-brand-emerald bg-brand-emerald/5 font-semibold text-brand-emerald"
                  : "border-border bg-card hover:bg-secondary/50"
              )}
            >
              <CreditCard className="mb-1.5 h-4 w-4 text-brand-gold" />
              Paystack (NGN Card / Bank / USSD)
            </button>

            <button
              type="button"
              onClick={() => setPaymentMethod("STRIPE_ONLINE")}
              className={cn(
                "rounded-xl border p-3 text-left text-xs transition-colors",
                paymentMethod === "STRIPE_ONLINE"
                  ? "border-brand-emerald bg-brand-emerald/5 font-semibold text-brand-emerald"
                  : "border-border bg-card hover:bg-secondary/50"
              )}
            >
              <CreditCard className="mb-1.5 h-4 w-4 text-brand-gold" />
              Stripe International (USD)
            </button>

            <button
              type="button"
              onClick={() =>
                setPaymentMethod(
                  fulfillmentType === "DELIVERY"
                    ? "PAY_ON_DELIVERY"
                    : "PAY_AT_PICKUP"
                )
              }
              className={cn(
                "rounded-xl border p-3 text-left text-xs transition-colors",
                paymentMethod === "PAY_ON_DELIVERY" ||
                  paymentMethod === "PAY_AT_PICKUP"
                  ? "border-brand-emerald bg-brand-emerald/5 font-semibold text-brand-emerald"
                  : "border-border bg-card hover:bg-secondary/50"
              )}
            >
              <Truck className="mb-1.5 h-4 w-4 text-brand-gold" />
              {fulfillmentType === "DELIVERY"
                ? "Pay on Delivery (POS / Transfer)"
                : "Pay at Pickup Counter"}
            </button>
          </div>
        </div>
      </div>

      {/* Right Summary */}
      <div className="flex flex-col justify-between rounded-2xl border border-border bg-brand-cream/60 p-5 lg:col-span-5">
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h4 className="font-display text-lg font-semibold text-brand-emerald">
              Order Summary
            </h4>
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-success">
              <ShieldCheck className="h-3.5 w-3.5" />
              Server Verified
            </span>
          </div>

          <ul className="max-h-48 space-y-2.5 overflow-y-auto text-xs">
            {items.map((item) => {
              const unit =
                item.basePriceKobo +
                item.selectedModifiers.reduce((s, m) => s + m.priceDeltaKobo, 0);
              return (
                <li key={item.cartItemId} className="flex justify-between gap-3">
                  <div>
                    <p className="font-semibold text-brand-charcoal">
                      {item.quantity}x {item.name}
                    </p>
                    {item.selectedModifiers.length > 0 && (
                      <p className="text-muted-foreground">
                        {item.selectedModifiers.map((m) => m.name).join(", ")}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 font-mono font-semibold">
                    {formatCurrency(unit * item.quantity, currency)}
                  </span>
                </li>
              );
            })}
          </ul>

          {/* Promo Code */}
          <div className="border-t border-border pt-3">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  placeholder="Promo code (try SAVORA10)"
                  className="h-9 pl-8 text-xs"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleApplyPromo}
                className="h-9 rounded-lg"
              >
                Apply
              </Button>
            </div>
            {promoError && (
              <p className="mt-1.5 text-xs text-destructive">{promoError}</p>
            )}
            {serverQuote?.appliedPromoCode && (
              <p className="mt-1.5 text-xs font-medium text-brand-success">
                Applied {serverQuote.appliedPromoCode}
              </p>
            )}
          </div>

          {/* Totals */}
          <div className="space-y-2 border-t border-border pt-3 text-sm">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span className="font-mono">
                {formatCurrency(displaySubtotal, currency)}
              </span>
            </div>
            {displayDiscount > 0 && (
              <div className="flex justify-between text-brand-success">
                <span>Promo Discount</span>
                <span className="font-mono">
                  -{formatCurrency(displayDiscount, currency)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-muted-foreground">
              <span>Delivery Fee</span>
              <span className="font-mono">
                {fulfillmentType === "PICKUP"
                  ? "Free"
                  : formatCurrency(displayDelivery, currency)}
              </span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>VAT (7.5%)</span>
              <span className="font-mono">
                {formatCurrency(displayVat, currency)}
              </span>
            </div>
            <div className="flex justify-between border-t border-border pt-2 text-base font-bold text-brand-emerald">
              <span>Total {quoteLoading ? "..." : ""}</span>
              <span className="font-mono">
                {formatCurrency(displayTotal, currency)}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-5 space-y-3">
          {submitError && (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
              {submitError}
            </p>
          )}
          <Button
            type="submit"
            variant="gold"
            size="lg"
            disabled={submitting}
            className="savora-btn w-full rounded-full"
          >
            {submitting
              ? "Confirming with Kitchen..."
              : `Place Order · ${formatNaira(displayTotal)}`}
          </Button>
        </div>
      </div>
    </form>
  );
}
