"""Bonk Golf season ad plan, Oct 28 (offer from Floyd's Oct 27 brief, see ../offer.md). 82 ads, six phases.
kind 'ai'  = Floyd style: Studio make-exact scene (empty product spot) -> change (3D headline) -> extend (4:5),
             then season_build.py pins the REAL hat cut-out and sets the offer in code.
kind 'code' = native / graphic format built in HTML on real photos (no image model).
Boxes are in 1024-square px (the scene). Hats are assets/cut/<name>.png."""

PRE = 'Photoreal cinematic product photography, like a still from a luxury brand film. No cartoon, no illustration. '
SUF = ' No people, no hats, no caps, no golf clubs, no logos and no words anywhere in the image.'
HAT = (212, 430, 600, 420)      # one hat, centre
WIDE = (40, 500, 944, 380)      # three hats in a row
PAIR = (110, 480, 804, 390)

PHASES = {
    'ebf': ('Early Black Friday: Clocks back, prices down', 'Mon Nov 2 to Wed Nov 25', 'Every hat $34.95 (was $42.95), PF 2.0 $42.95, accessories and apparel 25% off, free shipping over $80. Floyd: live Nov 1, ads Nov 2.'),
    'bf': ('Black Friday: Buy hats, get rewarded', 'Fri Nov 27 to Mon Nov 30 (start date: Floyd to confirm)', '1 hat: a free premium tee pack or divot tool (BONK picks). 2 hats: a free magnetic towel. 3 hats: a free BONK Vault (750, while supplies last). One gift per order, the highest tier only. Hats stay $34.95, accessories 25% off.'),
    'cm': ('Cyber Monday: last day', 'Mon Nov 30', 'Last day of the free gifts and the $34.95 hats.'),
    'gift': ('Gifting', 'Tue Dec 1 to Fri Dec 18', 'No offer confirmed for December. Gift framing only, no prices. Order-by date is a placeholder (Dec 16) until Floyd confirms.'),
    'gc': ('Gift cards', 'Sat Dec 19 to Thu Dec 24', 'E-gift cards for the last-minute buyer. Floyd to confirm gift cards are on the site.'),
    'rb': ('Run-back', 'Sat Dec 26 to Thu Dec 31', 'No offer confirmed. Gift-card spend and new-year framing, no prices.'),
}

WAS = 'Was $42.95'
A = []
def ad(id, phase, kind, **k): A.append(dict(id=id, phase=phase, kind=kind, **k))

# ---------------- Early Black Friday (20) ----------------
ad('ebf-01', 'ebf', 'ai', hats=['smoke-show-0'], box=HAT, reuse='91a13e3f739776188627137a',
   look='Late autumn dusk on an empty golf course, the sun just set, long blue shadows, a few fallen leaves on the tee box, an old brass pocket watch and a vintage alarm clock lying in the short grass to the sides, their hands turned back. Moody, premium, high contrast.',
   head=['CLOCKS BACK.', 'PRICES DOWN.'], mat='aged brass clock metal with real clock faces and gears set into some of the letters',
   offer=('tag', '$34.95', WAS),
   copy=('Every hat is $34.95 now', 'We turned the clocks back and the prices with them. Every BONK hat is $34.95 for November, down from $42.95. Same magnet in the bill, same tee slots, same marker in the box.', 'Hats $34.95 all November'))
ad('ebf-02', 'ebf', 'ai', hats=['dunes-day-0'], box=HAT,
   look='A wide sand bunker on a links course at golden hour, raked sand ripples, dune grass behind, warm low sun, a soft clean patch of sand in the centre.',
   head=['RETIRE HIS', 'OLD CAP.'], mat='packed golden sand, grainy and sun-lit, a little sand trickling off the edges',
   offer=('stamp', 'NOW $34.95', WAS),
   copy=("It's time to retire his old golf cap", "He has worn the same faded cap for three seasons. This one has a ball marker that sticks to the bill and slots for his tees. $34.95 in November, down from $42.95.", 'Dunes Day, $34.95'))
ad('ebf-03', 'ebf', 'ai', hats=['breakfast-ball-snapback-0'], box=HAT,
   look='A pastel pink 1950s diner counter, chrome stools, a glass dome of doughnuts, a milkshake, scattered rainbow sprinkles on a white marble counter, morning light through the window. A clean spot on the counter in the centre.',
   head=['EVERYBODY', 'GETS ONE.'], mat='thick pink doughnut icing with rainbow sprinkles, glossy and dripping',
   offer=('sticker', '$34.95', 'every hat'),
   copy=('The Breakfast Ball. $34.95.', 'Everybody gets a breakfast ball. Now everybody gets the hat too. $34.95 for November, down from $42.95.', 'Breakfast Ball Snapback'))
ad('ebf-04', 'ebf', 'ai', hats=['viper-0'], box=HAT,
   look='A black studio set filled with slow drifting white smoke, a single hard spotlight from above, a dark reflective floor, cinematic and premium.',
   head=['HEADS ARE', 'GONNA TURN.'], mat='mirror-polished chrome with sharp highlights and smoke curling around them',
   offer=('line', 'Every hat $34.95 in November', WAS),
   copy=('Heads are gonna turn', '"I am always asked where I got my hat." That is the most repeated line in our reviews. The Viper, $34.95 in November.', 'Viper Snapback, $34.95'))
ad('ebf-05', 'ebf', 'ai', hats=['twilight-1'], box=HAT,
   look='A tee box at night under stadium floodlights, wet grass glistening, a white tee marker, deep blue sky, light haze in the beams. A clean lit patch of turf in the centre.',
   head=['STOP FUMBLING.', 'START PLAYING.'], mat='glowing white neon tubes on a black steel frame, with a soft blue halo',
   offer=('tag', '$34.95', WAS),
   copy=('Stop fumbling. Start playing.', 'Tees in the side of the hat, marker on the bill. Nothing in your pockets to dig for. The Twilight is $34.95 in November.', 'Twilight Snapback'))
ad('ebf-06', 'ebf', 'ai', hats=['deep-focus-0'], box=HAT,
   look='A dark wood clubhouse bar at closing time, green banker lamps, leather stools, a whisky glass, warm amber light, polished walnut bar top with a clean spot in the centre.',
   head=['$34.95.'], mat='carved and varnished walnut wood with brass inlay, matching the bar',
   offer=('none', '', ''),
   copy=('$34.95. All November.', 'Every BONK hat is $34.95 in November, down from $42.95. The Deep Focus, navy, with the ball marker built into the bill.', 'Deep Focus Snapback'))
ad('ebf-07', 'ebf', 'ai', hats=['pin-raider-0'], box=HAT,
   look='A putting green at sunrise, the flagstick and a red flag close on the right, dew on the green, long shadows, a mown stripe pattern, a clean spot on the green in the centre.',
   head=['PIN RAIDER.'], mat='red flag fabric stretched over thick letters, rippling in the wind',
   offer=('stamp', 'NOW $34.95', WAS),
   copy=('Pin Raider, now $34.95', 'Black hat, white honeycomb, the marker lives on the bill. $34.95 for November.', 'Pin Raider Snapback'))
ad('ebf-08', 'ebf', 'ai', hats=['youth-smoke-show-0'], box=HAT,
   look='A junior golf locker room bench, wooden lockers, a small golf bag leaning, a scorecard and pencil, soft window light, a clean spot on the bench in the centre.',
   head=['YOUTH SIZE.'], mat='white athletic tape wrapped thickly around block letters',
   offer=('sticker', '$34.95', 'youth too'),
   copy=('Youth size. Same hat.', 'Same built-in marker, same tee slots, sized for the junior golfer. Youth hats are $34.95 in November.', 'Youth Smoke Show'))
ad('ebf-09', 'ebf', 'ai', hats=['smoke-show-southpaw-0'], box=HAT,
   look='A golf bag stand on a practice range at dawn, a left-handed driver headcover beside it, dew on the grass, soft fog in the distance, a clean turf spot in the centre.',
   head=['BUILT FOR', 'LEFTIES.'], mat='brushed steel letters with one letter slightly turned',
   offer=('tag', '$34.95', WAS),
   copy=('Finally, one for lefties', 'The tee slots sit on the side a left-hander actually reaches for. The Southpaw, $34.95 in November.', 'Smoke Show Southpaw'))
ad('ebf-10', 'ebf', 'ai', hats=['fairway-finder-0'], box=HAT,
   look='An autumn fairway cut through tall pines, orange and yellow leaves on the ground, low mist, late light through the trees, a clean mown spot in the centre.',
   head=['FAIRWAY', 'FINDER.'], mat='thick green moss and bark grown over heavy letters',
   offer=('stamp', 'NOW $34.95', WAS),
   copy=('Fairway Finder, $34.95', 'Olive green, marker on the bill, tees in the side. $34.95 in November, down from $42.95.', 'Fairway Finder Snapback'))
ad('ebf-11', 'ebf', 'code', fmt='cart',
   copy=('Hats are $34.95 in November', 'Two hats and a towel is over $80, so shipping is free too. Every hat is $34.95 for November and accessories are 25% off.', 'Shop November prices'))
ad('ebf-12', 'ebf', 'code', fmt='imsg',
   copy=('$34.95 for the whole month', 'Hats dropped to $34.95 for all of November. Not a weekend thing. The whole month.', 'All November'))
ad('ebf-13', 'ebf', 'code', fmt='flip',
   copy=('42.95 to 34.95', 'Clocks back. Prices down. Every BONK hat is $34.95 in November.', 'November pricing'))
ad('ebf-14', 'ebf', 'ai', hats=['smoke-show-golf-gift-set-0'], box=(232, 330, 560, 500),
   look='A dark studio with black velvet, a single soft spotlight from above, fine floating dust in the beam, a dark polished surface with a clean lit spot in the centre.',
   head=['THE WHOLE', 'SETUP.'], mat='polished chrome with sharp spotlight highlights',
   offer=('tag', '$82.08', 'Performer Bundle'),
   copy=('The whole setup, $82.08', 'Hat, divot tool, magnetic towel and premium tees in one box. The Performer Bundle is $82.08 in November at the new prices.', 'Performer Bundle'))
ad('ebf-15', 'ebf', 'ai', hats=['blue-clutch-0'], box=HAT,
   look='The edge of a clear turquoise swimming pool at a resort, water lapping, sun sparkles, a white towel folded on the wet stone edge, a clean dry stone spot in the centre.',
   head=['BLUE CLUTCH.'], mat='clear water, each letter a standing wave with droplets flying off',
   offer=('sticker', '$34.95', 'every hat'),
   copy=('Blue Clutch, $34.95', 'The blue one. Marker on the bill, tees in the side. $34.95 in November.', 'Blue Clutch Snapback'))
ad('ebf-16', 'ebf', 'ai', hats=['redline-0'], box=HAT,
   look='A dark garage lit only by red neon strips, a workbench with tools, a wet concrete floor reflecting the red light, a clean spot on the bench in the centre.',
   head=['REDLINE.'], mat='red glowing neon tube letters with a black metal backing',
   offer=('line', 'Every hat $34.95 in November', WAS),
   copy=('Redline. $34.95.', 'Red hat, red marker on the bill. $34.95 in November, down from $42.95.', 'Redline Snapback'))
ad('ebf-17', 'ebf', 'code', fmt='ladder25',
   copy=('Accessories 25% off, all November', 'Towel, divot tool and tees are 25% off for the whole of November. Hats are $34.95.', '25% off accessories'))
ad('ebf-18', 'ebf', 'code', fmt='review', hat='viper-1', quote='Man coolest golf hat ever made!', who='Judge.me review, Viper', stamp=('$34.95', 'in November'),
   copy=('Coolest golf hat ever made', '"Man coolest golf hat ever made!" A real review. The Viper is $34.95 in November.', 'Viper, $34.95'))
ad('ebf-19', 'ebf', 'ai', hats=['pandorg-snapback-0'], box=HAT,
   look='A dense bamboo forest with soft green light, a mossy stone in the foreground with a clean flat top in the centre, mist between the stalks.',
   head=['PANDORG.'], mat='thick green bamboo stalks lashed together into letters',
   offer=('stamp', 'NOW $34.95', WAS),
   copy=('Pandorg, $34.95', 'The panda one. Same built-in marker and tee slots. $34.95 in November.', 'Pandorg Snapback'))
ad('ebf-20', 'ebf', 'ai', hats=['twilight-1', 'viper-0', 'pin-raider-0'], box=WIDE,
   look='A black marble surface with faint gold veins, a dark studio, one soft light from the top left, a wide clean area in the lower half.',
   head=['BLACK GOES WITH', 'EVERY BAG.'], mat='black polished stone letters with gold veins, edge-lit',
   offer=('line', 'All three, $34.95 each in November', WAS),
   copy=('Black goes with every bag', 'Twilight, Viper, Pin Raider. Three black hats, three different logos. $34.95 each in November.', 'The black ones'))

# ---------------- Black Friday (30) ----------------
LAD = ('ladder', '', '')
ad('bf-01', 'bf', 'ai', hats=['smoke-show-0'], box=HAT,
   look='Inside an old bank vault, a huge round steel vault door open behind, rows of safe deposit boxes, warm gold light, a dark steel table with a clean lit spot in the centre.',
   head=['BUY HATS.', 'GET REWARDED.'], mat='heavy polished steel like a vault door, with rivets and gold trim',
   offer=LAD,
   copy=('Buy hats. Get rewarded.', 'Black Friday at BONK. One hat gets a free bonus gift, a premium tee pack or divot tool. Two hats get a free magnetic towel. Three hats get the BONK Vault, while they last. Hats stay $34.95.', 'Black Friday gifts'))
ad('bf-02', 'bf', 'ai', hats=['breakfast-ball-snapback-0'], box=HAT,
   look='A pink diner counter at night, neon in the window, a stack of gift boxes with ribbons, sprinkles on the counter, a clean spot in the centre.',
   head=['FREE GIFT', 'WITH EVERY HAT.'], mat='pink doughnut icing with sprinkles, glossy',
   offer=('sticker', 'FREE GIFT', 'with every hat'),
   copy=('A free gift with every hat', 'Buy a hat, get a free bonus gift: a premium tee pack or divot tool, picked by BONK while supplies last. Black Friday only.', 'Black Friday'))
ad('bf-03', 'bf', 'code', fmt='tiers',
   copy=('The more hats, the bigger the gift', 'One hat: a free tee pack or divot tool. Two hats: a free magnetic towel. Three hats: a free BONK Vault. One gift per order, the biggest one you earn.', 'Black Friday'))
ad('bf-04', 'bf', 'ai', hats=['dunes-day-0'], box=HAT,
   look='Desert dunes at sunset, a heavy black steel safe half buried in the sand with its door open, warm light, a clean flat patch of sand in the centre.',
   head=['THREE HATS.', 'ONE VAULT.'], mat='packed golden sand with a steel edge',
   offer=('stamp', 'FREE VAULT', 'with 3 hats'),
   copy=('Three hats. One Vault.', 'Buy three hats on Black Friday and the BONK Vault comes free. Only 750 of them. Three hats is $104.85 and ships free.', 'Free Vault with 3 hats'))
ad('bf-05', 'bf', 'ai', hats=['twilight-1', 'viper-0'], box=PAIR, extra='bonk-magnetic-golf-towel-0',
   look='A black marble surface in a dark studio, a soft top light, a wide clean area in the lower half.',
   head=['BUY 2.', "TOWEL'S ON US."], mat='fluffy white terry towel cloth wrapped around thick letters',
   offer=('tag', 'FREE TOWEL', 'with 2 hats'),
   copy=('Two hats, free towel', 'Buy two hats on Black Friday and the magnetic towel is free. It clips to the bag and the magnet grabs it back.', 'Free towel with 2 hats'))
ad('bf-06', 'bf', 'code', fmt='cart2',
   copy=('The towel shows up free in the cart', 'Two hats in the cart and the magnetic towel drops in at $0.00. Black Friday only.', 'Black Friday'))
ad('bf-07', 'bf', 'code', fmt='gmail',
   copy=('750 Vaults, then they are gone', 'Three hats on Black Friday gets the BONK Vault free. There are 750. When they are gone, they are gone.', 'Black Friday'))
ad('bf-08', 'bf', 'ai', hats=['pin-raider-0'], box=HAT, extra2=['bonk-performance-tees-4', 'hole-out-divot-tool-0'],
   look='A putting green at dusk, the flagstick close, a small open gift box on the green beside the spot, warm low light, a clean spot on the green in the centre.',
   head=['FREE', 'BONUS GIFT.'], mat='red flag fabric over thick letters',
   offer=('line', 'Buy a hat, get a premium tee pack or divot tool. BONK picks.', ''),
   copy=('Buy a hat, get a bonus gift', 'Every hat on Black Friday comes with a free bonus gift, a premium tee pack or a divot tool, picked by BONK while supplies last.', 'Black Friday'))
ad('bf-09', 'bf', 'ai', hats=['smoke-show-0', 'viper-0', 'youth-smoke-show-0'], box=WIDE,
   look='A wooden porch rail at a lake house in the evening, string lights, a golf bag leaning, warm light, a wide clean area along the rail in the lower half.',
   head=['DAD. SON. YOU.'], mat='warm carved oak letters',
   offer=('stamp', 'FREE VAULT', 'with 3 hats'),
   copy=('Dad, son, you. Three hats, one Vault.', 'Three hats on Black Friday gets the BONK Vault free. Youth hats count. Ships free at three.', 'Free Vault with 3 hats'))
ad('bf-10', 'bf', 'ai', hats=['smoke-show-southpaw-0'], box=HAT,
   look='A practice range at dawn, a left-handed driver headcover on a bag stand, fog, a clean turf spot in the centre.',
   head=['LEFTIES GET', 'GIFTS TOO.'], mat='brushed steel letters',
   offer=('sticker', 'FREE GIFT', 'with every hat'),
   copy=('Lefties get gifts too', 'The Southpaw counts. Buy one on Black Friday and a bonus gift comes with it, a tee pack or divot tool picked by BONK.', 'Black Friday'))
ad('bf-11', 'bf', 'ai', hats=['deep-focus-0'], box=HAT,
   look='A pitch black studio, a single hard top light, black polished floor, faint smoke, a clean lit spot in the centre.',
   head=['BLACK', 'FRIDAY.'], mat='matte black stone, edge-lit in white',
   offer=LAD,
   copy=('Black Friday at BONK', 'One hat: a free tee pack or divot tool. Two: a free towel. Three: the BONK Vault. Hats are $34.95.', 'Black Friday'))
ad('bf-12', 'bf', 'code', fmt='imsg2',
   copy=('Which gift do I get?', 'One hat, a tee pack or divot tool. Two hats, the towel. Three hats, the Vault. One gift per order.', 'Black Friday'))
ad('bf-13', 'bf', 'ai', hats=['smoke-show-golf-gift-set-0'], box=(232, 330, 560, 500),
   look='A dark studio with black velvet and a soft spotlight, fine dust in the beam, a clean lit spot in the centre.',
   head=['EVERYTHING A', 'GOLFER NEEDS.'], mat='polished chrome',
   offer=('tag', '$82.08', 'Performer Bundle'),
   copy=('Everything a golfer needs', 'Hat, divot tool, magnetic towel and premium tees. $82.08 for the Performer Bundle, and the hat in it counts toward the Black Friday gift.', 'Performer Bundle'))
ad('bf-14', 'bf', 'code', fmt='receipt',
   copy=('Three hats, the Vault, free shipping', 'Three hats is $104.85. The BONK Vault comes free and so does shipping. Black Friday only, 750 Vaults.', 'Black Friday'))
ad('bf-15', 'bf', 'ai', hats=['redline-0'], box=HAT,
   look='A dark garage with red neon strips, a workbench, a small open gift box on it, wet concrete floor, a clean spot on the bench in the centre.',
   head=['ONE HAT.', 'ONE GIFT.'], mat='red neon tubes on black metal',
   offer=('sticker', 'FREE GIFT', 'with every hat'),
   copy=('One hat, one gift', 'Buy one hat on Black Friday and a bonus gift comes with it: a premium tee pack or divot tool, picked by BONK.', 'Black Friday'))
ad('bf-16', 'bf', 'ai', hats=['blue-clutch-0', 'cool-clutch-0'], box=PAIR, extra='bonk-magnetic-golf-towel-0',
   look='A poolside stone deck at a resort, turquoise water behind, sun sparkles, a wide clean dry stone area in the lower half.',
   head=['2 HATS.', 'FREE TOWEL.'], mat='fluffy white terry towel cloth wrapped around thick letters',
   offer=('stamp', 'FREE TOWEL', 'with 2 hats'),
   copy=('Two hats, free towel', 'Buy two hats on Black Friday and the magnetic towel is yours.', 'Free towel with 2 hats'))
ad('bf-17', 'bf', 'ai', hats=['fairway-finder-0'], box=HAT,
   look='A living room on a winter evening, a wrapped gift under a lamp, a fireplace glowing, a wool blanket, a clean spot on the coffee table in the centre.',
   head=['FOR HIM.', 'FROM YOU.'], mat='warm brushed brass',
   offer=('sticker', 'FREE GIFT', 'with every hat'),
   copy=('For him. From you.', 'A hat he will wear every round, and Black Friday adds a bonus gift to it. You do not need to know golf.', 'Black Friday'))
ad('bf-18', 'bf', 'code', fmt='review', hat='pin-raider-0', quote='My husband loved how his tees have a place other than his ears.', who='Judge.me review, Pin Raider', stamp=('FREE GIFT', 'with every hat'),
   copy=('A place for his tees other than his ears', 'Real review. Black Friday adds a free bonus gift to every hat.', 'Black Friday'))
ad('bf-19', 'bf', 'ai', hats=['pandorg-snapback-0'], box=HAT,
   look='A bamboo forest at dusk with paper lanterns, a mossy stone with a clean flat top in the centre.',
   head=['GET', 'REWARDED.'], mat='bamboo stalks lashed into letters',
   offer=LAD,
   copy=('Get rewarded', 'Black Friday at BONK. One hat, a free tee pack or divot tool. Two hats, a free towel. Three hats, the Vault.', 'Black Friday'))
ad('bf-20', 'bf', 'ai', hats=['bonk-visor-smoke-show-0'], box=(212, 500, 600, 330),
   look='A sunny tee box at midday, hard shadows, a white tee marker, a golf cart parked behind, a clean turf spot in the centre.',
   head=['VISORS', 'COUNT.'], mat='white sun-bleached painted wood',
   offer=('sticker', 'FREE GIFT', 'with every hat'),
   copy=('Visors count', 'Every hat counts toward the Black Friday gift, visors included. One hat gets a bonus gift. Visors are $34.95.', 'Black Friday'))
ad('bf-21', 'bf', 'ai', hats=['pure-0'], box=HAT,
   look='A bank vault full of safe deposit boxes, one box pulled out and open and empty, warm gold light, a steel table with a clean spot in the centre.',
   head=['ONLY 750', 'VAULTS.'], mat='heavy riveted steel',
   offer=('line', 'Buy 3 hats, get the BONK Vault free. While they last.', ''),
   copy=('Only 750 Vaults', 'Three hats on Black Friday gets the BONK Vault free. There are 750. Then it is over.', 'Free Vault with 3 hats'))
ad('bf-22', 'bf', 'code', fmt='ends', when='Ends Monday night', hat='smoke-show-1',
   copy=('Ends Monday night', 'The Black Friday gifts end Monday night. One hat, a bonus gift. Two, the towel. Three, the Vault.', 'Ends Monday'))
ad('bf-23', 'bf', 'ai', hats=['smoke-show-1'], box=HAT,
   look='A sand bunker on a links course at golden hour, dune grass, a clean patch of sand in the centre.',
   head=['RETIRE HIS', 'OLD CAP.'], mat='packed golden sand',
   offer=('sticker', 'FREE GIFT', 'with every hat'),
   copy=("It's time to retire his old golf cap", 'And Black Friday adds a bonus gift to the new one. $34.95.', 'Black Friday'))
ad('bf-24', 'bf', 'code', fmt='notes',
   copy=('The list writes itself', 'Dad, brother, you. Three hats, one Vault, free shipping. Black Friday.', 'Black Friday'))
ad('bf-25', 'bf', 'ai', hats=['cool-clutch-0'], box=HAT,
   look='A black steel vault door, slightly open, light spilling out, a dark steel floor with a clean lit spot in the centre.',
   head=['BUY 3.', 'GET THE VAULT.'], mat='heavy polished steel with gold trim',
   offer=('stamp', 'FREE VAULT', 'with 3 hats'),
   copy=('Buy 3, get the Vault', 'Three hats on Black Friday, the BONK Vault free. 750 only.', 'Free Vault with 3 hats'))
ad('bf-26', 'bf', 'ai', hats=['pure-copy-0'], box=HAT,
   look='A clean white studio cyclorama with soft light and a faint shadow, a clean spot in the centre.',
   head=['FREE GIFT.', 'EVERY HAT.'], mat='matte black rubber letters with a soft shadow on the white',
   offer=('tag', 'FREE GIFT', 'with every hat'),
   copy=('A free gift with every hat', 'Buy a hat on Black Friday and a bonus gift comes with it, a tee pack or divot tool picked by BONK.', 'Black Friday'))
ad('bf-27', 'bf', 'code', fmt='search',
   copy=('bonk golf black friday', 'One hat, a bonus gift. Two hats, a towel. Three hats, the Vault. Hats $34.95.', 'Black Friday'))
ad('bf-28', 'bf', 'ai', hats=['bonk-magnetic-golf-towel-0'], box=(300, 330, 424, 560), extra2=['smoke-show-0', 'twilight-1'],
   look='A golf bag on a stand on a fairway at sunset, warm light, a clean area in the centre of the frame beside the bag.',
   head=["THE TOWEL'S", 'FREE.'], mat='fluffy pink terry towel cloth',
   offer=('line', 'Buy 2 hats, get the magnetic towel free', ''),
   copy=("The towel's free", 'Two hats on Black Friday and the magnetic towel comes free. It snaps to the bag.', 'Free towel with 2 hats'))
ad('bf-29', 'bf', 'ai', hats=['250-snapback-0'], box=HAT,
   look='A dark table with black gift boxes and ribbon, a torn open gift card envelope, moody warm light, a clean spot in the centre.',
   head=['SKIP THE', 'GIFT CARD.'], mat='polished chrome',
   offer=('sticker', 'FREE GIFT', 'with every hat'),
   copy=('Skip the gift card', 'Give him a hat he will wear every round, and Black Friday adds a bonus gift to it.', 'Black Friday'))
ad('bf-30', 'bf', 'code', fmt='order',
   copy=('Your Vault is on the way', 'What three hats on Black Friday looks like: the BONK Vault free, shipping free.', 'Black Friday'))

# ---------------- Cyber Monday (6) ----------------
ad('cm-01', 'cm', 'ai', hats=['smoke-show-0'], box=HAT,
   look='A black studio lit red, slow smoke, a dark reflective floor, a clean lit spot in the centre.',
   head=['LAST DAY.'], mat='red hot glowing steel',
   offer=('line', 'Free gifts and $34.95 hats end tonight', ''),
   copy=('Last day', 'Cyber Monday is the last day for the free gifts and the $34.95 hats. Tonight it ends.', 'Ends tonight'))
ad('cm-02', 'cm', 'code', fmt='lock',
   copy=('Ends tonight', 'Last day for the Black Friday gifts and the $34.95 hats.', 'Cyber Monday'))
ad('cm-03', 'cm', 'ai', hats=['viper-0'], box=HAT,
   look='A dark studio, a single spotlight, a wall clock in the background reading five to midnight, a clean lit spot in the centre.',
   head=['ENDS', 'TONIGHT.'], mat='polished chrome',
   offer=('stamp', 'LAST DAY', 'free gifts, $34.95 hats'),
   copy=('Ends tonight', 'The free gifts and the $34.95 hats end tonight. Cyber Monday is the last day.', 'Ends tonight'))
ad('cm-04', 'cm', 'code', fmt='flip2',
   copy=('23:59 tonight', 'The gifts and the $34.95 hats end at midnight.', 'Cyber Monday'))
ad('cm-05', 'cm', 'ai', hats=['dunes-day-0'], box=HAT,
   look='A sand bunker at blue hour after sunset, cool light, a clean patch of sand in the centre.',
   head=['CYBER', 'MONDAY.'], mat='packed sand with a cool blue edge light',
   offer=('tag', '$34.95', 'last day'),
   copy=('Cyber Monday, last day', 'Last day for $34.95 hats and the free gifts.', 'Cyber Monday'))
ad('cm-06', 'cm', 'code', fmt='imsg3',
   copy=('It ends tonight', 'Last call for the free gifts and the $34.95 hats.', 'Cyber Monday'))

# ---------------- Gifting (16), no offer confirmed ----------------
ad('g-01', 'gift', 'ai', hats=['smoke-show-0'], box=HAT,
   look='A snowy golf course at dusk, fresh snow on a tee box, a wooden bench with snow on it, warm lights of a clubhouse far behind, a clean cleared spot on the bench in the centre.',
   head=['RETIRE HIS', 'OLD CAP.'], mat='fresh packed snow with a little drifting off the tops',
   offer=('none', '', ''),
   copy=("Retire his old golf cap this Christmas", 'He has worn the same faded cap for years. This one holds his marker and his tees.', 'A gift he will wear'))
ad('g-02', 'gift', 'ai', hats=['breakfast-ball-snapback-0'], box=HAT,
   look='A warm kitchen at Christmas, a gingerbread house, icing bags, a plate of iced doughnuts, fairy lights, a clean spot on the counter in the centre.',
   head=['EVERYBODY', 'GETS ONE.'], mat='white royal icing with red and green sprinkles',
   offer=('none', '', ''),
   copy=('Everybody gets one', 'The Breakfast Ball under the tree. Marker on the bill, tees in the side.', 'Christmas gift'))
ad('g-03', 'gift', 'ai', hats=['smoke-show-ball-marker-0'], box=(362, 400, 300, 420), extra2=['viper-0'],
   look='A fireplace mantel with stockings hung, a fire glowing, pine garland, a clean spot on the mantel in the centre.',
   head=['STOCKING', 'STUFFER.'], mat='red knitted wool',
   offer=('none', '', ''),
   copy=('The stocking stuffer', 'A ball marker that sticks to the bill of his hat. Small box, big grin.', 'Ball markers'))
ad('g-04', 'gift', 'ai', hats=['pin-raider-0'], box=HAT,
   look='A walk-in closet shelf lined with many plain golf caps in a row, all slightly faded, warm light, a clean empty spot in the centre of the shelf.',
   head=['HE HAS EVERY HAT.', 'NOT THIS ONE.'], mat='brushed black steel',
   offer=('none', '', ''),
   copy=('He has every hat. Not this one.', 'The one with the marker in the bill and the tees in the side. For the golfer who has everything.', 'Christmas gift'))
ad('g-05', 'gift', 'ai', hats=['youth-smoke-show-0'], box=HAT,
   look='Under a Christmas tree on Christmas morning, wrapped presents, warm lights, a clean spot on the rug in the centre.',
   head=['FOR THE', 'JUNIOR GOLFER.'], mat='red and white candy cane stripes',
   offer=('none', '', ''),
   copy=('For the junior golfer', 'Youth size, same built-in marker and tee slots. "Bought it for my son for Christmas! He loved it!"', 'Youth hats'))
ad('g-06', 'gift', 'ai', hats=['smoke-show-golf-gift-set-0'], box=(232, 330, 560, 500),
   look='A dark table with wrapped gifts, pine branches and candles, warm Christmas light, a clean spot in the centre.',
   head=['THE WHOLE SETUP.', 'WRAPPED.'], mat='polished chrome with a red ribbon tied around one letter',
   offer=('none', '', ''),
   copy=('The whole setup, wrapped', 'Hat, divot tool, towel and tees in one box. One gift that covers the whole bag.', 'Performer Bundle'))
ad('g-07', 'gift', 'code', fmt='notes2',
   copy=('The Christmas list', 'Dad, brother, him. A BONK hat each. Done.', 'Christmas gifts'))
ad('g-08', 'gift', 'code', fmt='imsg4',
   copy=('What does he want?', 'A BONK hat. The one with the ball marker on the bill.', 'Christmas gifts'))
ad('g-09', 'gift', 'ai', hats=['dunes-day-0'], box=HAT,
   look='A winter links course at golden hour, frost on the dune grass, low sun, a clean patch of sand in the centre.',
   head=["A GIFT HE'LL", 'ACTUALLY WEAR.'], mat='packed golden sand',
   offer=('none', '', ''),
   copy=("A gift he'll actually wear", 'Skip the golf-themed novelty. This is the hat he wears every round.', 'Christmas gift'))
ad('g-10', 'gift', 'ai', hats=['smoke-show-southpaw-0'], box=HAT,
   look='A practice range at dawn in winter, frost, a left-handed driver headcover on a bag stand, a clean turf spot in the centre.',
   head=['FOR THE', 'LEFTY.'], mat='brushed steel',
   offer=('none', '', ''),
   copy=('For the lefty', 'Tee slots on the side a left-hander reaches for. Finally.', 'Southpaw'))
ad('g-11', 'gift', 'ai', hats=['twilight-1'], box=HAT, flag='Order-by date is a placeholder until Floyd confirms',
   look='A tee box at night in winter under floodlights, frost glistening, a clean lit patch of turf in the centre.',
   head=['ORDER BY', 'DEC 16.'], mat='clear ice with frost on the edges',
   offer=('line', 'Order by Dec 16 to land before Christmas', ''),
   copy=('Order by Dec 16 for Christmas', 'Order by December 16 and it lands before Christmas.', 'Order by Dec 16'))
ad('g-12', 'gift', 'ai', hats=['deep-focus-0'], box=HAT,
   look='A dark wood clubhouse bar at Christmas, a small tree with lights, a whisky glass, warm light, a clean spot on the bar in the centre.',
   head=['FOR THE GOLFER', 'WHO HAS EVERYTHING.'], mat='carved walnut with brass inlay',
   offer=('none', '', ''),
   copy=('For the golfer who has everything', 'He does not have a hat that holds his marker and his tees. Now he does.', 'Christmas gift'))
ad('g-13', 'gift', 'code', fmt='review', hat='youth-smoke-show-0', quote='Bought it for my son for Christmas! He loved it!', who='Judge.me review, Youth Smoke Show',
   copy=('He loved it', '"Bought it for my son for Christmas! He loved it!" A real review.', 'Youth hats'))
ad('g-14', 'gift', 'ai', hats=['twilight-1', 'smoke-show-0', 'dunes-day-0'], box=WIDE,
   look='A long wooden table at a winter clubhouse, four place settings, candles, pine branches, a wide clean area in the lower half.',
   head=['GIFTS FOR THE', 'WHOLE FOURSOME.'], mat='warm carved oak',
   offer=('none', '', ''),
   copy=('Gifts for the whole foursome', 'Buddies, coworkers, the Saturday group. A hat each, one order.', 'Christmas gifts'))
ad('g-15', 'gift', 'ai', hats=['smoke-show-ball-marker-0', '250-divot-tool-0', 'bonk-performance-tees-4'], box=(60, 440, 904, 420),
   look='A kitchen counter at Christmas with a stocking laid flat, candy canes, a clean wide area in the lower half.',
   head=['STOCKING', 'STUFFERS.'], mat='red knitted wool',
   offer=('none', '', ''),
   copy=('Stocking stuffers for the golfer', 'Ball marker, divot tool, tees. Small boxes that fit a stocking.', 'Accessories'))
ad('g-16', 'gift', 'code', fmt='shipped',
   copy=('Shipped, and before Christmas', 'What it looks like when it is on the way. Order in time and it lands before the 25th.', 'Christmas gifts'))

# ---------------- Gift cards (4) ----------------
GCF = 'Gift cards on the site: Floyd to confirm'
ad('gc-01', 'gc', 'ai', hats=['smoke-show-0'], box=HAT, flag=GCF,
   look='A phone on a kitchen table at night with a glowing blank screen, a cup of coffee, a clean spot on the table in the centre.',
   head=['TOO LATE TO SHIP?', 'NOT TOO LATE.'], mat='polished chrome',
   offer=('line', 'E-gift card. Lands in his inbox in a minute.', ''),
   copy=('Too late to ship? Not too late.', 'A BONK e-gift card lands in his inbox in a minute. He picks the hat.', 'E-gift cards'))
ad('gc-02', 'gc', 'code', fmt='gcmail', flag=GCF,
   copy=('A gift card, in a minute', 'The e-gift card email. Sent in a minute, no shipping.', 'E-gift cards'))
ad('gc-03', 'gc', 'ai', hats=['viper-0'], box=HAT, flag=GCF,
   look='Christmas morning, a tree with lights, a small envelope on the rug, warm light, a clean spot on the rug in the centre.',
   head=['CHRISTMAS MORNING,', 'SORTED.'], mat='red velvet ribbon letters',
   offer=('stamp', 'E-GIFT CARD', 'lands in a minute'),
   copy=('Christmas morning, sorted', 'An e-gift card, sent in a minute. He picks the hat he wants.', 'E-gift cards'))
ad('gc-04', 'gc', 'code', fmt='imsg5', flag=GCF,
   copy=('Sent', 'The e-gift card, sent at 11pm on Christmas Eve. Still counts.', 'E-gift cards'))

# ---------------- Run-back (6), no offer confirmed ----------------
ad('rb-01', 'rb', 'ai', hats=['smoke-show-0'], box=HAT,
   look='A golf course at midnight on New Year, fireworks in the sky over the fairway, a clean lit patch of turf in the centre.',
   head=['NEW YEAR.', 'NEW LID.'], mat='gold sparkler fireworks',
   offer=('none', '', ''),
   copy=('New year, new lid', 'Start the season with the hat that holds your marker and your tees.', 'New year'))
ad('rb-02', 'rb', 'ai', hats=['viper-0'], box=HAT,
   look='A dark table with a gift card envelope torn open and cash, warm light, a clean spot in the centre.',
   head=['GOT A GIFT CARD?'], mat='polished chrome',
   offer=('line', 'Spend it on the hat you actually wanted', ''),
   copy=('Got a gift card?', 'Spend it on the hat you actually wanted.', 'Gift card spend'))
ad('rb-03', 'rb', 'code', fmt='top3',
   copy=('What everyone bought', 'The three hats that sold most this Black Friday.', 'Best sellers'))
ad('rb-04', 'rb', 'ai', hats=['dunes-day-0'], box=HAT,
   look='A links course at sunrise on a crisp January morning, frost, a clean patch of sand in the centre.',
   head=['2027 STARTS', 'ON THE TEE.'], mat='packed golden sand with frost',
   offer=('none', '', ''),
   copy=('2027 starts on the tee', 'New year. Same magnet in the bill, same tees in the side.', 'New year'))
ad('rb-05', 'rb', 'code', fmt='imsg6',
   copy=('Got cash for Christmas', 'Got cash for Christmas. Bought the hat.', 'New year'))
ad('rb-06', 'rb', 'ai', hats=['breakfast-ball-snapback-0'], box=HAT,
   look='A pink diner counter on New Year morning, confetti, a coffee and a doughnut, a clean spot on the counter in the centre.',
   head=['ROUND ONE', 'OF 2027.'], mat='pink doughnut icing with gold sprinkles',
   offer=('none', '', ''),
   copy=('Round one of 2027', 'Everybody gets a breakfast ball. Start the year with the hat.', 'New year'))

import os as _os
exec(open(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)), 'season_r2.py'), encoding='utf-8').read())
exec(open(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)), 'season_r3.py'), encoding='utf-8').read())

ADS = A
BY_ID = {a['id']: a for a in A}

if __name__ == '__main__':
    import json, collections
    c = collections.Counter((a['phase'], a['kind']) for a in A)
    print(len(A), dict(c))
    json.dump([{k: v for k, v in a.items() if k in ('id', 'phase', 'kind', 'hats', 'box', 'look', 'head', 'mat', 'reuse')} for a in A if a['kind'] == 'ai'], open('season_ai.json', 'w'), indent=0)
