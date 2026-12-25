import "server-only";
import { sarvam } from "./sarvam";
import type { Idea, JudgedIdea, Mark } from "./types";

/** Provisional. Set these from hand-labelled answers: see scripts/test-prism.mjs. */
const REMEMBERED_AT = 0.7;
const NOT_MENTIONED_AT = 0.3;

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
          instructions: `A reader is retelling a book page from memory, in English, Hindi or a mix. Did they express this idea in their own words: "${idea.statement}"`,
          criteria: {
            true: "The retelling conveys the core of this idea, even loosely or in another language.",
            false: "The retelling leaves this idea out, contradicts it, or only names the topic.",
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
