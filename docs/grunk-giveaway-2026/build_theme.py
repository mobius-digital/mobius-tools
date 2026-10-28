# Builds the Shopify theme files from giveaway.html (the review copy), so the store gets exactly what Cole approved.
# Output: theme/sections/gd-giveaway.liquid, theme/templates/page.giveaway.json, theme/assets/gd-gw-*.webp
import os, re, shutil, json
H = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(H, 'giveaway.html'), encoding='utf-8').read()
cut = lambda a, b: s.split(a, 1)[1].split(b, 1)[0]
css = cut('/* GD-GIVEAWAY-CSS-START */', '/* GD-GIVEAWAY-CSS-END */')
html = cut('<!-- GD-GIVEAWAY-HTML-START -->', '<!-- GD-GIVEAWAY-HTML-END -->')
js = cut('/* GD-GIVEAWAY-JS-START */', '/* GD-GIVEAWAY-JS-END */')
html = re.sub(r'img/([a-z0-9-]+)\.webp', lambda m: "{{ 'gd-gw-%s.webp' | asset_url }}" % m.group(1), html)
html = html.replace('data-list=""', 'data-list="{{ section.settings.list | escape }}"')
html = re.sub(r'data-ends="[^"]*"', 'data-ends="{{ section.settings.ends | escape }}"', html)
schema = {"name": "Den Caddy giveaway", "tag": "section", "settings": [
  {"type": "text", "id": "list", "label": "Klaviyo list ID", "info": "Den Caddy Giveaway 2026 list. Empty = the form shows the done state and sends nothing."},
  {"type": "text", "id": "ends", "label": "Entries close (ISO time)", "default": "2026-11-16T23:59:59-08:00", "info": "After this the form is replaced by the closed message. Matches the rules (Pacific)."}],
  "presets": [{"name": "Den Caddy giveaway"}]}
liquid = ("{%- comment -%} Den Caddy giveaway page, built from docs/grunk-giveaway-2026/giveaway.html by build_theme.py. Edit there, rebuild, re-upload. {%- endcomment -%}\n"
  '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
  '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=Barlow:wght@400;500;600&family=IBM+Plex+Mono:wght@500&display=swap">\n'
  '<style>' + css + '</style>\n' + html.strip() + '\n<script>' + js + '</script>\n'
  '{% schema %}\n' + json.dumps(schema, indent=2) + '\n{% endschema %}\n')
T = os.path.join(H, 'theme')
for d in ('sections', 'templates', 'assets'): os.makedirs(os.path.join(T, d), exist_ok=True)
open(os.path.join(T, 'sections', 'gd-giveaway.liquid'), 'w', encoding='utf-8', newline='\n').write(liquid)
json.dump({"sections": {"main": {"type": "gd-giveaway", "settings": {"list": "", "ends": "2026-11-16T23:59:59-08:00"}}}, "order": ["main"]},
          open(os.path.join(T, 'templates', 'page.giveaway.json'), 'w', encoding='utf-8', newline='\n'), indent=2)
for f in os.listdir(os.path.join(H, 'img')):
  if f.endswith('.webp'): shutil.copy(os.path.join(H, 'img', f), os.path.join(T, 'assets', 'gd-gw-' + f))
print('ok', len(liquid), 'chars')
