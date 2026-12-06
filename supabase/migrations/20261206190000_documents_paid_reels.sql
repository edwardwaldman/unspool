-- How many reels the plan's credits paid for when the document was planned (null: free, drip, or planned before this).
-- Reels 1..paid_reels keep the look of the plan they were paid with (long reels, no watermark) even when they're made
-- later, after the plan ended (just-in-time reels). Applied 2026-12-06.
alter table public.documents add column if not exists paid_reels smallint;
