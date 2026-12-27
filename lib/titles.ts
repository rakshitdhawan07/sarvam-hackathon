/** What a page is saved under when the reader gives no title. */
export const UNTITLED = "Your book";

/** Used when the page has no printed number. */
export const JUST_READ = "the page you just read";

/** The same place, worded for days afterwards. */
export const laterPlace = (where: string) => (where === JUST_READ ? "the page you read" : where);

/** "The Autobiography" and "autobiography" are the same book. */
export const plainTitle = (title: string) =>
  title.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim().replace(/^(the|a|an) (?=\S)/, "");

export const isUntitled = (title: string) => plainTitle(title) === plainTitle(UNTITLED);
