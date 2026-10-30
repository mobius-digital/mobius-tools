-- Yak Sports: lock the four 2026 Season phases with the offers Rob locked Oct 23 and Cole approved Oct 29.
-- Early Black Friday starts Nov 5 (Rob's confirmed plan), not Nov 6 (the old Mobius proposal).
-- Run: npx.cmd wrangler d1 execute mobius-account-health --remote --file docs/bfcm-yak/locus-season-lock.sql  (from profit/worker)
UPDATE p_season_phase SET start='2026-11-05', end='2026-11-25', status='locked', updated_at=datetime('now'),
 offer='Free $30 Player Beanie with any hoodie. Nov 5 to 25.',
 detail='Locked with Rob Oct 23 (Option C). Any Playmaker or Breakaway hoodie, adult or youth, $79, comes with a free Player Beanie (grey or white). No markdown on the hoodie. Email list hears Nov 3. 22 ads approved by Cole Oct 29. Landing: yaksports.com/collections/hoodies.'
 WHERE act_id='brand_yak_sports' AND season='2026' AND key='early';
UPDATE p_season_phase SET status='locked', updated_at=datetime('now'),
 offer='Any 2 hoodies or joggers $129. Any 3 for $179. Nov 27 to 30. Plus the Locker Room Clean-Out, outlet up to 80% off.',
 detail='Locked with Rob Oct 23. The Pair (2 for $129) and the Hat Trick (3 for $179): Playmaker and Breakaway hoodies and joggers, adult and youth, mix any. Cyber Monday Nov 30: same offer plus free shipping on everything. Clean-out: outlet hoodies $14, fleece joggers $10, legacy snapbacks $6, legacy tees $5, swim trunks $20; Player beanies and Hockey Yak snapbacks excluded. Never percent off on the main hoodies. 22 ads approved by Cole Oct 29. Landing: yaksports.com/pages/black-friday (clean-out ads: /collections/locker-room-clean-out).'
 WHERE act_id='brand_yak_sports' AND season='2026' AND key='bf';
UPDATE p_season_phase SET status='locked', updated_at=datetime('now'),
 offer='Order by Dec 17 for Christmas. Hoodies $79, joggers $99, full price.',
 detail='Last standard ship date Dec 17 (Rob, Oct 23). Full price; no December discount agreed. 9 ads approved by Cole Oct 29. Landing: yaksports.com/pages/gift-guide.'
 WHERE act_id='brand_yak_sports' AND season='2026' AND key='xmas';
UPDATE p_season_phase SET status='skip', updated_at=datetime('now'),
 offer='Not running this season.',
 detail='Cole Oct 30: no tease this season. The 5 ads are parked in docs/bfcm-yak/ads/out/_cut/tease-2027.'
 WHERE act_id='brand_yak_sports' AND season='2026' AND key='ny';
