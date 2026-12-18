-- Lifecycle emails (src/lib/lifecycle.ts): "Your reels are waiting" and "Pick up where you left off", sent from the
-- daily cleanup cron only while app_settings.lifecycle_emails is on. Off by default: applying this migration sends
-- nothing. The cron schedule (vercel.json) is unchanged.

-- 1. The owner's switch. Turn it on with
--      update public.app_settings set lifecycle_emails = true where id;
alter table public.app_settings add column if not exists lifecycle_emails boolean not null default false;
comment on column public.app_settings.lifecycle_emails is 'Lifecycle emails from the daily cron (src/lib/lifecycle.ts). Default off.';

-- 2. The account's time zone (IANA name such as America/New_York), for the 14:00-20:00 send window. Null: the window
--    is in UTC. Nothing fills it yet (a proposed follow-up saves the hosting provider's per-request time zone).
alter table public.profiles add column if not exists time_zone text;
alter table public.profiles drop constraint if exists profiles_time_zone_len;
alter table public.profiles add constraint profiles_time_zone_len check (time_zone is null or char_length(time_zone) between 1 and 64);

-- 3. One row per lifecycle email, written (claimed) before it is sent: dedupe_key is unique (one "waiting" email per
--    document; one "pick up" per account a day), and claim_lifecycle_email checks the frequency limits under the
--    account's row lock, so runs that overlap send each email once. A failed send deletes its row again. resend_id is
--    Resend's id for the (possibly scheduled) email.
create table if not exists public.lifecycle_emails (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('reels_waiting', 'pick_up', 'exam_season')),
  dedupe_key text not null unique,
  document_id uuid references public.documents (id) on delete set null,
  send_at timestamptz not null,
  claimed_at timestamptz not null default now(),
  resend_id text
);
create index if not exists lifecycle_emails_user_send_idx on public.lifecycle_emails (user_id, send_at desc);
create index if not exists lifecycle_emails_document_idx on public.lifecycle_emails (document_id) where document_id is not null;

-- Server only, like the other tables.
alter table public.lifecycle_emails enable row level security;
revoke all on table public.lifecycle_emails from public, anon, authenticated;
grant select, insert, update, delete on table public.lifecycle_emails to service_role;

/**
 * Claim one lifecycle email for an account, or refuse (null) when:
 * - another lifecycle email of any kind is due within p_gap_hours of p_send_at (at most one per account in 3 days);
 * - one of this kind is due within p_kind_gap_hours of it (0: no such rule; "pick up": 14 days);
 * - p_kind_max of this kind were already sent after p_kind_since ("pick up": 2 since the last visit);
 * - its dedupe_key was already claimed.
 * The account's profile row is locked first, so two runs claiming for the same account take turns and the second
 * sees the first one's row.
 */
create or replace function public.claim_lifecycle_email(
  p_user uuid,
  p_kind text,
  p_key text,
  p_document uuid,
  p_send_at timestamptz,
  p_gap_hours integer,
  p_kind_gap_hours integer,
  p_kind_since timestamptz,
  p_kind_max integer
) returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id bigint;
begin
  perform 1 from public.profiles where id = p_user for update;
  if not found then
    return null;
  end if;
  if exists (
    select 1 from public.lifecycle_emails e
    where e.user_id = p_user
      and e.send_at > p_send_at - make_interval(hours => p_gap_hours)
      and e.send_at < p_send_at + make_interval(hours => p_gap_hours)
  ) then
    return null;
  end if;
  if coalesce(p_kind_gap_hours, 0) > 0 and exists (
    select 1 from public.lifecycle_emails e
    where e.user_id = p_user
      and e.kind = p_kind
      and e.send_at > p_send_at - make_interval(hours => p_kind_gap_hours)
      and e.send_at < p_send_at + make_interval(hours => p_kind_gap_hours)
  ) then
    return null;
  end if;
  if p_kind_max is not null and (
    select count(*) from public.lifecycle_emails e
    where e.user_id = p_user
      and e.kind = p_kind
      and (p_kind_since is null or e.send_at > p_kind_since)
  ) >= p_kind_max then
    return null;
  end if;
  insert into public.lifecycle_emails (user_id, kind, dedupe_key, document_id, send_at)
  values (p_user, p_kind, p_key, p_document, p_send_at)
  on conflict (dedupe_key) do nothing
  returning id into v_id;
  return v_id;
end;
$$;

revoke execute on function public.claim_lifecycle_email(uuid, text, text, uuid, timestamptz, integer, integer, timestamptz, integer) from public, anon, authenticated;
grant execute on function public.claim_lifecycle_email(uuid, text, text, uuid, timestamptz, integer, integer, timestamptz, integer) to service_role;
