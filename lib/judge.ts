import "server-only";
import { sarvam } from "./sarvam";
import type { Idea, JudgedIdea, Line, Mark } from "./types";

/** Checked against two labelled answer sets: see scripts/test-prism.mjs. */
const REMEMBERED_AT = 0.7;
const NOT_MENTIONED_AT = 0.25;

type YesNo = { type: "noul"; instructions: string; criteria: { true: string; false: string } };

async function probabilities(state: Record<string, unknown>, questions: Record<string, YesNo>) {
  const response = await sarvam().decisions.create({ model: "sarvam-prism", state, questions });
  return Object.fromEntries(
    Object.keys(questions).map((id) => {
      const answer = response.answers[id];
      if (!answer || !("noul" in answer)) throw new Error(`No judgement came back for ${id}.`);
      return [id, answer.noul];
    }),
  );
}

async function ideasIn(retelling: string, ideas: Idea[]): Promise<Record<string, number>> {
  if (!retelling.trim()) return Object.fromEntries(ideas.map(({ id }) => [id, 0]));
  return probabilities(
    { reader_retelling: retelling },
    Object.fromEntries(
      ideas.map((idea) => [
        idea.id,
        {
          type: "noul",
          instructions: `A reader retells a book page from memory in English, Hindi or Hinglish. Does any part of the retelling mean roughly the same as this idea: "${idea.statement}" Small missing details are fine.`,
          criteria: {
            true: "Some part of the retelling carries the main point of the idea.",
            false: "No part carries the main point, or the retelling says the opposite.",
          },
        },
      ]),
    ),
  );
}

/** How sure both questions must be that a line gave nothing away. Below this it counts as a nudge. */
const OPEN_PROMPT_AT = 0.75;
/** A call has about four book lines, more if the reader pauses often. Anything past this counts as after a nudge. */
const MAX_BOOK_LINES = 12;

const LINE_KIND = "A book is talking to its reader in English, Hindi or Hinglish. What kind of line is this?";
/** Either question alone lets some vague hints through, but they miss different ones, so both must agree. */
const OPEN_CHECKS: Record<string, string>[] = [
  {
    open: "Names no topic at all. It fits any book, like 'Anything else?', 'Aur kuch yaad hai?', 'Take your time' or a greeting.",
    specific:
      "Names a topic, person, thing or step, even as a vague hint, like 'Kisaan ke baare mein bhi kuch tha, yaad hai?' or 'What about the war?'",
  },
  {
    open: "General talk: greeting, encouraging, waiting, or asking if there is anything more.",
    hint: "Brings up a subject from the book, such as a person, object, place, event or idea, even briefly.",
    question: "Asks what happened, who, how or why about something in the book.",
  },
];

/** One request for all lines, because Prism has a per-minute request limit. */
async function areOpenPrompts(lines: string[]) {
  if (!lines.length) return [];
  const { answers } = await sarvam().decisions.create({
    model: "sarvam-prism",
    state: "",
    questions: Object.fromEntries(
      lines.flatMap((line, i) =>
        OPEN_CHECKS.map((criteria, k) => [
          `line_${i}_${k}`,
          { type: "choice" as const, instructions: `${LINE_KIND} "${line}"`, criteria },
        ]),
      ),
    ),
  });
  return lines.map((_, i) =>
    OPEN_CHECKS.every((_, k) => {
      const answer = answers[`line_${i}_${k}`];
      if (!answer || !("probabilities" in answer)) throw new Error("No judgement came back for the book's line.");
      return (answer.probabilities as Record<string, number>).open >= OPEN_PROMPT_AT;
    }),
  );
}

/**
 * Index of the first thing the book said that points at the page's content.
 * Everything the reader said before it is unaided.
 */
async function firstNudge(lines: Line[]) {
  // The app writes the greeting, so it can't be a hint. Usually it isn't in the transcript at all.
  const isGreeting = (line: Line, i: number) => i === 0 && /\bAI voice\b/i.test(line.text);
  const spoken = lines.flatMap((line, i) => (line.who === "book" && !isGreeting(line, i) ? [{ i, text: line.text }] : []));
  if (!spoken.length) return lines.length;
  const checked = spoken.slice(0, MAX_BOOK_LINES);
  const open = await areOpenPrompts(checked.map(({ text }) => text));
  return checked.find((_, k) => !open[k])?.i ?? spoken[MAX_BOOK_LINES]?.i ?? lines.length;
}

function markFor(unaided: number, whole: number): Mark {
  if (unaided >= REMEMBERED_AT) return "remembered";
  // Half-said before the nudge: neither unaided nor clearly nudged, so ask the reader.
  if (unaided > NOT_MENTIONED_AT) return "unsure";
  if (whole >= REMEMBERED_AT) return "nudged";
  return whole <= NOT_MENTIONED_AT ? "not_mentioned" : "unsure";
}

/** Judges only the reader's own words, so the book's hints never count as recall. */
export async function judgeCall(lines: Line[], ideas: Idea[]): Promise<JudgedIdea[]> {
  const said = (part: Line[]) => part.filter((l) => l.who === "reader").map((l) => l.text).join("\n");
  const nudge = await firstNudge(lines);
  const before = said(lines.slice(0, nudge));
  const everything = said(lines);
  const [unaided, whole] = await Promise.all([
    ideasIn(before, ideas),
    before === everything ? null : ideasIn(everything, ideas),
  ]);
  return ideas.map(({ id }) => ({ id, mark: markFor(unaided[id], (whole ?? unaided)[id]) }));
}
