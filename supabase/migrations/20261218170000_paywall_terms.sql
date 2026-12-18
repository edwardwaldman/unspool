-- Dec 18 2026: the paywall_terms test (card 16 of the owner's design PDF), added off; the owner switches it on after
-- the deploy. Test arm, on the trial offer only: one dated line under "Unlock My A+ Free" at the visitor's own
-- price_week price, a 44 px "Wait" link at 13 px, and no 1.1 s "Unspooling reel N…" loader. Control: as before.
insert into public.experiments (key, name, variants, enabled, note) values
  ('paywall_terms', 'Dated trial terms on the paywall', '{control,test}', false, 'control: the paywall as it is; test: "$0 today. Cancel by [day, date, time]. First charge $X a week on [date]. Cancel online in Profile or at link.com." ($X = the visitor''s price_week price), bigger Wait link, no 1.1 s loader. Read it by price arm too (2x2).')
on conflict (key) do nothing;
