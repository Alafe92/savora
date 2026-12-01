"use client";

import { useState } from "react";
import Image from "next/image";
import { CalendarCheck, CheckCircle2, Clock, ExternalLink, MapPin, Users } from "lucide-react";
import { brandConfig } from "@/config/brand";
import { MotionReveal } from "@/components/ui/motion-reveal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface ConfirmedReservation {
  reservationCode: string;
  customerName: string;
  partySize: number;
  dateTime: string;
  seatingPreference: string;
  location: string;
}

export function StoryAndVisitSection() {
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [partySize, setPartySize] = useState(2);
  const [dateValue, setDateValue] = useState(() => {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    return tomorrow.toISOString().slice(0, 10);
  });
  const [timeValue, setTimeValue] = useState("19:30");
  const [seatingPreference, setSeatingPreference] = useState("NO_PREFERENCE");
  const [specialOccasion, setSpecialOccasion] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<ConfirmedReservation | null>(null);

  const handleBookTable = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const isoWithLagosOffset = `${dateValue}T${timeValue}:00+01:00`;
      const res = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          customerPhone,
          customerEmail,
          partySize,
          dateTime: isoWithLagosOffset,
          seatingPreference,
          specialOccasion: specialOccasion || undefined,
          bookedVia: "WEB",
        }),
      });

      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        reservation?: ConfirmedReservation;
      };

      if (!res.ok || !data.ok || !data.reservation) {
        setError(data.error ?? "Unable to complete your table reservation.");
        return;
      }

      setConfirmed(data.reservation);
    } catch {
      setError("Network error while booking table. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {/* 03 · Culinary Story (6/6 split) */}
      <section id="story" className="border-b border-border bg-card py-16 lg:py-24">
        <MotionReveal className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="space-y-5 lg:col-span-6">
              <p className="font-mono text-xs font-semibold uppercase tracking-widest text-brand-gold">
                03 · Our Kitchen &amp; Craft
              </p>
              <h2 className="font-display text-3xl font-semibold tracking-tight text-brand-emerald sm:text-4xl">
                Firewood Smoke, Lagos Markets, Zero Shortcuts.
              </h2>
              <p className="text-base leading-relaxed text-muted-foreground">
                Every pot at {brandConfig.name} begins with fresh scotch bonnets,
                sun-dried tatase peppers, and prime cuts sourced each morning across
                Lagos. Our Jollof steams over seasoned hardwood, our suya skewers
                are dusted in toasted kuli-kuli yaji, and every soup simmers slow
                until dinner service.
              </p>
              <div className="grid gap-4 border-t border-border pt-6 sm:grid-cols-2">
                <div>
                  <p className="font-display text-lg font-semibold text-brand-emerald">
                    Live Stock Honesty
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Our kitchen board syncs directly with our menu and Voice AI, so
                    when a pot sells out, it toggles off immediately.
                  </p>
                </div>
                <div>
                  <p className="font-display text-lg font-semibold text-brand-emerald">
                    Server-Verified Pricing
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Transparent Naira pricing with 7.5% VAT and flat zone fees across
                    10 Lagos neighborhoods.
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-border bg-secondary">
                <Image
                  src="https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1100&q=85"
                  alt="Savora dining room and grill kitchen in Lekki Phase 1"
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                />
              </div>
            </div>
          </div>
        </MotionReveal>
      </section>

      {/* 04 · Visit & Table Reservations */}
      <section
        id="reservations"
        className="border-b border-border bg-background py-16 lg:py-24"
      >
        <MotionReveal delay={0.05} className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Visit Panel */}
            <div className="flex flex-col justify-between rounded-3xl border border-border bg-secondary/50 p-8 lg:col-span-5">
              <div className="space-y-6">
                <div>
                  <p className="font-mono text-xs font-semibold uppercase tracking-widest text-brand-gold">
                    04 · Visit Our Dining Room
                  </p>
                  <h2 className="mt-2 font-display text-3xl font-semibold text-brand-emerald">
                    Lekki Phase 1 Flagship
                  </h2>
                </div>

                <div className="space-y-4 text-sm text-brand-charcoal">
                  <div className="flex items-start gap-3">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" />
                    <div>
                      <p className="font-semibold">{brandConfig.flagshipAddress}</p>
                      <p className="text-muted-foreground">
                        Indoor dining room, outdoor courtyard lounge, and private
                        VIP table seating.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" />
                    <div>
                      <p className="font-semibold">
                        {brandConfig.openingHours.daysLabel}
                      </p>
                      <p className="font-mono text-muted-foreground">
                        {brandConfig.openingHours.hoursLabel}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-8 border-t border-border pt-6">
                <Button
                  asChild
                  variant="outline"
                  className="savora-btn rounded-full"
                >
                  <a
                    href="https://www.openstreetmap.org/search?query=Admiralty+Way+Lekki+Phase+1+Lagos"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Get Directions on Map
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </Button>
              </div>
            </div>

            {/* Table Reservation Form */}
            <div className="rounded-3xl border border-border bg-card p-8 shadow-sm lg:col-span-7">
              <div className="mb-6 flex items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-2xl font-semibold text-brand-emerald">
                    Book a Table
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Instant confirmation for 1 to 20 guests at Lekki Phase 1.
                  </p>
                </div>
                <CalendarCheck className="h-6 w-6 text-brand-gold" />
              </div>

              {confirmed ? (
                <div className="space-y-4 rounded-2xl border border-brand-success/30 bg-brand-success/5 p-6">
                  <div className="flex items-center gap-2 text-brand-success">
                    <CheckCircle2 className="h-5 w-5" />
                    <span className="font-display text-xl font-semibold">
                      Table Confirmed · {confirmed.reservationCode}
                    </span>
                  </div>
                  <p className="text-sm text-brand-charcoal">
                    We&apos;ve reserved a table for{" "}
                    <strong>{confirmed.partySize} guest(s)</strong> under{" "}
                    <strong>{confirmed.customerName}</strong> at{" "}
                    {confirmed.location}.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setConfirmed(null)}
                    className="rounded-full"
                  >
                    Make Another Reservation
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleBookTable} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="res-name">Full Name</Label>
                      <Input
                        id="res-name"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Kemi Adeyemi"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="res-phone">Phone / WhatsApp</Label>
                      <Input
                        id="res-phone"
                        required
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="+234 809 555 0142"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="res-date">Date</Label>
                      <Input
                        id="res-date"
                        type="date"
                        required
                        value={dateValue}
                        onChange={(e) => setDateValue(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="res-time">Time (WAT)</Label>
                      <Input
                        id="res-time"
                        type="time"
                        required
                        value={timeValue}
                        onChange={(e) => setTimeValue(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="res-guests">Guests</Label>
                      <div className="relative">
                        <Users className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="res-guests"
                          type="number"
                          min={1}
                          max={20}
                          required
                          value={partySize}
                          onChange={(e) => setPartySize(Number(e.target.value) || 1)}
                          className="pl-9"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="res-seating">Seating Preference</Label>
                      <select
                        id="res-seating"
                        value={seatingPreference}
                        onChange={(e) => setSeatingPreference(e.target.value)}
                        className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <option value="NO_PREFERENCE">No Preference</option>
                        <option value="INDOOR">Indoor Dining Room</option>
                        <option value="OUTDOOR_LOUNGE">Outdoor Courtyard Lounge</option>
                        <option value="VIP_PRIVATE">VIP Private Table</option>
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="res-email">Email (Optional Receipt)</Label>
                      <Input
                        id="res-email"
                        type="email"
                        value={customerEmail}
                        onChange={(e) => setCustomerEmail(e.target.value)}
                        placeholder="you@example.ng"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="res-occasion">Special Occasion (Optional)</Label>
                    <Input
                      id="res-occasion"
                      value={specialOccasion}
                      onChange={(e) => setSpecialOccasion(e.target.value)}
                      placeholder="Birthday dinner, anniversary, team lunch"
                    />
                  </div>

                  {error && (
                    <p className="rounded-lg bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                      {error}
                    </p>
                  )}

                  <Button
                    type="submit"
                    variant="gold"
                    size="lg"
                    disabled={submitting}
                    className="savora-btn w-full rounded-full sm:w-auto sm:px-8"
                  >
                    {submitting ? "Confirming Table..." : "Confirm Table Reservation"}
                  </Button>
                </form>
              )}
            </div>
          </div>
        </MotionReveal>
      </section>
    </>
  );
}
