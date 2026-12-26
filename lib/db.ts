import "server-only";
import { SCHEMA } from "./schema";

type Row = Record<string, unknown>;
type Query = <T extends Row>(text: string, params?: unknown[]) => Promise<T[]>;

async function connect(): Promise<Query> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { default: postgres } = await import("postgres");
    const options = {
      // Supabase's transaction pooler has no prepared statements, and it hangs when
      // the driver sends several queries down one connection without waiting.
      prepare: false,
      max_pipeline: 1,
      max: 3,
      idle_timeout: 20,
      connect_timeout: 6,
      onnotice: () => {},
    };
    const sql = postgres(url, options);
    // A query that never got a connection was never sent, so repeating it is safe.
    const run = async (text: string, params: unknown[] = [], retries = 2): Promise<Row[]> => {
      try {
        return [...(await sql.unsafe(text, params as never[]))];
      } catch (error) {
        if (retries && (error as { code?: string }).code === "CONNECT_TIMEOUT") return run(text, params, retries - 1);
        throw error;
      }
    };
    await run(SCHEMA);
    return async (text, params) => (await run(text, params)) as never;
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
