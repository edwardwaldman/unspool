-- refund_reel_credit scenarios (scripts/sql/refund-reel-credit-test.sh runs them). One PASS/FAIL line per check.
\set ON_ERROR_STOP 1
set client_min_messages = warning;
create temp table results (n serial, name text, ok boolean, detail text);
create or replace function pg_temp.chk(p_name text, p_ok boolean, p_detail text default '') returns void language sql as $$
  insert into results (name, ok, detail) values (p_name, coalesce(p_ok, false), p_detail);
$$;
-- A user (profile made by the auth trigger), a document of n reels.
create or replace function pg_temp.mk(p_user uuid, p_doc uuid, p_n integer) returns void language plpgsql as $$
begin
  if not exists (select 1 from auth.users where id = p_user) then
    insert into auth.users (id, email) values (p_user, p_user::text || '@example.test');
  end if;
  insert into public.documents (id, user_id, file_name, status, reel_count) values (p_doc, p_user, 'notes.pdf', 'scripting', p_n);
  insert into public.reels (document_id, index, title, hook) select p_doc, i, 't' || i, 'h' from generate_series(1, p_n) i;
end $$;
create or replace function pg_temp.reel(p_doc uuid, p_i integer) returns uuid language sql as $$
  select id from public.reels where document_id = p_doc and index = p_i;
$$;
create or replace function pg_temp.used(p_subject text, p_period timestamptz) returns integer language sql as $$
  select used from public.credit_balance(p_subject, p_period);
$$;
create or replace function pg_temp.topup(p_subject text) returns integer language sql as $$
  select topup from public.credit_balance(p_subject, now());
$$;
create or replace function pg_temp.free_used(p_subject text) returns integer language sql as $$
  select public.free_reels_used(p_subject);
$$;
-- Each claim in its own "transaction" time: rows written by separate RPC calls never share created_at.
create or replace function pg_temp.age_last(p_doc uuid, p_by interval) returns void language sql as $$
  update public.credit_events set created_at = created_at - p_by where document_id = p_doc;
$$;

-- The current period of a weekly plan started two days ago.
create temp table cfg as select date_trunc('second', now() - interval '2 days') as week;

-- A. Free reel 1, then the trial or a paid plan spends weekly allowance on reels 2..6; reel 4 fails for good.
do $$ declare u uuid := 'a0000000-0000-4000-8000-000000000001'; d uuid := 'a0000000-0000-4000-8000-0000000000d1'; s text := 'u:' || u; w timestamptz := (select week from cfg);
begin
  perform pg_temp.mk(u, d, 6);
  update public.profiles set plan = 'sub', tier = 'plus', current_period_start = w where id = u;
  perform public.claim_free_reel(s, d, 3, 30, true, 1);
  perform pg_temp.age_last(d, interval '10 minutes');
  perform public.claim_credits(s, d, 5, 40, w);
  perform pg_temp.chk('A setup: 5 allowance credits used', pg_temp.used(s, w) = 5, pg_temp.used(s, w)::text);
  perform pg_temp.chk('A refund reel 4 returns true', public.refund_reel_credit(pg_temp.reel(d, 4)));
  perform pg_temp.chk('A refund of an allowance reel goes back to the allowance (used 5 -> 4)', pg_temp.used(s, w) = 4, 'used=' || pg_temp.used(s, w));
  perform pg_temp.chk('A the free reel counter is untouched', pg_temp.free_used(s) = 1, 'free_used=' || pg_temp.free_used(s));
  perform pg_temp.chk('A same reel twice: no second refund', not public.refund_reel_credit(pg_temp.reel(d, 4)));
  perform pg_temp.chk('A refund reel 1 (the free one) returns true', public.refund_reel_credit(pg_temp.reel(d, 1)));
  perform pg_temp.chk('A the free reel goes back to the free counter (1 -> 0)', pg_temp.free_used(s) = 0, 'free_used=' || pg_temp.free_used(s));
  perform pg_temp.chk('A allowance unchanged by the free refund', pg_temp.used(s, w) = 4, 'used=' || pg_temp.used(s, w));
end $$;

-- B. Free reel 1, then reels 2..6 unlocked with a bought top-up; reel 1 fails for good, then reel 3.
do $$ declare u uuid := 'b0000000-0000-4000-8000-000000000001'; d uuid := 'b0000000-0000-4000-8000-0000000000d1'; s text := 'u:' || u; m timestamptz := date_trunc('month', now());
begin
  perform pg_temp.mk(u, d, 6);
  perform public.claim_free_reel(s, d, 3, 30, true, 1);
  perform pg_temp.age_last(d, interval '10 minutes');
  insert into public.credit_events (subject, kind, topup_delta, stripe_session_id) values (s, 'topup', 20, 'cs_test_b');
  perform public.claim_credits(s, d, 5, 0, m);
  perform pg_temp.chk('B setup: top-up 20 -> 15', pg_temp.topup(s) = 15, pg_temp.topup(s)::text);
  perform pg_temp.chk('B refund reel 1 returns true', public.refund_reel_credit(pg_temp.reel(d, 1)));
  perform pg_temp.chk('B a failed free reel gives no top-up credit (stays 15)', pg_temp.topup(s) = 15, 'topup=' || pg_temp.topup(s));
  perform pg_temp.chk('B it goes back to the free counter', pg_temp.free_used(s) = 0, 'free_used=' || pg_temp.free_used(s));
  perform pg_temp.chk('B refund reel 3 (a top-up reel)', public.refund_reel_credit(pg_temp.reel(d, 3)));
  perform pg_temp.chk('B a failed top-up reel gives its top-up credit back (15 -> 16)', pg_temp.topup(s) = 16, 'topup=' || pg_temp.topup(s));
end $$;

-- C. One claim that took 3 allowance + 2 top-up credits for reels 1..5; every reel fails: top-ups back first, then allowance.
do $$ declare u uuid := 'c0000000-0000-4000-8000-000000000001'; d uuid := 'c0000000-0000-4000-8000-0000000000d1'; s text := 'u:' || u; w timestamptz := (select week from cfg); i integer;
begin
  perform pg_temp.mk(u, d, 5);
  update public.profiles set plan = 'sub', tier = 'plus', current_period_start = w where id = u;
  insert into public.credit_events (subject, kind, topup_delta, stripe_session_id) values (s, 'topup', 10, 'cs_test_c');
  insert into public.credit_events (subject, kind, allowance_delta, period_start) values (s, 'reserve', -37, w); -- 37 of 40 used elsewhere
  perform public.claim_credits(s, d, 5, 40, w);
  perform pg_temp.chk('C setup: used 40, top-up 8', pg_temp.used(s, w) = 40 and pg_temp.topup(s) = 8, pg_temp.used(s, w) || '/' || pg_temp.topup(s));
  perform public.refund_reel_credit(pg_temp.reel(d, 1));
  perform pg_temp.chk('C first refund: a top-up credit (8 -> 9)', pg_temp.topup(s) = 9 and pg_temp.used(s, w) = 40, pg_temp.used(s, w) || '/' || pg_temp.topup(s));
  for i in 2..5 loop perform public.refund_reel_credit(pg_temp.reel(d, i)); end loop;
  perform pg_temp.chk('C all five back: top-up 10, used 37', pg_temp.topup(s) = 10 and pg_temp.used(s, w) = 37, pg_temp.used(s, w) || '/' || pg_temp.topup(s));
  perform pg_temp.chk('C five refund rows, no more', (select count(*) from public.credit_events where document_id = d and kind = 'refund') = 5);
end $$;

-- D. A just-in-time reel reserved last week fails for good this week: its credit comes back as a top-up credit.
do $$ declare u uuid := 'd0000000-0000-4000-8000-000000000001'; d uuid := 'd0000000-0000-4000-8000-0000000000d1'; s text := 'u:' || u; w timestamptz := (select week from cfg); old timestamptz := (select week from cfg) - interval '7 days';
begin
  perform pg_temp.mk(u, d, 15);
  update public.profiles set plan = 'sub', tier = 'plus', current_period_start = old where id = u;
  perform public.claim_credits(s, d, 15, 40, old);
  perform pg_temp.age_last(d, interval '6 days');
  update public.profiles set current_period_start = w where id = u; -- the renewal
  perform pg_temp.chk('D refund reel 9 returns true', public.refund_reel_credit(pg_temp.reel(d, 9)));
  perform pg_temp.chk('D the credit is usable: +1 top-up', pg_temp.topup(s) = 1, 'topup=' || pg_temp.topup(s) || ' used_old=' || pg_temp.used(s, old));
  perform pg_temp.chk('D nothing written into the ended week', pg_temp.used(s, old) = 15, 'used_old=' || pg_temp.used(s, old));
end $$;

-- D2. Same, but no renewal was synced (the profile still shows the old period): a week has passed all the same.
do $$ declare u uuid := 'd2000000-0000-4000-8000-000000000001'; d uuid := 'd2000000-0000-4000-8000-0000000000d1'; s text := 'u:' || u; old timestamptz := date_trunc('second', now() - interval '8 days');
begin
  perform pg_temp.mk(u, d, 5);
  update public.profiles set plan = 'sub', tier = 'plus', current_period_start = old where id = u;
  perform public.claim_credits(s, d, 5, 40, old);
  perform public.refund_reel_credit(pg_temp.reel(d, 2));
  perform pg_temp.chk('D2 a week-old reservation: +1 top-up', pg_temp.topup(s) = 1, 'topup=' || pg_temp.topup(s));
end $$;

-- D3. The trial's reels, one of which fails after the trial turned into a paid week.
do $$ declare u uuid := 'd3000000-0000-4000-8000-000000000001'; d uuid := 'd3000000-0000-4000-8000-0000000000d1'; s text := 'u:' || u; trial timestamptz := date_trunc('second', now() - interval '30 hours'); paid timestamptz := date_trunc('second', now() - interval '6 hours');
begin
  perform pg_temp.mk(u, d, 10);
  update public.profiles set plan = 'sub', tier = 'plus', subscription_status = 'trialing', current_period_start = trial where id = u;
  perform public.claim_credits(s, d, 10, 30, trial);
  update public.profiles set subscription_status = 'active', current_period_start = paid where id = u;
  perform public.refund_reel_credit(pg_temp.reel(d, 7));
  perform pg_temp.chk('D3 a trial reel failing after the trial turned paid: +1 top-up', pg_temp.topup(s) = 1 and pg_temp.used(s, paid) = 0, 'topup=' || pg_temp.topup(s));
end $$;

-- D4. Still the same week: the allowance gets it back (not a top-up).
do $$ declare u uuid := 'd4000000-0000-4000-8000-000000000001'; d uuid := 'd4000000-0000-4000-8000-0000000000d1'; s text := 'u:' || u; w timestamptz := (select week from cfg);
begin
  perform pg_temp.mk(u, d, 5);
  update public.profiles set plan = 'sub', tier = 'plus', current_period_start = w where id = u;
  perform public.claim_credits(s, d, 5, 40, w);
  perform public.refund_reel_credit(pg_temp.reel(d, 5));
  perform pg_temp.chk('D4 same week: allowance 5 -> 4, no top-up', pg_temp.used(s, w) = 4 and pg_temp.topup(s) = 0, pg_temp.used(s, w) || '/' || pg_temp.topup(s));
end $$;

-- E. Reels past the reserved ones (owner test mode's "Make next reel" raises credit_reels without a charge): no refund.
do $$ declare u uuid := 'e0000000-0000-4000-8000-000000000001'; d uuid := 'e0000000-0000-4000-8000-0000000000d1'; s text := 'u:' || u; w timestamptz := (select week from cfg);
begin
  perform pg_temp.mk(u, d, 6);
  update public.profiles set plan = 'sub', tier = 'plus', current_period_start = w where id = u;
  perform public.claim_credits(s, d, 2, 40, w);
  update public.documents set credit_reels = 4 where id = d;
  perform pg_temp.chk('E a reel no reservation paid for: false', not public.refund_reel_credit(pg_temp.reel(d, 4)));
  perform pg_temp.chk('E a reel past credit_reels: false', not public.refund_reel_credit(pg_temp.reel(d, 6)));
  perform pg_temp.chk('E nothing refunded', pg_temp.used(s, w) = 2 and pg_temp.topup(s) = 0, pg_temp.used(s, w) || '/' || pg_temp.topup(s));
end $$;

-- F. A document planned before credits: no reservation, no refund.
do $$ declare u uuid := 'f0000000-0000-4000-8000-000000000001'; d uuid := 'f0000000-0000-4000-8000-0000000000d1';
begin
  perform pg_temp.mk(u, d, 3);
  update public.documents set credit_reels = 3 where id = d;
  perform pg_temp.chk('F no reservation: false', not public.refund_reel_credit(pg_temp.reel(d, 2)));
  perform pg_temp.chk('F unknown reel: false', not public.refund_reel_credit('00000000-0000-4000-8000-000000000000'));
end $$;

-- G. Two free first reels (p_first_count 2), then allowance for 3..6: reel 2 is free, reel 3 is allowance.
do $$ declare u uuid := 'a1000000-0000-4000-8000-000000000001'; d uuid := 'a1000000-0000-4000-8000-0000000000d1'; s text := 'u:' || u; w timestamptz := (select week from cfg);
begin
  perform pg_temp.mk(u, d, 6);
  perform public.claim_free_reel(s, d, 3, 30, true, 2);
  perform pg_temp.age_last(d, interval '10 minutes');
  update public.profiles set plan = 'sub', tier = 'plus', current_period_start = w where id = u;
  perform public.claim_credits(s, d, 4, 40, w);
  perform public.refund_reel_credit(pg_temp.reel(d, 2));
  perform pg_temp.chk('G reel 2 (free): free counter 2 -> 1, allowance 4', pg_temp.free_used(s) = 1 and pg_temp.used(s, w) = 4, pg_temp.free_used(s) || '/' || pg_temp.used(s, w));
  perform public.refund_reel_credit(pg_temp.reel(d, 3));
  perform pg_temp.chk('G reel 3 (allowance): allowance 4 -> 3, free counter 1', pg_temp.free_used(s) = 1 and pg_temp.used(s, w) = 3, pg_temp.free_used(s) || '/' || pg_temp.used(s, w));
end $$;

-- H. Early paid reel 1 (claim_credits for 1), the rest after the plan: reel 1 and reel 4 each back to the allowance.
do $$ declare u uuid := 'a2000000-0000-4000-8000-000000000001'; d uuid := 'a2000000-0000-4000-8000-0000000000d1'; s text := 'u:' || u; w timestamptz := (select week from cfg);
begin
  perform pg_temp.mk(u, d, 6);
  update public.profiles set plan = 'sub', tier = 'pro', current_period_start = w where id = u;
  perform public.claim_credits(s, d, 1, 125, w);
  perform pg_temp.age_last(d, interval '1 minute');
  perform public.claim_credits(s, d, 6, 125, w);
  perform pg_temp.chk('H setup: 6 used, credit_reels 6', pg_temp.used(s, w) = 6 and (select credit_reels from public.documents where id = d) = 6);
  perform public.refund_reel_credit(pg_temp.reel(d, 1));
  perform public.refund_reel_credit(pg_temp.reel(d, 4));
  perform pg_temp.chk('H two allowance refunds: used 6 -> 4', pg_temp.used(s, w) = 4, 'used=' || pg_temp.used(s, w));
end $$;

-- I. Top-up only reservation on a free account, then the account's top-up row order: never more back than was taken.
do $$ declare u uuid := 'a3000000-0000-4000-8000-000000000001'; d uuid := 'a3000000-0000-4000-8000-0000000000d1'; s text := 'u:' || u; m timestamptz := date_trunc('month', now()); i integer;
begin
  perform pg_temp.mk(u, d, 4);
  insert into public.credit_events (subject, kind, topup_delta, stripe_session_id) values (s, 'topup', 3, 'cs_test_i');
  perform public.claim_credits(s, d, 4, 0, m);
  perform pg_temp.chk('I setup: 3 of 4 reels paid, top-up 0', (select credit_reels from public.documents where id = d) = 3 and pg_temp.topup(s) = 0);
  for i in 1..4 loop perform public.refund_reel_credit(pg_temp.reel(d, i)); end loop;
  perform pg_temp.chk('I every reel failing: exactly the 3 credits back', pg_temp.topup(s) = 3 and pg_temp.used(s, m) = 0, pg_temp.topup(s) || '/' || pg_temp.used(s, m));
end $$;


-- K. A yearly plan: the profile's period began weeks ago, the reservation is this 7-day slice's: still current.
do $$ declare u uuid := 'a4000000-0000-4000-8000-000000000001'; d uuid := 'a4000000-0000-4000-8000-0000000000d1'; s text := 'u:' || u; y timestamptz := date_trunc('second', now() - interval '23 days'); sl timestamptz := date_trunc('second', now() - interval '23 days') + interval '21 days';
begin
  perform pg_temp.mk(u, d, 4);
  update public.profiles set plan = 'sub', tier = 'plus', billing_interval = 'year', current_period_start = y where id = u;
  perform public.claim_credits(s, d, 4, 40, sl);
  perform public.refund_reel_credit(pg_temp.reel(d, 2));
  perform pg_temp.chk('K yearly slice still current: allowance 4 -> 3, no top-up', pg_temp.used(s, sl) = 3 and pg_temp.topup(s) = 0, pg_temp.used(s, sl) || '/' || pg_temp.topup(s));
end $$;

-- L. The owner's test view (its own ledger subject, no profile of its own): the 7-day rule alone.
do $$ declare u uuid := 'a5000000-0000-4000-8000-000000000001'; d uuid := 'a5000000-0000-4000-8000-0000000000d1'; s text := 'u:a5000000-0000-4000-8000-000000000001:view:plus'; w timestamptz := (select week from cfg); old timestamptz := (select week from cfg) - interval '7 days';
begin
  perform pg_temp.mk(u, d, 4);
  perform public.claim_credits(s, d, 2, 40, w);
  perform pg_temp.age_last(d, interval '1 minute');
  perform public.claim_credits(s, d, 2, 40, old);
  perform public.refund_reel_credit(pg_temp.reel(d, 1));
  perform public.refund_reel_credit(pg_temp.reel(d, 4));
  perform pg_temp.chk('L test view: this week''s reel to the allowance, last week''s as a top-up', pg_temp.used(s, w) = 1 and pg_temp.topup(s) = 1, pg_temp.used(s, w) || '/' || pg_temp.topup(s));
end $$;

-- M. Refunds the old function already wrote (in the wrong bucket) count: a reel is never refunded twice, and the
-- reservation's top-up credits are not given back beyond what it took.
do $$ declare u uuid := 'a6000000-0000-4000-8000-000000000001'; d uuid := 'a6000000-0000-4000-8000-0000000000d1'; s text := 'u:' || u; w timestamptz := (select week from cfg); i integer;
begin
  perform pg_temp.mk(u, d, 3);
  update public.profiles set plan = 'sub', tier = 'plus', current_period_start = w where id = u;
  insert into public.credit_events (subject, kind, topup_delta, stripe_session_id) values (s, 'topup', 1, 'cs_test_m');
  insert into public.credit_events (subject, kind, allowance_delta, period_start) values (s, 'reserve', -38, w);
  perform public.claim_credits(s, d, 3, 40, w); -- 2 allowance + 1 top-up
  insert into public.credit_events (subject, kind, free, document_id, reel_id) values (s, 'refund', true, d, pg_temp.reel(d, 1)); -- old, wrong bucket
  perform pg_temp.chk('M reel 1 already refunded: false', not public.refund_reel_credit(pg_temp.reel(d, 1)));
  for i in 2..3 loop perform public.refund_reel_credit(pg_temp.reel(d, i)); end loop;
  perform pg_temp.chk('M reels 2 and 3: the one top-up credit, then one allowance credit', pg_temp.topup(s) = 1 and pg_temp.used(s, w) = 39, pg_temp.used(s, w) || '/' || pg_temp.topup(s));
end $$;

-- N. A comp account: its weeks run Monday to Monday (entitlementFor's weekStart), whatever period its own subscription
-- is on. A subscription period that started later this week doesn't end the comp week; the week ending does.
do $$ declare u uuid := 'a7000000-0000-4000-8000-000000000001'; d uuid := 'a7000000-0000-4000-8000-0000000000d1'; s text := 'u:' || u;
  mon timestamptz := date_trunc('week', now() at time zone 'UTC') at time zone 'UTC';
begin
  perform pg_temp.mk(u, d, 4);
  update public.profiles set plan = 'sub', tier = 'plus', comp_tier = 'pro', current_period_start = mon + (now() - mon) / 2 where id = u;
  perform public.claim_credits(s, d, 2, 125, mon - interval '7 days');
  perform pg_temp.age_last(d, interval '7 days');
  perform public.claim_credits(s, d, 2, 125, mon);
  perform public.refund_reel_credit(pg_temp.reel(d, 3));
  perform pg_temp.chk('N comp week, later subscription period: this week''s reel back to the allowance', pg_temp.used(s, mon) = 1 and pg_temp.topup(s) = 0, pg_temp.used(s, mon) || '/' || pg_temp.topup(s));
  perform public.refund_reel_credit(pg_temp.reel(d, 1));
  perform pg_temp.chk('N comp account, last week''s reel: a top-up credit', pg_temp.topup(s) = 1 and pg_temp.used(s, mon - interval '7 days') = 2, pg_temp.used(s, mon - interval '7 days') || '/' || pg_temp.topup(s));
end $$;

-- J. The function keeps its signature, owner-only grants and empty search_path.
select pg_temp.chk('J signature refund_reel_credit(p_reel_id uuid) returns boolean',
  exists (select 1 from pg_proc where proname = 'refund_reel_credit' and pg_get_function_identity_arguments(oid) = 'p_reel_id uuid' and prorettype = 'boolean'::regtype));
select pg_temp.chk('J one definition only', (select count(*) from pg_proc where proname = 'refund_reel_credit') = 1);
select pg_temp.chk('J execute: service_role only (not public, anon, authenticated)',
  has_function_privilege('service_role', 'public.refund_reel_credit(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.refund_reel_credit(uuid)', 'execute')
  and not has_function_privilege('authenticated', 'public.refund_reel_credit(uuid)', 'execute'),
  (select proacl::text from pg_proc where proname = 'refund_reel_credit'));
select pg_temp.chk('J search_path pinned empty', (select proconfig::text from pg_proc where proname = 'refund_reel_credit') = '{"search_path=\"\""}',
  (select proconfig::text from pg_proc where proname = 'refund_reel_credit'));

select case when ok then 'PASS' else 'FAIL' end || '  ' || name || case when ok or detail = '' then '' else '  (' || detail || ')' end from results order by n;
select count(*) filter (where not ok) || ' failed of ' || count(*) from results;
