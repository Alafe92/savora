import crypto from "node:crypto";
import { brandConfig } from "@/config/brand";
import { prisma } from "@/lib/prisma";
import { sendReservationNotification } from "@/lib/notifications";
import { measureSpan } from "@/lib/telemetry";
import type { CreateReservationInput } from "@/lib/validators/commerce";
import { CommerceValidationError } from "@/lib/services/order-service";

const MAX_GUESTS_PER_WINDOW = 40;
const WINDOW_MINUTES = 90;

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateReservationCode(): string {
  let suffix = "";
  for (let i = 0; i < 6; i += 1) {
    suffix += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
  }
  return `${brandConfig.codes.reservationPrefix}-${suffix}`;
}

export async function createTableReservation(input: CreateReservationInput) {
  return measureSpan(
    "reservation.create",
    {
      "reservation.party_size": input.partySize,
      "reservation.booked_via": input.bookedVia,
      "reservation.seating": input.seatingPreference,
    },
    async () => {
      const requestedDate = new Date(input.dateTime);
      if (Number.isNaN(requestedDate.getTime())) {
        throw new CommerceValidationError("Invalid reservation date and time.", 400);
      }

      if (requestedDate.getTime() < Date.now() - 5 * 60 * 1000) {
        throw new CommerceValidationError(
          "Reservation time must be in the future.",
          400
        );
      }

      const windowStart = new Date(requestedDate.getTime() - WINDOW_MINUTES * 60 * 1000);
      const windowEnd = new Date(requestedDate.getTime() + WINDOW_MINUTES * 60 * 1000);

      const overlapping = await prisma.tableReservation.aggregate({
        where: {
          dateTime: { gte: windowStart, lte: windowEnd },
          status: { in: ["PENDING", "CONFIRMED", "SEATED"] },
        },
        _sum: { partySize: true },
      });

      const currentBookedGuests = overlapping._sum.partySize ?? 0;
      if (currentBookedGuests + input.partySize > MAX_GUESTS_PER_WINDOW) {
        throw new CommerceValidationError(
          "Our dining room is at capacity for that time slot. Please try an earlier or later seating.",
          409
        );
      }

      const reservationCode = generateReservationCode();

      const reservation = await prisma.tableReservation.create({
        data: {
          reservationCode,
          customerName: input.customerName,
          customerPhone: input.customerPhone,
          customerEmail: input.customerEmail ? input.customerEmail : null,
          partySize: input.partySize,
          dateTime: requestedDate,
          seatingPreference: input.seatingPreference,
          specialOccasion: input.specialOccasion ?? null,
          status: "CONFIRMED",
          bookedVia: input.bookedVia,
        },
      });

      void sendReservationNotification(reservation.id);

      return {
        ...reservation,
        location: brandConfig.flagshipAddress,
      };
    }
  );
}

export async function getReservationByCode(reservationCode: string) {
  return prisma.tableReservation.findUnique({
    where: { reservationCode: reservationCode.trim().toUpperCase() },
  });
}
