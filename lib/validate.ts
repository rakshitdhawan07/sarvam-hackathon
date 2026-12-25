import { MARKS, type Idea, type JudgedIdea, type Line, type Page } from "./types";

const text = (v: unknown, max: number): v is string => typeof v === "string" && v.length > 0 && v.length <= max;
const list = (v: unknown, min: number, max: number): v is unknown[] =>
  Array.isArray(v) && v.length >= min && v.length <= max;
const record = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

export function parseIdeas(v: unknown): Idea[] | null {
  if (!list(v, 1, 10)) return null;
  const ideas = v.filter(
    (i): i is Idea => record(i) && text(i.id, 40) && text(i.statement, 600) && typeof i.quote === "string" && i.quote.length <= 1000,
  );
  if (ideas.length !== v.length || new Set(ideas.map((i) => i.id)).size !== v.length) return null;
  return ideas.map(({ id, statement, quote }) => ({ id, statement, quote }));
}

export function parseLines(v: unknown): Line[] | null {
  if (!list(v, 1, 200)) return null;
  const lines = v.filter(
    (l): l is Line => record(l) && (l.who === "reader" || l.who === "book") && typeof l.text === "string" && l.text.length <= 5000,
  );
  return lines.length === v.length ? lines.map(({ who, text }) => ({ who, text })) : null;
}

export function parsePage(v: unknown): Page | null {
  if (!record(v) || !text(v.book, 200) || !text(v.where, 200)) return null;
  const ideas = parseIdeas(v.ideas);
  return ideas && { book: v.book, where: v.where, ideas };
}

/** Exactly one mark for every idea on the page. */
export function parseMarks(v: unknown, ideas: Idea[]): JudgedIdea[] | null {
  if (!Array.isArray(v) || v.length !== ideas.length) return null;
  const marks = ideas.map(({ id }) => v.find((m) => record(m) && m.id === id && MARKS.includes(m.mark as never)));
  return marks.every(Boolean) ? marks.map(({ id, mark }) => ({ id, mark })) : null;
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const body = await request.json().catch(() => null);
  return record(body) ? body : {};
}
