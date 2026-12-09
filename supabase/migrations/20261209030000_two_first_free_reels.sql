-- A new document's first free claim funds up to p_first_count reels at once (the app asks for 2), each one a free
-- reserve row, so the daily Free Reel cap counts them all. Later claims (the drip) are unchanged: one reel per call.
drop function if exists public.claim_free_reel(text, uuid, integer, integer, boolean);
create or replace function public.claim_free_reel(p_subject text, p_document_id uuid, p_daily_limit integer, p_interval_min integer, p_first boolean default false, p_first_count integer default 1)
returns text language plpgsql set search_path to '' as $function$
declare
  v_total integer;
  v_have integer;
  v_last timestamptz;
  v_used integer;
  v_grant integer;
begin
  perform pg_advisory_xact_lock(hashtext('unspool.credits:' || p_subject));
  select d.reel_count, coalesce(d.credit_reels, 0), d.free_unlocked_at into v_total, v_have, v_last
  from public.documents d where d.id = p_document_id for update;
  if not found then return 'done'; end if;
  if v_total is not null and v_have >= v_total then return 'done'; end if;
  if p_first and v_have > 0 then return 'done'; end if;
  if not p_first and v_last is not null and v_last + make_interval(mins => p_interval_min) > now() then
    return 'wait';
  end if;
  select count(*) filter (where e.kind = 'reserve') - count(*) filter (where e.kind = 'refund') into v_used
  from public.credit_events e
  where e.subject = p_subject and e.free and e.created_at >= public.free_day_start();
  if v_used >= p_daily_limit then return 'cap'; end if;
  v_grant := case when p_first then greatest(1, least(coalesce(p_first_count, 1), 5)) else 1 end;
  v_grant := least(v_grant, p_daily_limit - v_used);
  if v_total is not null then v_grant := least(v_grant, v_total - v_have); end if;
  insert into public.credit_events (subject, kind, free, document_id)
  select p_subject, 'reserve', true, p_document_id from generate_series(1, v_grant);
  update public.documents set credit_reels = v_have + v_grant, free_unlocked_at = now() where id = p_document_id;
  return 'ok';
end;
$function$;
revoke all on function public.claim_free_reel(text, uuid, integer, integer, boolean, integer) from public, anon, authenticated;
grant execute on function public.claim_free_reel(text, uuid, integer, integer, boolean, integer) to service_role;
