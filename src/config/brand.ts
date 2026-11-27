export type SupportedCurrency = "NGN" | "USD";
export type VoiceProviderType = "elevenlabs" | "gemini-live" | "demo-text";

export interface BrandConfig {
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  heroHeadline: string;
  heroSubheadline: string;
  flagshipAddress: string;
  city: string;
  state: string;
  country: string;
  coordinates: {
    lat: number;
    lng: number;
  };
  contact: {
    phone: string;
    whatsapp: string;
    email: string;
    instagram: string;
  };
  openingHours: {
    openHour: number;
    closeHour: number;
    daysLabel: string;
    hoursLabel: string;
    timezone: string;
  };
  currency: {
    primary: "NGN";
    symbol: "₦";
    vatRate: number;
    usdDisplayRate: number;
  };
  codes: {
    orderPrefix: string;
    reservationPrefix: string;
  };
  deliveryPolicy: {
    allowedState: string;
    fallbackPickupPrepMins: number;
  };
  voiceConcierge: {
    assistantName: string;
    roleTitle: string;
    greeting: string;
    defaultProvider: VoiceProviderType;
  };
  palette: {
    emeraldDeep: string;
    charcoal: string;
    amberGold: string;
    softCream: string;
    emeraldBadge: string;
  };
}

export const brandConfig: BrandConfig = {
  name: "Savora",
  shortName: "Savora",
  tagline: "Great Nigerian Food. One Conversation Away.",
  description:
    "Authentic smoky party Jollof, firewood-kissed grill platters, rich Nigerian soups, and effortless AI-voice table & delivery concierge in the heart of Lekki Phase 1, Lagos.",
  heroHeadline: "Great Nigerian Food. One Conversation Away.",
  heroSubheadline:
    "Order smoky firewood Jollof, sizzling suya platters, and home-style soups simply by speaking with Savora—or browse and customize every plate in seconds.",
  flagshipAddress: "15 Admiralty Way, Lekki Phase 1, Lagos",
  city: "Lagos",
  state: "Lagos",
  country: "Nigeria",
  coordinates: {
    lat: 6.4474,
    lng: 3.4723,
  },
  contact: {
    phone: "+234 809 555 0142",
    whatsapp: "+234 809 555 0142",
    email: "concierge@savora.ng",
    instagram: "@savora.ng",
  },
  openingHours: {
    openHour: 9,
    closeHour: 22,
    daysLabel: "Monday – Sunday",
    hoursLabel: "9:00 AM – 10:00 PM WAT",
    timezone: "Africa/Lagos",
  },
  currency: {
    primary: "NGN",
    symbol: "₦",
    vatRate: 0.075,
    usdDisplayRate: 1600,
  },
  codes: {
    orderPrefix: "SV",
    reservationPrefix: "RES",
  },
  deliveryPolicy: {
    allowedState: "Lagos",
    fallbackPickupPrepMins: 25,
  },
  voiceConcierge: {
    assistantName: "Savora",
    roleTitle: "Hospitality & Ordering Concierge",
    greeting:
      "Welcome to Savora! I'm your Savora ordering concierge. Would you like to place an order, explore today's menu, or book a table?",
    defaultProvider:
      (process.env.NEXT_PUBLIC_VOICE_DEFAULT_PROVIDER as VoiceProviderType | undefined) ??
      "demo-text",
  },
  palette: {
    emeraldDeep: "#0B2B26",
    charcoal: "#1E2422",
    amberGold: "#D98E2F",
    softCream: "#FAF9F6",
    emeraldBadge: "#15803D",
  },
};

export function isKitchenCurrentlyOpen(now: Date = new Date()): boolean {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: brandConfig.openingHours.timezone,
    hour: "numeric",
    hour12: false,
  });
  const lagosHour = Number(formatter.format(now));
  return (
    lagosHour >= brandConfig.openingHours.openHour &&
    lagosHour < brandConfig.openingHours.closeHour
  );
}
