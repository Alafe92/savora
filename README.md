# Savora — AI-Voice-Powered Restaurant Commerce Platform

**Savora** is a production-grade Nigerian restaurant storefront, real-time Voice AI ordering & table reservation concierge, Kitchen Display System (KDS), and Admin Analytics console built with Next.js 16 (App Router), React 19, TypeScript (`strict: true`), Tailwind CSS v4, Prisma + PostgreSQL, Zustand, Paystack, and Auth.js v5.

White-label any brand details, currency rates, VAT, hours, and concierge persona from a single file: [`src/config/brand.ts`](src/config/brand.ts).

---

## Core Capabilities

- **Customer Storefront (`/`):**
  - Sticky navbar with Lekki Phase 1 open/closed status, `₦ NGN / $ USD` display switcher, and animated bag badge.
  - Asymmetric hero with live Lagos WAT clock, hard operational facts, and live 4-step order flow preview.
  - Interactive menu with category filters, search (including Nigerian aliases like `dodo`, `suya`, `abula`, `zobo`), spice & dietary filters, live 86 out-of-stock enforcement, and full Modifier Modal (Portion Size, Protein, Swallow, Extras, Drinks).
  - Slide-over **Cart Drawer** and dedicated **`/checkout`** page supporting 10 Lagos delivery zones, promo codes (`SAVORA10`, `LEKKI5`), Paystack, optional Stripe Checkout, Pay on Delivery/Pickup, and printable receipts.
  - **Live Order Tracker (`/track/[orderCode]`):** 5-stage progress stepper updated in real time via Server-Sent Events (`/api/orders/[orderCode]/events`).
- **Pluggable Voice AI Concierge Studio (`#talk-to-ai` + Floating Widget):**
  - **Primary (`elevenlabs`):** `@elevenlabs/react` WebRTC (`useConversation`) with browser Client Tools (`add_to_cart`, `update_cart_item`, `remove_from_cart`, `get_cart_summary`, `navigate_ui`) and authenticated Server Webhook Tools.
  - **Secondary (`openai-realtime`):** Native browser `RTCPeerConnection` + `RTCDataChannel` using server-minted ephemeral secrets (`/api/voice/session`) and HMAC-signed `sv_voice_session` HttpOnly cookies.
  - **Fallback (`demo-text`):** Full text-chat + Web Speech API (`SpeechRecognition` & `speechSynthesis`) backed by `/api/voice/chat`—works locally with **zero external API keys**.
- **Kitchen Display System (`/kitchen`):**
  - Role-protected dark-mode 3-column ticket board (`New Incoming`, `On Fire / Preparing`, `Ready & Out for Dispatch`) with Web Audio chime alerts, ticking prep timers, and live SSE ticket sync.
- **Admin & AI Analytics Console (`/admin`):**
  - Role-protected KPI overview, Menu & 1-click **86 Out-of-Stock** inventory switches, Lagos Delivery Zone manager, Table Reservations manager, and Voice Call Transcript & Tool Inspector.

---

## 1. Local Setup & PostgreSQL (Supabase or Neon)

1. **Install dependencies:**
   ```bash
   pnpm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
   Set `DATABASE_URL` and `DIRECT_URL` from your Supabase or Neon PostgreSQL project, plus `AUTH_SECRET` (`openssl rand -base64 32`) and `VOICE_WEBHOOK_SECRET`.

3. **Push Prisma schema & seed Nigerian menu + Lagos zones:**
   ```bash
   npx prisma generate
   npx prisma db push
   pnpm db:seed
   ```
   This seeds 7 categories, 21 authentic Nigerian dishes (including 1 intentional out-of-stock item), 5 reusable modifier groups, 10 Lagos delivery zones, sample `SV-` orders, reservations, voice call logs, and staff users.

4. **Run the development server:**
   ```bash
   pnpm dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

---

## 2. Staff Accounts (`/login`, `/kitchen`, `/admin`)

Default development seed credentials (override via `.env.local` before seeding):
- **Admin (`/admin` & `/kitchen`):** `admin@savora.ng` / `ChangeMeAdmin123!`
- **Kitchen (`/kitchen`):** `kitchen@savora.ng` / `ChangeMeKitchen123!`

---

## 3. Voice AI Setup

### Option A: Zero-Key Local Mode (`demo-text`)
Leave `NEXT_PUBLIC_VOICE_DEFAULT_PROVIDER="demo-text"` in `.env.local`. Guests can click sample prompts, type, or use browser Web Speech voice recognition/synthesis immediately.

### Option B: ElevenLabs Conversational AI (Primary WebRTC)
1. Create an agent in the ElevenLabs dashboard using [`config/elevenlabs-agent.json`](config/elevenlabs-agent.json) as your blueprint.
2. Replace `https://YOUR_APP_DOMAIN` and `YOUR_VOICE_WEBHOOK_SECRET` in your agent's webhook tools (`search_menu`, `check_delivery_zone`, `submit_order`, `book_table`, `check_order_status`), and register the 5 client tools (`add_to_cart`, `update_cart_item`, `remove_from_cart`, `get_cart_summary`, `navigate_ui`).
3. Set in `.env.local`:
   ```env
   NEXT_PUBLIC_VOICE_DEFAULT_PROVIDER="elevenlabs"
   ELEVENLABS_API_KEY="your-elevenlabs-api-key"
   NEXT_PUBLIC_ELEVENLABS_AGENT_ID="your-agent-id"
   VOICE_WEBHOOK_SECRET="your-shared-secret"
   ```

### Option C: OpenAI Realtime API (Secondary WebRTC)
1. Set `OPENAI_API_KEY` and `VOICE_WEBHOOK_SECRET` in `.env.local` (and optionally set `NEXT_PUBLIC_VOICE_DEFAULT_PROVIDER="openai-realtime"`).
2. `POST /api/voice/session` mints a short-lived ephemeral key from `https://api.openai.com/v1/realtime/client_secrets` using [`config/openai-realtime-session.json`](config/openai-realtime-session.json) and Savora's dynamic system prompt (`src/lib/voice/system-prompt.ts`), while setting the HttpOnly `sv_voice_session` cookie so browser tool calls stay authorized without exposing secrets.

---

## 4. Payments & Notifications

- **Paystack (Primary NGN):** Add `PAYSTACK_SECRET_KEY` and `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY`. Point your Paystack Webhook URL to `https://your-domain.com/api/payments/paystack/webhook` (verified via HMAC-SHA512 `x-paystack-signature`). When `PAYSTACK_SECRET_KEY` is omitted locally, Savora provides a built-in payment verification simulator on `/track/[orderCode]`.
- **Stripe (Optional USD):** Add `STRIPE_SECRET_KEY` to enable international USD Checkout sessions.
- **Notifications:** Set `RESEND_API_KEY` for email receipts and `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_WHATSAPP_FROM` (or `WHATSAPP_CLOUD_TOKEN` + `WHATSAPP_PHONE_NUMBER_ID`) for WhatsApp alerts. In development without keys, alerts log cleanly to the server console.

---

## 5. Observability (Sentry + OpenTelemetry)

- **Sentry (`@sentry/nextjs`):** Configured via [`src/instrumentation.ts`](src/instrumentation.ts), [`src/instrumentation-client.ts`](src/instrumentation-client.ts), [`src/app/global-error.tsx`](src/app/global-error.tsx), and `withSentryConfig` in [`next.config.ts`](next.config.ts). Add `SENTRY_DSN` and `NEXT_PUBLIC_SENTRY_DSN` to `.env.local` (plus `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` for CI source map uploads).
- **OpenTelemetry (`@opentelemetry/api` + `@vercel/otel`):** Custom commerce spans (`order.quote`, `order.create`, `reservation.create`) are emitted via [`src/lib/telemetry.ts`](src/lib/telemetry.ts) (`measureSpan`). When `VERCEL_OTEL="true"` or `OTEL_EXPORTER_OTLP_ENDPOINT` is set, `@vercel/otel` owns the `TracerProvider` and Sentry automatically sets `enableOpenTelemetrySetup: false` to avoid duplicate provider conflicts.

---

## Verification Scripts

```bash
pnpm typecheck   # npx tsc --noEmit
pnpm build       # Production Next.js build
```
