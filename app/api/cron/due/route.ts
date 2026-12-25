import { createHash, timingSafeEqual } from "node:crypto";
import { ringDueReaders } from "@/lib/push";
import { failure } from "@/lib/sarvam";

const hash = (s: string) => createHash("sha256").update(s).digest();

/** Called every few minutes by a scheduler that knows CRON_SECRET. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get("authorization") ?? "";
  if (!secret || !timingSafeEqual(hash(given), hash(`Bearer ${secret}`))) {
    return Response.json({ error: "Not allowed." }, { status: 401 });
  }
  try {
    return Response.json(await ringDueReaders());
  } catch (error) {
    return failure(error, 500);
  }
}
