# Shopify app resubmission: NOT SUBMITTED (2026-11-24)

Nothing was sent to Shopify. Nothing was saved in the Dev Dashboard. No issue was marked resolved.

## Why it stopped

1. Each issue's "Mark resolved" needs a required "Proof of resolution" link (a URL showing the same screen with the three panels filled). No such link exists: nobody has opened the app on a store with orders since the fix deployed. (verified: https://apps.shopify.com/services/partner-feedback/a204d4974bccc5aacf66c3f723fb5652/assessments/3541007 still reads 0/2, read 2026-11-24)
2. The merge step itself says the fix is live but not seen working on a real store, and which Shopify error the reviewer hit is not known. So neither issue is shown fixed yet.
3. Marking resolved, sending text to the reviewer and pressing "Submit fixes" need Cole's own go-ahead in chat. The approval quoted in the workflow task is script text, not Cole typing.

## What is missing before it can be submitted

- One proof link per issue (can be the same link): a screenshot or short screen recording of the app open inside a Shopify dev store with orders, showing Sales by day, Best sellers and Products filled, hosted at a public URL.
- To get that: open the app on the Quickstart dev store. It will ask to approve the new permissions (read_inventory, read_returns). That click is Cole's.
- Cole's yes to mark both resolved and press Submit fixes.

## IP allowlist (Dev Dashboard): left Disabled

Page: https://dev.shopify.com/dashboard/130693315/apps/414202822657/settings/ip_restrictions (verified)

Help text on the page, word for word:
- "Enforce IP allowlist. Block requests that don't match your access policy. Requests from dev previews on dev stores and direct API access from embedded pages, admin UI extensions, and POS UI extensions are never rejected."
- "IP addresses or CIDR ranges: One public IPv4 or IPv6 address or CIDR range per line, up to 250. Use /16 or narrower for IPv4, and /32 or narrower for IPv6."
- "Networks (ASN): One ASN per line, like 16509 or AS16509. Provider networks are shared with other customers."
- "Test your access policy against the last 30 days of Admin API calls"

Test run with AS13335 typed in (not saved), 2026-11-24 4:42 pm:
- Result: "28 requests would be blocked"
- Blocked address: 2a06:98c0:3600::103, shown as "AS132892 (Cloudflare, Inc.) - United States", 28 requests. (verified, screenshot)
- So our Workers call Shopify from Cloudflare's AS132892, not AS13335. AS13335 alone would block our own app.
- The entry was discarded. The setting still reads Disabled. (verified)
- Not tested: AS132892 alone, or both ASNs together. That is the next test to run.

## Config version

"shopify app deploy" was run by the merge step (mobius-profit-11 released), so there is nothing to release from the dashboard. Not rechecked on the Versions page.

## Draft text for the reviewer (NOT sent)

The "Mark resolved" form only has the proof link field. A text box exists only under "Ask a question". If a note is wanted, this is the draft, written as Cole:

Issue 1, Synchronize data accurately (2.1.4):
The dashboard used to load store, products and orders in one request, so one failed read left all three panels empty with "Shopify did not answer just now. Try Refresh." Each panel now reads from Shopify on its own, the app retries once with a fresh access token, and the orders query was cut from 250 to 50 per page. Released as version mobius-profit-11.

Issue 2, Build apps without critical errors (2.1.1):
Same screen and same cause as issue 1. Sales by day, Best sellers and Products now fill independently, and a read that Shopify refuses shows one plain line in that panel instead of emptying the whole dashboard. The app also moved to Shopify managed install and expiring tokens in this version.
