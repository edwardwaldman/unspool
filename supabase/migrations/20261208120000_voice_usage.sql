-- Applied Dec 8 2026. Additive only: the app runs the same before and after it.
--
-- Voice spend by source. Every paid voice request (ElevenLabs, and the Inworld standby voice) is saved to
-- public.pipeline_timings as one row with stage = 'tts_request' (src/lib/voice-log.ts): the model (model), the request's
-- time (ms), whether it worked (ok), the document and reel when there is one, and in the note
-- "src=<source> provider=<p> kind=<take|line> chars=<n> cost=<n> status=<http> audio=<s>". Until these columns exist the
-- row is saved without them (the note carries the same values); afterwards they're filled too:
--   source          reel | prevoice | repair | health | test (owner test-mode documents are always 'test')
--   characters      characters of text sent (not the neighbouring lines sent as context)
--   character_cost  what the provider says it charged: ElevenLabs' character-cost header, Inworld's processed characters
--
-- e.g. credits by source over the last 30 days:
--   select source, model, count(*) requests, sum(character_cost) credits, sum(characters) chars
--   from public.pipeline_timings where stage = 'tts_request' and created_at > now() - interval '30 days'
--   group by 1, 2 order by credits desc nulls last;
alter table public.pipeline_timings add column if not exists source text;
alter table public.pipeline_timings add column if not exists characters integer;
alter table public.pipeline_timings add column if not exists character_cost integer;
create index if not exists pipeline_timings_tts_source_idx on public.pipeline_timings (source, created_at desc) where stage = 'tts_request';
