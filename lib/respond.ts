import "server-only";

/** An error whose message is written for the reader and safe to show. */
export class Shown extends Error {}

/** Visitors see plain words. The details stay in the server log. */
export function failure(error: unknown) {
  if (error instanceof Shown) return Response.json({ error: error.message }, { status: 422 });
  console.error(error);
  const detail = process.env.NODE_ENV !== "production" && error instanceof Error ? ` (${error.message})` : "";
  return Response.json({ error: `Something went wrong. Please try again in a minute.${detail}` }, { status: 502 });
}

export const badRequest = (error: string) => Response.json({ error }, { status: 400 });
