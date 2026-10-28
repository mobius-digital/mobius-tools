"""Black Friday Studio batches (Takomo + Personality lines from plan.py), written as ready-to-Make p_studio_batch
rows: brief lines name the product each ad draws (lineProducts matches titles), setup.products carry the real
Shopify refs + fingerprints (assets/dna.json), plan.ads carry the exact spec (headline, subline, callouts, look).
Run: python studio_bf.py -> out/studio_bf.json  (POST each via /api/studio/batch/save from the Locus tab).
"""
import json, io, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
DNA = json.load(io.open(os.path.join(HERE, 'assets', 'dna.json'), encoding='utf-8'))
CDN = 'https://cdn.shopify.com/s/files/1/0524/9325/4812/files/'
IMG = {}
for ln in io.open(os.path.join(os.path.dirname(os.environ.get('IG_IMAGES', '')), 'ig_images.txt') if False else os.path.join(HERE, 'assets', 'ig_images.txt'), encoding='utf-8'):
    h, i, u = ln.split(); IMG.setdefault(h, []).append(u)

OFFER = 'Black Friday, Nov 27 to 30.'
WHO = ('Women 45 and over, often Black women in Southern metros, who buy the matched set for church, weddings and parties and '
       'buy gifts for the whole family in one order; also the woman buying a chain for her husband. They know real gold when '
       'they see it and are tired of pieces that went green. Premium, calm, never cheap.')


def product(handle, title, picks):
    d = DNA.get(handle) or DNA.get({'mens-gold-diamond-clasp-cuban-chain-bracelet-set-12mm': '12mm-diamond-clasps-gold-cuban-set'}.get(handle, ''), {})
    return dict(title=title, handle=handle, type=d.get('type', ''), dna=d.get('dna', ''), all=[IMG[handle][i] for i in picks])


def ad(headline, subline, callouts, look, style='luxe', cta='', note=''):
    return dict(headline=headline, subline=subline, callouts=callouts, cta=cta, art='', look=look, style=style, photo=0,
                place='center', size='medium', ref='none', ref_use='none', note=note)


RULES = ('Real product exactly as in the reference photos, no extra jewelry, no invented pieces. Every word inside the centre '
         'square of the 4:5 frame. No button. No people unless the line says so. Say "18K gold over stainless steel" only; '
         'never "plated". Dollars off, never percent.')

# ---------------- Batch A: Gold Link Set, Gold Link Earrings, Lariat Heart Set, Water Drop Set ----------------
A_PRODUCTS = [product('gold-link-set', 'Gold Link Set', [0, 1, 3]), product('gold-link-earrings', 'Gold Link Earrings', [0, 2, 5]),
              product('lariat-heart-set', 'Lariat Heart Set', [0, 1, 2]), product('water-drop-earring-and-necklace-set', 'Water Drop Set', [0, 4, 2])]
A_LINES = [
    ('bf-13', 'Gold Link Set: a technical spec sheet on black velvet. ' + RULES,
     ad('The Gold Link Set', '$249. This weekend $189, plus free studs.',
        ['18K gold over stainless steel', 'Pave centre link', 'Lobster clasp', '1-year warranty'],
        'Top-down still life on black velvet lit like a technical drawing: the necklace laid in a wide arc across the top of the centre square, the bracelet in a smaller arc below it, the two drop earrings side by side at the bottom, all facing camera. Thin hairline pointer lines from four small mono-type labels to the clasp, the pave link, an earring and the chain. Headline in a tall elegant serif at the top of the square, the price line under it. Cool white edge light on the gold, deep black around. Calm, museum-catalogue feel.', 'luxe', note='Takomo spec sheet')),
    ('bf-14', 'Lariat Heart Set and Gold Link Earrings together in a cream jewelry tray, the $200 rung worked out. ' + RULES,
     ad('$248. You pay $188.', 'Lariat Heart Set and Gold Link Earrings. Free studs on top.', [OFFER],
        'Overhead, a shallow cream linen jewelry tray on a pale stone table in soft window light from the left. Inside the tray only two things: the Lariat Heart Set (necklace with the heart lariat drop and its heart hoop earrings) on the left, the Gold Link Earrings on the right, each with a small handwritten price card: "$169" and "$79". Headline large and centred above the tray in a serif, the second line under it, the offer line small at the bottom of the square. Quiet, premium, lots of cream space.', 'clean', note='Takomo tray')),
    ('bf-16', 'Water Drop Set: one drop pendant macro, nothing else. ' + RULES,
     ad('The Water Drop Set. $129.', 'This weekend, $104.', [OFFER],
        'Extreme macro of the Water Drop necklace pendant, the gold teardrop filling the lower two thirds of the centre square, chain rising out of frame, on a warm cream background with one soft highlight running down the drop. The matching drop earring blurred far in the background. Headline in a tall serif in the clear space at the top, the second line under it, the offer line tiny at the bottom. Nothing else in the frame.', 'luxe', note='Takomo macro')),
    ('bf-19', 'Gold Link Earrings: an engineering cut-away of one link, why it stays gold. ' + RULES,
     ad('Why it stays gold', '18K gold over stainless steel. Steel never turns green; the gold is bonded to it.', ['Gold layer', 'Stainless steel core', '$25 off at $100 this weekend'],
        'A clean technical illustration feel: one Gold Link Earring photographed sharp on a pale grey studio background on the right of the centre square, and beside it an engineering cross-section of a single link drawn as a cut-away, showing a thin bright gold outer layer over a matte steel core, labelled with two small mono-type pointers. Headline top left in a tall serif, the explanation line under it in small type, the offer as a third small label at the bottom. Calm, precise, white space.', 'clean', note='Takomo cut-away')),
    ('bf-20', 'Water Drop Set, Gold Link Earrings and Lariat Heart Set on three wrapped gift boxes with kraft tags Mom, Sis, Me. ' + RULES,
     ad('Mom. Sis. Me.', 'Three gifts, $100 off, and the free studs are for you.', [OFFER],
        'Three small wrapped gift boxes in a row on a dark green linen table, matte cream paper, thin gold ribbon, a kraft tag on each with one handwritten word: "Mom", "Sis", "Me". On each lid sits one real piece: the Water Drop necklace on the first, the Gold Link Earrings on the second, the Lariat Heart necklace on the third. Soft warm evening light, a little bokeh of tree lights far behind. Headline centred above the boxes in a serif, the second line under it, offer line small at the bottom of the square.', 'luxe', note='Personality gift tags')),
    ('bf-21', 'Gold Link Set on a real woman as a glossy magazine cover. ' + RULES,
     ad('GOLD', 'The Black Friday issue', ['The set everyone asks about', 'Up to $100 off, four days', 'Free studs inside'],
        'A glossy fashion magazine cover. A Black woman in her late forties, elegant, short natural hair, cream silk blouse, photographed from the chest up against a warm taupe studio backdrop, wearing the Gold Link Set: necklace, bracelet on her raised wrist, drop earrings. The masthead "GOLD" in huge serif letters across the top of the centre square behind her head, three cover lines stacked down the left side in small caps, a small barcode and "Nov 27 to 30" bottom right. Editorial lighting, real skin texture, no retouch plastic look.', 'luxe', note='Personality magazine cover')),
    ('bf-22', 'Gold Link Set laid across a cream wedding invitation suite. ' + RULES,
     ad('You are invited.', 'Every wedding in December. One set. $189 this weekend.', [OFFER],
        'Overhead on a pale stone table: a cream letterpress wedding invitation suite (invitation card, RSVP card, an envelope with a wax seal) arranged at a slight angle, and the Gold Link Set necklace laid across the main card with the earrings beside it. The invitation text is soft and illegible except the word "December" in script. Window light, a sprig of eucalyptus at the edge. Headline in a tall serif above the suite, the second line under it, offer line small at the bottom of the square.', 'luxe', note='Personality invitation')),
    ('bf-25', 'Gold Link Set in its Ice & Gold box on top of an open packed suitcase. ' + RULES,
     ad('December is weddings, church and parties.', 'Pack the gold. Up to $100 off this weekend.', [OFFER],
        'An open leather weekend suitcase on a bed in warm afternoon light, neatly folded cream and emerald dresses inside, and on top of the clothes a small open black jewelry box holding the Gold Link Set necklace and earrings, the bracelet beside it. A passport tucked in the lid pocket. Headline across the top of the centre square in a serif, the second line under it, the offer line small at the bottom. Warm, premium, no people.', 'luxe', note='Personality suitcase')),
]

# ---------------- Batch B: Men's 12mm set, Spiral Set, Studded Herringbone & Hoop Set ----------------
B_PRODUCTS = [product('mens-gold-diamond-clasp-cuban-chain-bracelet-set-12mm', "Men's 12mm Diamond Clasp Cuban Set", [0, 1, 2]),
              product('spiral-earring-and-necklace-set', 'Spiral Set', [0, 1, 4]), product('studded-herringbone-hoop-earring-set', 'Studded Herringbone & Hoop Set', [0, 1, 7])]
B_LINES = [
    ('bf-17', "Men's 12mm Diamond Clasp Cuban Set on a folded dark shirt collar, no face. " + RULES,
     ad('His is sorted.', "Men's 12mm Diamond Clasp Cuban Set, $249. $189 this weekend. The free studs are yours.", [OFFER],
        'Close still life: a folded charcoal dress shirt, collar up, on dark walnut, the 12mm Cuban necklace draped around the collar with its diamond box clasp at the front, the matching bracelet coiled beside the cuff. One warm key light from the upper left, deep shadow elsewhere. No face, no body. Headline in a tall serif at the top of the centre square, the second line under it in small type, offer line small at the bottom.', 'luxe', note='Takomo collar')),
    ('bf-18', 'Spiral Set and Studded Herringbone & Hoop Set side by side on dark stone, two sets for $218. ' + RULES,
     ad('Two sets. $218.', 'Spiral Set $149 + Studded Herringbone & Hoop Set $129 = $278. Save $60, studs free.', [OFFER],
        'Overhead on dark charcoal slate: two matched sets laid side by side with matched lighting, left the Spiral Set (spiral pendant necklace and spiral earrings), right the Studded Herringbone & Hoop Set (flat herringbone necklace with the pave section and the small pave hoops). A thin gold hairline between them. Headline centred at the top in a serif, the math line under it in small type, the offer line small at the bottom of the square.', 'luxe', note='Takomo two sets')),
    ('bf-23', 'Spiral Set hanging on a lit vanity mirror with a yellow sticky note. ' + RULES,
     ad('$100 off at $300. Friday.', 'Ice & Gold, Nov 27 to 30', [],
        'A Hollywood vanity mirror with warm round bulbs around it, seen straight on, slightly cropped. The Spiral Set necklace hangs from a small hook on the mirror frame with the spiral earrings resting on the vanity shelf below. Stuck to the mirror glass, a yellow sticky note with the headline handwritten in black marker, the second line smaller beneath it on the same note. Lipsticks and a perfume bottle blurred at the edge. Warm, personal, no reflection of a person.', 'auto', note='Personality vanity')),
    ('bf-24', 'Studded Herringbone & Hoop Set and Spiral Set hung on a Christmas tree like ornaments. ' + RULES,
     ad('This year the tree wears gold.', 'Studded Herringbone & Hoop Set $129. Spiral Set $149. $60 off at $200, studs free.', [OFFER],
        'Close on the branches of a real green Christmas tree in warm light: the Studded Herringbone necklace hangs from one branch like an ornament, the Spiral pendant necklace from another, the small pave hoops and spiral earrings hooked on needles beside them, a tiny kraft paper price tag swinging from one branch. Soft gold fairy lights out of focus. Headline across the top of the centre square in a serif, the second line under it in small type, offer line small at the bottom.', 'luxe', note='Personality ornaments')),
]


def batch(name, products, lines, brief_extra):
    plan = dict(ads=[a for _, _, a in lines], variation=False, exact=False)
    brief = dict(angle='Black Friday weekend, Nov 27 to 30: spend $100 save $25, $200 save $60 + free studs, $300 save $100 + free studs. Dollars off, never percent.',
                 why='Offer statics earned this account\'s money (summer sale 6.5x, catalog 3.75x); AI beige templates lost. Fela approved the Early Bird AI stills with a quality check. ' + brief_extra,
                 concept='Each line is its own format (spec sheet, tray, macro, cut-away, gift tags, magazine cover, invitation, suitcase, collar, two sets, vanity, tree). Premium, calm, warm gold light.',
                 post_copy='Black Friday, Nov 27 to 30: spend $100 save $25, $200 save $60 + free studs, $300 save $100 + free studs. 18K gold over stainless steel, 1-year warranty, free US shipping.',
                 testing='concepts', lines=[dict(text=f'{lid}: {txt}', inspo=[]) for lid, txt, _ in lines],
                 source='Ice & Gold BFCM sub-chat 2026-10-18, docs/bfcm-ice-and-gold/ads/plan.py', reference='docs/bfcm-ice-and-gold/ads/plan.py')
    images = [u for p in products for u in p['all']][:12]
    return dict(name=name, brief=brief, setup=dict(products=products, images=images, swipe=[]), plan=plan, status='planned', num=None, br_batch_id=None)


def main():
    out = [batch('Black Friday A: Gold Link, Lariat, Water Drop (tiers)', A_PRODUCTS, A_LINES, 'Batch A: the women\'s sets. ' + WHO),
           batch("Black Friday B: men's Cuban, Spiral, Studded Herringbone (tiers)", B_PRODUCTS, B_LINES, 'Batch B: the men\'s gift and the second sets. ' + WHO)]
    os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
    json.dump(out, io.open(os.path.join(HERE, 'out', 'studio_bf.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    for b in out:
        print(b['name'], '| lines', len(b['plan']['ads']), '| products', [p['title'] for p in b['setup']['products']], '| images', len(b['setup']['images']), '| dna', sum(1 for p in b['setup']['products'] if p['dna']))


if __name__ == '__main__':
    main()
