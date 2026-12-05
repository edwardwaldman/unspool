-- Applied 2026-12-05 (additive). Typed topics remember what was typed, normalised, so the same topic typed again
-- (by anyone) reuses the reels already made for it instead of researching and writing them again.
--   prompt_key: the typed text itself, lower-cased with punctuation and extra spaces removed ("Photosynthesis?" and
--               "photosynthesis" match).
--   topic_key:  the cleaned-up title made from it when it was typed (typos fixed: "pgotosynthesis" -> "photosynthesis").
alter table public.documents add column if not exists prompt_key text;
alter table public.documents add column if not exists topic_key text;
create index if not exists documents_prompt_key_idx on public.documents (prompt_key, created_at desc) where prompt_key is not null;
create index if not exists documents_topic_key_idx on public.documents (topic_key, created_at desc) where topic_key is not null;
-- A reused topic points at the first document of that topic (its "family", which shares one plan), so a reel made
-- later in any of them is copied to the others instead of being written again.
alter table public.documents add column if not exists reused_from uuid references public.documents (id) on delete set null;
create index if not exists documents_reused_from_idx on public.documents (reused_from) where reused_from is not null;
-- Earlier typed topics, keyed from their stored name (the whole topic when it fits in 60 characters).
update public.documents
set prompt_key = nullif(left(trim(regexp_replace(lower(normalize(file_name, NFKC)), '[^[:alnum:]]+', ' ', 'g')), 300), '')
where file_type = 'prompt' and prompt_key is null and file_name not like '%…';
