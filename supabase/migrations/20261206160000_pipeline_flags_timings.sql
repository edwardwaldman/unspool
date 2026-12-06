-- Applied 2026-12-06 (additive only). The app runs the same before and after it: a missing column or table is read as
-- "defaults" and a timing that can't be saved is dropped (src/lib/settings.ts pipelineFlags, src/lib/pipeline.ts).

-- 1. Pipeline switches, flipped here without a deploy (read at most every 30 s per server instance). Missing keys
--    mean the old behaviour, except jit_reels and durable_timings, which are on unless set to false. Keys:
--      lean_writer (bool), writer_no_thinking (bool), ocr_model ("sonnet" | "haiku" | "opus" | model id),
--      research_model (same), content_check_low_effort (true | "no_thinking"), jit_reels (bool), jit_ahead (int),
--      jit_first (int), durable_timings (bool).
--    e.g.  update public.app_settings set pipeline_flags = pipeline_flags || '{"lean_writer": true}' where id;
--          update public.app_settings set pipeline_flags = pipeline_flags - 'lean_writer' where id;
alter table public.app_settings add column if not exists pipeline_flags jsonb not null default '{}'::jsonb;

-- 2. Stage timings and model-call usage, kept past Vercel Hobby's one hour of logs. One row per stage of reel 1
--    (extract, check, research, plan, write, voice, save, ready...) and per model call (call_plan, call_write,
--    call_research, call_ocr...: model, requests sent, tokens). Counts and names only: never document text.
create table if not exists public.pipeline_timings (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  document_id uuid references public.documents (id) on delete cascade,
  reel_id uuid references public.reels (id) on delete cascade,
  stage text not null,
  ms integer,
  note text,
  model text,
  tries smallint,
  ok boolean,
  input_tokens integer,
  output_tokens integer,
  cache_read_tokens integer,
  cache_write_tokens integer
);
create index if not exists pipeline_timings_created_idx on public.pipeline_timings (created_at desc);
create index if not exists pipeline_timings_stage_created_idx on public.pipeline_timings (stage, created_at desc);
create index if not exists pipeline_timings_document_idx on public.pipeline_timings (document_id);
create index if not exists pipeline_timings_reel_idx on public.pipeline_timings (reel_id);
alter table public.pipeline_timings enable row level security;
revoke all on table public.pipeline_timings from public, anon, authenticated;
grant select, insert, delete on table public.pipeline_timings to service_role;

-- 3. Just-in-time reels: the furthest reel the viewer has opened (feed or workbench), so the next reels are made
--    before a swipe reaches them even where no watch is recorded (desktop). Null = none yet.
alter table public.documents add column if not exists reached_reel smallint;
