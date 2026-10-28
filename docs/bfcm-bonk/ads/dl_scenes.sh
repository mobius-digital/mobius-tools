#!/bin/sh
# usage: sh dl_scenes.sh list.txt   (lines: id scene_id final_id). Downloads full + ext with retries, records results.json.
B=https://mobius-profit.mobius-digital.workers.dev/api/studio/img
while read id s f; do
  f=$(echo "$f" | tr -d '\r')
  for kind in full ext; do
    out="scenes/$id.png"; [ $kind = ext ] && out="scenes/$id-ext.png"
    for i in 1 2 3 4 5; do
      curl -s -A Mozilla/5.0 -o "$out" "$B/$f/$kind" && python -c "from PIL import Image;Image.open('$out').load()" 2>/dev/null && break
      sleep 3
    done
  done
  python -c "import json;r=json.load(open('scenes/results.json'));r['$id']={'s':'$s','f':'$f','e':True};json.dump(r,open('scenes/results.json','w'),indent=1)"
  echo "$id ok"
done < "$1"
