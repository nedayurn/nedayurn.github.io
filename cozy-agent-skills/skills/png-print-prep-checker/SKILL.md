---
name: png-print-prep-checker
description: Pre-flight check for print-ready transparent PNGs and ZIP delivery - pixel size, megapixels, 300 DPI metadata, sRGB profile, alpha transparency, transparent margins, white-halo score and ZIP size under the 20 MB limit. Use before uploading clipart, stickers or printable PNG sets to Etsy, Payhip, Gumroad, Ko-fi, Redbubble or stock sites.
---

# PNG Print-Prep Checker

One command that answers "can I upload this set right now?" — before a buyer, a
stock reviewer or a print shop finds the problem for you.

## When to use

- Before uploading a PNG clipart / sticker set to any store
- Before zipping a delivery folder (Etsy, Payhip, Gumroad, Ko-fi, Redbubble)
- When a stock site (Adobe Stock, Shutterstock) rejects files for resolution
- When auditing a folder of older files that were made under different rules

## What gets checked

| Check | Rule | Default |
|---|---|---|
| Format / mode | PNG with alpha (RGBA or LA) | required |
| Pixel size | long edge ≥ `--min-px` | 2400 px |
| Megapixels | width × height ÷ 1,000,000 ≥ `--min-mp` | 4.0 MP |
| DPI metadata | pHYs = 300 DPI (±1) | 300 |
| Colour profile | ICC embedded (sRGB recommended) | should exist |
| Transparency | some transparent pixels, canvas not empty | > 0 % and < 99 % |
| Transparent boundary | alpha bounding box not glued to the canvas edge (clipping) | report margins |
| Edge halo | share of semi-transparent edge pixels that are near-white | warn > 2 %, fail > 10 % |
| ZIP delivery | zip opens, every member passes CRC, compressed size < `--max-zip-mb` | 20 MB |

Platform limits change — confirm the current number in the store's help centre before
a big release. 20 MB is the common ceiling for a single digital download file; the
checker lets you set any limit.

## Workflow

### 1. Check files and folders

```bash
# one file
python3 scripts/check_png.py png_4000/01_botanical.png

# whole folder (recursive *.png), standard print rules
python3 scripts/check_png.py png_4000/ --min-px 4000 --min-mp 4 --dpi 300

# also verify the delivery ZIP you already made
python3 scripts/check_png.py png_4000/ --zip Cozy_Botanical_Set_5PNG.zip

# build the ZIP from the folder and check it in one step
python3 scripts/check_png.py png_4000/ --pack Cozy_Botanical_Set_5PNG.zip

# machine-readable report
python3 scripts/check_png.py png_4000/ --json > qa_report.json
```

Exit code is `0` when there are no FAILs, `1` when at least one check fails.

### 2. Read the verdicts

- **PASS** — ready to upload
- **WARN** — acceptable but worth fixing (e.g. missing ICC profile, halo 2–10 %)
- **FAIL** — do not publish until fixed (too small, no alpha, clipped at edge, ZIP too big)

Typical fixes:

| FAIL / WARN | Fix |
|---|---|
| long edge < min px | re-export at a bigger size, or regenerate the artwork at 2× |
| no alpha channel | export as PNG-24 with transparency; remove CPU/matte background |
| DPI missing / 240 → set 300 | re-save with `dpi=(300,300)` or run the decontamination skill script |
| ICC missing | embed sRGB (`ImageCms.createProfile("sRGB")`) when saving |
| alpha glued to edge (margin 0 px) | add 2–5 % padding around the artwork so nothing is clipped |
| halo > 2 % | run the **png-alpha-decontamination** skill's script first |
| ZIP ≥ limit | save PNGs with `optimize=True, compress_level=9`, or split into part 1/2 and say so in the listing |

### 3. Keep a QA record

Save the `--json` output next to the product folder (`qa_report.json`) and paste the
summary table into your listing checklist. Re-run after any edit — a re-export can
silently drop the ICC profile or DPI.

## Reading the report columns

```
file            px          MP     dpi   icc  alpha%  margins(l,t,r,b)  edge%  halo%  verdict
01_botanical    4000x4000   16.0   300   yes  72.4    612,590,610,640    1.1   0.3    PASS
```

- **alpha%** — share of fully transparent pixels. If it is 0 the image is opaque
  (no cut-out); if > 99 the canvas is practically empty.
- **margins** — transparent pixels between the artwork and each canvas edge
  (left, top, right, bottom). A `0` means the artwork touches that edge and may be
  clipped.
- **edge%** — share of pixels that are semi-transparent (the anti-aliased rim).
- **halo%** — share of those edge pixels whose RGB is near-white. This is the
  white-fringe score.

## Rules of thumb for print-ready PNG sets

- Clipart / stickers for digital sale: **2400 px** long edge minimum, **300 DPI**
  metadata, sRGB, transparent background.
- Stock sites / large-format print: **4000 px+** and **4 MP+** (most stock sites
  require at least 4 MP for raster illustrations).
- Keep the master file at full size; generate the smaller shop preview from it,
  never the other way around.
- One set = one folder + one ZIP. Name files `01_name.png`, `02_name.png`…
- Include `README_License.txt` inside every ZIP and list the license in the listing.

## Files in this skill

- `scripts/check_png.py` — the checker (needs Pillow: `pip install pillow`)

## Output format

When reporting to a user, give the summary table, the verdict counts and the exact
fix for every FAIL/WARN.
