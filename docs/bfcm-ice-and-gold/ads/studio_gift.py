"""Gifting Studio batches (Takomo + Personality lines from plan.py, minus g-01..03 which wait on Fela's three sets).
python studio_gift.py -> out/studio_gift.json (two batches)."""
import json, io, os, urllib.request
from studio_bf import product, ad, RULES, WHO, HERE, IMG

UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36'}


def product_any(handle, title, picks):
    if handle not in IMG:
        prods = []
        for pg in (1, 2):
            prods += json.loads(urllib.request.urlopen(urllib.request.Request(f'https://iceandgold.com/products.json?limit=250&page={pg}', headers=UA), timeout=30).read())['products']
        p = next(p for p in prods if p['handle'] == handle)
        IMG[handle] = [im['src'] for im in p['images']]
    return product(handle, title, [i for i in picks if i < len(IMG[handle])])


CUT = 'Order by Dec 18 for Christmas. Gift wrap at checkout.'
GIFT = 'Full price, no discount. The reason is the person, the box and the date. ' + RULES

A_PRODUCTS = [product_any('gold-letter-pendant-with-cuban-chain', 'Gold Letter Pendant with Cuban Chain', [0, 1, 2]),
              product_any('ice-gold-compass-pendant-with-chain', 'Compass Pendant with Chain', [0, 2, 3]),
              product_any('6mm-gold-cuban-link-chain', '6mm Gold Cuban Link Chain', [0, 1, 2]),
              product_any('gold-link-set', 'Gold Link Set', [0, 1, 3])]
A_LINES = [
    ('g-04', 'Gold Letter Pendant with Cuban Chain: one letter on velvet, the letter is a real letter. ' + GIFT,
     ad('Her letter.', 'Gold Letter Pendant with Cuban Chain, $89. A to Z.', [CUT],
        'One Gold Letter Pendant (a clear capital letter R) on its fine Cuban chain, laid on deep burgundy velvet, lit by one soft warm light from the upper left, the chain curling out of frame. Macro, the pendant fills the lower half of the centre square. Headline in a tall serif in the clear velvet at the top, the second line under it, the order line small at the bottom. Nothing else.', 'luxe', note='Takomo letter still')),
    ('g-05', 'Gold Link Set in its wrapped Ice & Gold gift box with a tag, nothing else. ' + GIFT,
     ad('Arrives ready to give.', 'Boxed, ribboned, tagged. Gift wrap at checkout.', ['Order by Dec 18 for Christmas'],
        'A single black Ice & Gold gift box tied with a black satin ribbon and a small cream tag, lid lifted an inch so the Gold Link Set necklace glints inside, on a pale stone table in soft window light. Nothing else in frame, lots of calm space. Headline in a tall serif above the box, the second line under it, the order line small at the bottom of the square.', 'luxe', note='Takomo wrapped box')),
    ('g-06', 'Compass Pendant with Chain and Gold Letter Pendant with Cuban Chain side by side on stone, quiet. ' + GIFT,
     ad('For the chapter she just closed.', 'Compass Pendant $89. Letter Pendant $89.', [CUT],
        'Two pendants laid side by side on pale grey stone in cool window light: left the round compass pendant with its pave edge on its rope chain, right the Gold Letter Pendant (a clear capital K) on its Cuban chain. Chains trail away in soft arcs. Still, quiet, museum-like. Headline in a tall serif at the top of the centre square, the two prices small under it, the order line small at the bottom.', 'clean', note='Takomo two pendants')),
    ('g-07', "6mm Gold Cuban Link Chain on a man's chest, no face, open collar. " + GIFT,
     ad("He won't buy it himself.", '6mm Gold Cuban Link Chain, $89. The length guide is on the page.', [CUT],
        "Tight crop of a Black man's chest and neck in an open-collar charcoal shirt, no face, the 6mm gold Cuban chain lying flat on the chest in warm side light, real skin texture. Dark, warm, premium. Headline in a tall serif across the top of the centre square, the second line small under it, the order line small at the bottom.", 'luxe', note='Takomo man chest')),
    ('g-15', 'Gold Link Set in its Ice & Gold box under a Christmas tree with a name tag. ' + GIFT,
     ad('No wrapping needed.', 'Arrives in its box, ribboned and tagged.', [CUT],
        'Low angle under a real Christmas tree at night, warm fairy lights out of focus, one small black Ice & Gold box with a black ribbon and a cream kraft tag that reads "Mom" in handwriting, lid open so the Gold Link Set necklace catches the light. Other wrapped gifts blurred behind. Headline in a tall serif at the top of the centre square, the second line under it, the order line small at the bottom.', 'luxe', note='Personality under the tree')),
    ('g-16', '6mm Gold Cuban Link Chain spilling out of a knit stocking on a mantel. ' + GIFT,
     ad("The one thing in the stocking he'll actually wear.", '6mm Gold Cuban Link Chain, $89.', [CUT],
        'A chunky cream knit Christmas stocking hanging from a dark wood mantel, a real fire glowing below out of focus, and the 6mm gold Cuban chain spilling over the lip of the stocking in a loose coil, catching the firelight. Warm, cosy, no people. Headline in a tall serif across the top of the centre square, the second line under it, the order line small at the bottom.', 'luxe', note='Personality stocking')),
    ('g-17', 'Gold Link Set on a real woman at a set Christmas dinner table, mid-laugh. ' + GIFT,
     ad('Christmas dinner. Gold on.', 'Gold Link Set, $249.', [CUT],
        'A Black woman in her fifties in an emerald silk blouse, mid-laugh, seated at a candlelit Christmas dinner table, wearing the Gold Link Set: necklace, drop earrings, bracelet on the hand holding a glass. Candles, greenery, blurred family behind. Editorial lighting, real skin texture, nothing plastic. Headline in a tall serif at the top of the centre square, the second line under it, the order line small at the bottom.', 'luxe', note='Personality dinner table')),
    ('g-18', 'Gold Letter Pendant with Cuban Chain inside a snow globe, snow settling. ' + GIFT,
     ad('Her letter, in a snow globe.', 'Gold Letter Pendant with Cuban Chain, $89.', [CUT],
        'A glass snow globe on a dark walnut table, and inside it, instead of a village, the Gold Letter Pendant (a clear capital A) hanging on its Cuban chain with glitter snow settling around it. Warm lamp light, soft bokeh of tree lights behind. The one surreal image of the batch, still premium. Headline in a tall serif above the globe in the centre square, the second line under it, the order line small at the bottom.', 'luxe', note='Personality snow globe')),
]

B_PRODUCTS = [product_any('water-drop-earring-and-necklace-set', 'Water Drop Set', [0, 4, 2]), product_any('spiral-earring-and-necklace-set', 'Spiral Set', [0, 1, 4])]
B_LINES = [
    ('g-19', 'Water Drop Set inside door 18 of an advent calendar. ' + GIFT,
     ad('Day 18. Last day to order.', 'Order by Dec 18 for Christmas.', ['Water Drop Set, $129'],
        'A tall cream and gold paper advent calendar standing on a shelf, most doors closed, door 18 open and lit from inside, and in the little window the Water Drop necklace pendant and its drop earrings on black velvet. Soft warm light, greenery at the edge. Headline in a tall serif at the top of the centre square, the second line under it, the product line small at the bottom.', 'luxe', note='Personality advent, runs Dec 16 to 18 only')),
    ('g-20', 'Spiral Set: two women swapping gift boxes at a front door. ' + GIFT,
     ad('The friend who shows up gets gold.', 'Spiral Set, $149.', [CUT],
        'Two Black women in their forties at an open front door at dusk, coats on, laughing, each handing the other a small black Ice & Gold box; the woman facing camera wears the Spiral Set necklace and spiral earrings. Warm porch light, a wreath on the door, snow light outside. Real skin, real joy, nothing plastic. Headline in a tall serif at the top of the centre square, the second line under it, the order line small at the bottom.', 'luxe', note='Personality gift exchange')),
]


def batch(name, products, lines, extra):
    brief = dict(angle='Gifting, Dec 4 to 18, full price: the person, the box and the date. Order by Dec 18 for Christmas, gift wrap ($19.99) at checkout. No discount, no "free wrap", no name on the wrap.',
                 why='After the tiers, the December buyer is the gift-list shopper, the woman buying for her man and the one who cannot get it wrong. ' + extra + ' ' + WHO,
                 concept='Each line its own format (letter still, wrapped box, two pendants, man chest, under the tree, stocking, dinner table, snow globe, advent, gift exchange). Premium, warm, December.',
                 post_copy='Christmas gifts from Ice & Gold. Order by Dec 18 to have it under the tree; gift wrap at checkout. 18K gold over stainless steel, 1-year warranty, free US shipping.',
                 testing='concepts', lines=[dict(text=f'{lid}: {txt}', inspo=[]) for lid, txt, _ in lines],
                 source='Ice & Gold BFCM sub-chat 2026-10-18, docs/bfcm-ice-and-gold/ads/plan.py', reference='docs/bfcm-ice-and-gold/ads/plan.py')
    return dict(name=name, brief=brief, setup=dict(products=products, images=[u for p in products for u in p['all']][:12], swipe=[]),
                plan=dict(ads=[a for _, _, a in lines], variation=False, exact=False), status='planned', num=None, br_batch_id='1ee6ac9b7ac64f46')


out = [batch('Gifting A: letter, compass, 6mm Cuban, Gold Link Set', A_PRODUCTS, A_LINES, 'Batch A: pendants, the chain for him, the set.'),
       batch('Gifting B: Water Drop, Spiral', B_PRODUCTS, B_LINES, 'Batch B: the last-days advent and the gift exchange.')]
for b in out:
    for p in b['setup']['products']:
        p['dna'] = p['dna'][:1400]
json.dump(out, io.open(os.path.join(HERE, 'out', 'studio_gift.json'), 'w', encoding='utf-8'), ensure_ascii=True)
print([(b['name'], len(b['plan']['ads']), [p['title'] for p in b['setup']['products']], sum(1 for p in b['setup']['products'] if p['dna'])) for b in out], os.path.getsize(os.path.join(HERE, 'out', 'studio_gift.json')))
