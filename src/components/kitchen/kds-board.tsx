"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import {
  ArrowRight,
  Bell,
  BellOff,
  ChefHat,
  Clock,
  Globe,
  LogOut,
  Mic,
  RefreshCw,
  Volume2,
} from "lucide-react";
import { cn, formatNaira } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface KitchenTicket {
  id: string;
  orderCode: string;
  channel: "VOICE_AI" | "WEB_DIRECT" | "HYBRID";
  fulfillmentType: "DELIVERY" | "PICKUP";
  status: string;
  customerName: string;
  customerPhone: string;
  scheduledFor: string;
  totalKobo: number;
  specialInstructions: string | null;
  deliveryZone: {
    zoneName: string;
    estimatedMins: number;
  } | null;
  items: Array<{
    id: string;
    itemNameSnapshot: string;
    quantity: number;
    modifiersJson: unknown;
    specialNote: string | null;
  }>;
  createdAt: string;
  updatedAt: string;
}

interface KdsBoardProps {
  initialOrders: KitchenTicket[];
  userRole: string;
  userName: string;
}

function playKitchenChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    [587.33, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + i * 0.12);
      gain.gain.setValueAtTime(0.001, now + i * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.18, now + i * 0.12 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.12);
      osc.stop(now + i * 0.12 + 0.48);
    });
  } catch {
    // ignore autoplay restriction until user interaction
  }
}

function formatElapsed(createdAtIso: string, nowMs: number): {
  label: string;
  mins: number;
} {
  const diffSecs = Math.max(
    0,
    Math.floor((nowMs - new Date(createdAtIso).getTime()) / 1000)
  );
  const mins = Math.floor(diffSecs / 60);
  const secs = diffSecs % 60;
  return {
    mins,
    label: `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`,
  };
}

export function KdsBoard({ initialOrders, userRole, userName }: KdsBoardProps) {
  const [orders, setOrders] = useState<KitchenTicket[]>(initialOrders);
  const [chimeEnabled, setChimeEnabled] = useState(true);
  const [streamConnected, setStreamConnected] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const knownOrderIdsRef = useRef<Set<string>>(
    new Set(initialOrders.map((o) => o.id))
  );

  // Ticking timer every second
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const applyIncomingOrders = useCallback(
    (incoming: KitchenTicket[]) => {
      const hasNewTicket = incoming.some(
        (o) => !knownOrderIdsRef.current.has(o.id)
      );
      knownOrderIdsRef.current = new Set(incoming.map((o) => o.id));
      setOrders(incoming);
      if (hasNewTicket && chimeEnabled) {
        playKitchenChime();
      }
    },
    [chimeEnabled]
  );

  // Live SSE feed for KDS
  useEffect(() => {
    const source = new EventSource("/api/kitchen/orders/events");
    source.onopen = () => setStreamConnected(true);
    source.addEventListener("tickets", (event) => {
      try {
        const parsed = JSON.parse((event as MessageEvent<string>).data) as {
          ok: boolean;
          orders?: KitchenTicket[];
        };
        if (parsed.ok && parsed.orders) {
          applyIncomingOrders(parsed.orders);
        }
      } catch {
        // ignore parse error
      }
    });
    source.onerror = () => setStreamConnected(false);
    return () => source.close();
  }, [applyIncomingOrders]);

  const handleRefresh = async () => {
    const res = await fetch("/api/kitchen/orders");
    if (res.ok) {
      const data = (await res.json()) as {
        ok: boolean;
        orders?: KitchenTicket[];
      };
      if (data.ok && data.orders) {
        applyIncomingOrders(data.orders);
      }
    }
  };

  const advanceStatus = async (orderId: string, nextStatus: string) => {
    setUpdatingId(orderId);
    try {
      const res = await fetch("/api/kitchen/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, status: nextStatus }),
      });
      if (res.ok) {
        await handleRefresh();
      }
    } finally {
      setUpdatingId(null);
    }
  };

  const columns: Array<{
    key: string;
    title: string;
    accent: string;
    tickets: KitchenTicket[];
  }> = [
    {
      key: "NEW",
      title: "New Incoming",
      accent: "border-brand-gold/50 text-brand-gold",
      tickets: orders.filter(
        (o) => o.status === "PENDING" || o.status === "CONFIRMED"
      ),
    },
    {
      key: "PREPARING",
      title: "On Fire / Preparing",
      accent: "border-sky-400/50 text-sky-300",
      tickets: orders.filter((o) => o.status === "PREPARING"),
    },
    {
      key: "READY",
      title: "Ready & Out for Dispatch",
      accent: "border-emerald-400/50 text-emerald-300",
      tickets: orders.filter(
        (o) => o.status === "READY" || o.status === "OUT_FOR_DELIVERY"
      ),
    },
  ];

  return (
    <div className="min-h-screen bg-[#07120F] text-stone-100">
      {/* Top KDS Bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0B1C17]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-gold text-white">
              <ChefHat className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-display text-xl font-semibold text-white">
                Savora Kitchen Display
              </h1>
              <p className="flex items-center gap-2 text-xs text-stone-400">
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    streamConnected ? "bg-emerald-400" : "bg-brand-gold"
                  )}
                />
                {streamConnected ? "Live SSE Connected" : "Syncing"} ·{" "}
                {orders.length} active ticket(s) · Signed in as {userName}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setChimeEnabled((c) => !c)}
              className="rounded-full border-white/15 bg-white/5 text-white hover:bg-white/10"
            >
              {chimeEnabled ? (
                <>
                  <Bell className="h-3.5 w-3.5 text-brand-gold" />
                  Chime On
                </>
              ) : (
                <>
                  <BellOff className="h-3.5 w-3.5 text-stone-400" />
                  Muted
                </>
              )}
            </Button>

            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={playKitchenChime}
              className="rounded-full border-white/15 bg-white/5 text-white hover:bg-white/10"
            >
              <Volume2 className="h-3.5 w-3.5" />
              Test Chime
            </Button>

            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void handleRefresh()}
              className="rounded-full border-white/15 bg-white/5 text-white hover:bg-white/10"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>

            {userRole === "ADMIN" && (
              <Button
                asChild
                size="sm"
                variant="gold"
                className="rounded-full"
              >
                <Link href="/admin">Admin Dashboard</Link>
              </Button>
            )}

            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={async () => {
                await signOut({ redirect: false });
                window.location.assign("/");
              }}
              className="rounded-full border-white/15 bg-white/5 text-white hover:bg-white/10"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </Button>
          </div>
        </div>
      </header>

      {/* 3-Column Ticket Board */}
      <main className="mx-auto grid max-w-[1600px] gap-6 p-5 lg:grid-cols-3">
        {columns.map((col) => (
          <section
            key={col.key}
            className="flex flex-col rounded-3xl border border-white/10 bg-[#0D1E19] p-4"
          >
            <div
              className={cn(
                "mb-4 flex items-center justify-between border-b pb-3",
                col.accent
              )}
            >
              <h2 className="font-display text-lg font-semibold text-white">
                {col.title}
              </h2>
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                {col.tickets.length}
              </span>
            </div>

            <div className="space-y-4">
              {col.tickets.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-xs text-stone-400">
                  No tickets in {col.title.toLowerCase()}.
                </div>
              ) : (
                col.tickets.map((ticket) => {
                  const elapsed = formatElapsed(ticket.createdAt, nowMs);
                  const isUrgent = elapsed.mins >= 25;
                  const isWarn = elapsed.mins >= 15 && elapsed.mins < 25;

                  return (
                    <article
                      key={ticket.id}
                      className={cn(
                        "rounded-2xl border bg-[#122721] p-4 shadow-md",
                        isUrgent
                          ? "border-red-500/70"
                          : isWarn
                            ? "border-amber-400/70"
                            : "border-white/10"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-lg font-bold text-white">
                              {ticket.orderCode}
                            </span>
                            <Badge
                              variant={
                                ticket.channel === "VOICE_AI" ? "gold" : "secondary"
                              }
                            >
                              {ticket.channel === "VOICE_AI" ? (
                                <>
                                  <Mic className="h-3 w-3" />
                                  Voice AI
                                </>
                              ) : (
                                <>
                                  <Globe className="h-3 w-3" />
                                  Web
                                </>
                              )}
                            </Badge>
                          </div>
                          <p className="mt-1 text-xs text-stone-300">
                            {ticket.customerName} ·{" "}
                            {ticket.fulfillmentType === "DELIVERY"
                              ? `Delivery (${ticket.deliveryZone?.zoneName ?? "Lagos"})`
                              : "Lekki Pickup"}{" "}
                            · {ticket.scheduledFor}
                          </p>
                        </div>

                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-xs font-bold",
                            isUrgent
                              ? "bg-red-500/20 text-red-300"
                              : isWarn
                                ? "bg-amber-500/20 text-amber-300"
                                : "bg-white/10 text-stone-200"
                          )}
                        >
                          <Clock className="h-3 w-3" />
                          {elapsed.label}
                        </span>
                      </div>

                      <ul className="mt-3 space-y-2 border-y border-white/10 py-3 text-sm">
                        {ticket.items.map((item) => {
                          const mods = Array.isArray(item.modifiersJson)
                            ? (item.modifiersJson as Array<{ name?: string }>)
                            : [];
                          return (
                            <li key={item.id}>
                              <p className="font-semibold text-white">
                                {item.quantity}x {item.itemNameSnapshot}
                              </p>
                              {mods.length > 0 && (
                                <p className="text-xs text-stone-300">
                                  + {mods.map((m) => m.name).filter(Boolean).join(", ")}
                                </p>
                              )}
                              {item.specialNote && (
                                <p className="mt-0.5 rounded bg-brand-gold/20 px-2 py-0.5 text-xs text-amber-200">
                                  Note: {item.specialNote}
                                </p>
                              )}
                            </li>
                          );
                        })}
                      </ul>

                      {ticket.specialInstructions && (
                        <p className="mt-2.5 text-xs text-amber-200">
                          Order Note: {ticket.specialInstructions}
                        </p>
                      )}

                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span className="font-mono text-xs text-stone-300">
                          {formatNaira(ticket.totalKobo)}
                        </span>

                        <div className="flex gap-2">
                          {(ticket.status === "PENDING" ||
                            ticket.status === "CONFIRMED") && (
                            <Button
                              type="button"
                              size="sm"
                              variant="gold"
                              disabled={updatingId === ticket.id}
                              onClick={() =>
                                void advanceStatus(ticket.id, "PREPARING")
                              }
                              className="rounded-full"
                            >
                              Start Preparing
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Button>
                          )}

                          {ticket.status === "PREPARING" && (
                            <Button
                              type="button"
                              size="sm"
                              variant="gold"
                              disabled={updatingId === ticket.id}
                              onClick={() => void advanceStatus(ticket.id, "READY")}
                              className="rounded-full"
                            >
                              Mark Ready
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Button>
                          )}

                          {ticket.status === "READY" &&
                            ticket.fulfillmentType === "DELIVERY" && (
                              <Button
                                type="button"
                                size="sm"
                                variant="gold"
                                disabled={updatingId === ticket.id}
                                onClick={() =>
                                  void advanceStatus(ticket.id, "OUT_FOR_DELIVERY")
                                }
                                className="rounded-full"
                              >
                                Dispatch Rider
                                <ArrowRight className="h-3.5 w-3.5" />
                              </Button>
                            )}

                          {(ticket.status === "OUT_FOR_DELIVERY" ||
                            (ticket.status === "READY" &&
                              ticket.fulfillmentType === "PICKUP")) && (
                            <Button
                              type="button"
                              size="sm"
                              variant="default"
                              disabled={updatingId === ticket.id}
                              onClick={() =>
                                void advanceStatus(ticket.id, "COMPLETED")
                              }
                              className="rounded-full bg-brand-success text-white hover:bg-brand-success/90"
                            >
                              Complete Order
                            </Button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </section>
        ))}
      </main>
    </div>
  );
}
