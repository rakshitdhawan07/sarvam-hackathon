/** Smooths over differences that OCR and typography introduce, not wording. */
function normalise(text: string) {
  return text
    .normalize("NFKC")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/(\p{L})-\s*\n\s*(\p{L})/gu, "$1$2")
    .replace(/[*_#>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/** True only if the quote really appears in the page. */
export function quoteIsOnPage(quote: string, page: string) {
  const q = normalise(quote);
  return q.length >= 12 && normalise(page).includes(q);
}
