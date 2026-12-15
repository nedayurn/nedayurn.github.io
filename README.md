# nedayurn.github.io

Static storefront hub for **Cozy Digital Art Studio** — 2027 digital planners, Notion OS templates,
PNG clipart bundles and royalty-free audio packs.

Live: https://nedayurn.github.io

Shops: [Etsy](https://www.etsy.com/shop/CozyDigitalArtStudio) · [Gumroad](https://cozydigitalartstudio.gumroad.com) ·
[Ko-fi](https://ko-fi.com/cozydigitalartstudio/shop) · [Payhip](https://payhip.com/cozydigitalartstudio) ·
[Itch.io](https://nedayurnstudio.itch.io)

## Pages

| Path | Target search intent |
|---|---|
| `/` | Cozy Digital Art Studio 2027 collection hub (all families, five shops, free sampler) |
| `/free-goodnotes-planner-2027/` | "free 2027 GoodNotes planner" — free sample vs the $9.99 hyperlinked planner |
| `/free-notion-templates-2027/` | "free 2027 Notion templates" — public previews of twelve Notion OS systems, then the paid duplicate link |
| `/free-watercolor-clipart/` | "cozy watercolor clipart" — free sticker PNGs, then $3.99 packs and the 24-design bundle |

Each landing page is self-contained (inline CSS, no build step, no dependencies) with its own
title, meta description, Open Graph/Twitter card, canonical and JSON-LD (WebPage, BreadcrumbList,
ItemList, FAQPage). `sitemap.xml` lists all four URLs; `robots.txt` points at the sitemap.

Images live in `assets/`, shared by all pages. Every outbound shop link points at a live
Gumroad product page, an Etsy listing in the Cozy Digital Art Studio shop, or a public Notion page.
The Etsy shop banner advertises 35% off with `LAUNCHSALE35` until 2026-12-26 — update or remove
that banner (and the matching notes on the landing pages) when the code expires.
