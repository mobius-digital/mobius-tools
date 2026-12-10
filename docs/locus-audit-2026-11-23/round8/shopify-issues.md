# Shopify app review: the reviewer's feedback, word for word

Read 2026-11-24 in the Mobius Digital Chrome (device 598648c0), signed in as Cole Wetzler, Mobius Digital LLC. Nothing was changed, saved, submitted or deleted. No password, passkey or code was asked for.

App: Mobius Digital (Partner org 3315039, app 414202822657).

## Where it stands

- Status: "Action needed". Banner text, word for word: "Fix requirement issues—address feedback provided and then resubmit for review". (verified: https://partners.shopify.com/3315039/apps/414202822657/distribution/app-store)
- Review steps: "Fix requirement issues 0/2. Review and address feedback provided before resubmitting." (verified: same page)
- Two issues, both posted by "Shopify" "8 days ago" (so about 2026-11-16; the page shows no exact date). Both describe the same failure on the same screen. (verified: feedback pages below)
- Deadline: none shown on the feedback pages, the App Store review page or the Distribution page. (verified by reading all three; whether Shopify emailed a deadline is not verified)

## Issue 1 of 2: Synchronize data accurately

Source: https://apps.shopify.com/services/partner-feedback/a204d4974bccc5aacf66c3f723fb5652/assessments/3541007 (verified)

Page heading and requirement text, word for word:

> Action needed
>
> Synchronize data accurately
>
> If your app synchronizes data with Shopify, then it must ensure accurate and correct transfer of data between both platforms. This means ensuring that all synchronized data is consistent across the Shopify admin, your app, and any additional platforms your app depends on.

Reviewer comment (Shopify, 8 days ago), word for word:

> 2.1.4. Synchronize data accurately. If your app synchronizes data with Shopify, then it must ensure accurate and correct transfer of data between both platforms. This means ensuring that all synchronized data is consistent across the Shopify admin, your app, and any additional platforms your app depends on. While testing data synchronization, the app fails to display the available Shopify sales, orders, and product data in its corresponding panels, including after selecting Refresh and revisiting the app following reinstall. The app displays: “Shopify did not answer just now. Try Refresh.” Please see screenshot.

Links in the comment:
- "2.1.4. Synchronize data accurately" goes to https://shopify.dev/docs/apps/launch/shopify-app-store/app-store-requirements#synchronize-data-accurately
- "screenshot" goes to https://cdn.shopify.com/app-store-submission-review/screenshots/c5ac290f-0e1f-45ae-99a3-62643559075c.jpg

## Issue 2 of 2: Build apps without critical errors to ensure review completion

Source: https://apps.shopify.com/services/partner-feedback/a204d4974bccc5aacf66c3f723fb5652/assessments/3541005 (verified)

Page heading and requirement text, word for word:

> Action needed
>
> Build apps without critical errors to ensure review completion
>
> Your app must be free from user interface bugs, display issues, or error pages that fully prevent completion of the review. Web errors such as 404's, 500's, 300's, and etc are not acceptable.

Reviewer comment (Shopify, 8 days ago), word for word:

> 2.1.1. Build apps without critical errors to ensure review completion. Your app must be free from user interface bugs, display issues, or error pages that fully prevent completion of the review. Web errors such as 404's, 500's, 300's, and etc are not acceptable.
>
> During testing, the app’s dashboard repeatedly left the Sales by day, Best sellers, and Products panels empty, including after reinstalling and selecting Refresh. The error persisted: “Shopify did not answer just now. Try Refresh.” Please see screenshot.

Links in the comment:
- "2.1.1. Build apps without critical errors to ensure review completion" goes to https://shopify.dev/docs/apps/launch/shopify-app-store/app-store-requirements#build-apps-without-critical-errors-to-ensure-review-completion
- "screenshot" goes to https://cdn.shopify.com/app-store-submission-review/screenshots/6b4b606b-8cf3-469a-921f-439b0a3c0b17.jpg

## Steps to reproduce

The reviewer gave no numbered steps. What the two comments say they did (verified, from the text above): opened the app's dashboard, selected Refresh, reinstalled the app, and came back to it. The panels stayed empty each time.

## The two reviewer screenshots

Neither has a caption. Both are 1920x1080 and show the same thing (verified by opening both links):

- Shopify admin of the reviewer's store. The store name is cut off as "app-review..." with a "dev" badge.
- The app is open from the Apps list as "Mobius Digital".
- Heading "Mobius Digital", then: "Your store at a glance: sales, orders and products, read live from Shopify. Mobius Digital is the agency that runs your ads; this is the same view our team works from."
- Period dropdown set to "Last 30 days", a "Refresh" button, a "Talk to Mobius Digital" button.
- Three empty panels: "Sales by day", "Best sellers (units)", "Products".
- Under them: "Shopify did not answer just now. Try Refresh."
- The store does have orders: the Orders badge in the admin reads 4 in the issue 1 screenshot and 3 in the issue 2 screenshot. So the store had data and the app showed none.

## What "Submit fixes" requires

- Sidebar of the feedback page, word for word: "0/2 When you're done, return to the previous screen and resubmit for review". (verified)
- Each issue has two options (verified on both issue pages):
  1. "Show resolved state": "Use the visual provided by the reviewer as a model for how to show the fix." One field, "Proof of resolution *" (required), placeholder "https://example.com/proof-of-resolution", then a "Mark resolved" button. The button is greyed out while the field is empty.
  2. "Ask a question": "For technical help, refer to our Community or Dev MCP Server." A text box "Ask a question about this requirement..." and a "Submit question" button.
- So each issue needs a link to proof (a picture or video of the same screen with the three panels filled in), then "Mark resolved". That is the plain reading of the form.
- The "Submit fixes" button on the App Store review page is greyed out at 0/2. (verified by screenshot). That it turns on at 2/2 is not verified; it is the likely reading of "address feedback provided and then resubmit for review".
- What file type the proof link must be (image or video, which hosts are accepted): not shown on the page, not verified.

## Listing and submission form

Source: https://apps.shopify.com/services/partner-app-submissions/a204d4974bccc5aacf66c3f723fb5652/en (verified, read only, not saved)

- Listing status badge: "In review", "Primary" (English). No field shows an error or an "incomplete" mark. No required field is empty.
- Filled in: App name (14 of 30), Introduction (95 of 100), App details (482 of 500), 5 features, feature media image with alt text, 3 desktop screenshots with alt text, integrations (Slack, Triple Whale), privacy policy URL, pricing (1 public plan, "Free"), subtitle (58 of 62), 5 search terms, title tag (52 of 60), testing instructions (1282 of 2800), screencast URL (59 of 255).
- Category: "Store management › Operations › Operations - Other".
- Empty, all optional: Demo store URL (0 of 255), mobile screenshots, Point of Sale screenshots, plan top features (0 of 8), Meta description (0 of 160).
- Not readable through the tool (the values are hidden from it, so filled or empty is not verified): support email, support portal, phone, developer website, FAQ, changelog, tutorial, extra docs, pricing URL, tracking ids, the two contact emails, the install requirement choice.
- One thing that looks off, not raised by the reviewer: the search terms are "profit margin", "profitability", "contribution margin", "lifetime value", "cohort analysis". The app as listed shows sales, orders, best sellers and products. It does not show profit, margin, lifetime value or cohorts. A reviewer could flag that as terms that do not match the app. (terms verified; the risk is my read, not verified)
- App Store visibility: "When your listing is published, it will only be accessible to merchants who have its direct URL." with a "Make fully visible" button (not clicked). (verified: App Store review page)

## Other things on the Distribution page

- "Shopify App Store listing: Action needed" with "Go to review details". (verified: https://partners.shopify.com/3315039/apps/414202822657/distribution)
- "Become a Built for Shopify app" checklist, "Apply now" greyed out. Under Technical criteria, "Meets benchmarks for 2025 Core Web Vitals" is not ticked. This is separate from the review and does not block it. (first part verified; "does not block" is not verified)

## How this was read

- Cole already had the feedback tab open (tab on apps.shopify.com). Chrome blocked the extension from reading that exact tab, so the same address was opened in a second tab, read, and that second tab was closed. Cole's own tab was left as it was.
- https://partners.shopify.com/3315039/apps/414202822657/partner_feedback sends you straight to the feedback page above.
