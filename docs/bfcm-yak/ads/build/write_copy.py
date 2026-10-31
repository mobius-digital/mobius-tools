"""copy.json beside each phase's PNGs. Rule (Oct 29): headline <= 32 chars and IS the deal; primary line 1 = deal + dates,
then one line in Yak's voice. Oct 31 sport balance: Yak is a sports apparel brand; HOCKEY lists the ads where hockey IS the idea
(about a third), every other ad reads for any athlete or sports family. Status marks what this pass changed."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, "..", "out")
EB1 = "Early Black Friday: free $30 Player Beanie with any $79 hoodie, Nov 5 to 25."
BF1 = "Black Friday: any 2 hoodies or joggers $129, any 3 for $179, Nov 27 to 30."
CO1 = "Black Friday Locker Room Clean-Out: outlet pieces up to 80% off, Nov 27 to 30."
XM1 = "Order by Dec 17 for Christmas: Yak hoodies $79, joggers $99, standard shipping."
TZ1 = "Join the list for the first look at the 2027 lids on Jan 5, before the stores."

# id: (lane, format, headline, voice line, description, status)   status: "" kept as is / "changed" / "new"
EB = {
 "E01": ("AI scene", "Rink at 6am", "Free $30 beanie with any hoodie", "6am ice. The barn's colder than the ice and the coffee's from a machine.", "Early Black Friday", ""),
 "E02": ("AI scene", "Pond at golden hour", "Any hoodie $79 + a free beanie", "First weekend the pond holds is the best weekend of the year.", "Nov 5 to 25", ""),
 "E04": ("AI scene", "Frost type, the stands", "Free $30 beanie with any hoodie", "Whoever built the stands at your rink never sat in them.", "Early Black Friday", ""),
 "E05": ("AI scene", "Kids outside, game night", "Free beanie, kid sizes too", "Youth hoodies are the same $79 as adult, so the whole team gets one.", "Youth or adult, Nov 5 to 25", "changed"),
 "E06": ("Personality", "FREE in hockey tape", "Free $30 beanie. Any hoodie.", "That's the deal. No code, it just shows up in the box.", "Early Black Friday", ""),
 "E07": ("Personality", "Scoreboard", "Hoodie 79. Beanie 0.", "Final score. The beanie costs you nothing.", "Early Black Friday", ""),
 "E08": ("Personality", "Team fines list", "Free beanie with any hoodie", "Team fines this month: hoodie without a beanie, waiting till Black Friday.", "Ref: the yak", "changed"),
 "E11": ("Clean deal", "Product pair on warm grey", "Any hoodie. Free $30 beanie.", "Playmaker or Breakaway. Practice, the gym, the couch.", "Early Black Friday", "changed"),
 "E12": ("Clean deal", "The color rack", "13 colors. 1 free $30 beanie.", "Pick your team color. The beanie rides along.", "Nov 5 to 25", "changed"),
 "E13": ("Clean deal", "Beanie on maroon", "$30 beanie. On us.", "Double-layer rib knit, made in Minnesota. Cold bleachers, early practices.", "Early Black Friday", "changed"),
 "E15": ("Clean deal", "Swing tag", "$109 of gear for $79", "Hoodie plus the $30 Player Beanie, one price. Gym bag to game day.", "Early Black Friday", "changed"),
 "E16": ("Personality", "FREE knitted from the beanie's rib", "Free $30 beanie. Any hoodie.", "3x1 rib, double layer, made in Minnesota. Free with any hoodie.", "Early Black Friday", ""),
 "E17": ("Clean deal", "$109 taped over, $79 in marker", "$109 of gear. You pay $79.", "Hoodie $79 plus the $30 Player Beanie. Tape says what it says.", "Early Black Friday", ""),
 "E18": ("Personality", "FREE BEANIE carved in ice", "Free beanie with any hoodie", "Carved it in the ice so nobody misses it.", "Nov 5 to 25", ""),
 "E19": ("Personality", "Tackle-twill jersey lettering", "Free beanie with any $79 hoodie", "Stitched it like a jersey number. Any sport, any number.", "Early Black Friday", "changed"),
 "E20": ("Personality", "The early yak", "The early yak gets the beanie", "Order before Black Friday and the lid's on us.", "Free with any hoodie", ""),
 "E21": ("Clean deal", "Last call", "Free beanie ends Nov 25", "Last call. After Wednesday night it's just a hoodie.", "Early Black Friday", ""),
 "E22": ("Personality", "Order confirmation email", "Player Beanie $30. Yours: FREE.", "This is what your order email looks like this month.", "Early Black Friday", ""),
 "E23": ("Personality", "Lock screen notification", "Free $30 beanie with any hoodie", "Even Mom knows about it.", "Early Black Friday", ""),
 "E24": ("AI scene", "Night rink, fire pit", "Free $30 beanie with any hoodie", "Neighborhood rink, string lights, somebody's dad running the fire.", "Early Black Friday", ""),
 "E25": ("AI scene", "Arena lot at dawn", "Free beanie with any $79 hoodie", "Truck's warm, bags are in the bed, ice is at 6.", "Early Black Friday", ""),
 "E26": ("Personality", "Protect the flow", "Free $30 beanie. Save the flow.", "Yaks have terrible teeth and amazing flow. Cover it.", "Early Black Friday", ""),
}
BF = {
 "B01": ("AI scene", "Kids in the arena lobby", "Any 2 hoodies $129", "One for each kid. Youth and adult are the same price.", "Black Friday", ""),
 "B02": ("AI scene", "Tournament hotel hallway", "The Pair: any 2 for $129", "Tournament weekend, any sport, one hoodie each.", "Black Friday", "changed"),
 "B03": ("AI scene", "Main Street, Black Friday night", "2 for $129. 3 for $179.", "Mix colors, sizes, youth and adult. Whatever they play.", "Nov 27 to 30", "changed"),
 "B04": ("AI scene", "Frozen lake", "Hat Trick: any 3 for $179", "Three pieces, one price, any mix.", "Black Friday", ""),
 "B05": ("AI scene", "Garage at 5am", "Any 3 for $179", "Both kids and whoever drives to practice.", "Black Friday", "changed"),
 "B06": ("AI scene", "Outdoor rink, snowstorm", "2 for $129. 3 for $179.", "Built for nights like this one.", "Nov 27 to 30", ""),
 "B08": ("Personality", "Penalty clock", "Any 2 for $129. Don't pay full.", "Two minutes for paying full price. Don't take the penalty.", "Black Friday", ""),
 "B09": ("Personality", "TV score bug", "Hat Trick: any 3 for $179", "The Herd 3, Full Price 0.", "Black Friday", ""),
 "B10": ("Personality", "Shopify cart", "$237 of hoodies for $179", "Three hoodies, they don't have to match.", "Black Friday", ""),
 "B12": ("Personality", "Coach's whiteboard", "Clean-out: up to 80% off", "Hoodies $14, joggers $10, snapbacks $6, tees $5, trunks $20. When it's gone it's gone.", "Outlet only", ""),
 "B13": ("Personality", "Email from Rob", "2 hoodies for $129. Rob saw.", "Rob saw the Black Friday page. He's leaving it.", "Black Friday", ""),
 "B14": ("Personality", "Garage-sale stickers", "Clean-out prices from $5", "Old designs, real prices, outlet only.", "Locker Room Clean-Out", ""),
 "B15": ("Clean deal", "BLACK FRIDAY over two hoodies", "2 for $129. 3 for $179.", "Any hoodies or joggers, mix anything. Field, gym, rink, couch.", "Black Friday", "changed"),
 "B16": ("Clean deal", "Price ladder", "1 for $79. 2 for $129. 3 $179.", "The more you grab the better it gets.", "Black Friday", ""),
 "B17": ("Clean deal", "Hoodie + jogger math", "Hoodie + jogger: $129", "Breakaway hoodie $79 + jogger $99 is $178. Not this weekend.", "Black Friday", ""),
 "B18": ("Clean deal", "Clean-out grid", "Locker Room Clean-Out: 80% off", "Five outlet pieces, real prices, while they last.", "Outlet only", ""),
 "B19": ("Clean deal", "The rack, three circled", "Pick any 3. $179.", "13 colors, youth and adult. Match the team colors.", "Black Friday", "changed"),
 "B20": ("Clean deal", "Last call", "Ends Monday: 2 for $129", "Last call till midnight Nov 30. Free shipping on everything Monday.", "Ends Monday night", ""),
 "B21": ("Personality", "$129 built from hockey tape", "Any 2 hoodies or joggers: $129", "Taped it up like a stick knob.", "Black Friday", ""),
 "B22": ("Personality", "$129 cut from real Playmaker fleece", "2 for $129. Feel that?", "Those numbers are the actual Playmaker fleece.", "Black Friday", ""),
 "B23": ("Personality", "BLACK FRIDAY carved in ice", "2 for $129. 3 for $179.", "Carved it in the ice so nobody misses it.", "Nov 27 to 30", ""),
 "B24": ("Personality", "Thermal receipt", "3 for $179. You save $78.", "Two hoodies and a Breakaway jogger, $257 any other week.", "Black Friday", ""),
}
XM = {
 "X01": ("AI scene", "Christmas morning", "Order by Dec 17 for Christmas", "Standard shipping gets it under the tree.", "Hoodies $79", ""),
 "X02": ("AI scene", "Christmas Eve cabin", "Playmaker $79. Order by Dec 17.", "The gift they actually wear. Practice, school, bed.", "Order by Dec 17", "changed"),
 "X03": ("AI scene", "Main Street in December", "Order by Dec 17 for Christmas", "Standard shipping still makes it.", "Hoodies $79", ""),
 "X04": ("AI scene", "Kids in the snow", "New size by Christmas: Dec 17", "They grew again. Youth hoodies $79, for whatever they play.", "Order by Dec 17", "changed"),
 "X05": ("Personality", "Kid's Christmas list", "His list is all Yak. Dec 17.", "Number 1 the navy hoodie, number 2 the red one.", "Order by Dec 17", "changed"),
 "X07": ("Personality", "Gift tag on wrapping paper", "Order by Dec 17. Love, Santa.", "To the kid who lives at the rink. From Santa (it's Mom).", "Order by Dec 17", ""),
 "X08": ("Clean deal", "Gift guide", "The Yak gift guide. By Dec 17.", "The player, the sideline dad, the kid, the weekend warrior.", "Order by Dec 17", "changed"),
 "X09": ("Clean deal", "Last day: DEC 17", "Last day for Christmas: Dec 17", "After that it's a New Year's present.", "Christmas cutoff", ""),
 "X10": ("Clean deal", "The hockey gift, $79", "The hockey gift: $79", "The Playmaker hoodie, 13 colors.", "Order by Dec 17", ""),
}
TZ = {
 "T01": ("Clean deal", "2027 over a blurred lid", "See the 2027 lids first", "The list sees them Jan 5. Stores get them in the spring.", "Join the list", ""),
 "T02": ("Clean deal", "The herd gets it first", "The herd sees 2027 first", "Everyone else waits for the stores.", "Join the list", ""),
 "T03": ("Personality", "Text from Rob", "2027 lids: list gets Jan 5", "The samples just landed.", "Join the list", ""),
 "T04": ("Personality", "Story poll", "Pick the next Yak lid", "Two 2027 lids, one spot. The list votes.", "Join the list", ""),
 "T05": ("AI scene", "Locker stall tape", "2027 lids: list only, Jan 5", "New lids before the stores get them.", "Join the list", ""),
}
HOCKEY = {"E01", "E02", "E04", "E06", "E07", "E18", "E24", "E25", "E26", "B01", "B04", "B06", "B08", "B09", "B21", "B23", "X07", "X10"}
FIRST = {"eb": EB1, "bf": BF1, "xm": XM1, "tz": TZ1}
for phase, key, rows in (("early-bird", "eb", EB), ("black-friday", "bf", BF), ("christmas", "xm", XM)):
    have = {f[:-4] for f in os.listdir(os.path.join(OUT, phase)) if f.endswith(".png")}
    assert have == set(rows), (phase, sorted(have ^ set(rows)))
    data = {}
    for k, (lane, fmt, head, voice, desc, st) in sorted(rows.items()):
        assert len(head) <= 32, (k, head, len(head))
        first = CO1 if k in ("B12", "B14", "B18") else FIRST[key]
        data[k] = {"lane": lane, "format": fmt, "headline": head, "primary": first + " " + voice, "description": desc, "status": st, "sport": "hockey" if k in HOCKEY else "any"}
        for t in data[k].values(): assert "—" not in t and "–" not in t, t
    json.dump(data, open(os.path.join(OUT, phase, "copy.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    print(phase, len(data), "hockey", sum(1 for r in data.values() if r["sport"] == "hockey"), "new", sum(1 for r in data.values() if r["status"] == "new"), "changed", sum(1 for r in data.values() if r["status"] == "changed"))
