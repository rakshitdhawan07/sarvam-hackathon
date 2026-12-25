import "server-only";
import { SarvamAIClient } from "sarvamai";

export function sarvam() {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new Error("SARVAM_API_KEY is not set. Copy .env.example to .env.local.");
  return new SarvamAIClient({ apiSubscriptionKey: key });
}
