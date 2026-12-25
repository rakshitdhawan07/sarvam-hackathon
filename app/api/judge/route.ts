import { judgeRecall } from "@/lib/judge";
import { closedInProduction, failure } from "@/lib/sarvam";
import type { Idea } from "@/lib/types";

export async function POST(request: Request) {
  const closed = closedInProduction();
  if (closed) return closed;

  const body = (await request.json().catch(() => null)) as { retelling?: unknown; ideas?: Idea[] } | null;
  const ideas = body?.ideas;
  if (
    typeof body?.retelling !== "string" ||
    body.retelling.length > 20_000 ||
    !Array.isArray(ideas) ||
    ideas.length < 1 ||
    ideas.length > 10 ||
    !ideas.every((i) => typeof i?.id === "string" && typeof i?.statement === "string")
  ) {
    return Response.json({ error: "Send a retelling and 1 to 10 ideas." }, { status: 400 });
  }
  if (!body.retelling.trim()) {
    return Response.json({ marks: ideas.map(({ id }) => ({ id, probability: 0, mark: "not_mentioned" })) });
  }
  try {
    return Response.json({ marks: await judgeRecall(body.retelling, ideas) });
  } catch (error) {
    return failure(error);
  }
}
