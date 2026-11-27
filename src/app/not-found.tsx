import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-brand-cream px-4 py-16 text-center text-brand-charcoal">
      <div className="max-w-md space-y-5 rounded-3xl border border-border bg-card p-8 shadow-sm">
        <p className="font-mono text-xs font-semibold uppercase tracking-widest text-brand-gold">
          404 · Page Not Found
        </p>
        <h1 className="font-display text-3xl font-semibold text-brand-emerald">
          We couldn&apos;t find that page
        </h1>
        <p className="text-sm text-muted-foreground">
          Head back to Savora&apos;s Lekki Phase 1 menu, Voice Concierge, or live
          order tracker.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Button asChild variant="gold" className="rounded-full">
            <Link href="/">
              <ArrowLeft className="h-4 w-4" />
              Back to Savora
            </Link>
          </Button>
          <Button asChild variant="outline" className="rounded-full">
            <Link href="/track">Track an Order</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
