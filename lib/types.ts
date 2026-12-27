export type Idea = {
  id: string;
  /** The idea in one plain sentence. */
  statement: string;
  /** Exact words from the page that support it. */
  quote: string;
};

export type Line = { who: "reader" | "book"; text: string };

/**
 * "remembered" means unaided. "nudged" means it came back only after the book
 * asked about something specific, so it never counts as unaided recall.
 */
export type Mark = "remembered" | "nudged" | "unsure" | "not_mentioned";

export type JudgedIdea = { id: string; mark: Mark };

export type Page = { book: string; where: string; ideas: Idea[] };

export const MARKS: readonly Mark[] = ["remembered", "nudged", "unsure", "not_mentioned"];

/** An idea on this page that makes the same point as one the reader kept from another book. */
export type Link = { ideaId: string; book: string; statement: string; shared: string };
