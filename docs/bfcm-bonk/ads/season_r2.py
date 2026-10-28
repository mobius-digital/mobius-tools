# Round 2 (Cole's review, Oct 28). Executed inside season.py so ad(), HAT, PAIR, WIDE and WAS are in scope.
#
# Early Black Friday push (15). Phrasing from the Oct 26 BONK Weekly Strategy call (Fireflies):
#   Vince: "November 1st we have a new price drop", "New BONK, new price", "this is our new price".
#   Floyd: "lean into the weight of we reduced our pricing", "something we're doing for the benefit of
#          all of our customers, new and old", "we just lowered our pricing".
#   Cole:  "I'm going to call it early Black Friday and say that we drop prices",
#          "if you're going to want to get it before Black Friday, do it".
#
# Black Friday value (12). Site prices (bonkgolf.com/products.json, Oct 28): hat $42.95 (November $34.95),
# divot tool $19.95, premium tee pack $12.95, magnetic towel $29.95. The Vault has no site price, so no ad
# gives it one.
#   1 hat + free divot tool: $62.90 of gear for $34.95 = 44% off, $27.95 saved (tee pack instead: 37%).
#   2 hats + free towel:     $115.85 of gear for $69.90 = 40% off, $45.95 saved.
#   3 hats:                  $24 off the hats ($128.85 to $104.85), the Vault free, shipping free.
# BONK picks the 1-hat gift, so "up to" is used wherever the divot tool number is quoted.

N = dict(new=True)

ad('ebf-21', 'ebf', 'ai', hats=['smoke-show-0'], box=HAT, **N,
   look='A black studio with slow white smoke, one hard top light, a dark polished floor, a clean lit spot in the centre.',
   head=['EARLY', 'BLACK FRIDAY.'], mat='mirror-polished chrome with hard highlights',
   offer=('sticker', 'EVERY HAT $34.95', ''),
   copy=('Early Black Friday is on', 'Black Friday started early at BONK. Every hat is $34.95, down from $42.95, from now until Black Friday. Get yours before the rush.', 'Early Black Friday'))
ad('ebf-22', 'ebf', 'ai', hats=['viper-0'], box=HAT, **N,
   look='A pro shop counter in a modern golf club, glass cabinets behind, a wooden counter top with warm light, a clean spot in the centre.',
   head=['NEW BONK.', 'NEW PRICES.'], mat='brushed stainless steel with a clean bevelled edge',
   offer=('tag', '$34.95', WAS),
   copy=('New BONK. New prices.', 'We lowered our prices on November 1. Every hat is $34.95 now, down from $42.95. Same hat, same marker in the bill, lower number.', 'New prices'))
ad('ebf-23', 'ebf', 'ai', hats=['twilight-1'], box=HAT, **N,
   look='A front porch in late afternoon, a delivered cardboard parcel by the door, autumn leaves on the steps, warm light, a clean spot on the top step in the centre.',
   head=['BEAT', 'THE RUSH.'], mat='brown kraft cardboard with packing tape across the letters',
   offer=('stamp', 'NOW $34.95', WAS),
   copy=('Beat the Black Friday rush', 'The same $34.95 price is on now, weeks before Black Friday. Order today and it is on your head while everyone else is still waiting for Friday.', 'Beat the rush'))
ad('ebf-24', 'ebf', 'ai', hats=['deep-focus-0'], box=HAT, **N,
   look='A pitch black studio, a single hard top light, black polished floor, faint smoke, a clean lit spot in the centre.',
   head=['GET IT BEFORE', 'BLACK FRIDAY.'], mat='matte black stone, edge-lit in white',
   offer=('sticker', '$34.95 RIGHT NOW', ''),
   copy=('Get it before Black Friday', 'You do not have to wait. Every BONK hat is $34.95 right now, down from $42.95. The price holds through Black Friday. The colours might not.', 'Before Black Friday'))
ad('ebf-25', 'ebf', 'ai', hats=['dunes-day-0'], box=HAT, **N,
   look='A warm clubhouse locker room, oak lockers, a leather bench, soft window light, a clean spot on the bench in the centre.',
   head=['WE LOWERED', 'OUR PRICES.'], mat='warm carved oak with a soft varnish',
   offer=('tag', '$34.95', WAS),
   copy=('We lowered our prices', 'Every hat is $34.95 now, down from $42.95. This is for all of our customers, new and old. No code, nothing to unlock.', 'Hats $34.95'))
ad('ebf-26', 'ebf', 'ai', hats=['fairway-finder-0'], box=HAT, **N,
   look='A fairway at golden hour, a small stack of gold coins on the short grass to one side, long shadows, a clean mown spot in the centre.',
   head=['$8 OFF.', 'EVERY HAT.'], mat='stacked gold coins fused into letters',
   offer=('stamp', 'NOW $34.95', WAS),
   copy=('$8 off every hat', 'Every BONK hat dropped $8, from $42.95 to $34.95. Early Black Friday pricing, on now.', '$8 off'))
ad('ebf-27', 'ebf', 'ai', hats=['pure-copy-0'], box=HAT, **N,
   look='A frosty November fairway at sunrise, white frost on the grass, low cold sun, mist, a clean patch of frosted turf in the centre.',
   head=['BLACK FRIDAY', 'CAME EARLY.'], mat='clear ice with frost on the edges, lit from behind',
   offer=('sticker', 'EVERY HAT $34.95', ''),
   copy=('Black Friday came early', 'Every hat is $34.95 from now until the end of November. Marker in the bill, tees in the side.', 'Early Black Friday'))
ad('ebf-28', 'ebf', 'ai', hats=['cool-clutch-0'], box=HAT, **N,
   look='A city rooftop bar at dusk, string lights, the skyline behind, a dark stone table with a clean spot in the centre.',
   head=['WHY WAIT', 'FOR FRIDAY?'], mat='warm white neon tubes on black metal',
   offer=('tag', '$34.95', WAS),
   copy=('Why wait for Friday?', 'The Black Friday hat price is on now. Every hat $34.95, down from $42.95.', 'Why wait'))
ad('ebf-29', 'ebf', 'code', fmt='imsgx', **N, name='Mike', initial='M',
   msgs=[('time', 'Monday 8:14 AM'), ('them', 'bonk started black friday early??'), ('me', 'yeah every hat is 34.95 now'), ('them', 'till when'), ('me', 'through black friday. just get it before the rush'), ('img', 'smoke-show-0')],
   copy=('Black Friday started early', 'Every BONK hat is $34.95 now, through Black Friday. Get it before the rush.', 'Early Black Friday'))
ad('ebf-30', 'ebf', 'code', fmt='flipx', **N, flip=('Black Friday', 'EARLY', 'Every hat', '34.95', 'deep-focus-0', 'Early Black Friday. On now.'),
   copy=('Early Black Friday. Every hat $34.95.', 'Clocks back, prices down. Every BONK hat is $34.95 through Black Friday.', 'Early Black Friday'))
ad('ebf-31', 'ebf', 'code', fmt='review', **N, hat='smoke-show-1', quote='I am always asked where I got my hat.', who='Judge.me review, Smoke Show', stamp=('EARLY BLACK FRIDAY $34.95', ''),
   copy=('Always asked where I got my hat', 'The most repeated line in our reviews. The Smoke Show is $34.95 now, early Black Friday pricing.', 'Smoke Show, $34.95'))
ad('ebf-32', 'ebf', 'code', fmt='notesx', **N, title='Before Black Friday', items=[('Dad: Smoke Show $34.95', True), ('Me: Viper $34.95', True), ('Towel for the bag, 25% off', True), ('Wait for Black Friday', False)], summary='Same price now. No rush, no sellouts.', date='November 3',
   copy=('Do not wait for Black Friday', 'The November price is the price. Every hat $34.95 now, before the rush.', 'Before Black Friday'))
ad('ebf-33', 'ebf', 'code', fmt='gmailx', **N, subject='We lowered our prices.', paras=['Every BONK hat is $34.95 now, down from $42.95. Accessories and apparel are 25% off.', 'This is for all of our customers, new and old. No code, nothing to unlock, it is just the price now.', 'It runs through Black Friday. Get yours before the rush.'], img='viper-0',
   copy=('We lowered our prices', 'Every hat is $34.95 now, down from $42.95. For all of our customers, new and old. No code.', 'New prices'))
ad('ebf-34', 'ebf', 'code', fmt='lockx', **N, date='Monday, November 2', time='7:02', lines='Early Black Friday is on. Every hat $34.95. Get it before the rush.',
   copy=('Early Black Friday is on', 'Every hat $34.95 from today through Black Friday. Get it before the rush.', 'Early Black Friday'))
ad('ebf-35', 'ebf', 'code', fmt='hero', **N, hat='viper-1', head=['EARLY', 'BLACK FRIDAY'], sub='EVERY HAT $34.95',
   copy=('Early Black Friday', 'Every hat $34.95, was $42.95. On now, before the rush.', 'Early Black Friday'))

ad('bf-31', 'bf', 'ai', hats=['smoke-show-0'], box=HAT, extra2=['hole-out-divot-tool-0'], **N,
   look='Inside a bank vault, rows of safe deposit boxes, warm gold light, a dark steel table with a clean lit spot in the centre.',
   head=['UP TO', '44% OFF.'], mat='heavy polished steel with gold trim',
   offer=('sticker', '1 HAT + FREE DIVOT TOOL', ''),
   copy=('Up to 44% off on Black Friday', 'A hat and a divot tool is $62.90 of gear. On Black Friday you pay $34.95 for the hat and BONK adds a free gift. With the divot tool, that is 44% off.', 'Up to 44% off'))
ad('bf-32', 'bf', 'ai', hats=['pin-raider-0'], box=HAT, extra2=['hole-out-divot-tool-0'], **N,
   look='A putting green at dusk, the flagstick close, warm low light, a clean spot on the green in the centre.',
   head=['BUY A HAT.', 'GET A GIFT.'], mat='brushed steel with a sharp edge',
   offer=('stamp', 'UP TO $19.95 FREE', ''),
   copy=('Buy a hat, get a gift worth up to $19.95', 'Buy one hat on Black Friday and BONK adds a free gift: a $19.95 divot tool or a $12.95 premium tee pack. The hat is $34.95.', 'Free gift with a hat'))
ad('bf-33', 'bf', 'ai', hats=['twilight-1', 'smoke-show-0'], box=PAIR, extra='bonk-magnetic-golf-towel-0', **N,
   look='A black marble surface in a dark studio, a soft top light, a wide clean area in the lower half.',
   head=['2 HATS.', '$45.95 OFF.'], mat='fluffy white terry towel cloth wrapped around thick letters',
   offer=('tag', '$69.90', 'two hats + free towel'),
   copy=('Two hats, $45.95 off', 'Two hats and the magnetic towel is $115.85 of gear. On Black Friday you pay $69.90 and the towel is free. $45.95 off.', 'Two hats'))
ad('bf-34', 'bf', 'ai', hats=['dunes-day-0', 'smoke-show-0'], box=HAT, extra='bonk-magnetic-golf-towel-0', **N,
   look='A sand bunker on a links course at golden hour, dune grass, a clean patch of sand in the centre.',
   head=['40% OFF.'], mat='packed golden sand',
   offer=('sticker', '2 HATS + FREE TOWEL', ''),
   copy=('40% off two hats and a towel', 'Two hats and the free magnetic towel: $115.85 of gear for $69.90. That is 40% off on Black Friday.', '40% off'))
ad('bf-35', 'bf', 'ai', hats=['cool-clutch-0', 'blue-clutch-0'], box=PAIR, extra='bonk-magnetic-golf-towel-0', **N,
   look='A poolside stone deck at a resort, turquoise water behind, sun sparkles, a wide clean dry stone area in the lower half.',
   head=['$29.95 TOWEL.', 'FREE.'], mat='fluffy white terry towel cloth',
   offer=('stamp', 'FREE WITH 2 HATS', ''),
   copy=('A $29.95 towel, free with two hats', 'Two hats on Black Friday and the $29.95 magnetic towel drops into the cart free. Hats are $34.95 each.', 'Free towel'))
ad('bf-36', 'bf', 'ai', hats=['twilight-1', 'viper-0', 'pin-raider-0'], box=WIDE, **N,
   look='A black steel vault door slightly open, light spilling out, a dark steel floor with a wide clean area in the lower half.',
   head=['$24 OFF.', 'PLUS THE VAULT.'], mat='heavy riveted steel',
   offer=('line', '3 hats $104.85. The Vault and shipping free.', 'BLACK FRIDAY'),
   copy=('Three hats: $24 off, plus the Vault', 'Three hats at $34.95 instead of $42.95 is $24 off. On Black Friday the BONK Vault comes free with them, and so does shipping. 750 Vaults, while they last.', 'Three hats'))
ad('bf-37', 'bf', 'code', fmt='receiptx', **N, rows=[('Smoke Show Snapback', '$34.95'), ('Hole Out Divot Tool ($19.95)', 'FREE')], total='$34.95', title='YOU SAVED $27.95', sub='bonkgolf.com, Black Friday',
   copy=('You saved $27.95', 'One hat at $34.95 and the $19.95 divot tool free. A $62.90 setup for $34.95.', 'Black Friday'))
ad('bf-38', 'bf', 'code', fmt='cartx', **N, title='Your cart', rows=[('twilight-0', 'Twilight', 'Snapback, one size', '$34.95', '$42.95'), ('smoke-show-0', 'Smoke Show', 'Snapback, one size', '$34.95', '$42.95'), ('bonk-magnetic-golf-towel-1', 'BONK Magnetic Golf Towel', 'Black Friday gift', '$0.00', '$29.95')], subtotal='$69.90', ship='You saved $45.95. Shipping is free.',
   copy=('$115.85 of gear for $69.90', 'Two hats in the cart, the $29.95 towel drops to $0.00 and shipping is free. You saved $45.95.', 'Black Friday'))
ad('bf-39', 'bf', 'code', fmt='imsgx', **N, name='Dad', initial='D',
   msgs=[('time', 'Friday 6:40 AM'), ('them', 'how much do you actually save at bonk'), ('me', '1 hat + a free divot tool. 62.90 of stuff for 34.95'), ('them', 'so like 44% off'), ('me', 'yep. 2 hats gets the towel, thats 40%'), ('them', 'ordering 2')],
   copy=('How much do you actually save?', 'One hat and a free divot tool is $62.90 of gear for $34.95. Two hats and the free towel is $115.85 for $69.90. Black Friday.', 'Black Friday'))
ad('bf-40', 'bf', 'code', fmt='flipx', **N, flip=('Black Friday', 'UP TO', 'Off', '44%', 'viper-0', 'Black Friday. 1 hat + free divot tool.'),
   copy=('Up to 44% off', 'One hat plus the free divot tool is up to 44% off. Two hats plus the free towel is 40% off. Black Friday.', 'Up to 44% off'))
ad('bf-41', 'bf', 'code', fmt='math', **N,
   copy=('The Black Friday math', 'One hat: up to $62.90 of gear for $34.95. Two hats: $115.85 of gear for $69.90. Three hats: $24 off plus the Vault and free shipping.', 'Black Friday'))
ad('bf-42', 'bf', 'code', fmt='gmailx', **N, subject='The Black Friday math.', paras=['<b>1 hat:</b> $34.95. A $19.95 divot tool or $12.95 tee pack comes free. Up to $62.90 of gear for $34.95.', '<b>2 hats:</b> $69.90. The $29.95 magnetic towel comes free. $115.85 of gear for $69.90.', '<b>3 hats:</b> $104.85. The BONK Vault comes free, and shipping too. 750 Vaults, while they last.', 'One gift per order, the biggest one you earn.'], img='',
   copy=('The Black Friday math', 'One hat, up to $62.90 of gear for $34.95. Two hats, $115.85 for $69.90. Three hats, the Vault free.', 'Black Friday'))
