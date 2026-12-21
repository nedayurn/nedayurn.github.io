---
name: etsy-seo-listing-writer
description: Writes and optimizes Etsy listings for digital products - keyword-front-loaded titles, all 13 tags within the 20-character limit, conversion-focused descriptions, and attributes. Use when creating, rewriting or auditing an Etsy listing for planners, Notion templates, clipart, printables or other instant downloads.
---

# Etsy SEO Listing Writer

Turn a product folder and a few facts into a complete Etsy listing that matches how
buyers actually search on Etsy: long-tail phrases typed into the search bar, not
single keywords.

## When to use

- Creating a new Etsy listing for a digital download
- Rewriting a listing that gets impressions but few clicks or sales
- Auditing a batch of listings before a sale or a shop update

## Inputs (ask only for what is missing)

1. **Product** — what it is (PDF planner, Notion template, PNG clipart set, spreadsheet…)
2. **Niche / buyer** — who it is for (students, teachers, small-business owners, brides…)
3. **What's included** — file count, format, page count or image count, sizes, page orientation
4. **Delivery** — instant download, ZIP or single PDF, any apps it works in (GoodNotes, Notion, Excel…)
5. **Price** — regular price and any sale %
6. **Competitor keywords** (optional) — 3–5 phrases from shops that rank for the same product

If the user has none of these, infer sensible defaults from the product folder name and
state your assumptions at the top of the output.

## Workflow

### Step 1 — Build the keyword map

List three layers, 5–8 phrases each:

| Layer | What it is | Example (2027 planner) |
|---|---|---|
| Head terms | 1–2 words, high volume, high competition | digital planner, 2027 planner |
| Long-tail | 3–5 words, buyer intent, low competition | 2027 weekly planner goodnotes |
| Modifier | format, occasion, audience | printable, instant download, A4, teacher, undated |

Pick **one primary phrase** (usually long-tail) and 3–4 secondary phrases. Every
listing element (title, tags, first description line, attributes) should repeat the
primary phrase's exact words so Etsy sees one consistent topic.

### Step 2 — Write the title (max 140 characters)

Rules:
- Put the **primary phrase in the first 40 characters** — that is what shows in mobile
  search results and browser tabs.
- Use 3–4 phrases separated by `|`, `,` or a dash, written like a human would type them.
- No ALL CAPS words (except standard acronyms like PDF, A4, 2027), no emoji, no shop
  name, no "gift for her" filler unless it is the niche.
- Do not repeat the same word more than twice in the title.
- Stay at **100–135 characters** — long enough to cover phrases, short enough to read.

Formula:

```
{Primary long-tail phrase} | {Format / audience modifier} | {Secondary phrase} | {Occasion or size}
```

Example:
`2027 Weekly Planner GoodNotes | Printable Digital Planner A4 A5 | Undated Weekly
Spread with Hyperlinks | Instant Download`

### Step 3 — Fill all 13 tags (20 characters max each)

- Use **13 of 13** tags. Every tag is a multi-word phrase a buyer would type.
- Each tag must be **≤ 20 characters** including spaces.
- No duplicate tags, no tag that is just a repeat of another tag's exact words in a
  different order (Etsy dedupes word matching — spend the slot on a new phrase instead).
- Cover the layers: 2–3 head terms, 5–6 long-tail phrases, 3–4 modifiers
  (`instant download`, `printable planner`, `digital download`, audience words),
  and 1–2 seasonal/occasion tags when relevant.
- Prefer singular or plural consistently — Etsy treats some variants as the same, so
  pick whichever reads more naturally in search.

### Step 4 — Write the description

Use this order (full fill-in template in `templates/etsy_listing_template.md`):

1. **Hook (first 160 characters)** — the primary phrase + the outcome. This is the
   Google snippet too.
2. **What you get** — bullets with numbers: file count, formats, page sizes, page count.
3. **Perfect for** — 4–6 buyer situations or use cases.
4. **How it works** — 3 short steps (buy → download → open in app/print).
5. **What's included / What's not** — be explicit: digital only, no physical item.
6. **FAQ** — 4–6 short Q&As (sizes, apps, printing, editing, license, returns).
7. **License / terms** — personal vs commercial use, what the buyer may not do.

Write in plain, scannable English, 250–500 words total. No keyword stuffing paragraphs.

### Step 5 — Attributes, images and materials

- Fill every category attribute Etsy exposes (Holiday/Occasion, File type, Digital
  download, Format, Theme). Attributes are searchable filters.
- Suggest 10 image slots: 1 cover with the title text, 2–3 "what's inside" preview
  pages, 1 close-up, 1 mockup on device/tablet, 1 sizes/formats card, 1 how-it-works,
  1 FAQ/terms card, 1 bundle/link-to-shop card.
- Write **alt text for each image** (≤ 250 chars) describing what is visible, with the
  primary phrase in the first image's alt text.

### Step 6 — Self-audit before handing over

Run this list and print `PASS` / `FIX` per line:

- [ ] Title ≤ 140 chars, ≤ 135 recommended
- [ ] Primary phrase inside the first 40 characters of the title
- [ ] Exactly 13 tags, each ≤ 20 chars, no duplicates
- [ ] No banned words or trademark names (e.g. GoodNotes is allowed as app
      compatibility wording, but never imply partnership; avoid "Disney", "Bluey", etc.)
- [ ] First description line contains the primary phrase
- [ ] Description says "digital download — no physical item" and gives the file formats
- [ ] Attributes filled, alt text written for every image
- [ ] Price and sale % stated

## Output format

Return the listing as one Markdown block with these headings:

```
## Title (xxx/140)
## 13 Tags (xx/20 each)
01. …
## Description
## Attributes
## Image plan + alt text
## Audit
```

## Files in this skill

- `templates/etsy_listing_template.md` — copy-paste fill-in template with every field
- `templates/tag_bank.csv` — 150+ ready-made tags (all ≤ 20 chars) by product category

## Tips that raise conversion

- Match the first image's text to the buyer's search phrase — click-through depends on
  the thumbnail more than the title.
- A 20–35 % time-boxed sale creates urgency without making the regular price look fake.
- If a listing has high impressions and low clicks, fix the title + cover image first.
  If it has few impressions at all, add new long-tail tags and a second listing that
  targets the same product from a different buyer angle (e.g. "teacher planner" vs
  "homeschool planner").
