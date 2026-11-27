# MASTER ENGINEERING SPECIFICATION: AI-VOICE-POWERED RESTAURANT COMMERCE PLATFORM

## 1. ROLE & OPERATING STANDARDS
Act as a Principal Full-Stack Architect, Voice AI Systems Engineer, and Senior Product Designer. Build a production-grade, commercial-ready restaurant web application with a real-time conversational Voice AI ordering & reservation concierge—modeled after a modern authentic Nigerian dining brand (default brand: **"Mama Joy Kitchen & Grill"**, fully white-labelable via a single `src/config/brand.ts` file).

**Engineering Standards:**
- Strict TypeScript (`strict: true`), zero `any`, full Zod validation on every API route and AI tool call.
- Never trust client-side prices, totals, or payment statuses; recalculate all order totals server-side from the database.
- Never expose secret API keys to the browser; mint ephemeral WebRTC tokens or signed session URLs via server-side Route Handlers.
- Build modular, clean, responsive UI (mobile-first) with zero placeholder dead buttons. Every CTA must work end-to-end.

---

## 2. ARCHITECTURE & TECH STACK
- **Framework:** Next.js 16 (App Router, Server Actions, Turbopack), React 19, TypeScript.
- **Styling & UI:** Tailwind CSS v4, `shadcn/ui`, `lucide-react`, `framer-motion` (subtle micro-interactions & live audio waveform visualizer).
- **State Management:** Zustand (persisted cart, active voice session state, multimodal transcript, currency preference).
- **Database & ORM:** PostgreSQL (Supabase or Neon) + Prisma ORM (include a complete `prisma/seed.ts` with rich Nigerian menu items, modifier groups, Lagos delivery zones, and sample analytics).
- **Voice AI Engine (Pluggable Adapter Pattern in `src/lib/voice/`):**
  - **Primary Provider (`elevenlabs`):** `@elevenlabs/react` (`useConversation` hook over WebRTC) with **Client Tools** (for instant UI/cart updates) + **Server Webhook Tools** (for trusted DB writes, pricing, and order creation).
  - **Secondary Provider (`openai-realtime`):** OpenAI Realtime API over native browser WebRTC (`RTCPeerConnection` + DataChannel JSON events) using server-minted ephemeral tokens via `/api/voice/session`.
  - **Fallback Mode (`demo-text`):** Full text-chat + Web Speech API fallback so the app is 100% testable locally even before Voice API keys are added.
- **Payments:** Paystack SDK integration (primary for NGN) + Stripe Checkout optional toggle + "Pay on Delivery / Pickup" option.
- **Notifications:** Webhook-ready notification service (`src/lib/notifications.ts`) supporting Resend (Email) and Twilio/WhatsApp Cloud API (with clean console mock mode in development).
- **Auth (Admin/Kitchen):** NextAuth.js v5 / Auth.js (credentials + role-based middleware protecting `/admin` and `/kitchen`).

---

## 3. CORE DATABASE SCHEMA (`prisma/schema.prisma`)
Design normalized relational models for:
1. `Category`: `id`, `name`, `slug`, `sortOrder`, `isActive` (Rice Dishes, Soups & Swallows, Grilled & Suya, Platters & Sides, Small Chops, Family Combos, Drinks & Zobo).
2. `MenuItem`: `id`, `categoryId`, `name`, `slug`, `description`, `basePriceKobo` (integer, never floats!), `imageUrl`, `spiceLevel` (NONE, MILD, MEDIUM, HOT), `dietaryTags` (string[]), `prepTimeMins`, `isAvailable` (boolean — live 86 toggle), `isFeatured`, `aliases` (string[] for voice recognition matching, e.g., `["party jollof", "smoky jollof"]`).
3. `ModifierGroup` & `ModifierOption`: Reusable customization groups linked to menu items (e.g., **Portion Size**: Small/Medium/Large; **Protein**: Peppered Chicken, Grilled Turkey, Beef, Titus Fish, Croaker; **Extras**: Fried Plantain/Dodo, Coleslaw, Moi-Moi, Salad; **Drinks**: Chilled Zobo, Chapman, Malt, Coca-Cola, Water) with `priceDeltaKobo`, `isRequired`, `maxSelections`, `isAvailable`.
4. `DeliveryZone`: `id`, `state` (default: "Lagos"), `zoneName` (e.g., Lekki Phase 1, Victoria Island, Ikoyi, Ajah, Ikeja, Yaba, Surulere, Gbagada), `deliveryFeeKobo`, `estimatedMins`, `isActive`.
5. `Order` & `OrderItem`: `id`, `orderCode` (e.g., `MJ-4821`), `channel` (`VOICE_AI`, `WEB_DIRECT`, `HYBRID`), `fulfillmentType` (`DELIVERY`, `PICKUP`), `status` (`PENDING`, `CONFIRMED`, `PREPARING`, `READY`, `OUT_FOR_DELIVERY`, `COMPLETED`, `CANCELLED`), `customerName`, `customerPhone`, `customerEmail`, `deliveryZoneId`, `deliveryAddress`, `scheduledFor` (DateTime or "ASAP"), `subtotalKobo`, `deliveryFeeKobo`, `vatKobo`, `totalKobo`, `paymentMethod`, `paymentStatus`, `paystackRef`, `specialInstructions`, `voiceSessionId`.
6. `TableReservation`: `id`, `reservationCode`, `customerName`, `customerPhone`, `partySize`, `dateTime`, `seatingPreference`, `specialOccasion`, `status`, `bookedVia` (`VOICE_AI` | `WEB`).
7. `VoiceCallLog`: `id`, `sessionId`, `provider`, `durationSecs`, `transcriptJson`, `toolCallsJson`, `outcome` (`ORDER_PLACED`, `RESERVATION_BOOKED`, `INQUIRY_ONLY`, `ABANDONED`), `convertedOrderId`, `createdAt`.

---

## 4. VOICE AI CONCIERGE ARCHITECTURE & TOOL CALLING
Build the Voice AI so it does **not** just talk—it actively drives the web app and database in real time.

### A. System Prompt & Hospitality Persona (`src/lib/voice/system-prompt.ts`)
- Persona: Warm, articulate, attentive Nigerian hospitality concierge for **Mama Joy Kitchen & Grill** (Flagship: 15 Admiralty Way, Lekki Phase 1, Lagos).
- Understands Nigerian food vocabulary, aliases, and natural phrasing (e.g., "dodo" = fried plantain, "swallow", "assorted", "pepsi/malt/zobo", casual Nigerian English & light Pidgin comprehension while replying clearly and professionally).
- **Guided Upsell & Clarification Flow:**
  1. Confirm item availability via `search_menu` (never invent dishes or prices).
  2. Ask required modifiers concisely (Portion Size → Protein → Sides/Extras → Drinks) without overwhelming the caller.
  3. Call `add_to_cart` immediately as each item is agreed so the user visually sees it appear in their live Cart Drawer!
  4. Ask Fulfillment Type (`Delivery` vs. `Pickup`). If Delivery, validate location via `check_delivery_zone`. If outside Lagos (e.g., Niger State, Abuja, Ibadan), politely explain Lagos-only delivery and seamlessly offer pickup at Lekki Phase 1 with a scheduled time.
  5. Collect Customer Name, Phone Number (for SMS/WhatsApp receipt & rider contact), and Pickup/Delivery Time.
  6. Read back a concise itemized summary including exact calculated total in Naira (`₦`), ask for confirmation, and invoke `submit_order` to generate a real order code and trigger checkout/payment link.
- Supports **interruption/barge-in**, **cart modifications** ("actually change fish to turkey", "remove the salad"), **dietary/allergen queries**, **order status lookups** ("where is my order MJ-4821?"), and **table reservations**.

### B. Deterministic Tool Definitions (`src/lib/voice/tools.ts`)
Implement strictly typed Zod schemas and handlers for:
1. `search_menu(query?, category?, dietaryTag?)` → Returns ONLY `isAvailable: true` items, exact prices, and valid modifiers.
2. `add_to_cart(menuItemId, quantity, selectedModifierIds[], specialNote?)` → Updates live Zustand cart + triggers subtle UI toast/highlight.
3. `update_cart_item(cartItemId, quantity?, replaceModifiers?)` / `remove_from_cart(cartItemId)` → Live cart mutation.
4. `get_cart_summary()` → Returns authoritative subtotal, VAT, and item list.
5. `check_delivery_zone(locationQuery)` → Fuzzy-matches Lagos zones, returns `{ deliverable: boolean, zoneName, feeKobo, etaMins, fallbackPickupAddress }`.
6. `submit_order(customerName, customerPhone, fulfillmentType, deliveryZoneId?, deliveryAddress?, scheduledTime?, paymentMethod)` → Server-verified DB transaction creating `Order`, returning `orderCode`, exact `totalKobo`, and `paymentUrl` (if online payment) + auto-opening the Order Confirmation / Payment modal in the UI!
7. `book_table(customerName, customerPhone, partySize, dateTime, seatingPreference?)` → Checks capacity & creates `TableReservation`.
8. `check_order_status(orderCode)` → Looks up real-time kitchen status.
9. `navigate_ui(section)` → Smooth-scrolls or opens Menu category / Cart / Tracker when the user says "show me your soups" or "open my cart".

---

## 5. UI/UX DESIGN SYSTEM & CUSTOMER FEATURES
### Aesthetic Direction
- **Palette:** Deep Forest Emerald (`#0B2B26`) primary header/dark sections, Rich Charcoal (`#1E2422`) typography, Warm Amber Gold (`#D98E2F`) primary CTAs & highlights, Soft Cream/Off-White (`#FAF9F6`) reading surfaces, Crisp Emerald (`#15803D`) availability badges.
- **Typography:** Editorial serif display font (`Playfair Display` or `Fraunces`) for headlines paired with clean geometric sans (`Plus Jakarta Sans` or `Inter`) for UI/menu pricing.

### Pages & Components
1. **Storefront (`/`):**
   - **Sticky Glassmorphic Navbar:** Brand logo, Menu, About, AI Concierge, Book a Table, Track Order, Currency Switcher (`₦ NGN` / `$ USD` display), Live Cart Badge (animates on voice updates), and glowing **"Talk to Mama Joy AI"** CTA.
   - **Hero Section:** High-impact editorial food photography layout, value prop (*"Great Nigerian Food. One Conversation Away."*), Dual CTAs ("Start Voice Order" & "Explore Menu"), live kitchen open/closed status pill, and floating real-time voice preview card.
   - **Interactive Menu Section:** Sticky category pills, real-time search & dietary/spice filters, dish cards with spice indicators, "Out of Stock" disabled states, quick "Add" + full **Customization Modal** (Size, Protein, Extras, Notes).
   - **Embedded Flagship AI Concierge Studio (`#talk-to-ai`):**
     - Split-pane experience: **Left Pane** = Animated reactive audio orb/waveform, Mic Mute/Unmute, Language/Mode toggle (**Voice Call** ↔ **Text Chat**), live status pill (`Listening` / `Thinking` / `Speaking`), and scrolling real-time conversation transcript with tool-action chips (e.g., `✓ Added Medium Jollof Rice + Grilled Fish to cart`). **Right Pane** = **Live Synchronized Order Bag** showing items populating in real time as the user speaks, with manual `+/-` and Checkout controls!
   - **Floating Persistent Voice Widget:** Bottom-right collapsible orb/pill allowing users to talk while browsing the menu—with automatic DOM scroll/highlight when the AI recommends a dish.
   - **About & Culinary Story + AI Capabilities Grid + Table Reservation Section + Footer** (with Lekki Phase 1 map embed & hours).
2. **Slide-Over Cart & Seamless Checkout (`/checkout` or Drawer):**
   - Works identically for voice-built, manual, or hybrid carts.
   - Lagos zone selector with instant fee calculation, pickup time slot picker, Paystack inline payment / Pay on Delivery, promo code field, and instant downloadable receipt.
3. **Live Order Tracker (`/track/[orderCode]`):**
   - Animated 5-stage progress stepper (`Order Received` → `Kitchen Preparing` → `Quality Check & Packing` → `Out for Delivery / Ready for Pickup` → `Delivered`) polling or SSE-subscribed to live kitchen updates.
4. **Kitchen Display System (`/kitchen` — Protected):**
   - High-contrast dark-mode tablet-friendly ticket board organized by status columns (`NEW`, `PREPARING`, `READY`).
   - Plays a subtle chime on new incoming Voice/Web orders, displays channel badge (`🎙️ Voice AI` vs `🌐 Web`), elapsed prep timer (turns amber/red if overdue), and 1-click status advancement buttons.
5. **Admin & AI Analytics Dashboard (`/admin` — Protected):**
   - **KPI Cards:** Today's Revenue, Total Orders, Voice AI Conversion Rate, Avg. Voice Order Value, Active Reservations.
   - **Menu & 86 Inventory Manager:** CRUD menu items + instant 1-click `In Stock / Out of Stock` switch that immediately prevents the Voice AI from selling out-of-stock dishes.
   - **Delivery Zone Manager:** Edit Lagos zones, fees, and ETAs.
   - **Voice Call Inspector:** Browse call logs, full transcripts, tool calls executed, and conversion outcomes.

---

## 6. PHASED EXECUTION PLAN (EXECUTE ONE PHASE AT A TIME)
Do NOT attempt to dump the entire app in one response. Follow this exact sequence and pause after each phase to verify TypeScript compilation (`npx tsc --noEmit`) before moving on:

- **Phase 1 — Project Scaffold, Config & Database:** Initialize Next.js 16 + Tailwind v4 + `shadcn/ui`, create `brand.ts`, `prisma/schema.prisma`, comprehensive `prisma/seed.ts` (18+ authentic Nigerian dishes, modifiers, 10 Lagos delivery zones), and `.env.example`.
- **Phase 2 — Core APIs & Business Logic:** Build Zod-validated REST/Server Action endpoints for Menu, Delivery Zone checker, Server-verified Order Creation, Paystack initialization/webhook verification, Reservations, and Order Tracking.
- **Phase 3 — Customer Storefront & Cart UX:** Build the complete responsive storefront (`/`), interactive Menu + Modifier Modal, Zustand Cart Drawer, Checkout Flow, Table Booking Modal, and Live Order Tracker (`/track/[orderCode]`).
- **Phase 4 — Real-Time Voice AI Concierge & Live Cart Sync:** Implement the pluggable Voice AI adapter (`@elevenlabs/react` WebRTC + OpenAI Realtime WebRTC + Text Fallback), `/api/voice/session` ephemeral token endpoint, system prompt builder, all 9 Client/Server tools, the split-pane AI Concierge Studio with live audio waveform, and the persistent floating widget.
- **Phase 5 — Kitchen Display System (KDS) & Admin Portal:** Implement Auth.js protection, `/kitchen` live ticket board with audio notifications and SSE/polling updates, and `/admin` dashboard (Analytics, Menu/86 Inventory Manager, Delivery Zones, Voice Call Transcript Inspector).
- **Phase 6 — Hardening & Polish:** Add loading skeletons, error boundaries, rate limiting on voice session minting, accessibility (ARIA labels, keyboard nav), mobile layout QA, and a complete `README.md` with step-by-step setup instructions for Supabase, ElevenLabs/OpenAI Realtime, and Paystack.

**START NOW WITH PHASE 1.** First output your proposed folder structure, then generate all Phase 1 files cleanly.