-- Team invite codes are 6 digits people can type. Code attempts are capped per account (usage_events kind
-- 'team_join', 20 a day) so a code can't be guessed by trying them all.
alter table public.usage_events drop constraint if exists usage_events_kind_check;
alter table public.usage_events add constraint usage_events_kind_check check (kind in ('upload', 'retry', 'team_join'));
