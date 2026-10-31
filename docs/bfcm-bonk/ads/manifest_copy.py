"""Fills primary / description / link for every live Bonk ad in the hub manifest (manifest-bonk.json shape =
manifest-grunk.json). Rules: headline <= 32 chars and IS the deal (season_r3.py HEAD), primary line 1 = deal +
dates, 3-4 rotating primaries per phase, one offer wording everywhere, no em dashes, [FLOYD] on anything still
waiting on Floyd. Usage: python manifest_copy.py <in.json> <out.json>"""
import json, sys, season

F = '[FLOYD]'
L1 = {
    'ebf': 'Early Black Friday, Nov 1 to Nov 26: every hat $34.95 (was up to $45.95), except the PF 2.0 fitted.',
    'bf': f'Black Friday, Nov 27 to Nov 30: free gift with every hat.',
    'cm': 'Cyber Monday, Nov 30, last day: free gift with every hat. Ends midnight.',
    'gift': 'Order by Dec 16 and it lands before Christmas.',
    'gc': 'A BONK gift card, any amount, Dec 19 to Dec 24: in his inbox in a minute.',
    'rb': 'Got a BONK gift card? Spend it Dec 26 to Dec 31.',
}
BODY = {
    'ebf': [
        'We lowered our prices for the holiday season, for every customer, new and old. No code, nothing to unlock.',
        'Why wait for Friday? Get it before the rush. Accessories and apparel are 25% off too.',
        'Clocks back, prices down. Same BONK hat, now $34.95. Three hats ship free.',
        'The ball marker sticks to the bill. The tees slide into the side. Now it is $34.95.',
    ],
    'bf': [
        '1 hat, a free tee pack or divot tool (BONK picks). 2 hats, a free magnetic towel. 3 hats, a free BONK Vault. Hats stay $34.95.',
        'Up to $62.90 of gear for $34.95: one hat plus a free $19.95 divot tool or $12.95 tee pack. BONK picks the gift.',
        'Two hats and the free $29.95 magnetic towel: $115.85 of gear for $69.90.',
        'Three hats for $104.85, the BONK Vault free and shipping free. 750 Vaults, while they last.',
    ],
    'cm': [
        '2 hats, a free magnetic towel. 3 hats, a free BONK Vault, while they last. Hats $34.95.',
        'After midnight the gifts are gone. One gift per order, the biggest one you earn.',
        'Last call on $34.95 hats and the free gifts. Marker in the bill, tees in the side.',
    ],
    'gift': [
        'The golf hat with the ball marker in the bill and tees in the side. A gift he will actually wear.',
        'Stocking stuffers too: ball markers, divot tools and tees.',
        'Youth sizes for the junior golfer. Same marker, same tee slots.',
        'He has every hat. He does not have this one.',
    ],
    'gc': [
        'Too late to ship? Not too late. He picks the hat.',
        'Christmas morning, sorted. Any hat, any marker, whenever he likes.',
        'Forgot him? Nobody has to know.',
    ],
    'rb': [
        'New year, new lid. Marker in the bill, tees in the side.',
        'Missed out in November? Take a mulligan and get the hat you wanted.',
        'Round one of 2027 starts on the tee.',
    ],
}
# ads whose own angle needs its own second line (tier ads keep the matching value line)
OWN = {
    'ebf-14': 'The Performer Bundle: hat, divot tool, magnetic towel and premium tees, $82.08.',
    'ebf-17': 'Magnetic towel $22.46, divot tool $14.96, premium tees $9.71. All November.',
    'ebf-08': 'Youth hats are $34.95 too. Same marker, same tee slots.',
    'bf-13': 'The Performer Bundle, $82.08, and a free gift on top. One gift per order.',
    'g-03': 'Stocking stuffers too: ball markers, divot tools and tees.',
    'g-15': 'Stocking stuffers too: ball markers, divot tools and tees.',
    'g-05': 'Youth sizes for the junior golfer. Same marker, same tee slots.',
    'g-10': 'Built for lefties. Marker in the bill, tees in the side.',
    'g-14': 'One for every golfer in the group. Marker in the bill, tees in the side.',
}
TIER = {  # which BF value line an ad leads with
    'bf-31': 1, 'bf-32': 1, 'bf-37': 1, 'bf-40': 1, 'bf-08': 1, 'bf-45': 1,
    'bf-05': 2, 'bf-16': 2, 'bf-28': 2, 'bf-33': 2, 'bf-34': 2, 'bf-35': 2, 'bf-38': 2,
    'bf-04': 3, 'bf-09': 3, 'bf-21': 3, 'bf-25': 3, 'bf-36': 3, 'bf-44': 3,
}
DESC = {
    'ebf': 'Hats $34.95, on now.', 'bf': 'Free gift with every hat.', 'cm': 'Last day. Ends midnight.',
    'gift': 'Order by Dec 16.', 'gc': 'A BONK gift card, any amount.', 'rb': 'Spend your gift card.',
}
LINK = {
    'ebf': 'https://bonkgolf.com/collections/headwear',
    'bf': 'https://bonkgolf.com/collections/headwear',
    'cm': 'https://bonkgolf.com/collections/headwear',
    'gift': 'https://bonkgolf.com/collections/headwear',
    'gc': 'https://bonkgolf.com/',
    'rb': 'https://bonkgolf.com/collections/headwear',
}
LINK_OWN = {'ebf-17': 'https://bonkgolf.com/', 'ebf-14': 'https://bonkgolf.com/products/performer-bundle'}
PH = {'Early Black Friday': 'ebf', 'Black Friday': 'bf', 'Cyber Monday': 'cm', 'Gifting': 'gift', 'Gift cards': 'gc', 'Run-back': 'rb'}

m = json.load(open(sys.argv[1], encoding='utf-8'))
for p in m['phases']:
    ph = PH[p['phase']]
    for i, a in enumerate(p['ads']):
        ad = season.BY_ID[a['id']]
        assert not ad.get('cut') and len(ad['copy'][0]) <= 32
        a['headline'] = ad['copy'][0]
        body = OWN.get(a['id']) or BODY[ph][TIER[a['id']] if a['id'] in TIER else i % len(BODY[ph])]
        a['primary'] = L1[ph] + '\n' + body
        a['description'] = DESC[ph]
        a['link'] = LINK_OWN.get(a['id'], LINK[ph])
        a['approved'] = False
        for k in ('primary', 'description', 'link', 'headline'):
            assert '—' not in a[k] and '–' not in a[k], (a['id'], k)
    p['link'] = LINK[ph]
json.dump(m, open(sys.argv[2], 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
print({p['phase']: len(p['ads']) for p in m['phases']})
