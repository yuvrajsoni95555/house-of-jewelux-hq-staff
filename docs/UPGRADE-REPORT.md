# RIVANE luxury upgrade — working report

Status: development only. No production deployment or live payment activation was performed. Baseline: cb13492; development branch: codex/rivane-luxury-upgrade.

## Audit and preservation
- The existing public site uses static GitHub Pages. Product data is bundled in data/site.js. A separate Node/Vercel content administration service exists; it is not a complete commerce backend.
- The seven jewellery hero slides, their source script, stylesheet and original assets were kept intact. Desktop and mobile baseline views were inspected; durable before/after image files and a pixel comparison have not yet been produced.
- Seven jewellery entries currently have zero prices and display “Price on request”. Stock quantities and verified material information are not configured.
- The bag and wishlist use browser storage. Checkout is deliberately disabled and does not place orders. The existing admin manages content; it does not implement order processing, reconciliation, stock reservations or real analytics.
- Public site hosting: GitHub states Pages is not intended or allowed as free hosting for an online business or e-commerce site: https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits. Select compliant hosting before commercial launch.

## Changes made in this development branch
- Restored the existing Journal pages and made them available in navigation, per the upgrade brief. Original article content remains in the existing content system.
- Fixed search and saved-item results that could misleadingly display an unpriced item as ₹0.
- Added canonical links for core standalone pages, a sitemap and a robots sitemap reference. The admin sitemap generator now includes the jewellery page. Product pages still rely on JavaScript; server-rendered product metadata and structured data remain outstanding.
- Corrected the privacy draft to describe the disabled checkout and current local storage. Added clearly labelled drafts for payment, warranty, customs, cookies, grievance and custom jewellery; owner and qualified legal review are required.
- Kept the product hero source and its stylesheet unchanged. Existing products and images were not replaced.

## Reference research
- Rolex: clear separation of craft, product and client service; use the discipline without claiming the same process or copying design. https://www.rolex.com/watchmaking/excellence-in-the-making
- Bvlgari: product-type navigation and visible filters; RIVANE already has category, tone and search filters. https://www.bulgari.com/en-us/jewelry
- Van Cleef & Arpels: separates product categories, collections and customer services and offers an animation preference. https://www.vancleefarpels.com/us/en/collections/jewelry.html
- Tiffany: groups its jewellery by category and collection. https://www.international.tiffany.com/jewelry/
- Apple: focused product messages and clearly separated discovery actions. https://www.apple.com/
- Cartier, Boucheron, Graff, Harry Winston, Louis Vuitton and Hermès have not yet been evaluated in sufficient detail for a defensible comparison.

## Remaining work before taking real orders
1. Owner confirms each price, inventory/variants, size information, product materials, contact and legal business identity, as well as shipping, taxes, returns and supported destinations. Existing visible return terms need owner confirmation before release.
2. Choose and configure a compliant host and one transactional database. Implement server-side authoritative prices, stock reservation and concurrency control, discounts, taxes, shipping, orders and idempotency.
3. Integrate Razorpay in test mode with server-created orders, signature verification, authenticated webhooks, idempotent event handling and reconciliation. Test success, failure and duplicate events before asking for live activation. Never enter private keys in the website or repository. https://razorpay.com/docs/webhooks/validate-test/
4. Add real order notifications, invoices, tracking, returns, refund authorization, audit logs, administrative roles, backups and monitoring. The existing dashboard should show only verified real information.
5. Establish lawful destinations, exchange-rate sources, checkout currency support, customs and delivery rules before enabling international orders. Display currency conversion must not be confused with checkout currency.
6. Review policies with qualified counsel against Indian rules and actual destination requirements. The official Digital Personal Data Protection Rules are here: https://egazette.gov.in/WriteReadData/2025/267650.pdf. Do not represent drafts as legal compliance.
7. Verify analytics and consent before enabling tracking, and complete search-console ownership and merchant-feed setup with accurate product data.

## Validation and limitations
- Node test suite: 8 existing tests passed at the last run. This does not verify real orders or payment processing.
- Local HTTP responses for major static pages, including jewellery, product, journal, checkout and sitemap, returned 200. A 200 response does not prove interactions or visual quality.
- Protected hero files were compared against cb13492 and had no changes. Desktop and mobile baseline screenshots were observed, but after screenshots, pixel comparison, complete browser QA, full accessibility audit and real Lighthouse/Core Web Vitals measurements remain outstanding.
- No Razorpay sandbox credentials, webhook endpoint or approved test merchant were available; sandbox tests and live payments were not performed.

## Operating costs
- GitHub Pages is unsuitable for operating the intended online store under its published usage policy; hosting, database, domain, storage, email, monitoring and shipping costs depend on chosen providers and usage and have not been quoted.
- Razorpay currently lists a standard domestic platform fee of 2% plus applicable GST per successful transaction, subject to payment method and merchant terms: https://razorpay.com/pricing/. International eligibility and fees require merchant-specific confirmation.

## Deployment and rollback
- Keep changes on the development branch; do not push or deploy production without approval. Review the diff and run the full test and security checks first.
- Once approved, deploy the reviewed commit through the selected host, verify the protected hero and purchasing flow in that environment, and monitor logs.
- Roll back by redeploying the last known-good commit or the previous host deployment. Preserve any real transaction records; never roll back a database blindly.
