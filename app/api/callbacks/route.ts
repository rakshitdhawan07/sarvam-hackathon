import { savePage } from "@/lib/callbacks";
import { parseSubscription, saveSubscription } from "@/lib/push";
import { ensureReader } from "@/lib/reader";
import { closedInProduction, failure } from "@/lib/sarvam";
import { parseMarks, parsePage, readJson } from "@/lib/validate";

/** The reader asked the book to call back. */
export async function POST(request: Request) {
  const closed = closedInProduction();
  if (closed) return closed;

  const body = await readJson(request);
  const page = parsePage(body.page);
  const marks = page && parseMarks(body.marks, page.ideas);
  const subscription = body.subscription == null ? null : parseSubscription(body.subscription);
  if (!page || !marks || (body.subscription != null && !subscription)) {
    return Response.json({ error: "That callback request was incomplete." }, { status: 400 });
  }
  try {
    const reader = await ensureReader();
    if (subscription) await saveSubscription(reader, subscription);
    return Response.json(await savePage(reader, page, marks), { status: 201 });
  } catch (error) {
    return failure(error, 500);
  }
}
