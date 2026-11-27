import * as Sentry from "@sentry/nextjs";
import { registerOTel } from "@vercel/otel";

export async function register() {
  const dsn = process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN;
  const useStandaloneVercelOtel =
    process.env.VERCEL_OTEL === "true" ||
    Boolean(process.env.OTEL_EXPORTER_OTLP_ENDPOINT);

  // Maintain exactly one OpenTelemetry TracerProvider across the runtime:
  // If @vercel/otel / OTLP collector owns tracing, set enableOpenTelemetrySetup: false on Sentry.
  if (useStandaloneVercelOtel && process.env.NEXT_RUNTIME === "nodejs") {
    registerOTel({ serviceName: "savora" });
  }

  if (process.env.NEXT_RUNTIME === "nodejs") {
    const nodeOptions: Sentry.NodeOptions = {
      dsn,
      enabled: Boolean(dsn),
      environment: process.env.NODE_ENV,
      tracesSampleRate: process.env.NODE_ENV === "production" ? 0.2 : 1.0,
      enableOpenTelemetrySetup: !useStandaloneVercelOtel,
    };
    Sentry.init(nodeOptions);
  }

  if (process.env.NEXT_RUNTIME === "edge") {
    Sentry.init({
      dsn,
      enabled: Boolean(dsn),
      environment: process.env.NODE_ENV,
      tracesSampleRate: process.env.NODE_ENV === "production" ? 0.2 : 1.0,
    });
  }
}

export const onRequestError = Sentry.captureRequestError;
