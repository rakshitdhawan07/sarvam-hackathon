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

/** The reader spoke over the book before it got anywhere, like "वैसे, जब उन्होंने". */
const cutOff = (text: string) => !/[.?!।…]["'”’)]*$/.test(text.trim()) && text.trim().split(/\s+/).length <= 3;

/**
 * Index of the first thing the book said that points at the page's content.
 * Everything the reader said before it is unaided.
 */
async function firstNudge(lines: Line[]) {
  // The app writes the greeting, so it can't be a hint. Usually it isn't in the transcript at all.
  const isGreeting = (line: Line, i: number) => i === 0 && /\bAI voice\b/i.test(line.text);
  const spoken = lines.flatMap((line, i) => (line.who === "book" && !isGreeting(line, i) && !cutOff(line.text) ? [{ i, text: line.text }] : []));
  if (!spoken.length) return lines.length;
  const checked = spoken.slice(0, MAX_BOOK_LINES);
  const open = await areOpenPrompts(checked.map(({ text }) => text));
  return checked.find((_, k) => !open[k])?.i ?? spoken[MAX_BOOK_LINES]?.i ?? lines.length;
}

/** Either question alone confuses some strong hints with giveaways. Added up, the two kinds sat clearly apart. */
const TOLD_AT = 0.9;
const TOLD_CHECKS = [
  {
    ask: (idea: string) => `Does the line itself state this idea: "${idea}"`,
    criteria: {
      true: "The line tells the reader the main point of the idea.",
      false: "The line only asks or hints about it, or is about something else.",
    },
  },
  {
    ask: (idea: string) => `The idea is: "${idea}" After hearing only this line, has the reader already been told the whole idea?`,
    criteria: {
      true: "The line gives the idea's full main point, so the reader could just repeat it.",
      false:
        "The line asks an open question, such as what he did or how, or gives part of the idea and leaves the key action for the reader to say, or is about something else.",
    },
  },
];

/**
 * For each idea, the index of the book's line that gave it away, or the end of the call.
 * Repeating an idea after hearing it isn't recall, even with a nudge.
 */
async function toldAt(lines: Line[], from: number, ideas: Idea[]): Promise<Record<string, number>> {
  const spoken = lines.flatMap((line, i) => (line.who === "book" && i >= from ? [{ i, text: line.text }] : []));
  const checked = spoken.slice(0, MAX_BOOK_LINES);
  const end = spoken[MAX_BOOK_LINES]?.i ?? lines.length;
  if (!checked.length) return Object.fromEntries(ideas.map(({ id }) => [id, end]));
  const told = await probabilities(
    {},
    Object.fromEntries(
      checked.flatMap(({ text }, k) =>
        ideas.flatMap(({ statement }, n) =>
          TOLD_CHECKS.map(({ ask, criteria }, c) => [
            `line_${k}_${n}_${c}`,
            {
              type: "noul" as const,
              instructions: `A book says this to its reader in English, Hindi or Hinglish: "${text}" ${ask(statement)}`,
              criteria,
            },
          ]),
        ),
      ),
    ),
  );
  const gaveAway = (k: number, n: number) => TOLD_CHECKS.reduce((sum, _, c) => sum + told[`line_${k}_${n}_${c}`], 0) >= TOLD_AT;
  return Object.fromEntries(ideas.map(({ id }, n) => [id, checked.find((_, k) => gaveAway(k, n))?.i ?? end]));
}

function markFor(unaided: number, whole: number): Mark {
  if (unaided >= REMEMBERED_AT) return "remembered";
  // Half-said before the nudge: neither unaided nor clearly nudged, so ask the reader.
  if (unaided > NOT_MENTIONED_AT) return "unsure";
  if (whole >= REMEMBERED_AT) return "nudged";
  return whole <= NOT_MENTIONED_AT ? "not_mentioned" : "unsure";
}

/** Judges only the reader's own words, so the book's hints and explanations never count as recall. */
export async function judgeCall(lines: Line[], ideas: Idea[]): Promise<JudgedIdea[]> {
  const said = (part: Line[]) => part.filter((l) => l.who === "reader").map((l) => l.text).join("\n");
  const nudge = await firstNudge(lines);
  const before = said(lines.slice(0, nudge));
  const told = before === said(lines) ? null : await toldAt(lines, nudge, ideas);

  // Ideas given away at the same moment are judged on the same words, in one request.
  const groups = new Map<string, Idea[]>();
  for (const idea of told ? ideas : []) {
    const words = said(lines.slice(0, told![idea.id]));
    if (words !== before) groups.set(words, [...(groups.get(words) ?? []), idea]);
  }
  const [unaided, ...later] = await Promise.all([ideasIn(before, ideas), ...[...groups].map(([words, some]) => ideasIn(words, some))]);
  const whole: Record<string, number> = Object.assign({}, unaided, ...later);
  return ideas.map(({ id }) => ({ id, mark: markFor(unaided[id], whole[id]) }));
}
