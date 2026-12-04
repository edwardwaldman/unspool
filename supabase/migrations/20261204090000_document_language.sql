-- The document's main language (or the one it asks for), named by the planner. Reels are written in it, so Slovak
-- notes get Slovak reels instead of English ones. Null for documents planned before this existed.
alter table public.documents add column if not exists language text;
comment on column public.documents.language is 'Main language of the document (or the one it asks for), named by the planner; reels are written in it.';
