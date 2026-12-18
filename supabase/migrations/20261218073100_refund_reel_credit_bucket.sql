-- A reel that fails for good gives its credit back to what paid for that reel.
--
-- refund_reel_credit used to pick the bucket from counts over the whole document (top-ups first, then free reels, then
-- allowance), never from the reservation that paid for the failed reel. A document that mixed them got the wrong one:
-- reel 1 from the free reels and the rest from the weekly allowance (the usual upgrade from the paywall) refunded an
-- allowance reel into the free-reel counter, so the allowance never got it back; reel 1 free and the rest from a bought
-- top-up refunded the free reel as a top-up credit. It also wrote an allowance credit back into the period that
-- reserved it, which may have ended by then (a just-in-time reel made, and failed, after the week rolled over, or after
-- the trial turned paid): the balance only counts the current period, so that credit could not be spent.
--
-- Now: claims fund a document's reels in order (each one raises credit_reels by what it grants: a free reservation one
-- reel, a credit reservation its allowance credits plus its top-up credits), so walking the document's reservations
-- oldest first finds the one whose range holds the reel's index. A free reel goes back to the free-reel counter. A
-- credit reservation gives back its top-up credits first, then its allowance credits: into the reserving period while
-- it is still the current one, else as a top-up credit (it never expires, so it can be spent whatever the plan is now).
-- A reel no reservation paid for (owner test mode raises credit_reels without a charge) gets nothing, like a document
-- planned before credits. Still at most once per reel (the existing check and the refund-once index). Same signature,
-- same grants.
create or replace function public.refund_reel_credit(p_reel_id uuid)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_doc uuid;
  v_index integer;
  v_funded integer;
  r record;
  v_lo integer := 1;
  v_n integer;
  v_found boolean := false;
  v_subject text;
  v_free boolean;
  v_topup integer;
  v_period timestamptz;
  v_hit_lo integer;
  v_hit_n integer;
  v_topup_back integer;
  v_user uuid;
  v_over boolean;
begin
  select rl.document_id, rl.index into v_doc, v_index from public.reels rl where rl.id = p_reel_id;
  if not found then return false; end if;
  select d.credit_reels into v_funded from public.documents d where d.id = v_doc;
  if v_funded is null or v_index > v_funded then return false; end if;

  -- The reservation that paid for this reel: reservations fund reels v_lo .. v_lo + v_n - 1, in the order they were made.
  for r in
    select e.subject, e.free, e.allowance_delta, e.topup_delta, e.period_start
    from public.credit_events e
    where e.document_id = v_doc and e.kind = 'reserve'
    order by e.created_at, e.id
  loop
    v_n := case when r.free then 1 else greatest(0, -r.allowance_delta) + greatest(0, -r.topup_delta) end;
    if v_index < v_lo + v_n then
      v_found := true;
      v_subject := r.subject;
      v_free := r.free;
      v_topup := greatest(0, -r.topup_delta);
      v_period := r.period_start;
      v_hit_lo := v_lo;
      v_hit_n := v_n;
      exit;
    end if;
    v_lo := v_lo + v_n;
  end loop;
  if not v_found then return false; end if; -- nothing was charged for it (before credits existed, or owner test mode)

  perform pg_advisory_xact_lock(hashtext('unspool.credits:' || v_subject));
  if exists (select 1 from public.credit_events e where e.reel_id = p_reel_id and e.kind = 'refund') then
    return false;
  end if;

  if v_free then
    insert into public.credit_events (subject, kind, free, document_id, reel_id)
    values (v_subject, 'refund', true, v_doc, p_reel_id);
    return true;
  end if;

  -- Top-up credits this reservation has already given back (refunds of the other reels in its range).
  select coalesce(sum(e.topup_delta), 0) into v_topup_back
  from public.credit_events e
  join public.reels rl on rl.id = e.reel_id
  where e.document_id = v_doc and e.kind = 'refund'
    and rl.document_id = v_doc and rl.index >= v_hit_lo and rl.index < v_hit_lo + v_hit_n;
  if v_topup_back < v_topup then
    insert into public.credit_events (subject, kind, topup_delta, period_start, document_id, reel_id)
    values (v_subject, 'refund', 1, v_period, v_doc, p_reel_id);
    return true;
  end if;

  -- An allowance credit. No allowance period lasts more than a week (weekly plans, a yearly plan's 7-day slices, the
  -- trial), and a newer period on the account (a renewal, the trial turning paid) ends it sooner. Not for a comp
  -- account: its weeks run Monday to Monday whatever its subscription's period is (entitlementFor), so only the week
  -- itself ending counts.
  v_user := case when v_subject ~ '^u:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then substr(v_subject, 3)::uuid end;
  v_over := v_period is null
    or v_period <= now() - interval '7 days'
    or (v_user is not null and exists (
      select 1 from public.profiles p where p.id = v_user and p.comp_tier is null and p.current_period_start > v_period));
  if v_over then
    insert into public.credit_events (subject, kind, topup_delta, period_start, document_id, reel_id)
    values (v_subject, 'refund', 1, v_period, v_doc, p_reel_id);
  else
    insert into public.credit_events (subject, kind, allowance_delta, period_start, document_id, reel_id)
    values (v_subject, 'refund', 1, v_period, v_doc, p_reel_id);
  end if;
  return true;
end;
$$;

revoke execute on function public.refund_reel_credit(uuid) from public, anon, authenticated;
grant execute on function public.refund_reel_credit(uuid) to service_role;
