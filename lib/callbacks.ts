import "server-only";
import { query } from "./db";
import { callbackTime } from "./when";
import type { Idea, JudgedIdea, Page } from "./types";

export type AttemptKind = "first" | "callback";
export type SavedPage = Page & {
  id: string;
  dueAt: Date;
  first: JudgedIdea[] | null;
  callback: JudgedIdea[] | null;
};

type PageRow = {
  id: string; book: string; place: string; ideas: Idea[]; due_at: Date;
  first: JudgedIdea[] | null; callback: JudgedIdea[] | null;
};

const SELECT = `
  select p.id, p.book, p.place, p.ideas, p.due_at,
    (select marks from attempts a where a.page_id = p.id and a.kind = 'first') as first,
    (select marks from attempts a where a.page_id = p.id and a.kind = 'callback') as callback
  from pages p`;

const toPage = (r: PageRow): SavedPage => ({
  id: r.id, book: r.book, where: r.place, ideas: r.ideas,
  dueAt: new Date(r.due_at), first: r.first, callback: r.callback,
});

export async function savePage(readerId: string, page: Page, marks: JudgedIdea[]) {
  const id = crypto.randomUUID();
  const minutes = Number(process.env.CALLBACK_DELAY_MINUTES) || undefined;
  const dueAt = callbackTime(new Date(), minutes);
  // One statement, so a page can never be saved without its first attempt.
  await query(
    `with page as (
       insert into pages (id, reader_id, book, place, ideas, due_at)
       values ($1::uuid, $2::uuid, $3::text, $4::text, $5::text::jsonb, $6::text::timestamptz)
       returning id
     )
     insert into attempts (page_id, kind, marks) select id, 'first', $7::text::jsonb from page`,
    [id, readerId, page.book, page.where, JSON.stringify(page.ideas), dueAt.toISOString(), JSON.stringify(marks)],
  );
  return { id, dueAt };
}

export async function getPage(readerId: string, id: string): Promise<SavedPage | null> {
  const rows = await query<PageRow>(`${SELECT} where p.id = $1::uuid and p.reader_id = $2::uuid`, [id, readerId]);
  return rows[0] ? toPage(rows[0]) : null;
}

export async function listPages(readerId: string): Promise<SavedPage[]> {
  const rows = await query<PageRow>(`${SELECT} where p.reader_id = $1::uuid order by p.due_at desc limit 20`, [readerId]);
  return rows.map(toPage);
}

/** Saves an attempt again when the reader corrects a mark. */
export async function saveAttempt(pageId: string, kind: AttemptKind, marks: JudgedIdea[]) {
  await query(
    `insert into attempts (page_id, kind, marks) values ($1::uuid, $2::text, $3::text::jsonb)
     on conflict (page_id, kind) do update set marks = excluded.marks`,
    [pageId, kind, JSON.stringify(marks)],
  );
}
