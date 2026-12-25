import { judgeCall } from "@/lib/judge";
import { hasRecentCall, refused, reserveJudge } from "@/lib/limits";
import { ensureReader } from "@/lib/reader";
import { failure } from "@/lib/respond";
import { parseIdeas, parseLines, readJson } from "@/lib/validate";

export async function POST(request: Request) {
  const body = await readJson(request);
  const ideas = parseIdeas(body.ideas);
  const lines = parseLines(body.lines);
  if (!ideas || !lines) {
    return Response.json({ error: "Send the call's lines and 1 to 10 ideas." }, { status: 400 });
  }
  try {
    const reader = await ensureReader();
    if (!(await hasRecentCall(reader))) return Response.json({ error: "Take a call first." }, { status: 403 });
    const refusal = await reserveJudge(request, reader);
    if (refusal) return refused(refusal);
    return Response.json({ marks: await judgeCall(lines, ideas) });
  } catch (error) {
    return failure(error);
  }
}
