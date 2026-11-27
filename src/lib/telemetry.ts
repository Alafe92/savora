import * as Sentry from "@sentry/nextjs";
import { SpanStatusCode, trace, type Attributes } from "@opentelemetry/api";

const tracer = trace.getTracer("savora");

/**
 * Wraps an async server operation in an OpenTelemetry active span and
 * records exceptions onto both the OTel span and Sentry.
 */
export function measureSpan<T>(
  name: string,
  attributes: Attributes,
  operation: () => Promise<T>
): Promise<T> {
  return tracer.startActiveSpan(name, { attributes }, async (span) => {
    try {
      const result = await operation();
      span.setStatus({ code: SpanStatusCode.OK });
      return result;
    } catch (error) {
      if (error instanceof Error) {
        span.recordException(error);
      }
      span.setStatus({
        code: SpanStatusCode.ERROR,
        message: error instanceof Error ? error.message : String(error),
      });
      Sentry.captureException(error, {
        tags: { spanName: name },
      });
      throw error;
    } finally {
      span.end();
    }
  });
}
