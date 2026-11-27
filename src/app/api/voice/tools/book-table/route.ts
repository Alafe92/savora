import { createTableReservation } from "@/lib/services/reservation-service";
import { createVoiceToolHandler } from "@/lib/voice/tool-handler";
import {
  BookTableInputSchema,
  BookTableOutputSchema,
} from "@/lib/voice/tool-schemas";

export const POST = createVoiceToolHandler(
  BookTableInputSchema,
  async (input) => {
    const reservation = await createTableReservation({
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      partySize: input.partySize,
      dateTime: input.dateTime,
      seatingPreference: input.seatingPreference,
      specialOccasion: input.specialOccasion,
      bookedVia: "VOICE_AI",
    });

    return BookTableOutputSchema.parse({
      ok: true,
      reservationCode: reservation.reservationCode,
      customerName: reservation.customerName,
      partySize: reservation.partySize,
      dateTime: reservation.dateTime.toISOString(),
      seatingPreference: input.seatingPreference,
      location: reservation.location,
    });
  }
);
