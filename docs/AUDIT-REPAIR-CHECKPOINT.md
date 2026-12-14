# RIVANE audit and upgrade checkpoint

Date: 14 December 2026. Development branch: `codex/rivane-luxury-upgrade`. The live GitHub Pages source was checked at commit `cb13492` before this work. No production deployment or live payment activation has been performed.

## Critical
- **BLOCKED — commerce and payment:** Checkout is disabled. There is no transactional order database, reservation or payment backend. The owner has not yet created a Razorpay account, and merchant test credentials are unavailable. Success, failure, webhook and reconciliation tests cannot be claimed. Prices, stock, business email and delivery countries remain pending owner input.
- **BLOCKED — hosting for selling:** GitHub states Pages is not intended or allowed as free hosting for an online business or ecommerce site. Select compliant hosting before accepting orders: https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
- **BLOCKED — financial and operational records:** The existing content admin does not implement orders, payments, returns, refunds, invoices, shipping, customer authorization, inventory transactions or operational analytics. Never substitute fabricated metrics.

## High
- **VERIFIED — unpriced protection:** Adding a product without a positive integer price is rejected by the local bag code. Checkout remains disabled. Real price and stock enforcement must also happen on a transactional server before sales.
- **PARTIALLY COMPLETE — product details:** Admin forms and server validation support optional SKU, classification, verified metals, purity, gemstone, weight, dimensions, sizes, quantity, variants, care, warranty, delivery and certification. Unknowns remain blank. SKU uniqueness and non-negative stock are validated; stock is informational and is not a reservation system. Confirmed specifications can appear on product pages.
- **VERIFIED — hero protection:** The seven linked published product records cannot be deleted or unpublished through the content API. The seven-slide order remains. The hero was reused on the home page, and the ring image and its description were replaced at the owner’s explicit request; other hero artwork and slide order were preserved. Desktop and mobile baseline views were inspected, but persistent before/after image comparison has not been completed.
- **PARTIALLY COMPLETE — dependency security:** Four high-severity advisories in the @vercel/blob → @vercel/oidc → @vercel/cli-config → zod chain (GHSA-mrhx-c7xc-m3w5) were addressed locally by overriding the transitive zod dependency to 4.6.7. `npm audit --omit=dev --audit-level=high` then reported zero vulnerabilities; tests and the API module import passed. This override changes a pinned transitive dependency and must be integration-tested on the actual Node 22/Vercel deployment before release.
- **REQUIRES APPROVAL — returns and legal:** Existing 3-day / 20% deduction text has not been changed. Obtain owner confirmation and qualified legal review; explicitly distinguish defective, incorrect and late deliveries from ordinary returns, and assess applicable statutory remedies. The official Consumer Affairs material discusses mandatory return/refund treatment for defective or misdescribed goods: https://consumeraffairs.nic.in/sites/default/files/file-uploads/latestnews/Comments_eCommerce_Rules2020.pdf. See POLICY-DRAFTS.md; this report does not determine legal compliance.

- **VERIFIED — collection switch:** The Silver–Gold visual switch was removed from the jewellery page; filtered links remain supported.

## Medium
- **PARTIALLY COMPLETE — SEO:** Added static sitemap, robots link, core canonical URLs and basic sharing metadata; admin-generated sitemap includes the jewellery page. Dynamic product pages now generate a canonical URL and basic Product structured data without unverified offers; the homepage has basic Organization structured data. Server-rendered content and breadcrumb structured data remain outstanding. Search-console, analytics and merchant integrations have not been enabled.
- **PARTIALLY COMPLETE — privacy:** Draft updated for disabled checkout. Provider configuration, business identity, contact and retention/rights process need confirmation before approval.
- **BLOCKED — accounts and international:** Clerk production tenant and server authorization have not been verified; no real account order history or synchronized wishlist exists. Currency conversion, international checkout, restrictions, shipping and duty calculations are not implemented.
- **PARTIALLY COMPLETE — editorial:** Existing Journal pages restored and a 90-day draft content plan prepared. No new unverified articles have been published.
- **NOT VERIFIED — performance and accessibility:** No Lighthouse, Core Web Vitals, full accessibility audit, production browser console audit, mouse/touch regression suite or post-change screenshot comparison has been completed. No benchmark scores are claimed.

## Validation
- `npm test`: 12 tests passed, including zero-price rejection, invalid quantities, duplicate SKU rejection, invalid stock rejection, protected product deletion/unpublishing checks, the gold filter without the removed switch, product metadata without invented offers and a populated checkout preview that cannot create an order or save personal details. Admin tests use isolated temporary data.
- Tests ran on Node 26.13.0; the project targets Node 22, which has not been verified in this environment. `node --check` passed for the changed JavaScript. `git diff --check` passed.
- Major local pages returned HTTP 200 in the previous checkpoint; this checks transport, not full interaction.
- Hero source changed to reuse the hero on the home page and replace the ring image at the owner’s explicit request; no pixel comparison has been completed.

## Next decisions and implementation
1. Owner will supply product prices, quantities, business email and delivery countries later; unknown fields must stay blank.
2. Choose a compliant host and transactional database; complete authoritative catalogue, inventory reservations, checkout, order creation and idempotent server-side totals.
3. Create a Razorpay merchant account and test-mode credentials outside chat; then build and verify server-created orders, signature verification, webhooks, reconciliation and refund authorization.
4. Secure admin/customer permissions, backups, access logging and upload validation. Complete policy, security, performance, mobile, accessibility and visual regression reviews before any release.
5. Obtain explicit deployment and live-payment approval only after a concrete, tested production candidate is ready. Roll back by redeploying a verified prior release without rolling back real transaction records blindly.

## Cost
Razorpay lists a standard domestic payment gateway fee of 2% plus GST per successful transaction, subject to payment method and merchant terms: https://razorpay.com/pricing/. Hosting, database, domain, storage, email and shipping costs depend on chosen provider and volume; no reliable monthly total has been quoted or authorized.
