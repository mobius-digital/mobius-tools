"""Render only the named pages: python render_some.py eb-10 v-02 ...  (same Chrome flags as render.ps1)."""
import subprocess, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
chrome = r'C:\Program Files\Google\Chrome\Application\chrome.exe'
prof = os.path.join(os.environ['TEMP'], 'ig-ad-render')
for n in sys.argv[1:]:
    out = os.path.join(HERE, 'out', n + '.png'); src = 'file:///' + os.path.join(HERE, n + '.html').replace('\\', '/')
    subprocess.run([chrome, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', f'--user-data-dir={prof}', '--window-size=1080,1350', '--virtual-time-budget=5000', f'--screenshot={out}', src], capture_output=True, timeout=90)
    print(n, os.path.getsize(out) if os.path.exists(out) else 'MISSING')
