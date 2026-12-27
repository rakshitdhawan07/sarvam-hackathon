import { hasPreviewLeft, savePage } from "@/lib/callbacks";
import { parseSubscription, saveSubscription } from "@/lib/push";
import { ensureReader } from "@/lib/reader";
import { hasRecentCall } from "@/lib/limits";
import { failure } from "@/lib/respond";
import { parseMarks, parsePage, readJson } from "@/lib/validate";

/** The reader asked the book to call back. */
export async function POST(request: Request) {
  const body = await readJson(request);
  const page = parsePage(body.page);
  const marks = page && parseMarks(body.marks, page.ideas);
  const subscription = body.subscription == null ? null : parseSubscription(body.subscription);
  if (!page || !marks || (body.subscription != null && !subscription)) {
    return Response.json({ error: "That callback request was incomplete." }, { status: 400 });
  }
  try {
    const reader = await ensureReader();
    if (!(await hasRecentCall(reader))) return Response.json({ error: "Take a call first." }, { status: 403 });
    const preview = body.preview === true;
    if (preview && !(await hasPreviewLeft(reader))) {
      return Response.json(
        { error: "You've used today's previews. Your book can still call you in two days." },
        { status: 429 },
      );
    }
    if (subscription) await saveSubscription(reader, subscription);
    return Response.json(await savePage(reader, page, marks, preview), { status: 201 });
  } catch (error) {
    return failure(error);
  }
}
