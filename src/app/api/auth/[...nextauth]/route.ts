import { NextRequest, NextResponse } from "next/server";
import { handlers } from "@/auth";
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit";

export const { GET } = handlers;

export async function POST(req: NextRequest) {
  if (req.nextUrl.pathname.includes("/callback/credentials")) {
    const ip = getClientIp(req);
    const rate = await checkDistributedRateLimit(`auth-ip:${ip}`, 15, 5 * 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many sign-in attempts. Please wait 5 minutes and try again." },
        { status: 429 }
      );
    }
  }
  return handlers.POST(req);
}
