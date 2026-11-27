"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-[#FAF9F6] px-4 text-[#1E2422]">
        <div className="max-w-md space-y-4 rounded-3xl border border-[#E2DFD7] bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-700">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-semibold text-[#0B2B26]">
            Savora encountered an unexpected error
          </h1>
          <p className="text-sm text-[#5C6460]">
            The error has been logged to our monitoring console.
          </p>
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-2 rounded-full bg-[#D98E2F] px-6 py-2.5 text-sm font-semibold text-white"
          >
            <RotateCcw className="h-4 w-4" />
            Reload Savora
          </button>
        </div>
      </body>
    </html>
  );
}
