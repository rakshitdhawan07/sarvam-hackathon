export type Idea = {
  id: string;
  /** The idea in one plain sentence. */
  statement: string;
  /** Exact words from the page that support it. */
  quote: string;
};

export type Mark = "remembered" | "unsure" | "not_mentioned";

export type JudgedIdea = { id: string; probability: number; mark: Mark };
