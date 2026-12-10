# Adds Toby's Construct Design MCP to ~/.claude.json (user scope).
# Reads the address from stdin, so the key never shows on screen or in chat.
# Usage (PowerShell):  Get-Clipboard | python -I ".claude\add-construct-mcp.py"
import json, os, re, shutil, sys

m = re.search(r"https://(?:www\.)?tobiadonadon\.com/api/mcp\?key=[A-Za-z0-9_\-\.%]+", sys.stdin.read())
url = m.group(0) if m else ""
if not url:
    sys.exit("Clipboard doesn't hold the Construct address. Click 'Connect any AI' on the Design tab first, then run this again.")

path = os.path.expanduser("~/.claude.json")
shutil.copy2(path, path + ".bak-construct")
with open(path, encoding="utf-8") as f:
    data = json.load(f)
data.setdefault("mcpServers", {})["construct-design"] = {"type": "http", "url": url}
tmp = path + ".tmp"
with open(tmp, "w", encoding="utf-8") as f:
    json.dump(data, f, indent=2)
os.replace(tmp, path)
print("Added construct-design. Backup saved as ~/.claude.json.bak-construct. Start a new chat so the tools load.")
