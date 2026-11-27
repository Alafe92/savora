"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { CartDrawer } from "@/components/storefront/cart-drawer";
import { StorefrontFooter } from "@/components/storefront/footer";
import { StorefrontNavbar } from "@/components/storefront/navbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function TrackLookupPage() {
  const router = useRouter();
  const [orderCode, setOrderCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = orderCode.trim().toUpperCase();
    if (!/^SV-[A-Z0-9]{4,8}$/.test(cleaned)) {
      setError("Enter a valid Savora order code such as SV-4821.");
      return;
    }
    setError(null);
    router.push(`/track/${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="flex min-h-screen flex-col bg-brand-cream text-brand-charcoal">
      <StorefrontNavbar />

      <main id="main-content" className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-16 sm:px-6">
        <div className="rounded-3xl border border-border bg-card p-8 shadow-sm">
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-brand-gold">
            Live Order Tracker
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold text-brand-emerald">
            Track Your Savora Order
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Enter your order code from your checkout screen, SMS, or WhatsApp confirmation.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="track-code">Order Code</Label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="track-code"
                  value={orderCode}
                  onChange={(e) => setOrderCode(e.target.value)}
                  placeholder="SV-4821"
                  className="pl-9 font-mono uppercase"
                />
              </div>
              {error && <p className="text-xs text-destructive">{error}</p>}
            </div>

            <Button type="submit" variant="gold" size="lg" className="w-full rounded-full">
              View Live Order Status
            </Button>
          </form>
        </div>
      </main>

      <StorefrontFooter />
      <CartDrawer />
    </div>
  );
}
