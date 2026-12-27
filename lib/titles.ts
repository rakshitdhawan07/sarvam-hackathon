/** What a page is saved under when the reader gives no title. */
export const UNTITLED = "Your book";

/** "The Autobiography" and "autobiography" are the same book. */
export const plainTitle = (title: string) =>
  title.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim().replace(/^(the|a|an) (?=\S)/, "");

export const isUntitled = (title: string) => plainTitle(title) === plainTitle(UNTITLED);
