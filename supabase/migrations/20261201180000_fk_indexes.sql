-- Indexes on foreign keys Supabase's performance advisor flagged: deleting a document, reel, team or account checks
-- these columns, which without an index means scanning the whole table each time (fine now, slow as data grows).
create index if not exists purchases_document_id_idx on public.purchases (document_id);
create index if not exists reel_progress_reel_id_idx on public.reel_progress (reel_id);
create index if not exists reel_shares_document_id_idx on public.reel_shares (document_id);
create index if not exists team_spools_added_by_idx on public.team_spools (added_by);
create index if not exists team_spools_document_id_idx on public.team_spools (document_id);
create index if not exists teams_owner_id_idx on public.teams (owner_id);
create index if not exists trial_cards_user_id_idx on public.trial_cards (user_id);
