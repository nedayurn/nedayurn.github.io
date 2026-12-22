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
| `/free-etsy-profit-calculator/` | \"etsy profit calculator\", \"etsy fee calculator\", \"handmade pricing\" — real fees, margin, break-even and target-margin price, upsell to the $11.99 bookkeeping and small business Notion OS |
| `/free-debt-payoff-calculator/` | \"snowball vs avalanche\", \"debt payoff calculator\" — both plans simulated month by month with a full schedule, upsell to the $11.99 debt tracker Notion OS |
| `/free-freelance-rate-calculator/` | \"freelance rate calculator\", \"how much to charge freelance\" — target take-home to hourly, day and project rate with the monthly tax buffer, upsell to the $11.99 freelancer and bookkeeping Notion OS |
| `/free-clipart-dpi-calculator/` | \"clipart dpi calculator\", \"sticker print size\", \"is 2400x2400 px enough for 300 dpi\" — pixel size to actual DPI, max print size, A4/Letter/sticker-sheet fit and copies per sheet, upsell to the watercolor clipart packs and the $12.99 24-design bundle |
| `/free-goal-habit-scoreboard/` | \"2027 goal and habit scoreboard\", \"habit tracker printable 2027\" — four quarterly goals + five habits with 12 monthly dots, print-to-PDF or SVG download in A4/Letter landscape or portrait, upsell to the $8.99 Goal & Vision Planner and the $11.99 Second Brain Notion OS |
| `/free-goodnotes-planner-2027/` | \"free 2027 GoodNotes planner\" — free sample vs the $9.99 hyperlinked planner |
| `/free-notion-templates-2027/` | \"free 2027 Notion templates\" — public previews of twelve Notion OS systems, then the paid duplicate link |
| `/free-watercolor-clipart/` | \"cozy watercolor clipart\" — free sticker PNGs, then $3.99 packs and the 24-design bundle |

Each page is self-contained (no build step, no external dependencies) with its own title, meta
description, Open Graph/Twitter card, canonical and JSON-LD. `sitemap.xml` lists all thirteen URLs;
`robots.txt` points at the sitemap.

## The free tools

All are plain HTML plus one JS file in `assets/`, with no server, no analytics and no third-party
script. Nothing the visitor types leaves the page.

| File | Used by |
|---|---|
| `assets/invoice-tool.js` · `assets/invoice-tool.css` | `/free-invoice-generator/` and `/free-invoice-generator/freelancer-invoice-template/` |
| `assets/planner-tool.js` · `assets/planner-tool.css` | `/free-printable-planner-generator/` |
| `assets/etsy-profit-tool.js` · `assets/calculator-tool.css` | `/free-etsy-profit-calculator/` |
| `assets/debt-payoff-tool.js` · `assets/calculator-tool.css` | `/free-debt-payoff-calculator/` |
| `assets/freelance-rate-tool.js` · `assets/calculator-tool.css` | `/free-freelance-rate-calculator/` |
| `assets/clipart-dpi-tool.js` · `assets/calculator-tool.css` | `/free-clipart-dpi-calculator/` |
| `assets/scoreboard-tool.js` · `assets/scoreboard-tool.css` | `/free-goal-habit-scoreboard/` |

- **Invoice tool** — line items, per-line amounts, tax %, discount %, shipping/fee, 11 currencies
  (yen and won print without decimals), EN/ES/KO invoice labels, tax-number label picker, payment
  terms that recalculate the due date, optional logo under 400 KB, live preview and a print
  stylesheet that hides the form and prints only the A4 sheet. `window.module.exports` exposes
  `computeTotals`, `addDaysISO` and `defaultState` so the maths can be unit-tested outside a browser.
- **Planner tool** — any start date, 1–53 weeks, Monday or Sunday start, A4 or Letter (the `@page`
  rule is injected to match), 3–16 writing lines per day, up to five habits, optional priorities
  and notes boxes. `buildWeeks` / `isoWeekNumber` are exported for testing.
- **Etsy profit tool** — `computePricing`, `priceForMargin`, `priceLadder`, `breakEvenPrice` are
  exported as `window.CozyEtsyPricing`. Fees default to the 2026 US rates ($0.20 listing, 6.5%
  transaction, 3% + $0.25 payment, Offsite Ads 15%/12% capped at $100) and every rate is editable.
- **Debt payoff tool** — `simulate`, `compare`, `extraForMonths` exported as `window.CozyDebtPayoff`.
  Interest is APR ÷ 12 on the month-opening balance, freed minimums roll onto the next debt, and a
  plan whose minimums never cover the interest is reported as failed instead of given a fake date.
- **Freelance rate tool** — `computeRate`, `scenarios`, `netFromRate` exported as
  `window.CozyFreelanceRate`. Gross = costs + take-home ÷ (1 − tax), divided by billable hours
  (weeks after days off × hours a week × (1 − admin share)).
- **Clipart DPI tool** — `analyze`, `fitOnPaper`, `paperFitAll`, `simplifyRatio` exported as
  `window.CozyClipartDpi`. Actual DPI = pixels ÷ inches on the tightest side; max print size =
  pixels ÷ target DPI; a paper fits when the full-resolution print (or the requested box) fits
  inside the sheet with a 90° turn allowed; copies per sheet = the larger of the two floor-grids.
- **Scoreboard tool** — `buildScoreboard`, `wrapText`, `normalize`, `pageDims` exported as
  `window.CozyScoreboard`. Builds one SVG whose user units are millimetres (viewBox `0 0 297 210`
  for A4 landscape, `279.4 215.9` for US Letter landscape, swapped for portrait) with four goal
  cards, a 5 × 12 habit dot grid, a total box and a notes box. The same SVG is the live preview,
  the print sheet (via an injected `@page` rule at 0 margin) and the downloaded `.svg` file.

Expected behaviour when changing them: a date must never shift a day, totals must equal
subtotal − discount + shipping + tax to the cent, printing must produce one week per page with
no browser header or the on-screen form visible, a Etsy fee total must match
listing + transaction + payment + Offsite Ads to the cent, a debt schedule's payments must sum to
its total paid, a freelance rate must gross up to costs + take-home ÷ (1 − tax), a clipart's
actual DPI must equal min(width ÷ printW, height ÷ printH), and a scoreboard SVG must be valid
XML with one goal card per quarter, 60 habit dots for 5 habits × 12 months and no text running
past its card. The three calculators are covered by `work/calc-tests/test_calculators.py` and the
two new tools by `work/calc-tests/test_new_tools.py` (run each with `python3 work/calc-tests/…`;
they evaluate the shipped JS with dukpy and compare it against independent Python reference
implementations).

## Notes

Images live in `assets/`, shared by all pages. Every outbound shop link points at a live
Gumroad product page, an Etsy listing in the Cozy Digital Art Studio shop, or a public Notion page.
The Etsy shop banner advertises the current NEW YEAR 2027 sale: 45% off on Etsy through 2027-01-10, applied automatically at checkout
that banner (and the matching notes on the landing pages) when the code expires.
