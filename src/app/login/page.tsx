"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { ArrowLeft, Lock, ShieldCheck } from "lucide-react";
import { brandConfig } from "@/config/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawCallback = searchParams.get("callbackUrl") ?? "/admin";
  const callbackUrl =
    rawCallback.startsWith("/") && !rawCallback.startsWith("//")
      ? rawCallback
      : "/admin";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isDev = process.env.NODE_ENV !== "production";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (!result || result.error) {
        setError("Invalid email or password for Savora staff access.");
        return;
      }

      const target =
        email.toLowerCase().includes("kitchen") && !searchParams.get("callbackUrl")
          ? "/kitchen"
          : callbackUrl;
      router.push(target);
      router.refresh();
    } catch {
      setError("Authentication failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-md rounded-3xl border border-border bg-card p-8 shadow-sm">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-emerald font-display text-base font-bold text-brand-cream">
          SV
        </span>
        <div>
          <h1 className="font-display text-2xl font-semibold text-brand-emerald">
            {brandConfig.name} Staff
          </h1>
          <p className="text-xs text-muted-foreground">
            Kitchen Display &amp; Admin Portal
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="staff-email">Staff Email</Label>
          <Input
            id="staff-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@savora.ng"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="staff-password">Password</Label>
          <Input
            id="staff-password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••••••"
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
          className="savora-btn w-full rounded-full"
        >
          <Lock className="h-4 w-4" />
          {submitting ? "Signing In..." : "Sign In to Operations"}
        </Button>
      </form>

      {isDev && (
        <div className="mt-6 space-y-2 rounded-2xl border border-border bg-secondary/50 p-4 text-xs">
          <p className="flex items-center gap-1.5 font-semibold text-brand-emerald">
            <ShieldCheck className="h-3.5 w-3.5 text-brand-gold" />
            Development Quick Fill
          </p>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setEmail("admin@savora.ng");
                setPassword("ChangeMeAdmin123!");
              }}
              className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-left hover:bg-secondary"
            >
              <span className="block font-semibold">Admin</span>
              <span className="text-[11px] text-muted-foreground">admin@savora.ng</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEmail("kitchen@savora.ng");
                setPassword("ChangeMeKitchen123!");
              }}
              className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-left hover:bg-secondary"
            >
              <span className="block font-semibold">Kitchen</span>
              <span className="text-[11px] text-muted-foreground">kitchen@savora.ng</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-brand-cream px-4 py-12 text-brand-charcoal">
      <div className="mb-6 w-full max-w-md">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-emerald hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Savora Storefront
        </Link>
      </div>
      <Suspense fallback={<div className="text-sm text-muted-foreground">Loading...</div>}>
        <LoginForm />
      </Suspense>
    </main>
  );
}
