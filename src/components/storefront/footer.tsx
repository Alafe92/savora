import Link from "next/link";
import { brandConfig } from "@/config/brand";
import { FooterWatermark } from "@/components/storefront/footer-watermark";

export function StorefrontFooter() {
  return (
    <footer className="bg-brand-emerald text-brand-cream">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 border-b border-white/15 pb-12 md:grid-cols-12">
          <div className="space-y-3 md:col-span-5">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-gold font-display text-base font-bold text-white">
                SV
              </span>
              <span className="font-display text-2xl font-semibold text-white">
                {brandConfig.name}
              </span>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-white/75">
              {brandConfig.description}
            </p>
            <p className="font-mono text-xs text-brand-gold">
              {brandConfig.flagshipAddress} · {brandConfig.openingHours.hoursLabel}
            </p>
          </div>

          <div className="space-y-3 text-sm md:col-span-3">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-white/60">
              Ordering &amp; Dining
            </p>
            <ul className="space-y-2 text-white/85">
              <li>
                <Link href="/#menu" className="hover:text-brand-gold">
                  Explore Menu
                </Link>
              </li>
              <li>
                <Link href="/#talk-to-ai" className="hover:text-brand-gold">
                  Voice AI Concierge
                </Link>
              </li>
              <li>
                <Link href="/#reservations" className="hover:text-brand-gold">
                  Book a Table
                </Link>
              </li>
              <li>
                <Link href="/checkout" className="hover:text-brand-gold">
                  Checkout
                </Link>
              </li>
              <li>
                <Link href="/track" className="hover:text-brand-gold">
                  Track Order
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3 text-sm md:col-span-4">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-white/60">
              Contact &amp; Operations
            </p>
            <ul className="space-y-2 text-white/85">
              <li>{brandConfig.contact.email}</li>
              <li>{brandConfig.contact.phone}</li>
              <li className="pt-2">
                <Link href="/kitchen" className="text-xs text-white/70 hover:text-brand-gold">
                  Kitchen Display System →
                </Link>
              </li>
              <li>
                <Link href="/admin" className="text-xs text-white/70 hover:text-brand-gold">
                  Admin &amp; Analytics →
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col items-start justify-between gap-3 pt-6 pb-4 text-xs text-white/60 sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} {brandConfig.name}. Lekki Phase 1, Lagos.
          </p>
          <p>Photographs via Unsplash.</p>
        </div>
      </div>

      <FooterWatermark />
    </footer>
  );
}
