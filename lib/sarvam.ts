import "server-only";
import { SarvamAIClient } from "sarvamai";

export function sarvam() {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new Error("SARVAM_API_KEY is not set. Copy .env.example to .env.local.");
  return new SarvamAIClient({ apiSubscriptionKey: key });
}

/**
 * These routes spend credits and have no per-visitor caps yet, so they stay
 * closed on any deployed build until the caps exist.
 */
export function closedInProduction(): Response | null {
  if (process.env.NODE_ENV !== "production") return null;
  return Response.json({ error: "Not open to the public yet." }, { status: 503 });
}

export function failure(error: unknown, status = 502) {
  console.error(error);
  const message = error instanceof Error ? error.message : "Something went wrong.";
  return Response.json({ error: message }, { status });
}
