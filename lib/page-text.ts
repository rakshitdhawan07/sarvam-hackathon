export type Block = { text?: string; layout_tag?: string; reading_order: number; bbox_norm?: number[] };

/**
 * Document AI writes its own description of pictures. Those words are not the
 * book's, so they must never reach idea finding or the quote check.
 */
const NOT_BOOK_TEXT = new Set([
  "image", "photograph", "chart", "diagram", "advertisement", "signature",
  "header", "footer", "page-number", "folio",
]);
const PAGE_NUMBER_TAGS = new Set(["page-number", "folio", "header", "footer"]);

/**
 * A narrow strip touching the photo's side is the facing page, cut off.
 * Document AI completes its half-visible sentences with words nobody can see,
 * and those would pass the quote check.
 */
function isCutOffStrip({ bbox_norm: box }: Block) {
  if (box?.length !== 4) return false;
  const [left, , right] = box;
  return right - left < 0.25 && (left <= 0.02 || right >= 0.98);
}

export function bookText(blocks: Block[]) {
  return blocks
    .filter((b) => !isCutOffStrip(b))
    .sort((a, b) => a.reading_order - b.reading_order)
    .filter((b) => !NOT_BOOK_TEXT.has(b.layout_tag ?? ""))
    .map((b) => b.text?.trim() ?? "")
    .filter(Boolean)
    .join("\n");
}

/** The printed page number, only when it stands alone in the page's margins. */
export function printedPageNumber(blocks: Block[]) {
  const numbers = blocks
    .filter((b) => PAGE_NUMBER_TAGS.has(b.layout_tag ?? ""))
    .map((b) => b.text?.trim() ?? "")
    .filter((t) => /^\d{1,4}$/.test(t));
  return numbers.length === 1 ? Number(numbers[0]) : null;
}
