"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, Clock, MapPin, Mic, UtensilsCrossed } from "lucide-react";
import { brandConfig, isKitchenCurrentlyOpen } from "@/config/brand";
import { Button } from "@/components/ui/button";

function getLagosClockLabel(): string {
  return new Intl.DateTimeFormat("en-NG", {
    timeZone: brandConfig.openingHours.timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date());
}

export function HeroSection() {
  const [lagosTime, setLagosTime] = useState<string>("12:00");
  const kitchenOpen = isKitchenCurrentlyOpen();

  useEffect(() => {
    setLagosTime(getLagosClockLabel());
    const interval = setInterval(() => {
      setLagosTime(getLagosClockLabel());
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <section className="relative overflow-hidden border-b border-border bg-brand-cream pt-8 pb-14 lg:pt-12 lg:pb-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Top Metadata Strip (leonlin.de + tasuess inspired) */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3 border-b border-border/80 pb-4 text-xs font-medium text-muted-foreground">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-brand-charcoal">
              <span className="relative flex h-2 w-2">
                {kitchenOpen && (
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-success opacity-75" />
                )}
                <span
                  className={
                    kitchenOpen
                      ? "relative inline-flex h-2 w-2 rounded-full bg-brand-success"
                      : "relative inline-flex h-2 w-2 rounded-full bg-brand-gold"
                  }
                />
              </span>
              {kitchenOpen
                ? "Kitchen Open · Accepting Orders"
                : "Pre-Orders Open · Service Starts 09:00 WAT"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-brand-gold" />
              {brandConfig.flagshipAddress}
            </span>
          </div>

          <div className="font-mono text-xs tracking-wide text-brand-charcoal">
            LAGOS {lagosTime} WAT · {brandConfig.openingHours.hoursLabel}
          </div>
        </div>

        {/* Asymmetric 12-Col Hero (caltrahq + bvers-suites inspired) */}
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="savora-hero-enter lg:col-span-6 space-y-6">
            <h1 className="font-display text-4xl font-semibold tracking-tight text-brand-emerald sm:text-5xl lg:text-[3.5rem] lg:leading-[1.06]">
              Nigerian Kitchen &amp; Grill{" "}
              <span className="text-brand-gold">in Lekki Phase 1.</span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Smoky firewood Party Jollof, charcoal-grilled croaker, and slow-simmered
              Nigerian soups prepared fresh daily. Speak naturally with our Voice
              Concierge to order or book a table, or customize every plate below.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                asChild
                variant="gold"
                size="lg"
                className="savora-btn rounded-full px-6"
              >
                <Link href="/#talk-to-ai">
                  <Mic className="h-4 w-4" />
                  Start Voice Order
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="savora-btn rounded-full px-6"
              >
                <Link href="/#menu">
                  <UtensilsCrossed className="h-4 w-4" />
                  Order from Menu
                </Link>
              </Button>
            </div>

            {/* Hard fact strip */}
            <div className="grid grid-cols-3 gap-4 border-t border-border pt-6 text-sm">
              <div>
                <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                  Prep Window
                </p>
                <p className="mt-1 font-semibold text-brand-emerald">20–35 mins</p>
              </div>
              <div>
                <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                  Delivery Coverage
                </p>
                <p className="mt-1 font-semibold text-brand-emerald">10 Lagos Zones</p>
              </div>
              <div>
                <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                  Jollof from
                </p>
                <p className="mt-1 font-semibold text-brand-emerald">₦4,500</p>
              </div>
            </div>
          </div>

          {/* Right Column: Editorial Photo + 4-Step Live Lifecycle Card (caltrahq inspired) */}
          <div className="savora-hero-enter-delayed relative lg:col-span-6">
            <div className="relative overflow-hidden rounded-3xl border border-border bg-brand-emerald shadow-xl">
              <div className="relative aspect-[4/3] w-full">
                <Image
                  src="https://images.unsplash.com/photo-1604329760661-e71dc83f8f26?auto=format&fit=crop&w=1200&q=85"
                  alt="Smoky Party Jollof rice plated with grilled chicken and fried plantain at Savora"
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                />
              </div>
            </div>

            {/* Overlapping 4-Step Concierge Card (caltrahq pattern) */}
            <motion.div
              initial={{ opacity: 0, y: 22, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
              whileHover={{ y: -3 }}
              className="mt-4 rounded-2xl border border-border bg-card p-5 shadow-lg lg:absolute lg:-bottom-8 lg:-left-6 lg:mt-0 lg:w-[360px]"
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Order Flow · End to End
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-brand-success/10 px-2.5 py-0.5 text-[11px] font-semibold text-brand-success">
                  <Clock className="h-3 w-3" />
                  Live Sync
                </span>
              </div>
              <ol className="space-y-2 text-xs">
                <li className="flex items-center justify-between rounded-lg bg-secondary/70 px-3 py-2">
                  <span className="font-medium text-brand-charcoal">
                    1. Speak or pick dishes
                  </span>
                  <span className="font-mono text-muted-foreground">Voice / Web</span>
                </li>
                <li className="flex items-center justify-between rounded-lg bg-secondary/70 px-3 py-2">
                  <span className="font-medium text-brand-charcoal">
                    2. Kitchen confirms stock
                  </span>
                  <span className="font-mono text-muted-foreground">KDS Sync</span>
                </li>
                <li className="flex items-center justify-between rounded-lg bg-brand-emerald px-3 py-2 text-brand-cream">
                  <span className="flex items-center gap-1.5 font-medium">
                    <CheckCircle2 className="h-3.5 w-3.5 text-brand-gold" />
                    3. Lagos rider dispatched
                  </span>
                  <span className="font-mono text-brand-gold">SV-4821</span>
                </li>
              </ol>
              <Link
                href="/track/SV-4821"
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-emerald hover:underline"
              >
                Preview live order tracker
                <ArrowRight className="h-3 w-3" />
              </Link>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
