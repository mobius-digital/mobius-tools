"""Upload finished PNGs to a Locus Production card as versions (syncs to Frame by itself).
Usage: python upload_card.py <token file> <card id> <png...>
"""
import sys, os, urllib.request, json
tok = open(sys.argv[1]).read().strip(); card = sys.argv[2]
AH = 'https://mobius-account-health.mobius-digital.workers.dev'
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'
for path in sys.argv[3:]:
    f = os.path.basename(path); data = open(path, 'rb').read()
    req = urllib.request.Request(f'{AH}/api/production/upload?id={card}&kind=version&name={urllib.request.quote(f)}', data=data, method='POST',
                                 headers={'Authorization': 'Bearer ' + tok, 'Content-Type': 'image/png', 'User-Agent': UA, 'Origin': 'https://tools.go-mobius-digital.com'})
    try:
        r = urllib.request.urlopen(req, timeout=180); j = json.loads(r.read())
        print(f, r.status, json.dumps(j)[:160])
    except Exception as e:
        print(f, 'ERR', str(e)[:80], getattr(e, 'read', lambda: b'')().decode()[:200])
