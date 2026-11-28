import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

export const VOICE_SESSION_COOKIE = "sv_voice_session";

const DEV_FALLBACK_SECRET = crypto
  .createHash("sha256")
  .update(process.cwd() + "::savora-dev-voice-secret")
  .digest("hex");

function getVoiceSecret(): string {
  const configured =
    process.env.VOICE_WEBHOOK_SECRET || process.env.AUTH_SECRET;
  if (configured && configured.length > 0) return configured;

  if (process.env.NODE_ENV !== "production") {
    return DEV_FALLBACK_SECRET;
  }

  throw new Error(
    "VOICE_WEBHOOK_SECRET (or AUTH_SECRET) is not configured in production."
  );
}

function timingSafeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Call inside POST /api/voice/session right after minting an ephemeral
 * WebRTC key so browser-proxied tool calls are authorized cleanly.
 */
export function signVoiceSessionCookie(sessionId: string): string {
  const secret = getVoiceSecret();
  const expiresAt = Date.now() + 15 * 60 * 1000; // 15 minutes
  const payload = `${sessionId}.${expiresAt}`;
  const sig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("hex");
  return `${payload}.${sig}`;
}

export function getVerifiedVoiceSessionId(
  token: string | undefined
): string | null {
  if (!token) return null;
  let secret: string;
  try {
    secret = getVoiceSecret();
  } catch {
    return null;
  }

  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const [sessionId, expiresAtRaw, providedSig] = parts;
  if (!sessionId) return null;
  const expiresAt = Number(expiresAtRaw);
  if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) return null;

  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(`${sessionId}.${expiresAtRaw}`)
    .digest("hex");

  return timingSafeEquals(providedSig, expectedSig) ? sessionId : null;
}

export function verifyVoiceSessionCookie(token: string | undefined): boolean {
  return getVerifiedVoiceSessionId(token) !== null;
}

async function authorizeVoiceRequest(req: NextRequest): Promise<boolean> {
  const expectedSecret = getVoiceSecret();

  // Path A: ElevenLabs server-to-server webhook
  const headerSecret = req.headers.get("x-voice-tool-secret");
  if (headerSecret && timingSafeEquals(headerSecret, expectedSecret)) {
    return true;
  }

  // Path B: OpenAI Realtime / Demo Text browser proxy with signed HttpOnly cookie
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(VOICE_SESSION_COOKIE)?.value;
  return verifyVoiceSessionCookie(sessionToken);
}

export function createVoiceToolHandler<
  TInput extends z.ZodTypeAny,
  TOutput extends Record<string, unknown>,
>(
  schema: TInput,
  executor: (input: z.infer<TInput>, req: NextRequest) => Promise<TOutput>
) {
  return async function POST(req: NextRequest): Promise<NextResponse> {
    try {
      const authorized = await authorizeVoiceRequest(req);
      if (!authorized) {
        return NextResponse.json(
          { ok: false, error: "Unauthorized voice tool request." },
          { status: 401 }
        );
      }

      const rawBody: unknown = await req.json();
      const parsed = schema.safeParse(rawBody);

      if (!parsed.success) {
        return NextResponse.json(
          {
            ok: false,
            error: "Validation failed",
            issues: parsed.error.issues.map((i) => ({
              field: i.path.join("."),
              message: i.message,
            })),
          },
          { status: 400 }
        );
      }

      const result = await executor(parsed.data, req);
      return NextResponse.json(result, { status: 200 });
    } catch (error) {
      console.error("[VOICE_TOOL_ERROR]", error);
      const message =
        process.env.NODE_ENV === "production"
          ? "Voice tool execution failed."
          : error instanceof Error
            ? error.message
            : "Unexpected tool error";
      return NextResponse.json({ ok: false, error: message }, { status: 500 });
    }
  };
}
