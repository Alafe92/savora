import { checkDeliveryZone } from "@/lib/services/delivery-service";
import { createVoiceToolHandler } from "@/lib/voice/tool-handler";
import {
  CheckDeliveryZoneInputSchema,
  CheckDeliveryZoneOutputSchema,
} from "@/lib/voice/tool-schemas";

export const POST = createVoiceToolHandler(
  CheckDeliveryZoneInputSchema,
  async ({ locationQuery }) => {
    const result = await checkDeliveryZone(locationQuery);
    return CheckDeliveryZoneOutputSchema.parse({
      ok: true,
      deliverable: result.deliverable,
      matchedQuery: result.matchedQuery,
      zone: result.zone,
      fallbackPickup: result.fallbackPickup,
      guidanceForAgent: result.guidance,
    });
  }
);
