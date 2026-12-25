import { getPage } from "@/lib/callbacks";
import { endCall, refused, reserveCall } from "@/lib/limits";
import { ensureReader, currentReader, isId } from "@/lib/reader";
import { badRequest, failure } from "@/lib/respond";
import { readJson } from "@/lib/validate";

/** Books a line before the call. A callback must belong to this reader, be due and be unanswered. */
export async function POST(request: Request) {
  const { pageId } = await readJson(request);
  if (pageId != null && !isId(pageId)) return badRequest("Which page is this call about?");
  try {
    const reader = await ensureReader();
    if (pageId) {
      const page = await getPage(reader, pageId);
      if (!page || page.callback || page.dueAt > new Date()) return badRequest("This book isn't calling right now.");
    }
    const refusal = await reserveCall(request, reader, pageId ?? null);
    return refusal ? refused(refusal) : Response.json({ ok: true }, { status: 201 });
  } catch (error) {
    return failure(error);
  }
}

/** The call is over. */
export async function DELETE() {
  try {
    const reader = await currentReader();
    if (reader) await endCall(reader);
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
