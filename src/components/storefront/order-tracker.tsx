"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Flame,
  MapPin,
  PackageCheck,
  Printer,
  RefreshCw,
  Truck,
} from "lucide-react";
import { cn, formatNaira } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface TrackedOrderPayload {
  orderCode: string;
  channel: string;
  fulfillmentType: "DELIVERY" | "PICKUP";
  status: string;
  stageIndex: number;
  customerName: string;
  deliveryZone: {
    id: string;
    zoneName: string;
    estimatedMins: number;
  } | null;
  deliveryAddress: string | null;
  pickupAddress: string | null;
  scheduledFor: string;
  subtotalKobo: number;
  deliveryFeeKobo: number;
  vatKobo: number;
  totalKobo: number;
  displayTotal: string;
  paymentMethod: string;
  paymentStatus: string;
  paystackRef: string | null;
  specialInstructions: string | null;
  items: Array<{
    id: string;
    itemNameSnapshot: string;
    quantity: number;
    unitPriceKobo: number;
    lineTotalKobo: number;
    modifiersJson: unknown;
    specialNote: string | null;
  }>;
  createdAt: string;
  updatedAt: string;
}

interface OrderTrackerProps {
  initialOrder: TrackedOrderPayload;
  paystackMockRef?: string;
}

const STAGES = [
  { label: "Order Received", icon: CheckCircle2 },
  { label: "Kitchen Preparing", icon: Flame },
  { label: "Quality Check & Packing", icon: PackageCheck },
  { label: "Out for Delivery / Ready", icon: Truck },
  { label: "Completed", icon: CheckCircle2 },
];

export function OrderTracker({ initialOrder, paystackMockRef }: OrderTrackerProps) {
  const [order, setOrder] = useState<TrackedOrderPayload>(initialOrder);
  const [liveConnected, setLiveConnected] = useState(false);
  const [verifyingMock, setVerifyingMock] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  useEffect(() => {
    const source = new EventSource(
      `/api/orders/${encodeURIComponent(order.orderCode)}/events`
    );

    source.onopen = () => setLiveConnected(true);
    source.addEventListener("order", (event) => {
      try {
        const parsed = JSON.parse((event as MessageEvent<string>).data) as {
          ok: boolean;
          order?: TrackedOrderPayload;
        };
        if (parsed.ok && parsed.order) {
          setOrder(parsed.order);
        }
      } catch {
        // ignore malformed SSE chunk
      }
    });
    source.onerror = () => {
      setLiveConnected(false);
    };

    return () => {
      source.close();
    };
  }, [order.orderCode]);

  const handleManualRefresh = async () => {
    const res = await fetch(`/api/orders/${encodeURIComponent(order.orderCode)}`);
    if (res.ok) {
      const data = (await res.json()) as {
        ok: boolean;
        order?: TrackedOrderPayload;
      };
      if (data.ok && data.order) {
        setOrder(data.order);
      }
    }
  };

  const handleCompletePayment = async () => {
    setVerifyingMock(true);
    setPaymentError(null);
    try {
      const ref = paystackMockRef ?? order.paystackRef;
      if (ref) {
        const res = await fetch("/api/payments/paystack/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reference: ref }),
        });
        const verifyPayload = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          verified?: boolean;
          error?: string;
        };
        if (res.ok && verifyPayload.ok && verifyPayload.verified) {
          await handleManualRefresh();
          return;
        }
        // If not a 402 "unpaid yet" status, surface the specific error unless we can initialize checkout
        if (res.status !== 402 && res.status !== 404) {
          setPaymentError(
            verifyPayload.error ?? "Unable to verify payment right now."
          );
          return;
        }
      }

      // Initialize Paystack checkout (or fresh mock ref) and proceed
      const initRes = await fetch("/api/payments/paystack/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderCode: order.orderCode }),
      });
      const initData = (await initRes.json().catch(() => ({}))) as {
        ok?: boolean;
        reference?: string;
        authorizationUrl?: string;
        isMockMode?: boolean;
        error?: string;
      };

      if (!initRes.ok || !initData.ok) {
        setPaymentError(
          initData.error ?? "Unable to start payment checkout. Please try again."
        );
        return;
      }

      if (!initData.isMockMode && initData.authorizationUrl) {
        window.location.href = initData.authorizationUrl;
        return;
      }

      if (initData.reference) {
        const mockVerifyRes = await fetch("/api/payments/paystack/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reference: initData.reference }),
        });
        if (mockVerifyRes.ok) {
          await handleManualRefresh();
          return;
        }
      }

      setPaymentError("Payment could not be completed. Please try again.");
    } catch {
      setPaymentError("Network error while verifying payment. Please try again.");
    } finally {
      setVerifyingMock(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header Summary */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-border bg-brand-emerald p-6 text-brand-cream sm:flex-row sm:items-center sm:p-8">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge variant="gold">{order.orderCode}</Badge>
            <Badge variant={order.paymentStatus === "PAID" ? "success" : "secondary"}>
              {order.paymentStatus}
            </Badge>
            <span className="inline-flex items-center gap-1.5 text-xs text-white/75">
              <span
                className={cn(
                  "h-2 w-2 rounded-full",
                  liveConnected ? "bg-emerald-400" : "bg-brand-gold"
                )}
              />
              {liveConnected ? "Live Kitchen Stream" : "Polling Sync"}
            </span>
          </div>
          <h1 className="mt-3 font-display text-3xl font-semibold text-white">
            Status: {order.status.replaceAll("_", " ")}
          </h1>
          <p className="mt-1 text-sm text-white/75">
            {order.fulfillmentType === "DELIVERY"
              ? `Delivering to ${order.deliveryAddress ?? "Lagos"} (${order.deliveryZone?.zoneName ?? "Lagos"}) · Est. ${order.deliveryZone?.estimatedMins ?? 35} mins`
              : `Pickup at ${order.pickupAddress}`}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleManualRefresh()}
            className="rounded-full border-white/25 bg-white/10 text-white hover:bg-white/20"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="rounded-full border-white/25 bg-white/10 text-white hover:bg-white/20"
          >
            <Printer className="h-3.5 w-3.5" />
            Receipt
          </Button>
        </div>
      </div>

      {/* Online Payment Banner (Paystack Checkout or Local Mock Verification) */}
      {(paystackMockRef ||
        order.paymentStatus === "PENDING" ||
        order.paymentMethod === "PAYSTACK_ONLINE" ||
        order.paymentMethod === "STRIPE_ONLINE") &&
        order.paymentStatus !== "PAID" &&
        order.status !== "CANCELLED" && (
          <div className="space-y-2 rounded-2xl border border-brand-gold/40 bg-brand-gold/10 p-5">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <CreditCard className="mt-0.5 h-5 w-5 text-brand-gold" />
                <div>
                  <p className="font-semibold text-brand-emerald">
                    Complete Online Payment ({order.displayTotal})
                  </p>
                  {order.paystackRef && (
                    <p className="text-xs text-muted-foreground">
                      Reference: <span className="font-mono">{order.paystackRef}</span>
                    </p>
                  )}
                </div>
              </div>
              <Button
                type="button"
                variant="gold"
                disabled={verifyingMock}
                onClick={() => void handleCompletePayment()}
                className="rounded-full"
              >
                {verifyingMock ? "Processing..." : "Verify / Complete Payment"}
              </Button>
            </div>
            {paymentError && (
              <p className="text-xs font-medium text-destructive">{paymentError}</p>
            )}
          </div>
        )}

      {/* 5-Stage Progress Stepper */}
      {order.status === "CANCELLED" ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/10 p-6 text-destructive">
          This order has been cancelled. Contact Savora support if you need assistance.
        </div>
      ) : (
        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8">
          <div className="grid gap-4 sm:grid-cols-5">
            {STAGES.map((stage, idx) => {
              const Icon = stage.icon;
              const isDone = order.stageIndex >= idx;
              const isCurrent = order.stageIndex === idx;
              return (
                <div
                  key={stage.label}
                  className={cn(
                    "flex flex-col items-start gap-2 rounded-2xl border p-4 transition-colors",
                    isCurrent
                      ? "border-brand-gold bg-brand-gold/10"
                      : isDone
                        ? "border-brand-success/30 bg-brand-success/5"
                        : "border-border bg-secondary/30 opacity-60"
                  )}
                >
                  <div
                    className={cn(
                      "flex h-9 w-9 items-center justify-center rounded-full",
                      isCurrent
                        ? "bg-brand-gold text-white"
                        : isDone
                          ? "bg-brand-success text-white"
                          : "bg-secondary text-muted-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <p className="text-xs font-semibold text-brand-emerald">
                    {idx + 1}. {stage.label}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Itemized Receipt & Fulfillment Details */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-3xl border border-border bg-card p-6 lg:col-span-7">
          <h2 className="font-display text-xl font-semibold text-brand-emerald">
            Items Prepared
          </h2>
          <ul className="mt-4 divide-y divide-border">
            {order.items.map((item) => {
              const modifiers = Array.isArray(item.modifiersJson)
                ? (item.modifiersJson as Array<{ name?: string }>)
                : [];
              return (
                <li key={item.id} className="flex items-start justify-between gap-4 py-3.5">
                  <div>
                    <p className="font-semibold text-brand-charcoal">
                      {item.quantity}x {item.itemNameSnapshot}
                    </p>
                    {modifiers.length > 0 && (
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {modifiers.map((m) => m.name).filter(Boolean).join(" · ")}
                      </p>
                    )}
                    {item.specialNote && (
                      <p className="mt-0.5 text-xs italic text-muted-foreground">
                        Note: {item.specialNote}
                      </p>
                    )}
                  </div>
                  <span className="font-mono text-sm font-semibold">
                    {formatNaira(item.lineTotalKobo)}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="space-y-4 rounded-3xl border border-border bg-card p-6 lg:col-span-5">
          <h2 className="font-display text-xl font-semibold text-brand-emerald">
            Summary &amp; Logistics
          </h2>
          <div className="space-y-2 text-sm">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Clock className="h-4 w-4 text-brand-gold" />
              <span>Scheduled: {order.scheduledFor}</span>
            </div>
            <div className="flex items-start gap-2 text-muted-foreground">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" />
              <span>
                {order.fulfillmentType === "DELIVERY"
                  ? `${order.deliveryAddress ?? ""} (${order.deliveryZone?.zoneName ?? "Lagos"})`
                  : order.pickupAddress}
              </span>
            </div>
          </div>

          <div className="space-y-2 border-t border-border pt-4 text-sm">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span className="font-mono">{formatNaira(order.subtotalKobo)}</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Delivery Fee</span>
              <span className="font-mono">{formatNaira(order.deliveryFeeKobo)}</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>VAT (7.5%)</span>
              <span className="font-mono">{formatNaira(order.vatKobo)}</span>
            </div>
            <div className="flex justify-between border-t border-border pt-2 font-bold text-brand-emerald">
              <span>Total</span>
              <span className="font-mono">{formatNaira(order.totalKobo)}</span>
            </div>
          </div>

          <Button asChild variant="outline" className="w-full rounded-full">
            <Link href="/#menu">Order Another Meal</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
