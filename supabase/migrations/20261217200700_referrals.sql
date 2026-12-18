-- Referral loop, off until the owner turns it on. Each account gets an invite link (/i/<code>). A friend who makes a
-- NEW account through it gets, with the person who invited them, a few free reels once one of the friend's reels has
-- been made (never at sign-up). Additive only. Server-only tables: RLS on, nothing granted to anon or authenticated.
-- Code: src/lib/referral.ts (server), src/lib/referral-code.ts (codes, the signed cookie, the abuse rules).

-- The switch and its numbers. A missing column, a missing key or a failed read means off (and the defaults):
--   update public.app_settings set referrals = '{"enabled": true, "reward": 3, "monthly_cap": 10}' where id;
alter table public.app_settings add column if not exists referrals jsonb not null default '{}'::jsonb;

-- One invite code per account, made the first time the account opens its invite card. 12 random letters and digits.
create table if not exists public.referral_codes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  code text not null unique check (code ~ '^[A-Za-z0-9]{12}$'),
  -- The inviter's recent networks and browsers (salted hashes, at most 10 each), noted when they open their invite
  -- card: a friend on one of them earns nothing for either side.
  seen_networks text[] not null default '{}',
  seen_devices text[] not null default '{}',
  created_at timestamptz not null default now()
);

-- Who invited whom. One row per new account, ever (friend_id is unique). When the friend deletes their account the row
-- stays without the id, so deleting and signing up again with the same address (friend_email_hash, a salted hash of
-- the normalised address) can't earn a second reward. The browser and network hashes go with the account (the
-- referrals_forget_friend trigger below), as the visit log's do.
create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references auth.users (id) on delete cascade,
  friend_id uuid unique references auth.users (id) on delete set null,
  friend_email_hash text,
  code text not null,
  -- When the invite link was opened in the friend's browser (from the signed cookie): the account must be newer.
  opened_at timestamptz not null,
  created_at timestamptz not null default now(),
  -- The friend's network and browser when the account was attributed (salted hashes), and whether that browser had
  -- already been used by another account.
  friend_network text,
  friend_device text,
  device_shared boolean not null default false,
  -- pending: waiting for the friend's first reel; claimed: being checked and paid (a claim older than 15 minutes can
  -- be taken again); rewarded; rejected (reject_reason says why: 'account_deleted' when the friend deleted their account
  -- before a reward, so it no longer counts as waiting).
  status text not null default 'pending' check (status in ('pending', 'claimed', 'rewarded', 'rejected')),
  claimed_at timestamptz,
  rewarded_at timestamptz,
  reward integer,
  reject_reason text,
  check (friend_id is null or friend_id <> referrer_id)
);
create index if not exists referrals_referrer_idx on public.referrals (referrer_id, rewarded_at desc);
create index if not exists referrals_email_idx on public.referrals (friend_email_hash) where friend_email_hash is not null;

alter table public.referral_codes enable row level security;
alter table public.referrals enable row level security;
revoke all on table public.referral_codes from public, anon, authenticated;
revoke all on table public.referrals from public, anon, authenticated;
grant select, insert, update, delete on table public.referral_codes to service_role;
grant select, insert, update, delete on table public.referrals to service_role;

/**
 * The friend's account is deleted (friend_id set null by the foreign key): forget the friend's browser and network
 * hashes, keeping only the address hash that stops a second reward. A referral still waiting can never be paid now,
 * so it's closed as rejected ('account_deleted') instead of showing as waiting on the inviter's card forever.
 */
create or replace function public.referrals_forget_friend()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.friend_network := null;
  new.friend_device := null;
  if new.status in ('pending', 'claimed') then
    new.status := 'rejected';
    new.reject_reason := 'account_deleted';
  end if;
  return new;
end;
$$;
drop trigger if exists referrals_forget_friend on public.referrals;
create trigger referrals_forget_friend
  before update of friend_id on public.referrals
  for each row when (old.friend_id is not null and new.friend_id is null)
  execute function public.referrals_forget_friend();
revoke execute on function public.referrals_forget_friend() from public, anon, authenticated;

/**
 * Claim the friend's waiting referral for checking and paying: one caller wins, a retry or a second job running at the
 * same moment gets nothing. A claim left behind by a job that died (older than 15 minutes) can be taken again; the
 * reward itself is keyed in the ledger, so that can't pay twice either.
 */
create or replace function public.claim_referral(p_friend uuid)
returns setof public.referrals
language sql
set search_path = ''
as $$
  update public.referrals
  set status = 'claimed', claimed_at = now()
  where friend_id = p_friend
    and (status = 'pending' or (status = 'claimed' and claimed_at < now() - interval '15 minutes'))
  returning *;
$$;

/**
 * Pay a claimed referral: p_reward free reels to each side, as top-up credits in the ledger (the same row as a bought
 * pack or the first-payment bonus, keyed 'referral:<id>:referrer' / 'referral:<id>:friend' on the one-row-per-key
 * index, so nothing is added twice), unless the inviter already has p_monthly_cap rewards this calendar month (Eastern
 * time). Serialized per inviter, so two friends finishing at once can't both pass the cap. Returns 'ok', 'capped', or
 * 'done' when the referral isn't claimed (already settled, or the friend's account is gone).
 */
create or replace function public.grant_referral_reward(
  p_referral uuid,
  p_reward integer,
  p_monthly_cap integer,
  p_referrer_subject text,
  p_friend_subject text
)
returns text
language plpgsql
set search_path = ''
as $$
declare
  r public.referrals%rowtype;
  v_month timestamptz := (date_trunc('month', now() at time zone 'America/New_York')) at time zone 'America/New_York';
  v_count integer;
begin
  if p_reward is null or p_reward < 1 or p_reward > 50 or p_monthly_cap is null or p_monthly_cap < 0 then
    raise exception 'grant_referral_reward: bad reward or cap';
  end if;
  select * into r from public.referrals where id = p_referral for update;
  if not found or r.status <> 'claimed' or r.friend_id is null then
    return 'done';
  end if;
  -- The ledger subjects must be these two accounts' own ('u:<id>', or the owner's test view of it).
  if split_part(p_referrer_subject, ':', 1) <> 'u' or split_part(p_referrer_subject, ':', 2) <> r.referrer_id::text
     or split_part(p_friend_subject, ':', 1) <> 'u' or split_part(p_friend_subject, ':', 2) <> r.friend_id::text then
    raise exception 'grant_referral_reward: subject does not match the referral';
  end if;
  perform pg_advisory_xact_lock(hashtext('unspool.referral:' || r.referrer_id::text));
  select count(*) into v_count from public.referrals x
  where x.referrer_id = r.referrer_id and x.status = 'rewarded' and x.rewarded_at >= v_month;
  if v_count >= p_monthly_cap then
    update public.referrals set status = 'rejected', reject_reason = 'monthly_cap' where id = r.id;
    return 'capped';
  end if;
  insert into public.credit_events (subject, kind, topup_delta, stripe_session_id)
  values (p_referrer_subject, 'topup', p_reward, 'referral:' || r.id::text || ':referrer'),
         (p_friend_subject, 'topup', p_reward, 'referral:' || r.id::text || ':friend')
  on conflict (stripe_session_id) where kind = 'topup' do nothing;
  update public.referrals set status = 'rewarded', rewarded_at = now(), reward = p_reward where id = r.id;
  return 'ok';
end;
$$;

revoke execute on function public.claim_referral(uuid) from public, anon, authenticated;
revoke execute on function public.grant_referral_reward(uuid, integer, integer, text, text) from public, anon, authenticated;
grant execute on function public.claim_referral(uuid) to service_role;
grant execute on function public.grant_referral_reward(uuid, integer, integer, text, text) to service_role;
