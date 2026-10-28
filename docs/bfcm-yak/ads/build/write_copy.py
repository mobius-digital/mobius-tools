"""Writes copy.json (headline, primary, description per ad id) beside each phase's PNGs."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "out")
YAK = r"C:\Users\wetzl\Mobius Digital\Yak Sports\BFCM Creative"

def from_json(path, ids):
    rows = json.load(open(path, encoding="utf-8"))
    return {r["id"]: {"headline": r["headline"], "primary": r["primary"], "description": r["description"], "format": r["format"]}
            for r in rows if r["id"] in ids}

def ids_in(phase):
    return {f[:-4] for f in os.listdir(os.path.join(OUT, phase)) if f.endswith(".png")}

eb = from_json(os.path.join(YAK, "01 Early Bird", "_build", "ads.json"), ids_in("early-bird"))
bf = from_json(os.path.join(YAK, "02 Black Friday", "_build", "ads.json"), ids_in("black-friday"))

xmas = {
 "X01": ("Under the tree by Christmas", "Order any Playmaker or Breakaway hoodie by Dec 17 and it ships standard in time for the 25th. $79, youth and adult.", "Order by Dec 17", "Gift tag on photo"),
 "X02": ("Ships in time for Christmas", "Order by Dec 17 and the box is under the tree by Christmas. Hoodies $79, Breakaway joggers $99.", "Standard shipping", "Shipping label"),
 "X03": ("The Yak gift guide", "One for the player, one for the rink dad, one for the kid, one for the beer leaguer. Order by Dec 17 and every one of them is wrapped by Christmas.", "Order by Dec 17", "Gift guide grid"),
 "X04": ("One order, everyone's covered", "Hoodies for the whole house, youth and adult the same $79. Order by Dec 17 for Christmas.", "Playmaker or Breakaway", "Couple hero"),
 "X05": ("Still time. Barely.", "Dec 17 is the last day to order and still have it under the tree. Hoodies $79, youth and adult.", "Order by Dec 17", "Sticker on photo"),
 "X06": ("Your Yak order is on its way", "Order by Dec 17 and the hoodie lands before the 25th. Hide it somewhere good.", "Standard shipping", "Gmail shipping email"),
 "X07": ("He already knows what he wants", "The hockey kid's list is short: the Yak hoodie, his color, his size. Order by Dec 17 and it's there for Christmas.", "Youth and adult $79", "Text thread"),
 "X08": ("The bag he'll carry all season", "The YAKSAK, with a patch for his number. Order by Dec 17 and it's under the tree.", "Order by Dec 17", "Bag hero"),
 "X09": ("Pick a color. We'll do the rest.", "13 Playmaker colors, $79. Order by Dec 17 and it ships standard in time for Christmas.", "Order by Dec 17", "Color rack hero"),
 "X10": ("Last day to order for Christmas", "Dec 17 is the cutoff for standard shipping before Christmas. Hoodies $79, joggers $99, youth and adult.", "Dec 17", "Last call banner"),
}
tease = {
 "T01": ("See the 2027 lids first", "New lids for 2027. The list sees them Jan 5, before any store does. Join it and get the first look.", "First look Jan 5", "Blurred lid hero"),
 "T02": ("The herd gets it first", "New lids are coming for 2027. The herd sees them Jan 5. Everyone else waits for the stores.", "Join the list", "Big type over rack"),
 "T03": ("The 2027 samples just landed", "The 2027 lids are off the sample table. The list gets the first look Jan 5, stores get them in spring.", "Join the list", "Text thread from Rob"),
 "T04": ("Pick the next lid", "Two 2027 lids, one spot. The list votes Jan 5. Join it and pick the one that ships.", "Join the list", "Story poll"),
 "T05": ("Headed to stores this spring", "Thousands of 2027 lids are headed to stores this spring. The list sees them Jan 5. Join it for the first look.", "First look Jan 5", "Blurred hero, big type"),
}
def pack(d):
    return {k: {"headline": h, "primary": p, "description": s, "format": f} for k, (h, p, s, f) in d.items()}

for phase, rows in [("early-bird", eb), ("black-friday", bf), ("christmas", pack(xmas)), ("tease-2027", pack(tease))]:
    missing = ids_in(phase) - set(rows)
    assert not missing, (phase, missing)
    for r in rows.values():
        for v in r.values():
            assert "\u2014" not in v and "\u2013" not in v, (phase, v)
    json.dump(dict(sorted(rows.items())), open(os.path.join(OUT, phase, "copy.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    print(phase, len(rows))
