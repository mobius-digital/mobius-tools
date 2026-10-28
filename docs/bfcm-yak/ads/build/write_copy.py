"""copy.json beside each phase's PNGs: headline, primary, description, format, lane. Yak voice: a hockey guy talking."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, "..", "out")

EB = {  # Early Black Friday, Nov 5 to 25. Any hoodie $79, free $30 Player Beanie.
 "E01": ("AI scene", "Rink at 6am", "Free $30 beanie with any hoodie", "6am ice time. The barn is colder than the ice and the coffee's from a machine. Grab any Playmaker or Breakaway hoodie before Black Friday and the Player Beanie's on us.", "Early Black Friday, Nov 5 to 25"),
 "E02": ("AI scene", "Pond at golden hour", "Pond's open. Beanie's free.", "First weekend the pond holds is the best weekend of the year. Any Yak hoodie, $79, and we throw in the $30 Player Beanie. Get it before Black Friday.", "Early Black Friday, Nov 5 to 25"),
 "E03": ("AI scene", "Locker stall tape", "Free beanie with any hoodie", "Every stall gets a strip of tape with a name on it. This one says free beanie. Any hoodie, $79, Player Beanie rides along. Ends Nov 25.", "Hoodies $79. Beanie free."),
 "E04": ("AI scene", "Frost type, the stands", "Colder in the stands", "Whoever built the stands at your rink never sat in them. Hoodie $79, and the double-knit Player Beanie comes free through Nov 25.", "Early Black Friday deal"),
 "E05": ("AI scene", "Kids outside the arena", "Youth is $79 too", "Youth hoodies cost the same as adult, so the free beanie works for the whole bench. Any Playmaker or Breakaway, Nov 5 to 25.", "Free beanie, kid sizes too"),
 "E06": ("Personality", "FREE spelled in hockey tape", "Free beanie. Any hoodie.", "That's the deal. Buy any Yak hoodie before Black Friday and the $30 Player Beanie is free. No code, it just shows up in the box.", "Early Black Friday, Nov 5 to 25"),
 "E07": ("Personality", "Scoreboard", "Hoodie 79. Beanie 0.", "Final score. Any hoodie is $79 and the Player Beanie costs you nothing through Nov 25.", "Early Black Friday"),
 "E08": ("Personality", "Official game sheet", "Paying for your own lid: 5 minutes", "Penalties on the sheet this month: hoodie without a beanie, waiting till Black Friday. Any hoodie, $79, free Player Beanie through Nov 25.", "Ref: the yak"),
 "E09": ("Personality", "Group chat: Safety Meeting", "Yak's doing free lids", "The boys found out. Any hoodie, $79, and the $30 Player Beanie is free till Nov 25. Don't tell Steph.", "Early Black Friday"),
 "E10": ("Personality", "Terrible teeth, amazing flow", "Terrible teeth. Amazing flow.", "Yaks are tough, relentless and never cold. Neither are you in a Yak hoodie and a free Player Beanie. Any hoodie, $79, through Nov 25.", "Can't stop the yak"),
 "E11": ("Clean deal", "Product pair on warm grey", "Any hoodie. Free beanie.", "Playmaker or Breakaway, $79. The Player Beanie, $30, free with it until Nov 25.", "Early Black Friday"),
 "E12": ("Clean deal", "The color rack", "13 colors. 1 free beanie.", "Pick your color from 13 Playmakers. The Player Beanie comes free with any hoodie through Nov 25.", "Hoodies $79"),
 "E13": ("Clean deal", "Beanie on maroon", "$30 beanie. On us.", "Double-layer rib knit, grey or white, made in Minnesota. Free with any $79 hoodie through Nov 25.", "Early Black Friday"),
 "E14": ("Clean deal", "Playmaker vs Breakaway", "Pick one. Beanie either way.", "Playmaker: 3-piece hood, zip phone pocket, 13 colors. Breakaway: soft face fleece, UPF 50. Both $79, both come with a free Player Beanie through Nov 25.", "Early Black Friday"),
 "E15": ("Clean deal", "Swing tag", "$79 + a free $30 beanie", "That's $109 of gear for $79. Any hoodie, Nov 5 to 25.", "Early Black Friday"),
}
BF = {  # Black Friday, Nov 27 to 30. Any 2 for $129, any 3 for $179, clean-out up to 80% off outlet.
 "B01": ("AI scene", "Kids in the arena lobby", "One for each kid. 2 for $129.", "Youth and adult are the same price, so the Pair covers both kids. Any 2 hoodies or joggers, $129, Black Friday weekend.", "Black Friday, Nov 27 to 30"),
 "B02": ("AI scene", "Tournament hotel hallway", "The Pair: 2 for $129", "Saturday and Sunday at the barn, one hoodie each. Any 2 hoodies or joggers, $129, youth or adult.", "Black Friday weekend"),
 "B03": ("AI scene", "Main Street, Black Friday night", "2 for $129. 3 for $179.", "Black Friday at Yak. Any 2 hoodies or joggers for $129, any 3 for $179. Mix colors, sizes, youth and adult.", "Nov 27 to 30"),
 "B04": ("AI scene", "Frozen lake, pond tournament", "Hat Trick: any 3 for $179", "Three pieces, one price. Hoodies, joggers, any mix. $179 this weekend only.", "Black Friday, Nov 27 to 30"),
 "B05": ("AI scene", "Garage at 5am", "Any 3 for $179", "Both kids and whoever drives. Three hoodies or joggers for $179 this weekend.", "Black Friday weekend"),
 "B06": ("AI scene", "Outdoor rink, snowstorm", "Black Friday: 2 for $129", "Any 2 hoodies or joggers $129, any 3 $179. Built for nights like this one.", "Nov 27 to 30"),
 "B07": ("AI scene", "Early Bird pond, Black Friday stamp", "Pond's open. 2 for $129.", "The Early Black Friday pond ad with the weekend price on it. Any 2 for $129, any 3 for $179.", "Black Friday weekend"),
 "B08": ("Personality", "Penalty clock", "2 minutes for paying full price", "Don't take the penalty. Any 2 hoodies or joggers $129, any 3 $179, youth or adult.", "Black Friday, Nov 27 to 30"),
 "B09": ("Personality", "TV score bug", "The Herd 3, Full Price 0", "Hat Trick: any 3 hoodies or joggers for $179. Or take the Pair, 2 for $129.", "Black Friday weekend"),
 "B10": ("Personality", "Shopify cart", "$237 of hoodies for $179", "Three $79 hoodies come to $237. This weekend they're $179, and they don't have to match.", "Hat Trick pricing"),
 "B11": ("Personality", "Kid's text", "The navy AND the red", "When they want two colors, the answer just got easier. Any 2 for $129, any 3 for $179.", "Black Friday weekend"),
 "B12": ("Personality", "Coach's whiteboard", "Locker Room Clean-Out: up to 80% off", "Outlet hoodies $14, fleece joggers $10, snapbacks $6, tees $5, swim trunks $20. When it's gone it's gone.", "Black Friday weekend, outlet only"),
 "B13": ("Personality", "Email from Rob", "Who approved 2 hoodies for $129??", "Rob saw the Black Friday page. He's leaving it. Any 2 hoodies or joggers $129, any 3 $179.", "Nov 27 to 30"),
 "B14": ("Personality", "Garage-sale stickers", "Clean-out prices from $5", "Old designs, real prices: $14 hoodies, $10 joggers, $6 snapbacks, $5 tees, $20 swim trunks. Up to 80% off, outlet pieces only.", "Locker Room Clean-Out"),
 "B15": ("Clean deal", "BLACK FRIDAY over two hoodies", "2 for $129. 3 for $179.", "Black Friday at Yak. Any hoodies or joggers, youth or adult, mix anything.", "Nov 27 to 30"),
 "B16": ("Clean deal", "Price ladder", "1 for $79. 2 for $129. 3 for $179.", "The more you grab the better it gets. Hoodies or joggers, mix any.", "Black Friday weekend"),
 "B17": ("Clean deal", "Hoodie + jogger math", "The full Breakaway fit, $129", "Breakaway hoodie $79 plus Breakaway jogger $99 is $178. This weekend the pair is $129.", "Black Friday weekend"),
 "B18": ("Clean deal", "Clean-out grid", "Locker Room Clean-Out", "Five outlet pieces, up to 80% off. Hoodies $14, joggers $10, snapbacks $6, tees $5, swim trunks $20.", "Outlet only, while it lasts"),
 "B19": ("Clean deal", "The rack, three circled", "Pick any 3. $179.", "13 colors, youth and adult, hoodies or joggers. Three for $179 this weekend.", "Black Friday, Nov 27 to 30"),
 "B20": ("Clean deal", "Last call", "Black Friday ends Monday", "Last call: 2 for $129, 3 for $179 until midnight Nov 30. Free shipping on everything Monday.", "Ends Monday night"),
}
XM = {  # Order by Christmas, Dec 7 to 16, full price, order by Dec 17.
 "X01": ("AI scene", "Christmas morning", "Under the tree. Order by Dec 17.", "Order any Yak hoodie by Dec 17 and standard shipping gets it there for Christmas morning. $79, youth and adult.", "Order by Dec 17"),
 "X02": ("AI scene", "Christmas Eve cabin", "The gift he actually wears", "To the rink, to school, to bed. The Playmaker, $79. Order by Dec 17 and it ships in time for the 25th.", "Order by Dec 17"),
 "X03": ("AI scene", "Main Street in December", "Order by Dec 17", "Standard shipping still makes it under the tree if you order by Dec 17. Hoodies $79, joggers $99.", "Christmas cutoff"),
 "X04": ("AI scene", "Kids in the snow", "They grew again", "New size by Christmas. Youth hoodies $79. Order by Dec 17 for standard shipping.", "Order by Dec 17"),
 "X05": ("Personality", "Kid's Christmas list", "His whole list is Yak", "Number 1, the navy hoodie. Number 2, the red one. Order by Dec 17 and they're under the tree.", "Hoodies $79, joggers $99"),
 "X06": ("Personality", "Dad's text", "He's said it 40 times", "The navy Yak hoodie, youth L. Order by Dec 17 and it ships standard in time for Christmas.", "Order by Dec 17"),
 "X07": ("Personality", "Gift tag on wrapping paper", "From: Santa (it's Mom)", "To the kid who lives at the rink. Yak hoodies $79, order by Dec 17 for Christmas.", "Order by Dec 17"),
 "X08": ("Clean deal", "Gift guide", "The Yak gift guide", "The player, the rink dad, the kid, the beer leaguer. One piece each. Order by Dec 17.", "Order by Dec 17"),
 "X09": ("Clean deal", "Last day: DEC 17", "Last day to order: Dec 17", "Dec 17 is the last day for standard shipping before Christmas. Hoodies $79, joggers $99.", "Christmas cutoff"),
 "X10": ("Clean deal", "The hockey gift, $79", "The hockey gift. $79.", "The Playmaker hoodie. Order by Dec 17 for Christmas.", "Order by Dec 17"),
}
TZ = {  # 2027 lids tease, Dec 29 to Jan 5. List signup, nothing sold.
 "T01": ("Clean deal", "2027 over a blurred lid", "See the 2027 lids first", "New lids for 2027. The list sees them Jan 5, before any store does.", "Join the list"),
 "T02": ("Clean deal", "The herd gets it first", "The herd gets it first", "New 2027 lids go to the list on Jan 5. Everyone else waits for the stores.", "Join the list"),
 "T03": ("Personality", "Text from Rob", "The 2027 samples just landed", "List gets them Jan 5. Stores get them in the spring.", "Join the list"),
 "T04": ("Personality", "Story poll", "Pick the next lid", "Two 2027 lids, one spot. The list votes. Join it for the first look Jan 5.", "Join the list"),
 "T05": ("AI scene", "Locker stall tape", "2027 lids: list only", "The list sees the new lids Jan 5, before the stores. Join the herd.", "First look Jan 5"),
}
for phase, rows in (("early-bird", EB), ("black-friday", BF), ("christmas", XM), ("tease-2027", TZ)):
    have = {f[:-4] for f in os.listdir(os.path.join(OUT, phase)) if f.endswith(".png")}
    assert have == set(rows), (phase, have ^ set(rows))
    data = {k: {"lane": v[0], "format": v[1], "headline": v[2], "primary": v[3], "description": v[4]} for k, v in sorted(rows.items())}
    for r in data.values():
        for t in r.values(): assert "—" not in t and "–" not in t, t
    json.dump(data, open(os.path.join(OUT, phase, "copy.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False); print(phase, len(data))
