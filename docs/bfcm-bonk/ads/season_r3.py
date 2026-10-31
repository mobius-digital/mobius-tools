# Round 3 (Cole via the hub, Oct 28): "super creative, super offer forward, super making sure people know it's
# Black Friday". Executed inside season.py after season_r2.py.
#   CUT    ads that fail the bar (moved to out/<phase>/_cut/, never deleted), one line why.
#   R3     personality ads: the lettering IS the idea, drawn in Bonk's own world (drip golf-ball letters,
#          tee letters, puns), where a phase got thin after the cuts.
#   HEAD   every headline <= 32 characters and IS the deal.  DEAL = primary text line 1, deal + dates.

R = dict(new='r3')
GCF3 = None  # Cole Oct 30: generic gift card ads
DRIP = 'bright white golf-ball skin with dimples and a honeycomb pattern, glossy black paint dripping off the bottom of every letter'
DRIP_B = 'glossy black golf-ball skin with deep dimples, thick black paint dripping off the bottom of every letter'

ad('ebf-36', 'ebf', 'ai', hats=['viper-0'], box=HAT, **R,
   look='A tee box at dawn, dew on the grass, low mist, a white tee marker, soft gold light, a clean patch of turf in the centre.',
   head=['EARLY', 'BLACK FRIDAY.'], mat=DRIP,
   offer=('sticker', 'EVERY HAT $34.95', ''),
   copy=('Early Black Friday: hats $34.95', 'Black Friday came early. Every BONK hat is $34.95, down from $42.95. The Viper, marker in the bill, tees in the side.', 'Early Black Friday'))
ad('ebf-37', 'ebf', 'ai', hats=['twilight-1'], box=HAT, **R,
   look='A driving range in the morning, rows of striped practice balls in the distance, short green turf, a clean patch of turf in the centre.',
   head=['$34.95.'], mat='hundreds of white wooden golf tees pushed into the turf side by side to form each number',
   offer=('stamp', 'NOW $34.95', WAS),
   copy=('Every hat $34.95, was $42.95', 'Every BONK hat dropped to $34.95 for Early Black Friday. Down from $42.95, no code.', 'Every hat $34.95'))
ad('ebf-38', 'ebf', 'ai', hats=['pin-raider-0'], box=HAT, **R,
   look='A black studio with a single hard spotlight from above, a dark glossy floor with a few silver drips on it, a clean lit spot in the centre.',
   head=['PRICE', 'DROP.'], mat='molten mirror chrome, melting and dripping long drops off the bottom of every letter onto the floor',
   offer=('tag', '$34.95', WAS),
   copy=('Price drop: every hat $34.95', 'We dropped every hat from $42.95 to $34.95. Early Black Friday, on now. The Pin Raider, marker on the bill.', 'Price drop'))
ad('ebf-39', 'ebf', 'ai', hats=['blue-clutch-0'], box=HAT, **R,
   look='A misty fairway at sunrise, soft pink and gold sky, dew on the grass, a clean patch of turf in the centre.',
   head=['THE EARLY', 'BIRDIE.'], mat='soft layered bird feathers in blue and white, with one small songbird perched on top of the last letter',
   offer=('sticker', '$34.95 BEFORE BLACK FRIDAY', ''),
   copy=('Early birdie: hats $34.95', 'The early birdie gets the $34.95 hat. Every BONK hat, down from $42.95, before Black Friday.', 'Early Black Friday'))
ad('bf-43', 'bf', 'ai', hats=['smoke-show-0'], box=HAT, **R,
   look='A pitch black studio, a single hard spotlight from above, a black glossy floor with black paint drips on it, a clean lit spot in the centre.',
   head=['BLACK', 'FRIDAY.'], mat=DRIP_B,
   offer=('sticker', 'FREE GIFT WITH EVERY HAT', ''),
   copy=('Black Friday: free gift per hat', 'Black Friday at BONK. Every hat comes with a free gift. Two hats, a free towel. Three, a free Vault.', 'Black Friday'))
ad('bf-44', 'bf', 'ai', hats=['twilight-1', 'smoke-show-0', 'dunes-day-0'], box=WIDE, **R,
   look='Inside an old bank vault, the round steel door wide open behind, warm gold light, a dark steel floor with a wide clean area in the lower half.',
   head=['HAT', 'TRICK.'], mat='heavy gold-plated vault steel with rivets',
   offer=('line', '3 hats, the BONK Vault free. 750 only.', 'BLACK FRIDAY'),
   copy=('Hat trick: 3 hats, free Vault', 'Three hats on Black Friday and the BONK Vault is yours, free, with free shipping. 750 Vaults, while they last.', 'Hat trick'))
ad('bf-45', 'bf', 'ai', hats=['redline-0'], box=HAT, extra2=['hole-out-divot-tool-0'], **R,
   look='A putting green at dusk, the flagstick close on the right, warm low light, a clean spot on the green in the centre.',
   head=['FREE', 'GEAR.'], mat='white wooden golf tees bundled tightly together to form each letter',
   offer=('stamp', 'FREE GIFT WITH EVERY HAT', ''),
   copy=('Free gear with every hat', 'Buy a hat on Black Friday and BONK adds free gear: a divot tool or a tee pack. Two hats, a towel. Three, the Vault.', 'Free gear'))
ad('cm-07', 'cm', 'ai', hats=['smoke-show-0'], box=HAT, **R,
   look='A dark garage golf simulator bay, a big glowing impact screen behind showing a green fairway, a dark turf mat with a clean lit spot in the centre.',
   head=['CYBER', 'MONDAY.'], mat='bright green glowing pixels, like an old arcade screen, with a soft green glow',
   offer=('sticker', 'LAST DAY FOR FREE GIFTS', ''),
   copy=('Cyber Monday: last free gifts', 'Last day. Free gift with every hat, a free towel with two, the Vault with three. Hats $34.95. Ends midnight.', 'Cyber Monday'))
ad('cm-08', 'cm', 'ai', hats=['deep-focus-0'], box=HAT, **R,
   look='A dark wood clubhouse bar near midnight, empty stools, one warm lamp, a polished bar top with a clean spot in the centre.',
   head=['LAST', 'CALL.'], mat='warm amber neon tubes on a black metal frame',
   offer=('stamp', 'FREE GIFT WITH EVERY HAT', ''),
   copy=('Last call: free gift per hat', 'Cyber Monday is last call. Free gift with every hat, hats $34.95, until midnight.', 'Last call'))
ad('cm-09', 'cm', 'ai', hats=['viper-0'], box=HAT, **R,
   look='A putting green at night under a full moon, cool blue light, the flagstick close, a clean moonlit spot on the green in the centre.',
   head=['GONE AT', 'MIDNIGHT.'], mat=DRIP,
   offer=('tag', '$34.95', 'ends midnight'),
   copy=('$34.95 hats gone at midnight', 'Cyber Monday is the last day. $34.95 hats and the free gifts end at midnight.', 'Ends midnight'))
ad('gc-05', 'gc', 'ai', hats=['twilight-1'], box=HAT, flag=GCF3, **R,
   look='A living room on Christmas Eve at night, a tree with warm lights, a phone glowing on the coffee table, a clean spot on the table in the centre.',
   head=['LAST-MINUTE', 'HERO.'], mat='shiny red satin gift ribbon wrapped around each letter, with a bow on the last one',
   offer=('sticker', 'E-GIFT CARD IN A MINUTE', ''),
   copy=('E-gift card, in a minute', 'Forgot him? A BONK e-gift card lands in his inbox in a minute. He picks the hat.', 'E-gift card'))
ad('rb-07', 'rb', 'ai', hats=['pin-raider-0'], box=HAT, **R,
   look="A frosty first tee on New Year's morning, a little gold confetti on the frosted grass, low cold sun, a clean patch of turf in the centre.",
   head=['MULLIGAN.'], mat=DRIP,
   offer=('none', '', ''),
   copy=('Gift card? Spend it on a lid', 'Missed out in November? Take a mulligan. Spend your BONK gift card on the hat you wanted.', 'New year'))

CUT = {
    'ebf-04': 'Product line only, no deal in the headline and a footer offer nobody reads',
    'ebf-10': 'Product name only, the deal sits small at the bottom',
    'ebf-12': 'Text thread: mostly empty phone, an empty grey bubble, reads slow',
    'ebf-20': 'Dark and muddy, the headline is not the deal',
    'ebf-29': 'Text thread: empty grey bubble, no punch',
    'ebf-32': 'Notes app: plain list, no excitement',
    'ebf-33': 'Email: a wall of text, no deal in one second',
    'ebf-34': 'Lock screen: almost empty frame',
    'bf-06': 'Cart is a weaker twin of bf-38, which shows the $45.95 saved',
    'bf-07': 'Internal email, reads like a joke the customer is not in on',
    'bf-12': 'Text thread: mostly empty phone',
    'bf-14': 'Plain receipt, bf-37 does it with the savings up top',
    'bf-20': '"Visors count" is not a deal and the visor reads flat',
    'bf-24': 'Notes app: plain list, no excitement',
    'bf-27': 'Search result: tiny text, no one-second read',
    'bf-30': 'Order email: empty boxes around a small photo',
    'bf-39': 'Text thread: mostly empty phone',
    'bf-42': 'Email: a wall of text, bf-41 shows the same math as a picture',
    'cm-02': 'Lock screen: almost empty frame',
    'cm-06': 'Text thread: mostly empty phone',
    'ebf-26': '"$8 off every hat" is lettered into the image and is only true for the $42.95 hats (Oct 31 fact check)',
    'g-04': 'The shelf of caps behind the hat is AI-made, never show AI hats',
    'g-07': 'Notes app: plain list, no excitement',
    'g-08': 'Text thread: empty grey bubble',
    'g-16': 'Shipping email: empty boxes, nothing to want',
    'gc-02': 'Email: empty boxes around a small photo',
    'gc-04': 'Text thread: mostly empty phone',
    'rb-03': 'Plain white grid, no idea and no deal',
    'rb-05': 'Text thread: empty grey bubble',
}

DEAL = {
    'ebf': 'Early Black Friday, Nov 1 to Nov 26: every hat $34.95 (was up to $45.95), except the PF 2.0 fitted. Accessories 25% off.',
    'bf': 'Black Friday, Nov 27 to Nov 30: buy a hat, get a free gift. 2 hats, a free towel. 3 hats, a free BONK Vault.',
    'cm': 'Cyber Monday, Nov 30, last day: a free gift with every hat, hats $34.95, ends midnight.',
    'gift': 'Order by Dec 16 and it lands before Christmas.',
    'gc': 'BONK e-gift cards, Dec 19 to Dec 24: in his inbox in a minute.',
    'rb': 'Got a BONK gift card? Spend it Dec 26 to Dec 31.',
}

HEAD = {
    'ebf-01': 'Every hat now $34.95', 'ebf-02': 'Retire his cap: hats $34.95', 'ebf-03': 'Breakfast Ball now $34.95',
    'ebf-05': 'Twilight now $34.95, was $42.95', 'ebf-06': '$34.95 hats. Early Black Friday', 'ebf-07': 'Pin Raider now $34.95',
    'ebf-08': 'Youth hats $34.95 too', 'ebf-09': 'Lefty hats now $34.95', 'ebf-11': 'Hats $34.95, free ship over $80',
    'ebf-13': '$42.95 hats are now $34.95', 'ebf-14': 'Performer Bundle $82.08', 'ebf-15': 'Blue Clutch now $34.95',
    'ebf-16': 'Redline now $34.95', 'ebf-17': 'Accessories 25% off', 'ebf-18': 'Viper now $34.95, was $42.95',
    'ebf-19': 'Pandorg now $34.95', 'ebf-21': 'Early Black Friday: hats $34.95', 'ebf-22': 'New BONK prices: hats $34.95',
    'ebf-23': 'Beat the rush: hats $34.95', 'ebf-24': '$34.95 hats before Black Friday', 'ebf-25': 'We cut every hat to $34.95',
    'ebf-26': '$8 off every hat, on now', 'ebf-27': 'Black Friday came early: $34.95', 'ebf-28': 'Why wait? Hats $34.95 now',
    'ebf-30': 'Early Black Friday: $34.95 hats', 'ebf-37': 'Every hat $34.95, Nov 1 to 26', 'ebf-31': 'Smoke Show now $34.95', 'ebf-35': 'Every hat $34.95. On now.',
    'bf-01': 'Buy hats, get free gear', 'bf-02': 'Free gift with every hat', 'bf-03': '1, 2 or 3 hats: free gifts',
    'bf-04': '3 hats = a free BONK Vault', 'bf-05': '2 hats = free $29.95 towel', 'bf-08': 'Buy a hat, get a free gift',
    'bf-09': '3 hats, free Vault + shipping', 'bf-10': 'Lefty hat + a free gift', 'bf-11': 'Black Friday: free gift per hat',
    'bf-13': 'Performer Bundle $82.08', 'bf-15': 'One hat, one free gift', 'bf-16': '2 hats, free magnetic towel',
    'bf-17': 'Gift a hat, get a free gift', 'bf-18': '$34.95 hat + a free gift', 'bf-19': '2 hats, free towel. 3, a Vault',
    'bf-21': '3 hats = free Vault (750 only)', 'bf-22': 'Free gifts end Monday night', 'bf-23': 'New cap + a free gift',
    'bf-25': 'Buy 3 hats, get the Vault free', 'bf-26': 'Free gift. Every hat.', 'bf-28': "Buy 2 hats, the towel's free",
    'bf-29': 'Skip the gift card: free gift', 'bf-31': 'Up to 44% off: hat + free tool', 'bf-32': 'Buy a hat, get up to $19.95 free',
    'bf-33': '2 hats: $45.95 off', 'bf-34': '40% off: 2 hats + free towel', 'bf-35': '$29.95 towel free with 2 hats',
    'bf-36': '3 hats: $24 off + free Vault', 'bf-37': 'Hat + free tool: save $27.95', 'bf-38': '$115.85 of gear for $69.90',
    'bf-40': 'Up to 44% off Black Friday', 'bf-41': 'Up to 44% off, the math',
    'cm-01': 'Last day: free gift per hat', 'cm-03': 'Free gifts end tonight', 'cm-04': '$34.95 hats end at midnight',
    'cm-05': 'Cyber Monday: last free gifts',
    'g-01': 'Order by Dec 16 for Christmas', 'g-02': 'Gift him the donut hat by Dec 16', 'g-03': 'Stocking stuffer, by Dec 16',
    'g-05': 'Junior golfer gift, by Dec 16', 'g-06': 'The whole setup, by Dec 16', 'g-09': "A gift he'll wear, by Dec 16",
    'g-10': 'Lefty gift, by Dec 16', 'g-11': 'Order by Dec 16 for Christmas', 'g-12': 'For the golfer who has it all',
    'g-13': 'He loved it. Order by Dec 16', 'g-14': 'Gifts for the foursome', 'g-15': 'Stocking stuffers, by Dec 16',
    'gc-01': 'E-gift card, lands in a minute', 'gc-03': 'Christmas sorted: e-gift card',
    'rb-01': 'Spend your gift card on a lid', 'rb-02': 'Got a gift card? Spend it here', 'rb-04': '2027 starts with a new hat',
    'rb-06': 'Round one of 2027',
}
for _a in A:
    if _a['id'] in HEAD:
        _h, _p, _d = _a['copy']
        _a['copy'] = (HEAD[_a['id']], _p, _d)
    if _a['id'] in CUT:
        _a['cut'] = CUT[_a['id']]
    _h, _p, _d = _a['copy']
    if not _p.startswith(DEAL[_a['phase']]):
        _a['copy'] = (_h, DEAL[_a['phase']] + '\n\n' + _p, _d)
    assert len(_a['copy'][0]) <= 32 or _a.get('cut'), (_a['id'], _a['copy'][0], len(_a['copy'][0]))
