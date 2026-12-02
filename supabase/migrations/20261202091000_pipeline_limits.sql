-- Pipeline cost limits (additive only).
-- documents.process_attempts: how many times a document has been read and planned (capped at 3 in the app, so a
--   document that keeps dying part way can't be re-read forever by the self-healer).
-- documents.no_retry: failed in a way retrying can't fix (unreadable file, content rules, upload never arrived).
-- documents.upload_refunded: its upload slot was given back (once per document).
-- Edits a day and refunds a day per account are counted in public.rate_hits (see 20261202092000).
alter table public.documents add column if not exists process_attempts integer not null default 0;
alter table public.documents add column if not exists no_retry boolean not null default false;
alter table public.documents add column if not exists upload_refunded boolean not null default false;
