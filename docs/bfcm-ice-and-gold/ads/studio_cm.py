"""Cyber Monday Studio batch (cm-04 Takomo still, cm-05 Personality closing sign). python studio_cm.py -> out/studio_cm.json"""
import json, io, os
from studio_bf import product, ad, RULES, WHO, HERE

OFFER = 'Cyber Monday, Nov 30 only. Ends 11:59 PM.'
PRODUCTS = [product('gold-link-set', 'Gold Link Set', [0, 1, 3]), product('water-drop-earring-and-necklace-set', 'Water Drop Set', [0, 4, 2])]
LINES = [
    ('cm-04', 'Gold Link Set alone on black velvet, Cyber Monday, last day. ' + RULES,
     ad('Same deal. Last day.', 'Gold Link Set $249, $189 today. Free studs.', ['Cyber Monday · ends 11:59 PM'],
        'Dark and quiet: the Gold Link Set (necklace in a wide arc, bracelet in a smaller arc inside it, the two drop earrings below) laid on deep black velvet, lit by one soft warm light from the upper left so the gold glows and the velvet falls to black. A single thin gold hairline rule across the top of the centre square with the words "Cyber Monday" in small spaced capitals above it. Headline in a tall elegant serif under the rule, the price line small beneath it. Nothing else.', 'luxe', note='Takomo set still')),
    ('cm-05', 'Water Drop Set in a shop window under a brass OPEN until midnight sign. ' + RULES,
     ad('Closing tonight.', 'Up to $100 off. Free studs at $200. Open until midnight.', [OFFER],
        'Night, seen from the street: a small jewelry boutique glass door with a brass and black hanging sign that reads "OPEN until midnight" in engraved capitals. Through the glass, warm light on one velvet bust in the window wearing the Water Drop necklace with the matching drop earrings resting on a small gold stand beside it. Reflections of soft street lights on the glass, cold blue night outside, warm gold inside. Headline in a tall serif across the top of the centre square, the second line under it in small type, offer line small at the bottom. No people.', 'luxe', note='Personality closing sign')),
]
brief = dict(angle='Cyber Monday last call, Nov 30 only: the Black Friday tiers end at 11:59 PM. Spend $100 save $25, $200 save $60 + free studs, $300 save $100 + free studs. Dollars off, never percent.',
             why='The people who saw Friday and waited. One day, a deadline. ' + WHO,
             concept='Two stills: a quiet premium set on velvet with a last-day line, and a closing-tonight shop window.',
             post_copy='Cyber Monday: last day for up to $100 off + free studs. Ends 11:59 PM. 18K gold over stainless steel, 1-year warranty, free US shipping.',
             testing='concepts', lines=[dict(text=f'{lid}: {txt}', inspo=[]) for lid, txt, _ in LINES],
             source='Ice & Gold BFCM sub-chat 2026-10-18, docs/bfcm-ice-and-gold/ads/plan.py', reference='docs/bfcm-ice-and-gold/ads/plan.py')
out = dict(name='Cyber Monday last call (2 stills)', brief=brief, setup=dict(products=PRODUCTS, images=[u for p in PRODUCTS for u in p['all']], swipe=[]),
           plan=dict(ads=[a for _, _, a in LINES], variation=False, exact=False), status='planned', num=None, br_batch_id=None)
json.dump(out, io.open(os.path.join(HERE, 'out', 'studio_cm.json'), 'w', encoding='utf-8'), ensure_ascii=False)
print('ok', len(json.dumps(out)))
