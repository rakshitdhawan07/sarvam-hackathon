import "server-only";
import { sarvam } from "./sarvam";
import type { Idea, JudgedIdea, Mark } from "./types";

/** Checked against two labelled answer sets: see scripts/test-prism.mjs. */
const REMEMBERED_AT = 0.7;
const NOT_MENTIONED_AT = 0.25;

export function markFor(probability: number): Mark {
  if (probability >= REMEMBERED_AT) return "remembered";
  if (probability <= NOT_MENTIONED_AT) return "not_mentioned";
  return "unsure";
}

/** Judges only the reader's own words, so the book's hints never count as recall. */
export async function judgeRecall(retelling: string, ideas: Idea[]): Promise<JudgedIdea[]> {
  const response = await sarvam().decisions.create({
    model: "sarvam-prism",
    state: { reader_retelling: retelling },
    questions: Object.fromEntries(
      ideas.map((idea) => [
        idea.id,
        {
          type: "noul" as const,
          instructions: `A reader retells a book page from memory in English, Hindi or Hinglish. Does any part of the retelling mean roughly the same as this idea: "${idea.statement}" Small missing details are fine.`,
          criteria: {
            true: "Some part of the retelling carries the main point of the idea.",
            false: "No part carries the main point, or the retelling says the opposite.",
          },
        },
      ]),
    ),
  });

  return ideas.map(({ id }) => {
    const answer = response.answers[id];
    if (!answer || !("noul" in answer)) throw new Error(`No judgement came back for ${id}.`);
    return { id, probability: answer.noul, mark: markFor(answer.noul) };
  });
}
