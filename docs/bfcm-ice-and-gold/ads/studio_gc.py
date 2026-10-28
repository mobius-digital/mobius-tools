"""Gift card Studio batch (gc-04 Takomo card still, gc-05 Personality Christmas Eve). python studio_gc.py -> out/studio_gc.json
DRAFT: the store sells no gift card yet (2026-10-18); make these only after Fela switches gift cards on."""
import json, io, os
from studio_bf import product, ad, RULES, WHO, HERE

CARD = ('The gift card is a matte black card with "ICE & GOLD" in gold capital serif letters top left, "GIFT CARD" in small gold capitals bottom left '
        'and the amount in gold serif bottom right. ')
P = [product('gold-link-earrings', 'Gold Link Earrings', [0, 2, 5])]
LINES = [
    ('gc-04', 'Ice & Gold gift card on velvet beside the Gold Link Earrings. ' + RULES,
     ad('Missed the cutoff? This arrives in minutes.', 'An Ice & Gold gift card, sent by email.', ['Dec 19 to 24'],
        CARD + 'The $100 card lies at a slight angle on deep black velvet, and beside it the pair of Gold Link Earrings laid flat, facing camera. One warm light from the upper left, gold glinting, velvet falling to black. Headline in a tall serif at the top of the centre square, the second line small under it, the date line small at the bottom. Nothing else.', 'luxe', note='Takomo card still')),
    ('gc-05', 'Christmas Eve, 11:52 PM: a phone on a nightstand showing the Ice & Gold gift card email. ' + RULES,
     ad("It's Dec 24. Still time.", 'An Ice & Gold gift card, in her inbox tonight.', [],
        CARD + 'A dark bedroom on Christmas Eve: a bedside table with a small brass alarm clock reading 11:52, a lamp off, and a phone lying face up whose screen glows with an email showing the black and gold $100 gift card. Warm tree lights blurred in the background. No people. Headline in a tall serif at the top of the centre square, the second line small under it.', 'luxe', note='Personality Christmas Eve, runs Dec 23 and 24 only')),
]
brief = dict(angle='Gift cards, Dec 19 to 24, after the Christmas ship cutoff: the card is the product and speed is the pitch. Full price, no discount.',
             why='The buyer who missed Dec 18 still needs a gift that lands on the day. ' + WHO,
             concept='Two stills: the card on velvet beside a real piece, and a Christmas Eve nightstand with the card email glowing on a phone.',
             post_copy='Missed the cutoff? An Ice & Gold gift card lands in her email in minutes. Let her pick her gold.',
             testing='concepts', lines=[dict(text=f'{lid}: {txt}', inspo=[]) for lid, txt, _ in LINES],
             source='Ice & Gold BFCM sub-chat 2026-10-18, docs/bfcm-ice-and-gold/ads/plan.py', reference='docs/bfcm-ice-and-gold/ads/plan.py')
out = dict(name='Gift cards (2 stills, wait for gift cards to go live)', brief=brief, setup=dict(products=P, images=P[0]['all'], swipe=[]),
           plan=dict(ads=[a for _, _, a in LINES], variation=False, exact=False), status='planned', num=None, br_batch_id=None)
for p in out['setup']['products']:
    p['dna'] = p['dna'][:1400]
json.dump(out, io.open(os.path.join(HERE, 'out', 'studio_gc.json'), 'w', encoding='utf-8'), ensure_ascii=True)
print('ok', len(json.dumps(out)), bool(P[0]['dna']))
