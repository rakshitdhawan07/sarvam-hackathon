import "server-only";

type Row = Record<string, unknown>;
type Query = <T extends Row>(text: string, params?: unknown[]) => Promise<T[]>;

/** Nothing here stores page text, transcripts or audio: only ideas and marks. */
const SCHEMA = `
create table if not exists pages (
  id uuid primary key,
  reader_id uuid not null,
  book text not null,
  place text not null,
  ideas jsonb not null,
  due_at timestamptz not null,
  notified_at timestamptz,
  notify_tries int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists pages_due on pages (due_at) where notified_at is null;
create index if not exists pages_reader on pages (reader_id);
create table if not exists attempts (
  page_id uuid not null references pages (id) on delete cascade,
  kind text not null check (kind in ('first', 'callback')),
  marks jsonb not null,
  created_at timestamptz not null default now(),
  primary key (page_id, kind)
);
create table if not exists push_subscriptions (
  endpoint text primary key,
  reader_id uuid not null,
  p256dh text not null,
  auth text not null
);
alter table pages enable row level security;
alter table attempts enable row level security;
alter table push_subscriptions enable row level security;
`;

async function connect(): Promise<Query> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { default: postgres } = await import("postgres");
    // Supabase's pooled connections do not support prepared statements.
    const sql = postgres(url, { prepare: false, max: 3, onnotice: () => {} });
    await sql.unsafe(SCHEMA);
    return async (text, params = []) => [...(await sql.unsafe(text, params as never[]))] as never;
  }
  if (process.env.NODE_ENV === "production") throw new Error("DATABASE_URL is not set.");
  // Same SQL, in a local folder, so development needs no account.
  const { mkdir } = await import("node:fs/promises");
  await mkdir(".data", { recursive: true });
  const { PGlite } = await import("@electric-sql/pglite");
  const local = new PGlite(".data/pg");
  await local.exec(SCHEMA);
  return async (text, params = []) => (await local.query(text, params)).rows as never;
}

// Kept on globalThis so hot reloads don't open the database twice.
const shared = globalThis as unknown as { kitaabDb?: Promise<Query> };

export const query: Query = async (text, params) => {
  shared.kitaabDb ??= connect().catch((error) => {
    shared.kitaabDb = undefined;
    throw error;
  });
  return (await shared.kitaabDb)(text, params);
};
