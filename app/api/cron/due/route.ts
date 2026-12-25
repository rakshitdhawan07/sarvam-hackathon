import { hasCronSecret } from "@/lib/cron-auth";
import { ringDueReaders } from "@/lib/push";
import { failure } from "@/lib/respond";

/** Called every few minutes by a scheduler that knows CRON_SECRET. */
export async function GET(request: Request) {
  if (!hasCronSecret(request)) return Response.json({ error: "Not allowed." }, { status: 401 });
  try {
    return Response.json(await ringDueReaders());
  } catch (error) {
    return failure(error);
  }
}
