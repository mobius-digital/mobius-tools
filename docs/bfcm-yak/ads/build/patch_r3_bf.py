"""Round 3 re-audit patch: BLACK FRIDAY said big on every Black Friday ad that had it as a small label."""
import os
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "build_bf2.py"); s = open(p, encoding="utf-8").read()
R = [
 ('''    a.text((64, 140), BF, F("mono1", 30), (255, 214, 150))
    t = solid_text("THE PAIR.", F("anton", 230), (255, 238, 210)); behind(a, t, (40, 170), plate, mask)''',
  '''    a.text((64, 130), BF, F("anton", 110), (255, 214, 150))
    t = solid_text("THE PAIR.", F("anton", 200), (255, 238, 210)); behind(a, t, (40, 250), plate, mask)'''),
 ('''    a.text((W - 64, 150), BF, F("mono1", 28), (22, 40, 70), anchor="ra")
    gradient(a.im, 1000, H, color=(14, 20, 32), a0=0, a1=220)
    a.text((64, 1060), "ANY 3 FOR $179.", F("barlow", 108), WHITE)
    a.text((64, 1170), "Hoodies or joggers, mix colors and sizes. " + DATES + ".", F("barlow-sb", 30), (210, 220, 235))''',
  '''    gradient(a.im, 840, H, color=(14, 20, 32), a0=0, a1=235)
    a.text((64, 900), BF, F("anton", 110), WHITE)
    a.text((64, 1040), "ANY 3 FOR $179.", F("barlow", 100), (200, 220, 245))
    a.text((64, 1150), "Hoodies or joggers, mix colors and sizes. " + DATES + ".", F("barlow-sb", 30), (210, 220, 235))'''),
 ('''    a.text((W - 64, 150), "ANY 2 FOR $129", F("anton", 70), WHITE, anchor="ra")''',
  '''    gradient(a.im, 0, 420, color=(6, 8, 12), a0=170, a1=0)
    a.text((64, 130), BF, F("anton", 110), WHITE)
    a.text((64, 260), "ANY 2 FOR $129", F("anton", 64), (255, 205, 80))'''),
 ('''    a.text((64, 140), "Your cart", sf("Bold", 58), INK); a.text((64, 212), "3 items", sf("Regular", 30), (130, 130, 135))''',
  '''    a.text((64, 128), BF, F("anton", 84), YRED); a.text((64, 228), "Your cart  /  3 items", sf("Semibold", 30), (100, 100, 105))'''),
 ('''    a.text((64, 150), "Who approved 2 hoodies for $129??", sf("Semibold", 46), INK)
    a.chip((64, 220), "Inbox", sf("Regular", 24), (60, 60, 64), (234, 234, 236), pad=(14, 6), r=6)''',
  '''    a.text((64, 128), BF, F("anton", 84), YRED)
    a.text((64, 228), "Who approved 2 hoodies for $129??", sf("Semibold", 40), INK)'''),
 ('''    a.text((64, 140), BF, F("mono1", 30), YRED)
    rows = [''', '''    a.text((64, 115), BF, F("anton", 100), YRED)
    rows = ['''),
 ('''    a.text((64, 140), BF, F("mono1", 28), YRED)
    a.text((64, 190), "HOODIE", F("anton", 140), INK); a.text((64, 340), "+ JOGGER", F("anton", 140), INK)
    a.text((64, 520), "$129.", F("anton", 220), YRED)
    a.text((64, 780), "Breakaway hoodie $79", F("barlow-sb", 34), (80, 80, 80)); a.text((64, 826), "Breakaway jogger $99", F("barlow-sb", 34), (80, 80, 80))
    bb = a.text((64, 880), "$178"''', '''    a.text((64, 125), "BLACK", F("anton", 110), YRED); a.text((64, 245), "FRIDAY", F("anton", 110), YRED)
    a.text((64, 390), "HOODIE", F("anton", 120), INK); a.text((64, 520), "+ JOGGER", F("anton", 120), INK)
    a.text((64, 670), "$129.", F("anton", 200), YRED)
    a.text((64, 910), "Breakaway hoodie $79", F("barlow-sb", 34), (80, 80, 80)); a.text((64, 956), "Breakaway jogger $99", F("barlow-sb", 34), (80, 80, 80))
    bb = a.text((64, 1010), "$178"'''),
 ('''    a.text((64, 1190), BF + " weekend. Outlet pieces only.", F("barlow-sb", 26), (110, 110, 110))''',
  '''    a.text((W - 64, 1130), BF + " WEEKEND", F("anton", 64), INK, anchor="ra")'''),
 ('''    a.text((64, 140), BF, F("mono1", 30), (255, 205, 80))
    a.text((64, 190), "PICK ANY 3.", F("anton", 170), WHITE); a.text((64, 380), "$179.", F("anton", 170), (255, 205, 80))''',
  '''    a.text((64, 125), BF, F("anton", 110), (255, 205, 80))
    a.text((64, 255), "PICK ANY 3.", F("anton", 150), WHITE); a.text((64, 420), "$179.", F("anton", 150), (255, 205, 80))'''),
]
for old, new in R:
    assert old in s, old[:90]
    s = s.replace(old, new)
open(p, "w", encoding="utf-8").write(s); print("patched", len(R))
