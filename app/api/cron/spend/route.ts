import { hasCronSecret } from "@/lib/cron-auth";
import { spending } from "@/lib/limits";
import { failure } from "@/lib/respond";

/** How much has been used, for whoever holds CRON_SECRET. */
export async function GET(request: Request) {
  if (!hasCronSecret(request)) return Response.json({ error: "Not allowed." }, { status: 401 });
  try {
    return Response.json(await spending());
  } catch (error) {
    return failure(error);
  }
}
