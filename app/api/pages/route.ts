import { findIdeas } from "@/lib/ideas";
import { bookText, printedPageNumber, type Block } from "@/lib/page-text";
import { refused, reservePage } from "@/lib/limits";
import { ensureReader } from "@/lib/reader";
import { failure, Shown } from "@/lib/respond";
import { sarvam } from "@/lib/sarvam";

export const maxDuration = 120;
const DONE = new Set(["completed", "partially_completed", "failed", "rejected"]);
const TYPES = new Set(["image/jpeg", "image/png"]);

/** Page photo in, page text and checked ideas out. PDFs arrive as a picture of the chosen page. */
export async function POST(request: Request) {
  const file = (await request.formData().catch(() => null))?.get("page");
  if (!(file instanceof File) || !TYPES.has(file.type) || file.size > 10 * 1024 * 1024) {
    return Response.json({ error: "Send a JPG or PNG under 10 MB." }, { status: 400 });
  }

  try {
    const refusal = await reservePage(request, await ensureReader());
    if (refusal) return refused(refusal);

    const { docAi } = sarvam();
    const job = await docAi.parse({ file: [file], language: "en-IN", output_format: "md", auto_orient: true });
    const deadline = Date.now() + 90_000;
    let status: string = job.status;
    while (!DONE.has(status)) {
      if (Date.now() > deadline) throw new Shown("Reading the page took too long. Please try again.");
      await new Promise((resolve) => setTimeout(resolve, 2000));
      status = (await docAi.getStatus(job.job_id)).status;
    }
    if (status === "failed" || status === "rejected") {
      throw new Shown("The page could not be read. Try a flatter, brighter photo.");
    }

    const results = (await docAi.getResults(job.job_id)) as unknown as {
      documents: { pages: { blocks: Block[] }[] }[];
    };
    const pages = results.documents.flatMap((doc) => doc.pages);
    const text = pages.map((page) => bookText(page.blocks)).join("\n\n").trim();
    const pageNumber = pages.length === 1 ? printedPageNumber(pages[0].blocks) : null;
    if (!text) throw new Shown("No text was found on this page.");
    return Response.json({ text, pageNumber, ...(await findIdeas(text)) });
  } catch (error) {
    return failure(error);
  }
}
