# House of Jewelux HQ Staff

[Admin panel](https://admin.houseofjewelux.com) · [Setup](hq/README.md)

## House of Jewelux jewellery storefront

Static jewellery site (GitHub Pages or Vercel). No build step.

- `jewellery.html` and `jewels/`: the jewellery edit. Do not change.
- `data/content.json`: products, journal posts, settings. Publish with `node server.mjs --publish`.
- Admin: set `RIVANE_ADMIN_PASSWORD` (16+ characters), run `node server.mjs`, open `/admin`.
- Tests: `node --test "test/*.mjs"`

## Not live yet

- Prices are not set, so pieces show "Price on discussion". Add a price in admin to enable the bag.
- Checkout is a demo: no payment is taken and no order is sent to the business.
- Legal pages, GST, shipping charges and material details need owner input.
- On Vercel, content comes from Blob storage: save the new content in `/admin` or replace `content.json` there.
