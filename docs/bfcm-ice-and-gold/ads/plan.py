"""Ice & Gold BFCM statics: the one plan every batch builds from (2026-10-18).

Every line = one ad. cat: T = Takomo (clean, premium, technical), P = Personality (the product dropped into a world),
C = Code (deal ads, native screenshots, receipts, charts, built in HTML on real Shopify photos).
Prices checked on iceandgold.com/products.json on 2026-10-18. Tiers: spend $100 save $25; $200 save $60 + free studs;
$300 save $100 + free studs (Nov 27 to 30). Rules: "18K gold over stainless steel" never plated; dollars off never
percent; "free gift" only for the $250 gift; no owambe, no founder framing, no competitor names, no em dashes;
4:5 with every word inside the 1:1 centre.
"""

PRICES = {
    'Gold Link Set': 249, 'Gold Link Earrings': 79, 'Lariat Heart Set': 169, 'Spiral Set': 149,
    'Water Drop Set': 129, 'Gold Letter Pendant with Cuban Chain': 89, 'Studded Herringbone & Hoop Set': 129,
    'Gold Twisted Herringbone Set': 149, 'Twisted Herringbone Necklace': 69, 'Mixed Metal Link Earrings': 79,
    '6mm Gold Cuban': 89, '12mm Diamond Clasp Cuban': 179, "Men's 12mm Diamond Clasp Cuban Set": 249,
    'Gold Stud Set': 129, 'Africa Pendant': 89, 'Pave Letter Pendant': 79, 'Gift wrap': 19.99,
}

PERSONAS = {
    'lola_event': ('Lola, the finished look for the event', '46 to 58, Southern metro, church and party calendar. Buys the matched set. "Classy", "neat", "it came in a nice box". Trigger: an invitation lands.'),
    'lola_list': ('Lola, the gift list shopper', '45 to 60, buys for mother, daughters, a goddaughter in one order. "For each of my girls", "does it stack", "before the 20th". The tiers are built for her.'),
    'dee': ('Dee, buying it for her man', '30 to 52, already owns Ice & Gold. His birthday or Christmas. "Looks expensive", "will it fit", "the packaging". Nobody in men\'s talks to her.'),
    'denise': ('Denise, on camera and in the office', '33 to 38, buys one hero piece, comes back for a second. "Looks expensive", "turned my ear green". Wants to be read as expensive without saying it.'),
    'monique': ('Monique, the one whose skin reacts', '38 to 46, hands-on job, stopped buying jewelry. Spends only if she believes the metal. "Hypoallergenic is a lie".'),
    'rachel': ('Rachel, priced out of the brand she liked', '34 to 42, watched her old brand climb to $198 a necklace. Knows materials, will not be talked down to. "Fraction of the price".'),
    'tasha': ('Tasha, the one who cannot get it wrong', '29 to 40, buys the letter pendant as a gift, reads one-star reviews for two weeks. "Will it get here in time", "the packaging is so chic".'),
    'kelly': ('Kelly, marking her own chapter', '33 to 55, buys a symbol piece after a divorce, a move, a clean year. "A reminder", "I never take it off".'),
    'babs': ('Babs, the grown man buying his first serious chain', '38 to 48. One good piece, right length, Thursday at work and Saturday at dinner. "Grown, not flashy".'),
    'returning': ('The customer who comes back', 'Nearly 60% of orders are repeat. Women 45+ are 57% of spend, 65+ convert best (3.0x). They know the box, they know the gold holds.'),
}

# Each phase: key, name, runs, done_by, target, split (T, P, C), personas, read (why this split), lines.
# Line: (id, cat, format, persona, headline, lines-under, build note)
PHASES = []

PHASES.append(dict(key='bf', name='Black Friday weekend', runs='Fri Nov 27 to Mon Nov 30', done='Nov 13', target=25, split=(7, 6, 12),
    personas=['lola_list', 'lola_event', 'dee', 'rachel', 'returning'],
    read='Offer statics earned this account\'s money (summer sale 6.5x, catalog 3.75x) and the real DM screenshot was the best static ever (11.4x), so Code carries the weekend: the ladder, carts, receipts, texts and reviews on real pixels. Takomo gets the premium set stills the Early Bird batch proved Fela likes. Personality is the smallest lane because AI templates lost on this account; six is enough to find out.',
    lines=[
        # Code 12
        ('bf-01', 'C', 'The ladder', 'lola_list', 'Spend $100, save $25.<br>Spend $200, save $60 + free studs.<br>Spend $300, save $100 + free studs.', 'Black Friday weekend. Nov 27 to 30. iceandgold.com', 'Gold foil type on black, three rungs as steps. The control every other ad is judged against.'),
        ('bf-02', 'C', 'Shopify cart', 'returning', 'Gold Link Set $249 · Gold Link Earrings $79', 'Black Friday: -$60 · Free studs: $0.00 · Total $228', 'A real-looking Shopify checkout on a phone, real product thumbnails, the discount line in green.'),
        ('bf-03', 'C', 'iMessage', 'lola_list', '"Ice & Gold is doing $100 off at $300"', '"I\'m getting Mom\'s, Tola\'s and mine in one order. Free studs too." · "Send me the link"', 'Group chat "Sisters", real iOS chrome, a screenshot bubble of the ladder, Friday 8:12 AM.'),
        ('bf-04', 'C', 'Real DM reply', 'lola_event', '"Where did you get your set from??"', 'Reply: "Ice & Gold. It\'s $60 off this weekend and they throw in the studs."', 'The 11.4x winner shape. NEEDS a real DM from Fela\'s inbox (the words shown are the placeholder); the Gold Link Set photo above the DM.'),
        ('bf-05', 'C', 'Notes app', 'lola_list', 'Black Friday list', 'Mom: Water Drop Set $129 · Sis: Gold Link Earrings $79 · Me: Lariat Heart Set $169 · $377, $100 off, free studs = $277', 'iPhone Notes, ticked circles, three product thumbnails under the note.'),
        ('bf-06', 'C', 'Receipt', 'returning', 'Gold Link Set ...... $249.00', 'Black Friday ...... -$60.00 · Free studs ...... $0.00 · Total $189.00', 'Thermal receipt on a marble counter, store name and date printed, "You saved $60" at the foot.'),
        ('bf-07', 'C', 'Google search', 'rachel', 'ice and gold black friday', 'Result: "Black Friday: spend $300, save $100 + free studs. Nov 27 to 30." · "People also ask: Does Ice & Gold turn your skin green? No. 18K gold over stainless steel."', 'Real Google chrome, the first result is the brand, the People also ask answers the proof question.'),
        ('bf-08', 'C', 'Comparison chart', 'rachel', 'Any other day vs this weekend', 'Gold Link Set $249 vs $189 · Two sets $278 vs $218 · Three gifts $377 vs $277 · Studs: $0 either way this weekend at $200+', 'Two-column table on cream, gold check marks, products as small cut-outs in the rows.'),
        ('bf-09', 'C', 'Internal email', 'returning', 'Subject: Black Friday is live. Our biggest offer ever.', 'From: Ice & Gold team · "Up to $100 off, free studs at $200, four days. Please do not let anyone miss it."', 'A real Gmail on a phone (Cole\'s rule: internal email, not a white card). From the team, not the founder.'),
        ('bf-10', 'C', 'Review card', 'monique', '"The packaging was as impressive as the necklace itself."', 'Zaylee, verified buyer · Up to $100 off this weekend', 'Five gold stars, the real review from iceandgold.com, the Lariat Heart Set in its box behind it.'),
        ('bf-11', 'C', 'Pick your rung', 'lola_list', 'Which one are you?', '$104: the Water Drop Set · $188 + free studs: Lariat Heart Set + Gold Link Earrings · $277 + free studs: three gifts (Mom, Sis, you)', 'Three columns, a real cart in each, the rung price large. Worked examples vs the plain ladder.'),
        ('bf-12', 'C', 'Value stack', 'lola_event', 'Five pieces. $218.', 'Gold Link necklace, bracelet, earrings + Twisted Herringbone necklace $318 · Black Friday -$100 · Free studs · You pay $218', 'Pieces stacked vertically with a running total, the strike-through on the full price, studs as the free line.'),
        # Takomo 7
        ('bf-13', 'T', 'Spec sheet', 'rachel', 'The Gold Link Set', '18K gold over stainless steel · Pave link · Lobster clasp · 1-year warranty · $249, this weekend $189 + free studs', 'Black velvet, the set laid flat like a technical drawing, hairline pointers to the clasp and pave link. Studio AI, checked against gold-link-set photos.'),
        ('bf-14', 'T', 'Tray still', 'lola_event', '$248. You pay $188.', 'Lariat Heart Set + Gold Link Earrings. Free studs on top.', 'Overhead, a cream jewelry tray, warm window light, the two pieces only. Studio AI with both products\' refs.'),
        ('bf-15', 'T', 'Real woman + 3 callouts', 'lola_event', 'The set that gets asked about', 'Doesn\'t turn skin green · Still gold after a year · In its box this weekend, $189', 'The 3.2x winner shape: the REAL Shopify model photo of the Gold Link Set (Jewelry0201), three callouts, offer badge in the square. Code on the real photo, no AI.'),
        ('bf-16', 'T', 'Macro', 'denise', 'The Water Drop Set. $129.', 'This weekend, $104.', 'One drop pendant filling the frame, soft studio light, nothing else. Studio AI from the water-drop refs.'),
        ('bf-17', 'T', 'Collar still', 'dee', 'His is sorted.', "Men's 12mm Diamond Clasp Cuban Set, $249. $189 this weekend. The free studs are yours.", 'The set on a folded dark shirt collar, clean, no face. Studio AI from the 12mm set refs.'),
        ('bf-18', 'T', 'Two sets', 'lola_list', 'Two sets. $218.', 'Spiral Set $149 + Water Drop Set $129 = $278. Save $60, studs free.', 'Both sets side by side on dark stone, matched lighting. Studio AI; each set from its own refs.'),
        ('bf-19', 'T', 'Clasp cut-away', 'monique', 'Why it stays gold', '18K gold over stainless steel. Stainless never turns green; the gold is bonded to it. $25 off at $100 this weekend.', 'An engineering cut-away of one link: gold layer over steel core, labelled. Gold Link Earrings as the piece.'),
        # Personality 6
        ('bf-20', 'P', 'Gift tags', 'lola_list', 'Mom. Sis. Me.', 'Three gifts, $100 off, free studs for you.', 'Three wrapped boxes, kraft tags in handwriting, one piece on each lid: Water Drop, Gold Link Earrings, Lariat Heart.'),
        ('bf-21', 'P', 'Magazine cover', 'denise', 'GOLD', 'The Black Friday issue · Up to $100 off · The set everyone asks about · Free studs inside', 'A glossy cover, the Gold Link Set on a real woman, cover lines in the square. Studio AI on the real model photo.'),
        ('bf-22', 'P', 'Wedding invitation', 'lola_event', 'You are invited.', 'Every wedding in December. One set. $189 this weekend.', 'A cream invitation suite on a table, the Gold Link Set laid across the card, a date line "December".'),
        ('bf-23', 'P', 'Vanity mirror', 'denise', 'Sticky note: $100 off at $300. Friday.', 'Ice & Gold, Nov 27 to 30', 'A lit vanity mirror, the Spiral Set hanging on the frame, a yellow sticky note with the offer in pen.'),
        ('bf-24', 'P', 'Tree ornaments', 'lola_list', 'This year the tree wears gold.', 'Gold Link Earrings $79, Studded Herringbone & Hoop Set $129. $60 off at $200.', 'Pieces hung on a green tree like ornaments, a paper price tag swinging. Scene AI, pieces checked against refs.'),
        ('bf-25', 'P', 'Packed suitcase', 'lola_event', 'December is weddings, church and parties.', 'Pack the gold. Up to $100 off this weekend.', 'An open suitcase, folded dress, the Ice & Gold box on top with the Gold Link Set. No owambe, no Lagos.'),
    ]))

PHASES.append(dict(key='cm', name='Cyber Monday last call', runs='Mon Nov 30', done='Nov 20', target=5, split=(1, 1, 3),
    personas=['returning', 'lola_list'],
    read='One day, one job: the people who saw Friday and waited. Code wins a deadline (a countdown, a text, a last receipt). One clean still, one world.',
    lines=[
        ('cm-01', 'C', 'Countdown', 'returning', 'Ends tonight.', 'Up to $100 off + free studs until 11:59 PM. Gold Link Earrings $79.', 'Lock-screen style clock on the earrings, "Monday Nov 30" in the date line.'),
        ('cm-02', 'C', 'iMessage', 'lola_list', '"Did you order yet? It ends tonight"', '"Doing it now. $100 off, I\'m not missing the studs"', 'Two-bubble thread, 7:48 PM, the ladder screenshot below.'),
        ('cm-03', 'C', 'Last receipt', 'returning', 'Last orders. Cyber Monday.', 'Lariat Heart Set $169 + Gold Link Earrings $79 · -$60 · Free studs · $188', 'The receipt format again with "LAST DAY" stamped in red across it.'),
        ('cm-04', 'T', 'Set still', 'lola_event', 'Same deal. Last day.', 'Gold Link Set $249, $189 today. Free studs.', 'Dark, quiet, the set alone on velvet, a thin gold line "Cyber Monday".'),
        ('cm-05', 'P', 'Closing sign', 'returning', 'Closing tonight.', 'Up to $100 off. Free studs at $200. Open until midnight.', 'A brass "OPEN until midnight" shop sign on a glass door, the Water Drop Set in the window.'),
    ]))

PHASES.append(dict(key='eb', name='Early Black Friday (Early Bird)', runs='Mon Nov 2 to Wed Nov 25', done='The day the studs listing is live (tracker need i1)', target=28, split=(13, 4, 11),
    personas=['lola_event', 'monique', 'denise'],
    read='Nine Takomo-style stills are approved (Studio, Oct 14). The last six were built 2026-10-28 in code on the real studs photos (eb_build2.py), offer first and each with its own treatment, so no two share the black pill the first nine use. The three planned AI scenes became Code formats because no AI route was available that day.',
    lines=[
        ('eb-10', 'C', 'Shopify cart', 'returning', 'Spiral Set $149 · Free studs $0.00', 'Early Bird: free studs on any order over $125. Nov 2 to 25.', 'Cart with the studs as a $0 line, the real studs thumbnail once the listing exists.'),
        ('eb-11', 'C', 'Studs hero + sticker', 'lola_list', 'The studs are the gift to you.', '6mm gold studs, free on any order over $125 · Nov 2 to 25', 'BUILT 2026-10-28: the real studs photo huge, a round black EARLY BIRD / FREE / over $125 sticker, no bar.'),
        ('eb-12', 'T', 'Pair still', 'denise', 'Buy the set. Keep the studs.', 'Lariat Heart Set $169 + free studs', 'Overhead on cream: the set with the studs beside it, both from real refs.'),
        ('eb-13', 'C', 'Order email', 'lola_event', 'Order #41902 confirmed. Your free studs are in it.', 'Water Drop Set $129 · 6mm Gold Studs $0.00 · Early Bird gift, orders over $125', 'BUILT 2026-10-28 as a real Gmail order confirmation on real photos (the church-pew AI scene was dropped: no AI route that day, and the studs now have real Shopify photos).'),
        ('eb-14', 'C', 'Three pairs stack', 'monique', 'Three pairs. $158.', 'Gold Link Earrings $79 · Mixed Metal Link Earrings $79 · 6mm Gold Studs free', 'BUILT 2026-10-28 as a value stack on black with the three real photos (the vanity AI scene was dropped).'),
        ('eb-15', 'C', 'Caption on photo', 'denise', 'a free pair of studs showed up with my order', 'Ice & Gold Early Bird · 6mm gold studs free on any order over $125 · Nov 2 to 25', 'BUILT 2026-10-28 as a TikTok-style caption on the real three-ears studs photo (the ring-dish AI scene was dropped).'),
        ('eb-16', 'C', 'Google search', 'rachel', 'Early Bird: free 6mm gold studs on any order over $125', 'People also ask: do the free studs turn your ears green? No.', 'NEW 2026-10-28, eb_build3.py, real Google chrome.'),
        ('eb-17', 'C', 'iMessage sisters', 'lola_list', '"Ice & Gold is giving free studs with any order over $125"', '"the 6mm ones?? those are the ones I wear every day"', 'NEW 2026-10-28, group chat with the eb-11 screenshot.'),
        ('eb-18', 'C', 'Receipt', 'returning', 'Water Drop Set $129 · 6mm Gold Studs $0.00', 'STUDS: FREE · Nov 2 to 25', 'NEW 2026-10-28, thermal receipt with the real studs photo.'),
        ('eb-19', 'C', 'Any day vs this month', 'rachel', 'Any other day vs this month.', 'Gold Link Set $249 + studs · Lariat $169 + studs · Water Drop $129 + studs · studs $39 -> free', 'NEW 2026-10-28, comparison table on cream.'),
        ('eb-20', 'T', 'Real woman + callouts', 'denise', 'The earrings people ask about', 'Gold Link Earrings $79 · will not turn your ears green · 18K gold over stainless steel · + free studs', 'NEW 2026-10-28, the 3.2x shape on the real gle-3 photo.'),
        ('eb-21', 'T', 'Spec sheet, the studs', 'monique', '6mm Gold Studs. $0.', '6mm round stone, four prongs · 18K gold over stainless steel · push back · usually $39', 'NEW 2026-10-28, pointers on the real studs cut-out.'),
        ('eb-22', 'C', 'Lock screen', 'returning', 'Your free studs are waiting.', 'Early Bird is on: 6mm gold studs free on any order over $125, until Nov 25.', 'NEW 2026-10-28, two notifications over the real wds-3 photo.'),
        ('eb-23', 'T', 'Proof poster', 'monique', 'Will not turn your ears green.', 'Mixed Metal Link Earrings $79, hypoallergenic. Add anything else and the studs come free.', 'NEW 2026-10-28, the annotated ear photo from the listing.'),
        ('eb-24', 'C', 'Instagram DM', 'denise', '"wait where are the studs from?"', '"Ice & Gold. They came free with my order, anything over $125 until the 25th"', 'NEW 2026-10-28, dark IG DM on the three-ears photo.'),
        ('eb-25', 'P', 'Type: FREE', 'monique', 'FREE studs.', '6mm gold studs, usually $39, free on any order over $125, Nov 2 to 25', 'NEW 2026-10-28 typography, foil FREE on black, real studs in the corner.'),
        ('eb-26', 'P', 'Type: EARLY BLACK FRIDAY', 'lola_list', 'EARLY BLACK FRIDAY', 'Starts Mon Nov 2. Free studs on any order over $125.', 'NEW 2026-10-28 typography, the three words stacked on cream.'),
        ('eb-27', 'P', 'Type: $0', 'denise', '$39 struck, $0.', 'with any order over $125, Nov 2 to 25', 'NEW 2026-10-28 typography, the price drop as the picture.'),
        ('eb-28', 'P', 'Type: marquee', 'returning', 'Free studs over $125.', 'Early Black Friday, Nov 2 to 25', 'NEW 2026-10-28 typography, outlined FREE STUDS texture with a black deal block.'),
    ]))

PHASES.append(dict(key='gifting', name='Gifting', runs='Fri Dec 4 to Fri Dec 18', done='Nov 24 (words final once Fela names the three sets)', target=20, split=(7, 6, 7),
    personas=['lola_list', 'dee', 'tasha', 'kelly', 'lola_event'],
    read='Full price, so the reason is the person, the wrap and the date. Takomo for the three sets (they are the product), Code for the gift logistics (order by Dec 18, name on the wrap, gift guide by budget), Personality for the giving moment. "Order by Dec 18" on every ad. Needs from Fela: what is in the her / him / pair sets and their prices. The gift wrap product exists (iceandgold.com/products/-gift-wrapping, $19.99): confirm it is free in December and takes a name.',
    lines=[
        ('g-01', 'T', 'Set still', 'lola_list', 'The set for her.', '[her set, price]. Free gift wrap with her name. Order by Dec 18.', 'The her set in its box, cream, window light.'),
        ('g-02', 'T', 'Collar still', 'dee', 'The set for him.', '[him set, price]. Wrapped with his name. Order by Dec 18.', 'The him set on a dark shirt collar.'),
        ('g-03', 'T', 'Two wrists', 'tasha', 'The pair.', '[pair set, price]. One box, two names. Order by Dec 18.', 'The pair set on two wrists, one frame.'),
        ('g-04', 'T', 'Letter still', 'tasha', 'Her letter.', 'Gold Letter Pendant with Cuban Chain, $89. A to Z. Order by Dec 18.', 'One letter pendant on velvet, the letter clearly a real letter (Studio flags it, fine).'),
        ('g-05', 'T', 'Wrapped box', 'lola_list', 'Arrives ready to give.', 'Free gift wrap with their name on it. Order by Dec 18.', 'The wrapped Ice & Gold box with a name card, nothing else.'),
        ('g-06', 'T', 'Pendant still', 'kelly', 'For the chapter she just closed.', 'Compass Pendant $89 · Gold Letter Pendant $89 · Order by Dec 18.', 'Two pendants on stone, quiet (compass instead of Africa: it has refs + a verified review).'),
        ('g-07', 'T', 'Man chest', 'dee', 'He won\'t buy it himself.', "6mm Gold Cuban $89. The length guide is on the page. Order by Dec 18.", 'Chain on a man\'s chest, no face, real men\'s photo from Shopify (6mm cuban has 14).'),
        ('g-08', 'C', 'Order-by calendar', 'lola_list', 'Order by Dec 18.', 'Under the tree by Christmas. After the 18th it is a gift card.', 'A December calendar page, the 18th circled in gold pen, the Lariat Heart Set on the page. BUILT.'),
        ('g-09', 'C', 'Gift guide by budget', 'lola_list', 'Gifts under $100', 'Twisted Herringbone $69 · Gold Link Earrings $79 · Pave Letter Pendant $79 · Letter Pendant with Cuban $89', 'Four cut-outs with prices, cream, the "under $100" header. BUILT.'),
        ('g-10', 'C', 'Gift guide by person', 'lola_list', 'One order. Everyone covered.', 'Mom: Water Drop Set $129 · Sis: Gold Link Earrings $79 · Him: 6mm Cuban $89 · You: Spiral Set $149', 'Four rows, name tag + piece + price, gift wrap line at the foot. BUILT.'),
        # CUT 2026-10-28 (see out/cut/WHY.txt): ('g-11', 'C', 'Gift wrap page', 'tasha', 'No wrapping needed.', 'Gift Wrapping $19.99. Boxed, ribboned, tagged. Order by Dec 18.', 'The real gift-wrap product page (site checked 2026-10-18: $19.99, no name field, so no name/free claims). BUILT.'),
        ('g-12', 'C', 'iMessage hint', 'tasha', '"this is the hint"', 'A link preview of the Lariat Heart Set, $169. "Order by Dec 18 btw"', 'Her text to him with the product link preview. The Stop Hinting idea in the Code lane. BUILT.'),
        ('g-13', 'C', 'Review card', 'tasha', '"Feels really high quality... And the packaging is so chic!"', 'Kelly S., verified · Compass Pendant $89 · Order by Dec 18', 'Verified homepage review (the 6mm chain has no reviews on the site; the husband quote could not be verified). BUILT.'),
        # CUT 2026-10-28 (see out/cut/WHY.txt): ('g-14', 'C', 'Tracking screen', 'lola_list', 'Delivered. Dec 16.', 'Ordered Dec 12, under the tree Dec 16. Order by Dec 18.', 'A Shopify order-tracking page on a phone, the map pin in Atlanta. BUILT.'),
        ('g-15', 'P', 'Under the tree', 'lola_list', 'No wrapping needed.', 'Arrives in its box with their name. Order by Dec 18.', 'The Ice & Gold box under a tree, lights, a name tag.'),
        ('g-16', 'P', 'Stocking', 'dee', 'The one thing in the stocking he\'ll actually wear.', '6mm Gold Cuban $89. Order by Dec 18.', 'A chain spilling out of a knit stocking on a mantel.'),
        ('g-17', 'P', 'Dinner table', 'lola_event', 'Christmas dinner. Gold on.', 'Gold Link Set $249. Order by Dec 18.', 'A set table, candles, the set on a real woman mid-laugh (real model photo if one exists, else AI with the check).'),
        ('g-18', 'P', 'Snow globe', 'tasha', 'Her letter, in a snow globe.', 'Gold Letter Pendant $89. Order by Dec 18.', 'The pendant inside a snow globe, snow settling. The one surreal image of the batch.'),
        ('g-19', 'P', 'Advent', 'lola_list', 'Day 18. Last day to order.', 'Order by Dec 18 for Christmas.', 'An advent calendar with door 18 open and the Water Drop Set inside. Runs Dec 16 to 18 only.'),
        ('g-20', 'P', 'Gift exchange', 'kelly', 'The friend who shows up gets gold.', 'Spiral Set $149. Order by Dec 18.', 'Two women swapping boxes at a door, one real photo if Fela has one, else AI with the product check.'),
    ]))

PHASES.append(dict(key='gc', name='Gift cards', runs='Sat Dec 19 to Thu Dec 24', done='Dec 9', target=5, split=(1, 1, 3),
    personas=['tasha', 'dee', 'lola_list'],
    read='After the cutoff the card is the product and speed is the pitch. Code is the native phone moment (text, email, Christmas Eve). BLOCKED: iceandgold.com sells no gift card (checked 2026-10-18); Fela must switch Shopify gift cards on and confirm the amounts ($100 / $150 / $250 assumed) before any of these run (need i1).',
    lines=[
        ('gc-01', 'C', 'iMessage', 'tasha', '"Merry Christmas. Pick your gold"', '"came by email in 2 minutes"', 'Text thread with the gift card link preview, Dec 24 9:40 PM. BUILT (draft).'),
        ('gc-02', 'C', 'Email inbox', 'dee', 'You\'ve received an Ice & Gold gift card', 'Dee sent you $100 · "Get the chain you keep looking at."', 'A Gmail inbox on a phone, the gift card email open. BUILT (draft).'),
        ('gc-03', 'C', 'Amount ladder', 'lola_list', 'Let her pick.', '$100 covers the Gold Link Earrings · $150 the Water Drop Set · $250 the Gold Link Set', 'What each amount covers ($50 dropped: it buys nothing on the site). BUILT (draft).'),
        ('gc-04', 'T', 'Card still', 'tasha', 'Missed the cutoff? This arrives in minutes.', 'Ice & Gold gift card. Any amount.', 'The gift card design on velvet beside the Gold Link Earrings.'),
        ('gc-05', 'P', 'Christmas Eve', 'dee', 'It\'s Dec 24. Still time.', 'Gift card, delivered by email tonight.', 'A clock at 11:52 PM, the card glowing on a phone on the nightstand. Runs Dec 23 and 24 only.'),
    ]))

PHASES.append(dict(key='vday', name="Valentine's (proposal to Fela)", runs='Thu Jan 14 to Sun Feb 7', done='Jan 4', target=10, split=(4, 3, 3),
    personas=['tasha', 'dee', 'kelly', 'denise'],
    read='No discount, so the Takomo lane leads: heart pieces and his-and-hers shot beautifully. Pieces lock in December. Needs Fela\'s yes on the phase and the order-by date.',
    lines=[
        ('v-01', 'T', 'Heart still', 'tasha', 'This is the hint.', 'Lariat Heart Set $169. Order by Feb 9.', 'Chain through the heart, held up, cream. In Studio.'),
        ('v-02', 'T', 'Two letters', 'tasha', 'His letter. Her letter.', 'Gold Letter Pendant $89 each. A to Z.', 'Two pendants on two necks, one frame.'),
        ('v-03', 'T', 'Pair still', 'dee', 'The pair.', '[pair set]. One box. Gift wrap at checkout.', 'The pair set on two hands. Waits on Fela naming the pair set.'),
        ('v-04', 'T', 'Chain still', 'dee', 'Buy him the chain he won\'t buy himself.', '12mm Diamond Clasp Cuban $179.', 'Chain coiled on dark stone, clasp forward.'),
        ('v-05', 'C', 'iMessage (his phone)', 'tasha', '"just leaving this here"', 'Link preview: I Heart You Tennis Necklace, $99. "order by feb 9. no pressure"', 'Dark-mode thread on his phone (the gifting hint was hers, light mode, Lariat). BUILT.'),
        # CUT 2026-10-28 (see out/cut/WHY.txt): ('v-06', 'C', 'Shipping label', 'lola_list', 'Order by Feb 9.', 'Gold Mini Heart Necklace $59. Here before the 14th. Gift wrap at checkout.', 'A shipping label, DELIVER BY FRI FEB 12 (not a calendar: gifting used one). BUILT.'),
        # CUT 2026-10-28 (see out/cut/WHY.txt): ('v-07', 'C', 'Quote poster', 'kelly', '"So unique and feels very meaningful to me at this time in my life."', 'Kelly S., verified buyer · Compass Pendant $89 · order by Feb 9', 'Verified homepage review on a burgundy poster. BUILT.'),
        ('v-08', 'P', 'Dinner', 'dee', 'He got it right.', 'Lariat Heart Set $169.', 'A restaurant table, the box open between two place settings.'),
        ('v-09', 'P', "Galentine's", 'denise', 'Matching for the girls.', 'I Heart You Bracelet $69 each.', 'Three wrists, three I Heart You bracelets, a brunch table (the Spiral Set has no bracelet). In Studio.'),
        ('v-10', 'P', 'Love letter', 'tasha', 'Her initial, in writing.', 'Gold Letter Pendant $89.', 'A handwritten letter on a desk, the pendant resting on the signature.'),
    ]))


def totals():
    out = {}
    for p in PHASES:
        cats = [l[1] for l in p['lines']]
        out[p['key']] = (cats.count('T'), cats.count('P'), cats.count('C'), len(cats))
    return out


if __name__ == '__main__':
    for k, v in totals().items():
        print(k, 'T/P/C =', v[:3], 'lines', v[3])
