import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

const hash = (s: string) => createHash("sha256").update(s).digest();

export function hasCronSecret(request: Request) {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get("authorization") ?? "";
  return !!secret && timingSafeEqual(hash(given), hash(`Bearer ${secret}`));
}
