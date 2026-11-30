# Platform logos

Every source logo in v6 is the brand's official mark. Nothing is drawn by hand to look like a brand. When an official
file is not in the repo, the source shows a neutral lettered chip with its full name, and it is listed below as
"needs official file".

The marks live in `icons.js` (`BRAND_MARKS`, one path each on a 24 box, the brand's official hex). `sourceLogo(id)`
draws a source; `brandMark(slug)` draws any mark by its Simple Icons slug.

## License

The path data comes from [Simple Icons](https://simpleicons.org), released under **CC0 1.0 Universal** (public
domain dedication): <https://github.com/simple-icons/simple-icons/blob/develop/LICENSE.md>. The logos themselves stay
trademarks of their owners; using them to name the source of a number is the use their brand guidelines allow. Do
not recolor a mark except the two noted below, and do not edit a path: re-fetch it.

Fetched 2026-11-28 from `https://cdn.jsdelivr.net/npm/simple-icons@<version>/icons/<slug>.svg`, with the hex from
`simple-icons@<version>/data/simple-icons.json` (`_data/simple-icons.json` on 13.x).

| Source id | Simple Icons slug | Version | Hex | Note |
|---|---|---|---|---|
| shopify | shopify | 16.36.0 | #7AB55C | |
| meta | meta | 16.36.0 | #0467DF | |
| facebook | facebook | 16.36.0 | #0866FF | |
| instagram | instagram | 16.36.0 | #FF0069 | |
| google | googleads | 16.36.0 | #4285F4 | Google as an ad platform draws the Google Ads mark |
| (slug only) | google | 16.36.0 | #4285F4 | the G, through `brandMark('google')` |
| google_analytics | googleanalytics | 16.36.0 | #E37400 | |
| tiktok | tiktok | 16.36.0 | #000000 | drawn in `--ink` so it reads in dark mode |
| x | x | 16.36.0 | #000000 | drawn in `--ink` so it reads in dark mode |
| amazon | amazon | 13.21.0 | #FF9900 | removed from Simple Icons after v13; check Amazon Ads' own brand files before a public launch |
| pinterest | pinterest | 16.36.0 | #BD081C | |
| snapchat | snapchat | 16.36.0 | #FFFC00 | ghost in black on its yellow tile, as Snapchat shows it |
| youtube | youtube | 16.36.0 | #FF0000 | |

## Needs official file

Simple Icons does not carry these. Each draws a neutral chip with letters and its full name in a `<title>`. To
replace one, get the SVG from the company's own press kit or brand page, add its path and hex to `BRAND_MARKS`, point
the source at it in `LOGO`, and move its row above.

| Source id | Chip | Where to get it |
|---|---|---|
| triple_whale | TW | Triple Whale press or brand page (no public SVG found on 2026-11-28) |
| klaviyo | K | Klaviyo brand assets (not in Simple Icons; no public SVG found on 2026-11-28) |
| attentive | A | Attentive brand page (no public SVG found on 2026-11-28) |

`app` (our own mark) and `mixed` (all ad platforms, a plain UI glyph) are not brand logos.
