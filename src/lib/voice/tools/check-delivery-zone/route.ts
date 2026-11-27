import { brandConfig } from "@/config/brand";
import { prisma } from "@/lib/prisma";
import { createVoiceToolHandler } from "@/lib/voice/tool-handler";
import {
  CheckDeliveryZoneInputSchema,
  CheckDeliveryZoneOutputSchema,
  formatNaira,
} from "@/lib/voice/tool-schemas";

export const POST = createVoiceToolHandler(
  CheckDeliveryZoneInputSchema,
  async ({ locationQuery }) => {
    const activeZones = await prisma.deliveryZone.findMany({
      where: { isActive: true },
    });

    const q = locationQuery.toLowerCase();
    const matched = activeZones.find(
      (z) =>
        q.includes(z.zoneName.toLowerCase()) ||
        z.zoneName.toLowerCase().includes(q)
    );

    if (!matched) {
      return CheckDeliveryZoneOutputSchema.parse({
        ok: true,
        deliverable: false,
        matchedQuery: locationQuery,
        zone: null,
        fallbackPickup: {
          available: true,
          address: brandConfig.flagshipAddress,
          estimatedPrepMins: 25,
        },
        guidanceForAgent: `Delivery is only available within Lagos zones. Politely inform the caller we do not deliver to ${locationQuery} yet, and offer scheduled pickup at ${brandConfig.flagshipAddress}.`,
      });
    }

    return CheckDeliveryZoneOutputSchema.parse({
      ok: true,
      deliverable: true,
      matchedQuery: locationQuery,
      zone: {
        deliveryZoneId: matched.id,
        zoneName: matched.zoneName,
        state: matched.state,
        deliveryFeeKobo: matched.deliveryFeeKobo,
        displayDeliveryFee: formatNaira(matched.deliveryFeeKobo),
        estimatedMins: matched.estimatedMins,
      },
      fallbackPickup: {
        available: true,
        address: brandConfig.flagshipAddress,
        estimatedPrepMins: 25,
      },
      guidanceForAgent: `Delivery to ${matched.zoneName} is available for ${formatNaira(matched.deliveryFeeKobo)} with an estimated arrival of ${matched.estimatedMins} minutes.`,
    });
  }
);