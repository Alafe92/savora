import { NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { ZodError } from "zod";
import { CommerceValidationError } from "@/lib/services/order-service";

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        ok: false,
        error: "Validation failed",
        issues: error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 }
    );
  }

  if (error instanceof CommerceValidationError) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: error.statusCode }
    );
  }

  console.error("[API_ERROR]", error);
  Sentry.captureException(error);

  const message =
    process.env.NODE_ENV === "production"
      ? "An unexpected server error occurred."
      : error instanceof Error
        ? error.message
        : "An unexpected server error occurred";

  return NextResponse.json({ ok: false, error: message }, { status: 500 });
}
