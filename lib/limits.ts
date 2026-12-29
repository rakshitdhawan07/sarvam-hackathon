import "server-only";
import { createHmac } from "node:crypto";
import { query } from "./db";

type Kind = "call" | "callback" | "page" | "judge" | "recap";
export type Refusal = "budget" | "today" | "visitor" | "network" | "busy" | "paused";

const CALL_PER_MINUTE = 3.5;
const MAX_CALL_MINUTES = 3;
const PAGE = 1.5;

/** Most uses per visitor and per network in 24 hours. An office or college shares one network. */
const MAX: Record<Kind, { visitor: number; network: number }> = {
  call: { visitor: 4, network: 40 },
  callback: { visitor: 2, network: 40 }, // per saved page
  page: { visitor: 6, network: 60 },
  judge: { visitor: 12, network: 120 },
  recap: { visitor: 4, network: 40 },
};

const REASONS: Record<Refusal, string> = {
  budget: "Kitaab Calling has used up its call budget for now.",
  today: "All of today's calls are taken. Please come back tomorrow.",
  visitor: "You've used your turns for today. Please come back tomorrow.",
  network: "Too many people on your network have used this today. Please come back tomorrow.",
  busy: "All the lines are busy. Please try again in a minute.",
  paused: "Kitaab Calling is resting. Please come back soon.",
};

const setting = (name: string, fallback: number) => {
  const value = Number(process.env[name]);
  return process.env[name] && Number.isFinite(value) && value >= 0 ? value : fallback;
};

/** Local test scripts make hundreds of checks. This can never apply to a deployed site. */
export const limitsOff = () => process.env.NODE_ENV !== "production" && process.env.LIMITS_OFF === "1";

/** A scrambled address that changes daily, so we can count a network without knowing it. */
function networkOf(request: Request) {
  const address =
    request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const secret = process.env.CRON_SECRET;
  if (!secret) throw new Error("CRON_SECRET is not set.");
  return createHmac("sha256", secret).update(`${new Date().toISOString().slice(0, 10)} ${address}`).digest("hex");
}

async function reserve(request: Request, reader: string, kind: Kind, cost: number, pageId: string | null = null) {
  if (process.env.PAUSED === "1") return "paused";
  if (limitsOff()) return null;
  const [{ result }] = await query<{ result: Refusal | "ok" }>(`select reserve_usage($1::text::jsonb) as result`, [
    JSON.stringify({
      id: crypto.randomUUID(),
      reader,
      network: networkOf(request),
      kind,
      cost,
      page_id: pageId,
      visitor_max: MAX[kind].visitor,
      network_max: MAX[kind].network,
      lines: setting("CALL_LINES", 4),
      daily_max: setting("DAILY_SPEND_LIMIT", 200),
      total_max: setting("SPEND_LIMIT", 700),
    }),
  ]);
  return result === "ok" ? null : result;
}

export const reserveCall = (request: Request, reader: string, callbackFor: string | null) =>
  reserve(request, reader, callbackFor ? "callback" : "call", CALL_PER_MINUTE * MAX_CALL_MINUTES, callbackFor);
export const reservePage = (request: Request, reader: string) => reserve(request, reader, "page", PAGE);
export const reserveJudge = (request: Request, reader: string) => reserve(request, reader, "judge", 0.05);

/** Up to 1,200 characters of speech. Most recaps cost about half a credit. */
export const reserveRecap = (request: Request, reader: string) => reserve(request, reader, "recap", 2.5);

export function refused(reason: Refusal) {
  return Response.json({ error: REASONS[reason], reason }, { status: reason === "paused" ? 503 : 429 });
}

/** Each reservation opens one call, and only within two minutes. */
export async function openReservedCall(reader: string) {
  if (limitsOff()) return true;
  const rows = await query(
    `update usage set opened_at = now() where opened_at is null and id = (
       select id from usage where reader_id = $1::uuid and kind in ('call', 'callback')
         and opened_at is null and ended_at is null and created_at > now() - interval '2 minutes'
       order by created_at desc limit 1
     ) returning id`,
    [reader],
  );
  return rows.length === 1;
}

/** Frees the line and lowers the reserved cost to the minutes really used. */
export async function endCall(reader: string) {
  await query(
    `update usage set ended_at = now(), cost = case when opened_at is null then 0 else
       least(cost, ceil(greatest(extract(epoch from now() - created_at), 1) / 60) * $2::text::numeric) end
     where id = (
       select id from usage where reader_id = $1::uuid and kind in ('call', 'callback') and ended_at is null
       order by created_at desc limit 1
     )`,
    [reader, String(CALL_PER_MINUTE)],
  );
}

/** Judging and saving only make sense after a call, so strangers can't use them alone. */
export async function hasRecentCall(reader: string) {
  if (limitsOff()) return true;
  const rows = await query(
    `select 1 from usage where reader_id = $1::uuid and kind in ('call', 'callback')
       and opened_at is not null and created_at > now() - interval '1 hour' limit 1`,
    [reader],
  );
  return rows.length > 0;
}

export async function spending() {
  const [row] = await query(
    `select coalesce(sum(cost), 0)::float as total,
       coalesce(sum(cost) filter (where created_at > now() - interval '24 hours'), 0)::float as last_24_hours,
       (count(*) filter (where kind in ('call', 'callback')))::int as calls,
       (count(distinct reader_id))::int as visitors
     from usage`,
  );
  return { ...row, total_limit: setting("SPEND_LIMIT", 700), daily_limit: setting("DAILY_SPEND_LIMIT", 200) };
}
