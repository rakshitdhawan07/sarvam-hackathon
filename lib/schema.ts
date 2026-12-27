/** Nothing here stores page text, transcripts or audio: only ideas and marks. */
export const SCHEMA = `
-- Several servers can start at once; only one sets up the tables at a time.
select pg_advisory_xact_lock(7201);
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
-- A one-minute preview must never be mixed with real two-day results.
alter table pages add column if not exists preview boolean not null default false;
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
create table if not exists usage (
  id uuid primary key,
  reader_id uuid not null,
  network text not null,
  kind text not null constraint usage_kind_check check (kind in ('call', 'callback', 'page', 'judge', 'recap')),
  page_id uuid,
  cost numeric not null,
  created_at timestamptz not null default now(),
  opened_at timestamptz,
  ended_at timestamptz
);
create index if not exists usage_time on usage (created_at);
-- Tables made before the recap existed only allow the first four kinds.
do $$ begin
  if not exists (select 1 from pg_constraint where conrelid = 'usage'::regclass and conname = 'usage_kind_check'
                 and pg_get_constraintdef(oid) like '%recap%') then
    alter table usage drop constraint if exists usage_kind_check;
    alter table usage add constraint usage_kind_check check (kind in ('call', 'callback', 'page', 'judge', 'recap'));
  end if;
end $$;

-- Checks every limit and records the cost in one locked step, so two requests
-- at the same moment can't both take the last slot. Returns 'ok' or the limit hit.
create or replace function reserve_usage(p jsonb) returns text language plpgsql as $$
declare
  k text := p->>'kind';
  c numeric := (p->>'cost')::numeric;
  is_call boolean := k in ('call', 'callback');
  since timestamptz := now() - interval '24 hours';
begin
  perform pg_advisory_xact_lock(7202);
  if (select coalesce(sum(cost), 0) from usage) + c > (p->>'total_max')::numeric then
    return 'budget';
  end if;
  -- A callback was promised, so the daily limit never blocks it.
  if k <> 'callback' and
     (select coalesce(sum(cost), 0) from usage where created_at > since) + c > (p->>'daily_max')::numeric then
    return 'today';
  end if;
  -- Calls that ended within 20 seconds went wrong, so they don't use up a turn.
  if (select count(*) from usage u
      where u.reader_id = (p->>'reader')::uuid and u.kind = k and u.created_at > since
        and u.page_id is not distinct from (p->>'page_id')::uuid
        and not (is_call and u.ended_at is not null and u.ended_at < u.created_at + interval '20 seconds')
     ) >= (p->>'visitor_max')::int then
    return 'visitor';
  end if;
  if (select count(*) from usage u
      where u.network = p->>'network' and u.kind = k and u.created_at > since) >= (p->>'network_max')::int then
    return 'network';
  end if;
  if is_call and (select count(*) from usage u
      where u.kind in ('call', 'callback') and u.ended_at is null
        and u.created_at > now() - interval '210 seconds') >= (p->>'lines')::int then
    return 'busy';
  end if;
  insert into usage (id, reader_id, network, kind, page_id, cost)
  values ((p->>'id')::uuid, (p->>'reader')::uuid, p->>'network', k, (p->>'page_id')::uuid, c);
  return 'ok';
end $$;
alter table usage enable row level security;
alter table pages enable row level security;
alter table attempts enable row level security;
alter table push_subscriptions enable row level security;
`;
