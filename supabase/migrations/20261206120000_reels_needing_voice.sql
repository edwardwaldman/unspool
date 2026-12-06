-- NOT applied yet (additive, read-only function). Voice repair (src/lib/voice-repair.ts) asks for ready reels with any
-- line missing its voice clip. It used to take the 400 most recently updated reels from the last 45 days and filter
-- those in the app, so once 400 newer reels existed an older silent reel was never looked at. This checks every ready
-- reel in the database instead. Until it's applied, the app pages back through ready reels itself (slower, capped).
create or replace function public.reels_needing_voice(p_limit integer default 100)
returns table (id uuid)
language sql
stable
security definer
set search_path = public
as $$
  select r.id
  from public.reels r
  where r.status = 'ready'
    and r.script_json is not null
    and jsonb_typeof(r.audio_paths) = 'object'
    and exists (
      select 1 from jsonb_each(r.audio_paths) e
      where coalesce(e.value ->> 'path', '') = ''
    )
  order by r.updated_at desc
  limit least(greatest(coalesce(p_limit, 100), 1), 500);
$$;

revoke all on function public.reels_needing_voice(integer) from public, anon, authenticated;
grant execute on function public.reels_needing_voice(integer) to service_role;
