import "server-only";
import { cookies } from "next/headers";

const NAME = "reader";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const isId = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

/** The guest's private id. There is no sign-up: it lives in this browser only. */
export async function currentReader() {
  const id = (await cookies()).get(NAME)?.value;
  return isId(id) ? id : null;
}

/** Route handlers only: pages can't set cookies. */
export async function ensureReader() {
  const existing = await currentReader();
  if (existing) return existing;
  const id = crypto.randomUUID();
  (await cookies()).set(NAME, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 365,
    path: "/",
  });
  return id;
}
