"""Valentine's Studio batch (v-01, v-02, v-04 Takomo; v-08, v-09, v-10 Personality). v-03 waits on Fela's pair set.
v-09 changed from "three Spiral bracelets" (the Spiral Set has no bracelet) to the I Heart You Bracelet (Gold), $69.
python studio_vday.py [card_id] -> out/studio_vday.json"""
import json, io, os, sys
from studio_bf import ad, RULES, WHO, HERE
from studio_gift import product_any

CUT = "Order by Feb 9 for Valentine's. Gift wrap at checkout."
VAL = "Full price, no discount. Valentine's. " + RULES

P = [product_any('lariat-heart-set', 'Lariat Heart Set', [0, 1, 2]),
     product_any('gold-letter-pendant-with-cuban-chain', 'Gold Letter Pendant with Cuban Chain', [0, 1, 2]),
     product_any('12mm-diamond-clasps-gold-cuban-chain', '12mm Diamond Clasp Cuban Chain', [0, 1, 2]),
     product_any('i-heart-you-tennis-bracelet-gold', 'I Heart You Bracelet (Gold)', [0, 1, 2])]
LINES = [
    ('v-01', 'Lariat Heart Set: the chain through the heart, held up. ' + VAL,
     ad('This is the hint.', 'Lariat Heart Set, $169.', [CUT],
        'A woman\'s hand with soft burgundy nails holds the Lariat Heart necklace up by its chain against a warm cream backdrop, the chain threaded through the open gold heart so the heart hangs at the bottom of the frame, the matching heart hoop earrings resting on the cream surface below. One soft warm light. Headline in a tall serif at the top of the centre square, the second line under it, the order line small at the bottom.', 'clean', note='Takomo heart still')),
    ('v-02', 'Gold Letter Pendant with Cuban Chain on two necks in one frame, his letter and her letter. ' + VAL,
     ad('His letter. Her letter.', 'Gold Letter Pendant with Cuban Chain, $89 each. A to Z.', [CUT],
        'Close crop of a Black couple side by side from the collarbones to the chin, no faces above the lips, she in a cream knit, he in a charcoal crew neck, each wearing a Gold Letter Pendant on its fine Cuban chain: hers a clear capital M, his a clear capital J. Warm soft light, real skin texture. Headline in a tall serif at the top of the centre square, the second line under it, the order line small at the bottom.', 'luxe', note='Takomo two letters')),
    ('v-04', '12mm Diamond Clasp Cuban Chain coiled on dark stone, clasp forward. ' + VAL,
     ad("Buy him the chain he won't buy himself.", '12mm Diamond Clasp Cuban Chain, $179.', [CUT],
        'The 12mm gold Cuban chain coiled in a loose spiral on dark slate, the diamond box clasp turned to face camera in the centre, one hard warm light raking across the links so each catches a highlight, deep shadow around. Headline in a tall serif at the top of the centre square, the second line under it, the order line small at the bottom.', 'luxe', note='Takomo chain still')),
    ('v-08', 'Lariat Heart Set in its open box on a restaurant table between two place settings. ' + VAL,
     ad('He got it right.', 'Lariat Heart Set, $169.', [CUT],
        'A candlelit restaurant table for two seen from above at an angle: two plates, two wine glasses, a single red rose, and in the middle a small open black Ice & Gold box holding the Lariat Heart necklace and its heart hoop earrings. Warm low light, white tablecloth, a man\'s hand just leaving the box at the edge of frame. Headline in a tall serif at the top of the centre square, the second line under it, the order line small at the bottom.', 'luxe', note='Personality dinner')),
    ('v-09', 'I Heart You Bracelet (Gold) on three wrists at a brunch table, Galentine\'s. ' + VAL,
     ad('Matching for the girls.', 'I Heart You Bracelet, $69 each.', [CUT],
        'Three women\'s wrists, three different deep skin tones, stacked together over a pink and cream brunch table with mimosas and pastries, each wearing the same gold I Heart You tennis bracelet of small heart-shaped stones. Bright daylight, laughing energy, no faces. Headline in a tall serif at the top of the centre square, the second line under it, the order line small at the bottom.', 'clean', note="Personality Galentine's")),
    ('v-10', 'Gold Letter Pendant with Cuban Chain resting on the signature of a handwritten love letter. ' + VAL,
     ad('Her initial, in writing.', 'Gold Letter Pendant with Cuban Chain, $89.', [CUT],
        'A handwritten letter on cream paper on a walnut desk, the ink text soft and illegible except the signature line, and the Gold Letter Pendant (a clear capital L) resting on the signature with its Cuban chain trailing off the page. A fountain pen beside it, warm lamp light. Headline in a tall serif at the top of the centre square, the second line under it, the order line small at the bottom.', 'luxe', note='Personality love letter')),
]
brief = dict(angle="Valentine's, Jan 14 to Feb 7, full price: heart pieces and his-and-hers. Order by Feb 9 (working cutoff). No discount, no free wrap, no names on the wrap.",
             why="Proposal to Fela. Valentine's is a gift for one person, so the piece has to mean something: a heart, a letter, a chain for him. " + WHO,
             concept='Each line its own format (heart held up, two letters on two necks, chain on slate, restaurant table, brunch wrists, love letter).',
             post_copy="Valentine's from Ice & Gold. Order by Feb 9 to have it by the 14th; gift wrap at checkout. 18K gold over stainless steel, 1-year warranty, free US shipping.",
             testing='concepts', lines=[dict(text=f'{lid}: {txt}', inspo=[]) for lid, txt, _ in LINES],
             source='Ice & Gold BFCM sub-chat 2026-10-18, docs/bfcm-ice-and-gold/ads/plan.py', reference='docs/bfcm-ice-and-gold/ads/plan.py')
out = dict(name="Valentine's (6 stills, proposal)", brief=brief, setup=dict(products=P, images=[u for p in P for u in p['all']][:12], swipe=[]),
           plan=dict(ads=[a for _, _, a in LINES], variation=False, exact=False), status='planned', num=None,
           br_batch_id=(sys.argv[1] if len(sys.argv) > 1 else None))
for p in out['setup']['products']:
    p['dna'] = p['dna'][:1400]
json.dump(out, io.open(os.path.join(HERE, 'out', 'studio_vday.json'), 'w', encoding='utf-8'), ensure_ascii=True)
print('ok', [(p['title'], len(p['all']), bool(p['dna'])) for p in P])
