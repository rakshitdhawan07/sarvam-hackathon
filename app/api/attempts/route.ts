import { getPage, saveAttempt } from "@/lib/callbacks";
import { currentReader, isId } from "@/lib/reader";
import { closedInProduction, failure } from "@/lib/sarvam";
import { parseMarks, readJson } from "@/lib/validate";

/** Saves a callback's result, or the reader's correction to either result. */
export async function PUT(request: Request) {
  const closed = closedInProduction();
  if (closed) return closed;

  const body = await readJson(request);
  const { pageId, kind } = body;
  if (!isId(pageId) || (kind !== "first" && kind !== "callback")) {
    return Response.json({ error: "Which page was this?" }, { status: 400 });
  }
  try {
    const reader = await currentReader();
    const page = reader && (await getPage(reader, pageId));
    if (!page) return Response.json({ error: "That page isn't yours or no longer exists." }, { status: 404 });
    const marks = parseMarks(body.marks, page.ideas);
    if (!marks) return Response.json({ error: "Those marks don't match the page." }, { status: 400 });
    await saveAttempt(pageId, kind, marks);
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error, 500);
  }
}
