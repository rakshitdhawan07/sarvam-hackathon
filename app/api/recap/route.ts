import { hasRecentCall, refused, reserveRecap } from "@/lib/limits";
import { ensureReader } from "@/lib/reader";
import { makeRecap } from "@/lib/recap";
import { badRequest, failure } from "@/lib/respond";
import { parseIdeas, readJson } from "@/lib/validate";

export const maxDuration = 60;
/** Speech is priced by length. Five normal ideas come to about 500 characters. */
const MAX_CHARS = 1200;

/** The ideas the reader missed, spoken back in the language they used. */
export async function POST(request: Request) {
  const body = await readJson(request);
  const ideas = parseIdeas(body.ideas);
  const length = ideas?.reduce((sum, i) => sum + i.statement.length, 0) ?? 0;
  if (!ideas || ideas.length > 5 || length > MAX_CHARS || typeof body.said !== "string") return badRequest("Which ideas should the recap cover?");
  try {
    const reader = await ensureReader();
    if (!(await hasRecentCall(reader))) return Response.json({ error: "Take a call first." }, { status: 403 });
    const refusal = await reserveRecap(request, reader);
    if (refusal) return refused(refusal);
    return Response.json(await makeRecap(ideas, body.said.slice(0, 5000)));
  } catch (error) {
    return failure(error);
  }
}
