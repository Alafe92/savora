import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { brandConfig, type SupportedCurrency } from "@/config/brand";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatNaira(kobo: number): string {
  const naira = Math.round(kobo / 100);
  return `${brandConfig.currency.symbol}${naira.toLocaleString("en-NG")}`;
}

export function formatCurrency(
  kobo: number,
  currency: SupportedCurrency = "NGN"
): string {
  if (currency === "USD") {
    const usd = kobo / 100 / brandConfig.currency.usdDisplayRate;
    return `$${usd.toFixed(2)}`;
  }
  return formatNaira(kobo);
}
