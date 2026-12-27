import type { PDFDocumentProxy } from "pdfjs-dist";

export type Pdf = PDFDocumentProxy;

const MAX_FILE = 100 * 1024 * 1024;
/** Longest side of the image sent for reading, in pixels. Small print stays sharp at this size. */
const READING_SIDE = 2200;

/** Opens a PDF on this device. Nothing is uploaded. Throws a message meant for the reader. */
export async function openPdf(file: File): Promise<Pdf> {
  if (file.size > MAX_FILE) throw new Error("That PDF is over 100 MB. Take a photo of the page instead.");
  // Loaded only when someone picks a PDF. The legacy build also runs on older phones.
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs").catch(() => {
    throw new Error("The PDF reader didn't load. Check your connection and try again.");
  });
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  const data = await file.arrayBuffer().catch(() => {
    throw new Error("That PDF couldn't be opened. Try another copy.");
  });
  const loading = pdfjs.getDocument({ data, isEvalSupported: false });
  try {
    return await loading.promise;
  } catch (error) {
    void loading.destroy();
    throw new Error(
      (error as Error).name === "PasswordException"
        ? "That PDF is locked with a password. Take a photo of the page instead."
        : "That PDF couldn't be opened. Try another copy, or a photo of the page.",
    );
  }
}

/** The title inside the file, unless it is only the name of the program or document it came from. */
export async function pdfTitle(pdf: Pdf) {
  const { info } = await pdf.getMetadata().catch(() => ({ info: {} }));
  const title = String((info as { Title?: unknown }).Title ?? "").trim();
  const junk = /^(microsoft|untitled|layout|document\d*$)|\.(docx?|pdf|indd|qxd|pmd|cdr|rtf|txt)$/i;
  return title.length < 3 || title.length > 120 || junk.test(title) || !/\p{L}{2}/u.test(title) ? "" : title;
}

/** Draws one page so its longest side has this many pixels, or it fills this width. */
export async function drawPage(pdf: Pdf, number: number, canvas: HTMLCanvasElement, size: { side: number } | { width: number }) {
  const page = await pdf.getPage(number);
  const full = page.getViewport({ scale: 1 });
  const scale = "side" in size ? size.side / Math.max(full.width, full.height) : size.width / full.width;
  const viewport = page.getViewport({ scale });
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const canvasContext = canvas.getContext("2d");
  if (!canvasContext) throw new Error("This browser can't show PDFs. Take a photo of the page instead.");
  return page.render({ canvasContext, viewport });
}

/** The chosen page as a picture, so it can be read like any page photo. */
export async function pageImage(pdf: Pdf, number: number) {
  const canvas = document.createElement("canvas");
  await (await drawPage(pdf, number, canvas, { side: READING_SIDE })).promise;
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.9));
  if (!blob) throw new Error("That page couldn't be read. Try another one.");
  return new File([blob], "page.jpg", { type: "image/jpeg" });
}
