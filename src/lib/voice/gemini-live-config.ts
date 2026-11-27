import { Behavior, Type, type FunctionDeclaration } from "@google/genai";

export const GEMINI_LIVE_MODEL = "gemini-3.8-live";
export const GEMINI_LIVE_VOICE_NAME = "Kore";

export const GEMINI_LIVE_FUNCTION_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "search_menu",
    description:
      "Query live in-stock menu items, prices in Naira/kobo, and modifier options from the backend database. Call with no parameters when the guest asks what is available.",
    behavior: Behavior.BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description:
            "Optional dish name, alias, or keyword (e.g., 'party jollof', 'dodo', 'egusi').",
        },
        category: {
          type: Type.STRING,
          description:
            "Optional category slug: rice-dishes, soups-swallows, grilled-suya, sides, small-chops, combos, drinks.",
        },
        dietaryTag: {
          type: Type.STRING,
          description:
            "Optional dietary filter: vegetarian, halal, spicy, mild.",
        },
      },
    },
  },
  {
    name: "add_to_cart",
    description:
      "Add a verified dish and its modifiers to the customer's live on-screen bag immediately.",
    behavior: Behavior.BLOCKING,
    parameters: {
      type: Type.OBJECT,
      required: ["menuItemId", "quantity"],
      properties: {
        menuItemId: {
          type: Type.STRING,
          description: "Menu item ID returned by search_menu.",
        },
        quantity: {
          type: Type.INTEGER,
          description: "Number of plates/portions (minimum 1).",
        },
        selectedModifierIds: {
          type: Type.ARRAY,
          description: "Array of chosen modifier option IDs.",
          items: { type: Type.STRING },
        },
        specialNote: {
          type: Type.STRING,
          description: "Optional kitchen preparation note (e.g., 'less pepper').",
        },
      },
    },
  },
  {
    name: "update_cart_item",
    description:
      "Update quantity or replace modifiers on an existing item in the live cart.",
    behavior: Behavior.BLOCKING,
    parameters: {
      type: Type.OBJECT,
      required: ["cartItemId"],
      properties: {
        cartItemId: {
          type: Type.STRING,
          description: "Cart line-item ID from add_to_cart or get_cart_summary.",
        },
        quantity: {
          type: Type.INTEGER,
          description: "Updated quantity (minimum 1).",
        },
        replaceModifierIds: {
          type: Type.ARRAY,
          description: "Replacement array of modifier option IDs.",
          items: { type: Type.STRING },
        },
      },
    },
  },
  {
    name: "remove_from_cart",
    description: "Remove an item from the customer's live on-screen cart.",
    behavior: Behavior.BLOCKING,
    parameters: {
      type: Type.OBJECT,
      required: ["cartItemId"],
      properties: {
        cartItemId: {
          type: Type.STRING,
          description: "Cart line-item ID to remove.",
        },
      },
    },
  },
  {
    name: "get_cart_summary",
    description:
      "Return all items currently in the cart along with exact calculated subtotal and VAT.",
    behavior: Behavior.BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "check_delivery_zone",
    description:
      "Check if a customer's neighborhood or city is within Lagos delivery coverage and return exact delivery fee and ETA.",
    behavior: Behavior.BLOCKING,
    parameters: {
      type: Type.OBJECT,
      required: ["locationQuery"],
      properties: {
        locationQuery: {
          type: Type.STRING,
          description: "Area, neighborhood, or state mentioned by the caller.",
        },
      },
    },
  },
  {
    name: "submit_order",
    description:
      "Submit a confirmed order to the database, compute authoritative totals, and generate an SV orderCode and optional payment link.",
    behavior: Behavior.BLOCKING,
    parameters: {
      type: Type.OBJECT,
      required: [
        "customerName",
        "customerPhone",
        "fulfillmentType",
        "paymentMethod",
        "items",
      ],
      properties: {
        customerName: { type: Type.STRING, description: "Customer full name." },
        customerPhone: {
          type: Type.STRING,
          description: "Customer Nigerian or international phone number.",
        },
        fulfillmentType: {
          type: Type.STRING,
          enum: ["DELIVERY", "PICKUP"],
          description: "Delivery to Lagos address or Pickup at Lekki Phase 1.",
        },
        deliveryZoneId: {
          type: Type.STRING,
          description: "Zone ID from check_delivery_zone (required if DELIVERY).",
        },
        deliveryAddress: {
          type: Type.STRING,
          description: "Full street address in Lagos (required if DELIVERY).",
        },
        scheduledTime: {
          type: Type.STRING,
          description: "Requested time such as 'ASAP' or '7:00 PM'.",
        },
        paymentMethod: {
          type: Type.STRING,
          enum: ["PAYSTACK_ONLINE", "PAY_ON_DELIVERY", "PAY_AT_PICKUP"],
          description: "Customer's chosen payment method.",
        },
        specialInstructions: {
          type: Type.STRING,
          description: "Optional delivery or kitchen instructions.",
        },
        items: {
          type: Type.ARRAY,
          description: "Confirmed dishes and modifier IDs.",
          items: {
            type: Type.OBJECT,
            required: ["menuItemId", "quantity"],
            properties: {
              menuItemId: { type: Type.STRING },
              quantity: { type: Type.INTEGER },
              selectedModifierIds: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              specialNote: { type: Type.STRING },
            },
          },
        },
      },
    },
  },
  {
    name: "book_table",
    description: "Create a dine-in table reservation at Savora Lekki Phase 1.",
    behavior: Behavior.BLOCKING,
    parameters: {
      type: Type.OBJECT,
      required: ["customerName", "customerPhone", "partySize", "dateTime"],
      properties: {
        customerName: { type: Type.STRING },
        customerPhone: { type: Type.STRING },
        partySize: { type: Type.INTEGER },
        dateTime: {
          type: Type.STRING,
          description: "ISO-8601 date and time in Africa/Lagos (WAT).",
        },
        seatingPreference: {
          type: Type.STRING,
          enum: ["INDOOR", "OUTDOOR_LOUNGE", "VIP_PRIVATE", "NO_PREFERENCE"],
        },
        specialOccasion: { type: Type.STRING },
      },
    },
  },
  {
    name: "check_order_status",
    description:
      "Fetch live preparation and delivery status for an SV order code.",
    behavior: Behavior.BLOCKING,
    parameters: {
      type: Type.OBJECT,
      required: ["orderCode"],
      properties: {
        orderCode: {
          type: Type.STRING,
          description: "Order code such as SV-4821.",
        },
      },
    },
  },
  {
    name: "navigate_ui",
    description:
      "Open or scroll to a storefront section, cart drawer, checkout modal, or order tracker.",
    behavior: Behavior.BLOCKING,
    parameters: {
      type: Type.OBJECT,
      required: ["target"],
      properties: {
        target: {
          type: Type.STRING,
          enum: [
            "menu",
            "cart",
            "checkout",
            "reservations",
            "tracker",
            "about",
          ],
        },
        categorySlug: { type: Type.STRING },
        orderCode: { type: Type.STRING },
      },
    },
  },
];
