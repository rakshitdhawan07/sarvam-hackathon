import type { Idea } from "./types";

/** Benjamin Franklin's Autobiography, public domain, Project Gutenberg #20203. Trimmed. */
export const demo = {
  book: "The Autobiography of Benjamin Franklin",
  where: "the part where he teaches himself to write",
  text: `About this time I met with an odd volume of the Spectator. I had never before seen any of them. I bought it, read it over and over, and was much delighted with it. I thought the writing excellent, and wished, if possible, to imitate it. With this view I took some of the papers, and, making short hints of the sentiment in each sentence, laid them by a few days, and then, without looking at the book, try'd to compleat the papers again, by expressing each hinted sentiment at length, and as fully as it had been expressed before, in any suitable words that should come to hand. Then I compared my Spectator with the original, discovered some of my faults, and corrected them.`,
  ideas: [
    {
      id: "idea_1",
      statement: "Franklin admired the writing in the Spectator and wanted to imitate it.",
      quote: "I thought the writing excellent, and wished, if possible, to imitate it.",
    },
    {
      id: "idea_2",
      statement: "He wrote short notes on each sentence and set them aside for a few days.",
      quote: "making short hints of the sentiment in each sentence, laid them by a few days",
    },
    {
      id: "idea_3",
      statement: "He then rebuilt the essays in his own words without looking at the book.",
      quote: "without looking at the book, try'd to compleat the papers again",
    },
    {
      id: "idea_4",
      statement: "He compared his version with the original to find and correct his mistakes.",
      quote: "I compared my Spectator with the original, discovered some of my faults, and corrected them",
    },
  ] satisfies Idea[],
};
