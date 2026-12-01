-- A new free account's first document is capped per network, so new accounts on one wifi can't reset the free
-- document. That cap counted every upload from the network, signed-out previews included, so a few previews (or
-- a sibling's uploads) refused the next new account's first document. Count only uploads that belong to an
-- account; paid and per-account uploads are now recorded without the network (src/app/api/uploads/route.ts).
create or replace function public.claim_usage(
  p_kind text,
  p_scope text,
  p_limit integer,
  p_user_id uuid default null,
  p_ip_hash text default null,
  p_document_id uuid default null
)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  used integer;
begin
  perform pg_advisory_xact_lock(hashtext('unspool.claim_usage:' || p_kind));
  if p_scope = 'first_user_or_ip' then
    if p_user_id is null or exists (
      select 1 from public.usage_events e where e.kind = p_kind and e.user_id = p_user_id
    ) then
      return false;
    end if;
  end if;
  select count(*) into used
  from public.usage_events e
  where e.kind = p_kind
    and e.created_at > now() - interval '24 hours'
    and case p_scope
      when 'user' then e.user_id = p_user_id
      when 'user_or_ip' then e.user_id = p_user_id or e.ip_hash = p_ip_hash
      when 'first_user_or_ip' then e.user_id = p_user_id or (e.ip_hash = p_ip_hash and e.user_id is not null)
      when 'document' then e.document_id = p_document_id
      else false
    end;
  if used >= p_limit then
    return false;
  end if;
  insert into public.usage_events (kind, user_id, ip_hash, document_id)
  values (p_kind, p_user_id, p_ip_hash, p_document_id);
  return true;
end;
$$;
revoke execute on function public.claim_usage(text, text, integer, uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.claim_usage(text, text, integer, uuid, text, uuid) to service_role;
