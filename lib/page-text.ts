export type Block = { text?: string; layout_tag?: string; reading_order: number };

/**
 * Document AI writes its own description of pictures. Those words are not the
 * book's, so they must never reach idea finding or the quote check.
 */
const NOT_BOOK_TEXT = new Set([
  "image", "photograph", "chart", "diagram", "advertisement", "signature",
  "header", "footer", "page-number", "folio",
]);
const PAGE_NUMBER_TAGS = new Set(["page-number", "folio", "header", "footer"]);

export function bookText(blocks: Block[]) {
  return [...blocks]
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
