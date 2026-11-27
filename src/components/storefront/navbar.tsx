"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, Mic, ShoppingBag, X } from "lucide-react";
import { brandConfig, isKitchenCurrentlyOpen } from "@/config/brand";
import { cn } from "@/lib/utils";
import { useCartStore } from "@/store/cart-store";
import { Button } from "@/components/ui/button";

export function StorefrontNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [pulseActive, setPulseActive] = useState(false);

  const currency = useCartStore((s) => s.currency);
  const toggleCurrency = useCartStore((s) => s.toggleCurrency);
  const items = useCartStore((s) => s.items);
  const openCart = useCartStore((s) => s.openCart);
  const lastCartPulseAt = useCartStore((s) => s.lastCartPulseAt);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!lastCartPulseAt) return;
    setPulseActive(true);
    const timer = setTimeout(() => setPulseActive(false), 650);
    return () => clearTimeout(timer);
  }, [lastCartPulseAt]);

  const itemCount = mounted
    ? items.reduce((sum, item) => sum + item.quantity, 0)
    : 0;
  const kitchenOpen = isKitchenCurrentlyOpen();

  const navLinks = [
    { label: "Menu", href: "/#menu" },
    { label: "Story", href: "/#story" },
    { label: "Voice Concierge", href: "/#talk-to-ai" },
    { label: "Book a Table", href: "/#reservations" },
    { label: "Track Order", href: "/track" },
  ];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/80 bg-brand-cream/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link
          href="/"
          className="flex items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-emerald font-display text-base font-bold text-brand-cream">
            SV
          </span>
          <span className="flex flex-col">
            <span className="font-display text-lg font-semibold leading-none tracking-tight text-brand-emerald">
              {brandConfig.name}
            </span>
            <span className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <span
                className={cn(
                  "inline-block h-1.5 w-1.5 rounded-full",
                  kitchenOpen ? "bg-brand-success" : "bg-brand-gold"
                )}
              />
              Lekki Phase 1 · {kitchenOpen ? "Open Now" : "Opens 9 AM WAT"}
            </span>
          </span>
        </Link>

        {/* Desktop Pill Nav */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-6 rounded-full border border-border bg-card/85 px-5 py-2 shadow-2xs lg:flex"
        >
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="savora-nav-link text-sm font-medium text-brand-charcoal transition-colors hover:text-brand-emerald"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={toggleCurrency}
            aria-label={`Switch display currency (currently ${currency})`}
            className="hidden h-9 items-center rounded-full border border-border bg-card px-3 text-xs font-semibold text-brand-charcoal transition-colors hover:bg-secondary sm:inline-flex"
          >
            {currency === "NGN" ? "₦ NGN" : "$ USD"}
          </button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={openCart}
            aria-label={`Open order bag (${itemCount} items)`}
            className={cn(
              "savora-btn relative h-9 rounded-full px-3.5",
              pulseActive && "ring-2 ring-brand-gold ring-offset-1"
            )}
          >
            <ShoppingBag className="h-4 w-4 text-brand-emerald" />
            <span className="hidden sm:inline">Bag</span>
            <span
              className={cn(
                "inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold transition-transform",
                itemCount > 0
                  ? "bg-brand-emerald text-brand-cream"
                  : "bg-secondary text-muted-foreground",
                pulseActive && "scale-110 bg-brand-gold text-white"
              )}
            >
              {itemCount}
            </span>
          </Button>

          <Button
            asChild
            variant="gold"
            size="sm"
            className="savora-btn hidden h-9 rounded-full px-4 shadow-sm sm:inline-flex"
          >
            <Link href="/#talk-to-ai">
              <Mic className="h-3.5 w-3.5" />
              Talk to {brandConfig.shortName}
            </Link>
          </Button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label="Toggle navigation menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-brand-charcoal lg:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <div className="border-t border-border bg-card px-4 py-4 lg:hidden">
          <div className="flex flex-col space-y-3">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-base font-medium text-brand-charcoal hover:bg-secondary"
              >
                {link.label}
              </Link>
            ))}
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={toggleCurrency}
                className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold"
              >
                Currency: {currency === "NGN" ? "₦ NGN" : "$ USD"}
              </button>
              <Button
                asChild
                variant="gold"
                size="sm"
                className="rounded-full"
                onClick={() => setMobileOpen(false)}
              >
                <Link href="/#talk-to-ai">
                  <Mic className="h-3.5 w-3.5" />
                  Talk to {brandConfig.shortName}
                </Link>
              </Button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
