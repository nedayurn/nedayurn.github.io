# nedayurn.github.io

Static storefront hub for **Cozy Digital Art Studio** — 2027 digital planners, Notion OS templates,
PNG clipart bundles and royalty-free audio packs, plus free browser tools.

Live: https://nedayurn.github.io

Shops: [Etsy](https://www.etsy.com/shop/CozyDigitalArtStudio) · [Gumroad](https://cozydigitalartstudio.gumroad.com) ·
[Ko-fi](https://ko-fi.com/cozydigitalartstudio/shop) · [Payhip](https://payhip.com/cozydigitalartstudio) ·
[Itch.io](https://nedayurnstudio.itch.io)

## Pages

| Path | Target search intent |
|---|---|
| `/` | Cozy Digital Art Studio 2027 collection hub (all families, five shops, free sampler, free tools) |
| `/tools/` | \"free invoice generator / free printable planner / free Notion templates no signup\" — the index of everything free |
| `/free-invoice-generator/` | \"free invoice generator no signup\", \"invoice generator pdf\", \"invoice vs receipt\" — free client-side tool, upsell to the $11.99 bookkeeping Notion OS |
| `/free-invoice-generator/freelancer-invoice-template/` | \"freelancer invoice template\", \"freelance invoice payment terms\", \"late fee invoice\" — same tool, freelancer wording, sample line items and invoice email |
| `/free-printable-planner-generator/` | \"free printable weekly planner 2027\", \"planner generator\" — free page generator, upsell to the $9.99 hyperlinked planner |
| `/free-goodnotes-planner-2027/` | \"free 2027 GoodNotes planner\" — free sample vs the $9.99 hyperlinked planner |
| `/free-notion-templates-2027/` | \"free 2027 Notion templates\" — public previews of twelve Notion OS systems, then the paid duplicate link |
| `/free-watercolor-clipart/` | \"cozy watercolor clipart\" — free sticker PNGs, then $3.99 packs and the 24-design bundle |

Each page is self-contained (no build step, no external dependencies) with its own title, meta
description, Open Graph/Twitter card, canonical and JSON-LD. `sitemap.xml` lists all eight URLs;
`robots.txt` points at the sitemap.

## The two free tools

Both are plain HTML + one JS file in `assets/`, with no server, no analytics and no third-party
script. Nothing the visitor types leaves the page: the invoice draft and the planner settings are
kept in `localStorage` on the visitor's own device.

| File | Used by |
|---|---|
| `assets/invoice-tool.js` · `assets/invoice-tool.css` | `/free-invoice-generator/` and `/free-invoice-generator/freelancer-invoice-template/` |
| `assets/planner-tool.js` · `assets/planner-tool.css` | `/free-printable-planner-generator/` |

- **Invoice tool** — line items, per-line amounts, tax %, discount %, shipping/fee, 11 currencies
  (yen and won print without decimals), EN/ES/KO invoice labels, tax-number label picker, payment
  terms that recalculate the due date, optional logo under 400 KB, live preview and a print
  stylesheet that hides the form and prints only the A4 sheet. `window.module.exports` exposes
  `computeTotals`, `addDaysISO` and `defaultState` so the maths can be unit-tested outside a browser.
- **Planner tool** — any start date, 1–53 weeks, Monday or Sunday start, A4 or Letter (the `@page`
  rule is injected to match), 3–16 writing lines per day, up to five habits, optional priorities
  and notes boxes. `buildWeeks` / `isoWeekNumber` are exported for testing.

Expected behaviour when changing them: a date must never shift a day, totals must equal
subtotal − discount + shipping + tax to the cent, and printing must produce one week per page with
no browser header or the on-screen form visible.

## Notes

Images live in `assets/`, shared by all pages. Every outbound shop link points at a live
Gumroad product page, an Etsy listing in the Cozy Digital Art Studio shop, or a public Notion page.
The Etsy shop banner advertises 35% off with `LAUNCHSALE35` until 2026-12-26 — update or remove
that banner (and the matching notes on the landing pages) when the code expires.
