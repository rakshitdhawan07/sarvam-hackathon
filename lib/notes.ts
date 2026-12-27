import type { Idea, JudgedIdea, Mark } from "./types";

/** An unsure mark says nothing reliable, so the book isn't told about it. */
const LAST_TIME: Partial<Record<Mark, string>> = {
  remembered: "recalled alone last time",
  nudged: "needed a hint last time",
  not_mentioned: "missed last time",
};

const slipped = ({ mark }: JudgedIdea) => mark === "nudged" || mark === "not_mentioned";

/** The book's private notes. On a callback they also say how the first call went. */
export function bookNotes(ideas: Idea[], last?: JudgedIdea[]) {
  const notes = ideas.map((idea, i) => {
    const before = LAST_TIME[last?.find((m) => m.id === idea.id)?.mark ?? "unsure"];
    return `${i + 1}. ${idea.statement}${before ? ` [${before}]` : ""}`;
  });
  if (last?.length) {
    notes.push(
      "This is your second call about this page. The words in [brackets] are private: never read them out, and don't mention any idea before step 3.",
      "In step 3, choose from the ideas the reader has not mentioned today. Prefer one marked [missed last time], then one marked [needed a hint last time]. Your question must not contain the answer.",
      "Never say what the reader did or didn't recall last time.",
    );
  }
  return notes.join("\n");
}

/** Shows the book remembers the first call, without hinting at what was on the page. */
export function callbackGreeting(book: string, where: string, last: JudgedIdea[]) {
  const memory = last.some(slipped)
    ? " Something slipped past us then, so I've kept a question for you."
    : last.length && last.every((m) => m.mark === "remembered")
      ? " You remembered all of it then."
      : "";
  return `Hi, it's your book again, ${book}. I'm an AI voice. You told me about ${where} a little while ago.${memory} First, what still stays with you? Hindi, English or a mix, whatever is easy.`;
}
