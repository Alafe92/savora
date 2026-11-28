import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-response";
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  createTableReservation,
  getReservationByCode,
} from "@/lib/services/reservation-service";
import { CreateReservationRequestSchema } from "@/lib/validators/commerce";

const ReservationQuerySchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^RES-[A-Z0-9]{4,8}$/, "Reservation code must look like RES-2041"),
});

export async function GET(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rate = await checkDistributedRateLimit(`reservation-read:${ip}`, 25, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { ok: false, error: "Too many lookup requests. Please wait." },
        { status: 429 }
      );
    }

    const code = req.nextUrl.searchParams.get("code") ?? "";
    const parsed = ReservationQuerySchema.parse({ code });
    const reservation = await getReservationByCode(parsed.code);

    if (!reservation) {
      return NextResponse.json(
        { ok: false, error: `Reservation ${parsed.code} not found.` },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true, reservation });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rate = await checkDistributedRateLimit(`reservations:${ip}`, 8, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { ok: false, error: "Too many reservation requests. Please wait." },
        { status: 429 }
      );
    }

    const body: unknown = await req.json();
    const input = CreateReservationRequestSchema.parse(body);
    const reservation = await createTableReservation(input);

    return NextResponse.json(
      {
        ok: true,
        reservation: {
          reservationCode: reservation.reservationCode,
          customerName: reservation.customerName,
          partySize: reservation.partySize,
          dateTime: reservation.dateTime.toISOString(),
          seatingPreference: reservation.seatingPreference,
          specialOccasion: reservation.specialOccasion,
          status: reservation.status,
          location: reservation.location,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
