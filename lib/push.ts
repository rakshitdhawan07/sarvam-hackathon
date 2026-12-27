import "server-only";
// Version 4 has no default export, though its types say it does.
import { sendNotification } from "web-push";
import { query } from "./db";

export type Subscription = { endpoint: string; keys: { p256dh: string; auth: string } };

/** Browsers' own push services. Anything else could make our server call a stranger's address. */
const PUSH_HOSTS = [
  "fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com", ".notify.windows.com", ".push.apple.com",
];

export function parseSubscription(v: unknown): Subscription | null {
  const s = v as Partial<Subscription> | null;
  if (typeof s?.endpoint !== "string" || s.endpoint.length > 1000 || !URL.canParse(s.endpoint)) return null;
  const { protocol, hostname, port } = new URL(s.endpoint);
  const known = PUSH_HOSTS.some((h) => (h.startsWith(".") ? hostname.endsWith(h) : hostname === h));
  if (protocol !== "https:" || port || !known) return null;
  const { p256dh, auth } = s.keys ?? {};
  if (typeof p256dh !== "string" || typeof auth !== "string" || p256dh.length > 200 || auth.length > 100) return null;
  return { endpoint: s.endpoint, keys: { p256dh, auth } };
}

export async function saveSubscription(readerId: string, s: Subscription) {
  await query(
    `insert into push_subscriptions (endpoint, reader_id, p256dh, auth) values ($1::text, $2::uuid, $3::text, $4::text)
     on conflict (endpoint) do update set reader_id = excluded.reader_id, p256dh = excluded.p256dh, auth = excluded.auth`,
    [s.endpoint, readerId, s.keys.p256dh, s.keys.auth],
  );
}

/** Push services want a contact address for the sender. The live site uses its own. */
function contact() {
  const site = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return site ? `https://${site}` : process.env.VAPID_SUBJECT;
}

/** Rings every device this reader allowed. Returns how many accepted it, and why others didn't. */
async function ring(readerId: string, payload: { title: string; body: string; url: string; tag: string }) {
  const devices = await query<{ endpoint: string; p256dh: string; auth: string }>(
    `select endpoint, p256dh, auth from push_subscriptions where reader_id = $1::uuid`,
    [readerId],
  );
  const { NEXT_PUBLIC_VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey } = process.env;
  const subject = contact();
  if (!publicKey || !privateKey || !subject) throw new Error("Notification keys are not set.");
  const problems: string[] = [];
  const sent = await Promise.all(
    devices.map(async (d) => {
      try {
        await sendNotification(
          { endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } },
          JSON.stringify(payload),
          { vapidDetails: { subject, publicKey, privateKey }, TTL: 6 * 60 * 60, urgency: "high", timeout: 10_000 },
        );
        return true;
      } catch (error) {
        const { statusCode: code, body, message } = error as { statusCode?: number; body?: string; message?: string };
        problems.push(`${code ?? "not sent"}: ${(body || message || "").slice(0, 120)}`);
        if (code === 404 || code === 410) {
          await query(`delete from push_subscriptions where endpoint = $1::text`, [d.endpoint]);
        } else {
          console.error("Notification failed:", code ?? error);
        }
        return false;
      }
    }),
  );
  return { reached: sent.filter(Boolean).length, problems };
}

const MAX_TRIES = 5;

/** Rings everyone whose book is due. Claiming rows first means nobody is rung twice. Only the scheduler sees problems. */
export async function ringDueReaders() {
  const due = await query<{ id: string; reader_id: string; book: string }>(
    `update pages set notified_at = now(), notify_tries = notify_tries + 1
     where id in (
       select p.id from pages p
       where p.notified_at is null and not p.preview and p.due_at <= now() and p.notify_tries < ${MAX_TRIES}
         and not exists (select 1 from attempts a where a.page_id = p.id and a.kind = 'callback')
         and exists (select 1 from push_subscriptions s where s.reader_id = p.reader_id)
       order by p.due_at limit 50 for update skip locked
     )
     returning id, reader_id, book`,
  );
  const results = await Promise.all(
    due.map(async (p) => {
      const { reached, problems } = await ring(p.reader_id, {
        title: "Your book is calling",
        body: `${p.book} wants to know what stayed with you.`,
        url: `/call/${p.id}`,
        tag: p.id,
      }).catch((error: Error) => (console.error(error), { reached: 0, problems: [error.message] }));
      if (!reached) await query(`update pages set notified_at = null where id = $1::uuid`, [p.id]);
      return { rung: reached > 0, problems };
    }),
  );
  return { due: due.length, rung: results.filter((r) => r.rung).length, problems: results.flatMap((r) => r.problems) };
}
