-- Uploads that break the content rules are logged as strikes; enough of them pause uploads (lib/moderation.ts).
alter table public.usage_events drop constraint usage_events_kind_check;
alter table public.usage_events add constraint usage_events_kind_check check (kind = any (array['upload','retry','team_join','content_blocked']));
create index if not exists usage_events_content_blocked_idx on public.usage_events (kind, user_id, ip_hash, created_at) where kind = 'content_blocked';
