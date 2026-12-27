import { getPage } from "@/lib/callbacks";
import { endCall, refused, reserveCall } from "@/lib/limits";
import { linkFor } from "@/lib/links";
import { ensureReader, currentReader, isId } from "@/lib/reader";
import { badRequest, failure } from "@/lib/respond";
import { parsePage, readJson } from "@/lib/validate";

/**
 * Books a line before the call, then looks for an idea that another of the reader's books shares.
 * A callback must belong to this reader, be due and be unanswered.
 */
export async function POST(request: Request) {
  const { pageId, page: reading } = await readJson(request);
  if (pageId != null && !isId(pageId)) return badRequest("Which page is this call about?");
  try {
    const reader = await ensureReader();
    let page = parsePage(reading);
    if (pageId) {
      const saved = await getPage(reader, pageId);
      if (!saved || saved.callback || saved.dueAt > new Date()) return badRequest("This book isn't calling right now.");
      page = saved;
    }
    if (!page) return badRequest("Which page is this call about?");
    const refusal = await reserveCall(request, reader, pageId ?? null);
    if (refusal) return refused(refusal);
    return Response.json({ link: await linkFor(reader, page) }, { status: 201 });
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
