#!/usr/bin/env bash
# Builds the tree the OLD GitHub Pages addresses serve after the move to mobiuslocus.com:
#
#   bash .github/pages/build-redirects.sh <out-dir> <old-host>
#
# Same allow-list build as the live site (build-site.sh), then every .html page is replaced by a small page that
# sends the browser to the same path, query and hash on https://mobiuslocus.com. Everything that is not a page
# (images, CSS, JS) stays a real file, so logos inside emails already sent and old embeds keep loading.
# 404.html does the same for any path that has no page (client links like /angles/<slug>/ or a typo).
# Pages answer 200 with a meta refresh as well as the script, so a reader without JavaScript (a link preview, a
# review bot reading the privacy page) still lands on the new address.
set -euo pipefail

OUT=${1:?usage: build-redirects.sh <out-dir> <old-host>}
HOST=${2:?usage: build-redirects.sh <out-dir> <old-host>}
NEW='https://mobiuslocus.com'
HERE=$(cd "$(dirname "$0")" && pwd)

bash "$HERE/build-site.sh" "$OUT" tools >/dev/null
rm -f "$OUT/_headers"

stub() { # $1 = path on the site, e.g. /profit/ or /privacy/meta/delete.html
  cat <<HTML
<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>Moved to mobiuslocus.com</title>
<link rel="canonical" href="$NEW$1">
<script>location.replace('$NEW' + location.pathname + location.search + location.hash);</script>
<meta http-equiv="refresh" content="0; url=$NEW$1">
</head><body style="font:15px/1.5 system-ui,sans-serif;padding:40px">
<p>This page moved to <a href="$NEW$1">mobiuslocus.com</a>.</p>
</body></html>
HTML
}

n=0
while IFS= read -r -d '' f; do
  rel=${f#"$OUT"}
  # Pages registered with outside reviewers stay REAL on the old host: the privacy and legal pages (Shopify app
  # submission, Meta, Google consent screen; their crawlers run no JavaScript) and the YouTube sign-in bridge
  # (its redirect URI is registered with Google). They are served on mobiuslocus.com too.
  # /ledger/ and /hq/ also stay real: the Cashew hub (ledger/hub, deployed by hand, not by deploy-workers.yml)
  # proxies them from whichever address it was last deployed with.
  case "$rel" in
    /privacy/*|/legal/*|/oauth/*|/ledger/*|/hq/*) continue ;;
  esac
  case "$rel" in
    */index.html) path=${rel%index.html} ;;
    *) path=$rel ;;
  esac
  stub "$path" > "$f"
  n=$((n + 1))
done < <(find "$OUT" -type f -name '*.html' -print0)

# Any path with no page: the same path on the new address (the script reads the real path; the refresh is a fallback).
stub / > "$OUT/404.html"
echo "$HOST" > "$OUT/CNAME"
touch "$OUT/.nojekyll"

grep -q "mobiuslocus.com" "$OUT/profit/index.html" || { echo "profit/index.html is not a redirect" >&2; exit 1; }
grep -q "mobiuslocus.com" "$OUT/index.html" || { echo "index.html is not a redirect" >&2; exit 1; }
echo "$HOST redirect site: $n pages point at $NEW, $(find "$OUT" -type f | wc -l) files"
