# Grunk Den Caddy giveaway page

- `giveaway.html` is the review copy (artifact https://claude.ai/artifact/GpBNwKZjhcgHbtU4NamcNz). Edit it, then run `python build_theme.py`.
- `theme/` is what goes on a DUPLICATE of Grunk's live theme (Symmetry, "grunk-dolfer/main"): one section, one page template, 14 images. Never on the live theme.
- Entries: Klaviyo client API (public id VJ3i73) into the list id set in the section settings, plus a "Giveaway Entered" event (starts the $15 credit flow) and a Meta `Lead` event. Same pattern as Lucky's `/pages/giveaway`.
- Landing link for ads: https://grunkdolfer.com/pages/giveaway

## Round 2 (2026-10-28): Bogey Bros pass
Cole: "cool, but not on brand... more modern, take inspo from Bogey Bros."
What makes bogeybros.co feel modern: one brand colour per field (mint, coral) with a faint tonal pattern; a giant OUTLINED word behind a cut-out person (their BUNDLES banner); one heavy geometric sans (Red Hat Display 900, uppercase, tight); rounded product tiles on soft colour fields in swipe rows; pill/box buttons with 2-3 word labels; almost no copy per section (Mulli Club hero = headline, one line, two buttons). Their real giveaway (6th anniversary, Oct 17-19) was text-to-enter POLO with no landing page, just a rules page.
What is Grunk's own: orange #E05A25 (site bar), the script GrunkDolfer logo, Jost (site font), splatter-print colours (pink, teal, yellow), real crew photos. Round 1 used the ad kit (red, Barlow Condensed), which is not the site.

## Print names (round 6, verified 2026-10-28)
| Card | Photo | Name source |
|---|---|---|
| Burgundy Drinko | dc-34988b88 | Store: "Burgundy Drinko Mini Den Caddy" (in stock, $249.99); front pocket matches store photo 374 |
| Grunk Racing | dc-5cf30e61 | Store: "Grunk Racing Mini Den Caddy" (in stock, $249.99, not in catalog listing); matches store photo 379 |
| Splatter | dc-4741d9df | Photo library: "SPLATTER Cooler Caddy" (no store page) |
| Blue Drinko | dc-96aa5e82 | Photo library: "Blue Drinko Cooler Caddy" (no store page) |
| Happy Hour | dc-5ccf5a41 | Photo library: "Happy Hour Cooler Caddy" (no store page) |
| Blue | dc-44380f08 | Photo library: "Blue Cooler Caddy" (no store page; looks purple) |
| Whiskey | dc-33e4292a | Photo library: "Whiskey Cooler Caddy" (no store page) |
| Black | dc-3ebe83df | Photo library: "Black Cooler Caddy" (no store page) |
Photo library names come from _build/dc_index.json (Grunk's Den Caddy photo folders). Store also lists Grunk Fathers, Chunkman, Smashters Den Caddy, all sold out, no straight-on photo.

## Store status (2026-10-29)
- Klaviyo list "Den Caddy Giveaway 2026" = XJZRZB, single opt-in. Test entry cole+gdtest@ landed SUBSCRIBED with gdg_code.
- Theme copy "Copy of grunk-dolfer/main [symmetry]" #180957151425 holds the section, template and 10 gd-gw-* assets (pushed with --only + --nodelete; copy still has 72 sections / 58 templates).
- Page "Den Caddy Giveaway" (id 164975935681), handle giveaway, HIDDEN, template still Default (the picker only lists the live theme's templates).
- Preview: https://grunkdolfer.com/pages/contact-us?view=giveaway&preview_theme_id=180957151425
- The live theme is GitHub-connected (grunk-dolfer/main) and Grunk's developer works in branches there.

## LIVE 2026-10-29
- Cole chose "add to live theme": section, template and 10 gd-gw-* assets pushed to the live theme #174641217729 with --only + --nodelete + --allow-live (live theme still 72 sections / 58 templates after). These files will show up in Grunk's GitHub (grunk-dolfer/main) as new files.
- Page 164975935681 set to template "giveaway" and Visible. https://grunkdolfer.com/pages/giveaway returns 200 with list XJZRZB.
- Test entry removed from the list (0 entrants at launch). The theme copy #180957151425 is unused and can be deleted.

## Live check 2026-10-29 (fixes pushed to live theme, section file only + share image asset)
- Store CSS fights: outlined GIVE/AWAY went solid white, in-hero logo showed huge, fields lost their rounded style. All scoped back inside the section.
- Phone (375x812): "I'm in" now ends at 808px, on the first screen under Grunk's 111px header (days-left pill floats, duplicate logo hidden).
- Share preview still shows the store default (Favcon.webp): snippets/doc-head-social.liquid uses page_image, which pages don't get from content. Fixing it means editing that existing theme file (not done). assets/gd-gw-share.jpg (1200x630) is ready; the page content holds an <img> of it (not rendered by the giveaway template).
- 2026-10-29 Cole approved editing the existing theme file snippets/doc-head-social.liquid: one added branch so pages on the "giveaway" template use assets/gd-gw-share.jpg (1200x630) as the share image. Every other page unchanged (home still Favcon, products their own photo). Copy of the edited file in theme/snippets/ (record only; build_theme.py does not touch it).
