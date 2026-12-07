# Somas Foods – old website backup

Snapshot of **https://somasfoods.com/** taken on **4 Dec 2026**, the day before the FoodHub-hosted site expired.
It is meant as reference material for rebuilding the site. Open **`index.html`** in a browser to browse everything visually.

## Business details (from the store API)

See `data/store_info.json` for the full set: address, phone, opening hours, delivery charge, minimum order, cuisines, logo/banner URLs and SEO title/keywords.

## Folder layout

| Folder | What's inside |
|---|---|
| `index.html` | Local gallery of every screenshot and recording |
| `screenshots/pages/desktop`, `…/mobile` | Every page at 1440×900 (desktop) and iPhone 13 (mobile). Per page: `__with-popup` (the "store closed" popup as shown to visitors), `__above-fold` (first screen), a full-page `.png` for shorter pages, and a `__segments/` folder (numbered screens, top to bottom) for long pages like the menu |
| `screenshots/ui-states/` | Interaction states: closed-store popup, More menu, Free Gift offer, category navigation, item popup, selecting toppings, basket, search |
| `screenshots/item-popups/desktop` | The options/toppings popup for **every** menu item; `__2`, `__3`… files show the option list scrolled further down |
| `screenshots/item-popups/mobile` | Same popup on mobile, one item per subcategory |
| `recordings/desktop`, `recordings/mobile` | Smooth top-to-bottom scroll videos (`.webm`) of every page. Open them in Chrome or VLC |
| `recordings/flows/` | Video of the ordering flow: open site → menu → item → toppings → add to basket → basket → search |
| `data/menu/menu_full.md` / `.csv` | **Full menu**: 24 categories, 296 items, with prices, descriptions, day availability and image URLs. The CSV opens in Excel |
| `data/menu/menu_<day>.decoded.json` | Raw FoodHub menu per weekday, decoded (the weekend menu includes "Weekend Deals") |
| `data/menu/addons_all.decoded.json` | All topping/extra/option groups and their prices |
| `data/reviews/reviews_all.json` | All 59 customer reviews and ratings |
| `data/api/` | Every JSON API response the site loaded (store config, offers, discounts, gallery, popular items, policies, translations) |
| `data/seo/` | Page titles and meta tags for each page (useful for keeping SEO when rebuilding) |
| `html/pages/` | Rendered HTML of each page (after JavaScript ran) |
| `text/pages/`, `text/item-popups/` | Plain text of each page and each item's popup (all option names and prices) |
| `assets/` | Every image, stylesheet, script and font the site loaded, grouped by domain. `assets/menu-images/` has all menu photos; the logo and banners are under `assets/<domain>/…` |
| `_tools/` | The Playwright scripts used to make this backup (can be re-run while the site is up) |

## Notes for the rebuild

- Pages: Home/menu (`/`, `/order-now`), 24 category URLs (`/order-now/<category>`), `/about`, `/info`, `/review`, `/allergy`, `/terms-and-condition`, `/terms-and-use`, `/privacy`.
- Item URLs follow `/order-now/<category>/<subcategory>/<item>/<id>`. The CSV has a `url` column with these if you want to keep old links working via redirects.
- **Weekend Deals** only show on Saturday and Sunday. The backup was taken on a Friday, so they're not in the screenshots, but they are in `data/menu/menu_saturday.decoded.json` and the full menu CSV/MD.
- The capture ran while the store was closed for online orders, so the "store currently closed / pre-order" popup and banner appear. Screenshots taken after closing the popup show the normal layout.
- The basket page (`/basket`), checkout and account pages need a login or delivery address, so they never finished loading during capture. The floating basket button (item count + total) is shown in `ui-states/*/08-after-add.png`.
