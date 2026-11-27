import { brandConfig } from "@/config/brand";
import { prisma } from "@/lib/prisma";
import { formatNaira } from "@/lib/utils";

const ZONE_ALIASES: Record<string, string[]> = {
  "Lekki Phase 1": ["lekki 1", "lekki phase one", "lecki", "lucky phase", "admiralty", "freedom way"],
  "Victoria Island": ["vi", "v.i", "v i", "vee eye", "adeola odeku", "akin adesola", "victoria island"],
  "Ikoyi": ["ikoyi", "ikoi", "ekoyi", "banana island", "bourdillon", "parkview"],
  "Oniru / Lekki Right": ["oniru", "oniro", "lekki right", "palms", "landmark"],
  "Chevron / Lekki Phase 2": ["chevron", "lekki 2", "lekki phase 2", "ikate", "jakande"],
  "Ajah": ["ajah", "aja", "sangotedo", "badore", "abraham adesanya"],
  "Yaba": ["yaba", "akoka", "ebute metta", "herbert macaulay"],
  "Surulere": ["surulere", "surlere", "adeniran ogunsanya", "bode thomas", "national stadium"],
  "Gbagada": ["gbagada", "bagada", "anthony", "ifako", "medina"],
  "Ikeja": ["ikeja", "ikaja", "gra", "allen avenue", "opebi", "alausa"],
};

export async function listActiveDeliveryZones() {
  return prisma.deliveryZone.findMany({
    where: { isActive: true },
    orderBy: [{ deliveryFeeKobo: "asc" }, { zoneName: "asc" }],
  });
}

export interface DeliveryCheckResult {
  deliverable: boolean;
  matchedQuery: string;
  zone: {
    deliveryZoneId: string;
    zoneName: string;
    state: string;
    deliveryFeeKobo: number;
    displayDeliveryFee: string;
    estimatedMins: number;
  } | null;
  fallbackPickup: {
    available: true;
    address: string;
    estimatedPrepMins: number;
  };
  guidance: string;
}

export async function checkDeliveryZone(
  locationQuery: string
): Promise<DeliveryCheckResult> {
  const activeZones = await listActiveDeliveryZones();
  const q = locationQuery.trim().toLowerCase();

  const matched = activeZones.find((z) => {
    const zoneLower = z.zoneName.toLowerCase();
    if (q.includes(zoneLower) || zoneLower.includes(q)) {
      return true;
    }
    const aliases = ZONE_ALIASES[z.zoneName] ?? [];
    return aliases.some((alias) => q.includes(alias.toLowerCase()));
  });

  if (!matched) {
    return {
      deliverable: false,
      matchedQuery: locationQuery,
      zone: null,
      fallbackPickup: {
        available: true,
        address: brandConfig.flagshipAddress,
        estimatedPrepMins: brandConfig.deliveryPolicy.fallbackPickupPrepMins,
      },
      guidance: `Delivery is only available within ${brandConfig.deliveryPolicy.allowedState} zones. We do not deliver to ${locationQuery} yet, but pickup is available at ${brandConfig.flagshipAddress}.`,
    };
  }

  return {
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
      estimatedPrepMins: brandConfig.deliveryPolicy.fallbackPickupPrepMins,
    },
    guidance: `Delivery to ${matched.zoneName} is available for ${formatNaira(matched.deliveryFeeKobo)} with an estimated arrival of ${matched.estimatedMins} minutes.`,
  };
}
