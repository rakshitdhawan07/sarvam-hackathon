import { judgeCall } from "@/lib/judge";
import { closedInProduction, failure } from "@/lib/sarvam";
import { parseIdeas, parseLines, readJson } from "@/lib/validate";

export async function POST(request: Request) {
  const closed = closedInProduction();
  if (closed) return closed;

  const body = await readJson(request);
  const ideas = parseIdeas(body.ideas);
  const lines = parseLines(body.lines);
  if (!ideas || !lines) {
    return Response.json({ error: "Send the call's lines and 1 to 10 ideas." }, { status: 400 });
  }
  try {
    return Response.json({ marks: await judgeCall(lines, ideas) });
  } catch (error) {
    return failure(error);
  }
}
