"""Meta copy for every Ice & Gold season ad: headline, primary text, description per ad id, one json per phase.
python ad_copy.py -> out/copy_<phase>.json. Plain English, like a person. Rules: "18K gold over stainless steel" never
plated; dollars off never percent; no owambe, no founder; no em dashes; claims only from the site.
"""
import json, os
from plan import PHASES
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'out')
C = {}
def c(i, h, p, d): C[i] = dict(headline=h, primary=p, description=d)

# ---- Early Bird (Nov 2 to 25): free 6mm studs on any order over $125 ----
EB_D = 'Free studs on any order over $125. Nov 2 to 25.'
c('eb-01', 'The Gold Link Set, $249', 'Necklace, bracelet and earrings in one box. Order it before Nov 25 and a pair of 6mm gold studs comes free. 18K gold over stainless steel, so it stays gold.', EB_D)
c('eb-02', 'A heart she will wear every day', 'The Lariat Heart Set, $169. It is over $125, so the free studs come with it. Nov 2 to 25.', EB_D)
c('eb-03', 'This set comes with free studs', 'Spiral Earring and Necklace Set, $149. Any order over $125 gets a free pair of 6mm gold studs until Nov 25.', EB_D)
c('eb-04', 'The Water Drop Set, $129', 'That is over $125, so the studs are free. One set for the season, and a second pair of earrings for nothing.', EB_D)
c('eb-05', 'Two gifts on your list. Free studs for you.', 'Gold Link Earrings $79 and the Gold Letter Pendant $89 take you over $125, and the free studs are yours. Nov 2 to 25.', EB_D)
c('eb-06', 'Wear it every day. It stays gold.', '18K gold over stainless steel. Tarnish free, sweat proof, will not turn your skin green. Free studs on any order over $125 until Nov 25.', EB_D)
c('eb-07', '"The packaging was as impressive as the necklace itself."', 'Zaylee, Ice & Gold customer. Free studs on any order over $125, Nov 2 to 25.', EB_D)
c('eb-08', 'His chain is on your list', "Men's 12mm Diamond Clasp Cuban Set, $249. The free studs are for you. Nov 2 to 25.", EB_D)
c('eb-09', 'Christmas list, started early', 'Mom, Sis, Auntie, and the free studs for you. Any order over $125 until Nov 25.', EB_D)
c('eb-10', 'Free studs, added at checkout', 'Spiral Set $149, 6mm Gold Studs $0.00. Any order over $125 gets the studs free until Nov 25. No code.', EB_D)
c('eb-11', 'The studs are the gift to you', 'A pair of 6mm gold studs, free on any order over $125. Nov 2 to 25. 18K gold over stainless steel.', EB_D)
c('eb-12', 'Buy the set. Keep the studs.', 'Lariat Heart Set $169, and the 6mm studs come free because it is over $125. Nov 2 to 25.', EB_D)
c('eb-13', 'Your free studs are in the box', 'Order over $125 before Nov 25 and a pair of 6mm gold studs ships in the same box. No code, nothing to add.', EB_D)
c('eb-14', 'Three pairs. $158.', 'Gold Link Earrings $79, Mixed Metal Link Earrings $79, and the 6mm studs free. The earrings you never take off, plus a pair you do not have to.', EB_D)
c('eb-15', 'A free pair of studs showed up with my order', 'Any order over $125 gets 6mm gold studs free until Nov 25. 18K gold over stainless steel.', EB_D)
c('eb-16', 'Do the free studs turn your ears green? No.', 'Early Bird: 6mm gold studs free on any order over $125, Nov 2 to 25. No code, added at checkout. 18K gold over stainless steel.', EB_D)
c('eb-17', '"The 6mm ones?? Those are the ones I wear every day"', 'Any order over $125 until Nov 25 and the studs come in the box. Sisters, sort your orders.', EB_D)
c('eb-18', 'Studs: free', 'Water Drop Set $129, 6mm Gold Studs $0.00. Any order over $125 gets the studs free until Nov 25.', EB_D)
c('eb-19', 'Any other day vs this month', 'Same prices, plus a free pair of 6mm gold studs on any order over $125. Nov 2 to 25, no code.', EB_D)
c('eb-20', 'The earrings people ask about', 'Gold Link Earrings $79. Will not turn your ears green, 18K gold over stainless steel. Add a second pair and the 6mm studs come free. Nov 2 to 25.', EB_D)
c('eb-21', '6mm Gold Studs. $0.', 'Usually $39. Free on any order over $125 until Nov 25, added at checkout. Four prongs, push back, 18K gold over stainless steel.', EB_D)
c('eb-22', 'Your free studs are waiting', 'Early Bird is on: 6mm gold studs free on any order over $125 until Nov 25.', EB_D)
c('eb-23', "Won't turn your ears green", 'Mixed Metal Link Earrings, $79. 18K gold over stainless steel, hypoallergenic. Add anything else and the 6mm studs come free. Nov 2 to 25.', EB_D)
c('eb-24', '"Wait, where are the studs from?"', 'They come free with any Ice & Gold order over $125 until Nov 25. No code.', EB_D)
c('eb-25', 'Free studs.', 'The lettering says it: 6mm gold studs, usually $39, free on any order over $125 until Nov 25.', EB_D)
c('eb-26', 'Early Black Friday starts Nov 2', 'Free studs on any order over $125 until Nov 25. No code, added at checkout.', EB_D)
c('eb-27', '$39 studs, now $0', 'With any order over $125, Nov 2 to 25. 18K gold over stainless steel, never green.', EB_D)
c('eb-28', 'Free studs over $125', 'Early Black Friday at Ice & Gold, Nov 2 to 25. Order anything over $125 and the 6mm studs ship in the box.', EB_D)

# ---- Black Friday weekend (Nov 27 to 30): spend $100 save $25, $200 save $60 + studs, $300 save $100 + studs ----
BF = 'Spend $100 save $25. Spend $200 save $60 + free studs. Spend $300 save $100 + free studs. Nov 27 to 30, no code.'
BF_D = 'Black Friday. Up to $100 off + free studs. Nov 27 to 30.'
c('bf-01', 'Black Friday: up to $100 off', BF, BF_D)
c('bf-02', '$100 off, already in the cart', 'Gold Link Set and Gold Link Earrings. $328 becomes $228 and the studs are free. ' + BF, BF_D)
c('bf-03', '"The studs are free too??"', 'Yes, at $200 and up. ' + BF, BF_D)
c('bf-04', '"Where did you get your set from??"', 'Ice & Gold. $60 off the set this weekend and they throw in free studs. ' + BF, BF_D)
c('bf-05', 'Black Friday list', 'Mom, Sis, me. $377 minus $100 = $277, and the free studs are mine. ' + BF, BF_D)
c('bf-06', 'You saved $60', 'Gold Link Set $249, Black Friday takes $60 off, studs free, total $189. ' + BF, BF_D)
c('bf-07', 'Does Ice & Gold turn your skin green? No.', '18K gold over stainless steel. Black Friday: ' + BF, BF_D)
c('bf-08', 'Any other day vs this weekend', 'Gold Link Set $249 vs $189. Two sets $278 vs $218. Three gifts $377 vs $277. Studs free at $200 and up. Nov 27 to 30.', BF_D)
c('bf-09', 'Black Friday is live. Our biggest offer ever.', 'Up to $100 off, free studs at $200, four days. Please do not let anyone miss it. ' + BF, BF_D)
c('bf-10', '"The packaging was as impressive as the necklace itself."', 'Zaylee, verified buyer. This weekend: $60 off at $200, plus free studs. ' + BF, BF_D)
c('bf-11', 'Which one are you?', '$104: the Water Drop Set. $188 + free studs: Lariat Heart Set + Gold Link Earrings. $277 + free studs: three gifts. Nov 27 to 30.', BF_D)
c('bf-12', 'Five pieces. $218.', 'Gold Link necklace, bracelet, earrings, the Twisted Herringbone necklace and a pair of studs. $318, minus $100 this weekend. Nov 27 to 30.', BF_D)
c('bf-13', 'The Gold Link Set. $249, this weekend $189.', '18K gold over stainless steel, pave centre link, lobster clasp, 1-year warranty. Free studs on top. ' + BF, BF_D)
c('bf-14', '$248. You pay $188.', 'Lariat Heart Set $169 + Gold Link Earrings $79. Save $60 and the studs are free. Nov 27 to 30.', BF_D)
c('bf-15', 'The set that gets asked about', 'Gold Link Set. Will not turn skin green, still gold after a year. $189 + free studs this weekend. ' + BF, BF_D)
c('bf-16', 'The Water Drop Set. $129, this weekend $104.', 'Spend $100, save $25. Nov 27 to 30, no code.', BF_D)
c('bf-17', 'His is sorted.', "Men's 12mm Diamond Clasp Cuban Set, $249. $189 this weekend, and the free studs are yours. " + BF, BF_D)
c('bf-18', 'Two sets. $218.', 'Spiral Set $149 + Studded Herringbone & Hoop Set $129 = $278. Save $60, studs free. Nov 27 to 30.', BF_D)
c('bf-19', 'Why it stays gold', '18K gold over stainless steel. Steel never turns green, and the gold is bonded to it. $25 off at $100 this weekend. ' + BF, BF_D)
c('bf-20', 'Mom. Sis. Me.', 'Three gifts, $100 off, and the free studs are for you. ' + BF, BF_D)
c('bf-21', 'The Black Friday issue', 'The set everyone asks about. Up to $100 off, four days, free studs inside. ' + BF, BF_D)
c('bf-22', 'You are invited.', 'Every wedding in December. One set. Gold Link Set $189 this weekend + free studs. ' + BF, BF_D)
c('bf-23', '$100 off at $300. Friday.', BF, BF_D)
c('bf-24', 'This year the tree wears gold', 'Studded Herringbone & Hoop Set $129. Spiral Set $149. $60 off at $200, studs free. Nov 27 to 30.', BF_D)
c('bf-25', 'December is weddings, church and parties', 'Pack the gold. Up to $100 off this weekend. ' + BF, BF_D)

# ---- Cyber Monday last call (Nov 30) ----
CM = 'Last day. Spend $100 save $25, $200 save $60 + free studs, $300 save $100 + free studs. Ends 11:59 PM Monday Nov 30, no code.'
CM_D = 'Cyber Monday. Ends tonight. Up to $100 off + free studs.'
c('cm-01', 'Ends tonight.', 'Up to $100 off + free studs until 11:59 PM. Gold Link Set $249, today $189. ' + CM, CM_D)
c('cm-02', '"Did you order yet? It ends tonight"', 'Doing it now, not missing the studs. ' + CM, CM_D)
c('cm-03', 'Last orders. You saved $60.', 'Lariat Heart Set $169 + Gold Link Earrings $79, minus $60, studs free, $188. ' + CM, CM_D)
c('cm-04', 'Same deal. Last day.', 'Gold Link Set $249, $189 today. Free studs. ' + CM, CM_D)
c('cm-05', 'Closing tonight.', 'Up to $100 off. Free studs at $200. Open until midnight. ' + CM, CM_D)

# ---- Gifting (Dec 4 to 18), full price ----
G = 'Order by Dec 18 for Christmas. Gift wrap at checkout. 18K gold over stainless steel, so it stays gold.'
G_D = 'Order by Dec 18 for Christmas. Gift wrap at checkout.'
c('g-01', 'The set for her', '[her set, price]. ' + G, G_D)
c('g-02', 'The set for him', '[him set, price]. ' + G, G_D)
c('g-03', 'The pair', '[pair set, price]. One box, two names. ' + G, G_D)
c('g-04', 'Her letter.', 'Gold Letter Pendant with Cuban Chain, $89. A to Z. ' + G, G_D)
c('g-05', 'Arrives ready to give', 'Boxed, ribboned, tagged. Gift wrap at checkout. Order by Dec 18 for Christmas.', G_D)
c('g-06', 'For the chapter she just closed', 'Compass Pendant $89. Letter Pendant $89. ' + G, G_D)
c('g-07', "He won't buy it himself", '6mm Gold Cuban Link Chain, $89. The length guide is on the page. ' + G, G_D)
c('g-08', 'Order by Dec 18', 'Under the tree by Christmas. After the 18th it is a gift card. Gift wrap at checkout.', G_D)
c('g-09', 'Gifts under $100', 'Twisted Herringbone $69. Gold Link Earrings $79. Pave Letter Pendant $79. Letter Pendant with Cuban chain $89. ' + G, G_D)
c('g-10', 'One order. Everyone covered.', 'Mom: Water Drop Set $129. Sis: Gold Link Earrings $79. Him: 6mm Cuban $89. You: Spiral Set $149. ' + G, G_D)
c('g-11', 'No wrapping needed', 'Gift Wrapping, $19.99. Boxed, ribboned, tagged, arrives ready to hand over. Order by Dec 18 for Christmas.', G_D)
c('g-12', '"this is the hint"', 'Lariat Heart Set, $169. Order by Dec 18 btw. Gift wrap at checkout.', G_D)
c('g-13', '"The packaging is so chic!"', 'Kelly S., verified buyer, on the Compass Pendant, $89. The gift that gets a text back. ' + G, G_D)
c('g-14', 'Delivered. Dec 16.', 'Ordered Dec 12, under the tree Dec 16. ' + G, G_D)
c('g-15', 'No wrapping needed', 'Arrives in its box, ready to give. ' + G, G_D)
c('g-16', "The one thing in the stocking he'll actually wear", '6mm Gold Cuban Link Chain, $89. ' + G, G_D)
c('g-17', 'Christmas dinner. Gold on.', 'Gold Link Set, $249. ' + G, G_D)
c('g-18', 'Her letter, in a snow globe', 'Gold Letter Pendant with Cuban Chain, $89. ' + G, G_D)
c('g-19', 'Day 18. Last day to order.', 'Order by Dec 18 for Christmas. Water Drop Set, $129. Gift wrap at checkout.', G_D)
c('g-20', 'The friend who shows up gets gold', 'Spiral Set, $149. ' + G, G_D)

# ---- Gift cards (Dec 19 to 24), DRAFTS until the site sells gift cards ----
GC_D = 'Ice & Gold gift card. In their inbox in minutes.'
c('gc-01', '"Merry Christmas. Pick your gold"', 'An Ice & Gold gift card, by email in minutes. Missed the cutoff? This still makes it.', GC_D)
c('gc-02', "You've received an Ice & Gold gift card", 'Sent by email, lands in minutes, spends on any piece. Dec 19 to 24.', GC_D)
c('gc-03', 'Let her pick.', '$100 covers the Gold Link Earrings. $150 the Water Drop Set. $250 the Gold Link Set. By email in minutes.', GC_D)
c('gc-04', 'Missed the cutoff? This arrives in minutes.', 'An Ice & Gold gift card, any amount, sent by email. Dec 19 to 24.', GC_D)
c('gc-05', "It's Dec 24. Still time.", 'An Ice & Gold gift card, in her inbox tonight.', GC_D)

# ---- Valentine's (Jan 14 to Feb 7), proposal, full price ----
V = "Order by Feb 9 for Valentine's. Gift wrap at checkout."
V_D = "Valentine's. Order by Feb 9. Gift wrap at checkout."
c('v-01', 'This is the hint.', 'Lariat Heart Set $169. ' + V, V_D)
c('v-02', 'His letter. Her letter.', 'Gold Letter Pendant with Cuban Chain, $89 each. A to Z. ' + V, V_D)
c('v-03', 'The pair.', '[pair set]. One box. ' + V, V_D)
c('v-04', "Buy him the chain he won't buy himself", '12mm Diamond Clasp Cuban $179. ' + V, V_D)
c('v-05', '"just leaving this here"', 'I Heart You Tennis Necklace, $99. Order by Feb 9. No pressure.', V_D)
c('v-06', 'Order by Feb 9', 'Gold Mini Heart Necklace $59. Here before the 14th. Gift wrap at checkout.', V_D)
c('v-07', '"So unique and feels very meaningful to me at this time in my life."', 'Kelly S., verified buyer, Compass Pendant $89. For the one starting a new chapter. ' + V, V_D)
c('v-08', 'He got it right.', 'Lariat Heart Set $169. ' + V, V_D)
c('v-09', 'Matching for the girls', 'I Heart You Bracelet $69 each. ' + V, V_D)
c('v-10', 'Her initial, in writing', 'Gold Letter Pendant $89. ' + V, V_D)


# ---- Cole's rule 2026-10-28: headline <= 32 chars and IS the deal; primary line 1 = deal + dates ----
DEAL = {
 'eb': (['Free studs on orders over $125', 'Early Black Friday: free studs', 'Free $39 studs, orders over $125', 'Early Black Friday is on'],
        'Early Black Friday: free 6mm gold studs ($39) on any order over $125, Nov 2 to 25.'),
 'bf': (['Black Friday: up to $100 off', 'Spend $300, save $100 + studs', 'Spend $200, save $60 + studs', 'Up to $100 off + free studs'],
        'Black Friday: spend $100 save $25, $200 save $60 + free studs, $300 save $100 + free studs. Nov 27 to 30.'),
 'cm': (['Cyber Monday: up to $100 off', 'Last day: up to $100 off', 'Ends 11:59 PM: up to $100 off'],
        'Cyber Monday, last day: spend $100 save $25, $200 save $60 + free studs, $300 save $100 + free studs. Ends 11:59 PM Nov 30.'),
 'gifting': (['Order by Dec 18 for Christmas', 'Christmas gifts, order by Dec 18', 'Under the tree by Dec 24'],
        'Christmas gifts: order by Dec 18 and it is under the tree by Dec 24. Gift wrap $19.99 at checkout.'),
 'gc': (['Gift card by email in minutes', 'Missed the cutoff? Gift card.', 'A gift card in her inbox tonight'],
        'Missed the Dec 18 cutoff? An Ice & Gold gift card lands by email in minutes, Dec 19 to 24.'),
 'vday': (["Order by Feb 9 for Valentine's", "Valentine's: order by Feb 9", 'Gift wrapped, there by Feb 14'],
        "Valentine's: order by Feb 9 and it is there, gift wrapped, before the 14th."),
}
def apply_rule(key, ids):
    heads, line1 = DEAL[key]
    for n, i in enumerate(ids):
        r = C[i]; h = heads[n % len(heads)]; assert len(h) <= 32, h
        old = r['primary']
        r['headline'] = h
        r['primary'] = line1 + ('\n' + old if not old.startswith(line1) else '')


def main():
    for p in PHASES:
        ids = [l[0] for l in p['lines']]
        if p['key'] == 'eb': ids = [f'eb-{i:02d}' for i in range(1, 10)] + ids
        apply_rule(p['key'], ids)
        rows = {i: C[i] for i in ids}
        for r in rows.values():
            assert '—' not in json.dumps(r, ensure_ascii=False)
        path = os.path.join(OUT, f'copy_{p["key"]}.json')
        json.dump(rows, open(path, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
        print(path, len(rows))


if __name__ == '__main__':
    main()
