# Cozy Agent Skills — Free Starter

**3 free `SKILL.md` skills for digital product sellers** · by [Cozy Digital Art Studio](https://cozydigitalartstudio.gumroad.com/l/cozy-agent-skills-pro-pack)

Drop-in skills for AI agents that read the open **Agent Skills** format — a folder
with a `SKILL.md` and YAML frontmatter. Works with **Claude Code**, **Cursor**,
**Codex / AGENTS.md** tools and any chat assistant (paste the text). No API keys,
no plugins, no vendor lock-in.

---

## The 3 skills

| # | Skill | What it does | Included |
|---|---|---|---|
| 01 | [`etsy-seo-listing-writer`](skills/etsy-seo-listing-writer/SKILL.md) | Writes Etsy listings for digital downloads: 140-character titles with the keyword first, all 13 tags within 20 characters, conversion-focused descriptions, attributes and a 10-slot image plan | `templates/etsy_listing_template.md` · `templates/tag_bank.csv` (150 ready tags) |
| 02 | [`png-print-prep-checker`](skills/png-print-prep-checker/SKILL.md) | Pre-flight check for print-ready transparent PNGs and ZIPs: pixel size, megapixels, 300 DPI, sRGB profile, alpha, transparent margins, white-halo score, ZIP < 20 MB | `scripts/check_png.py` |
| 03 | [`notion-formula-debugger`](skills/notion-formula-debugger/SKILL.md) | Diagnoses and fixes Notion Formula 2.0 errors — syntax, type mismatches, wrong `prop()` names, rollup arrays, division by zero, date math | `scripts/formula_lint.py` · `references/formula2_cheatsheet.md` |

```
skills/
├── etsy-seo-listing-writer/
│   ├── SKILL.md
│   └── templates/ (etsy_listing_template.md, tag_bank.csv)
├── png-print-prep-checker/
│   ├── SKILL.md
│   └── scripts/check_png.py
└── notion-formula-debugger/
    ├── SKILL.md
    ├── references/formula2_cheatsheet.md
    └── scripts/formula_lint.py
```

## Install

**Claude Code**

```bash
git clone https://github.com/nedayurn/cozy-agent-skills.git
cp -r cozy-agent-skills/skills/* ~/.claude/skills/     # personal, all projects
# or project-only: mkdir -p .claude/skills && cp -r cozy-agent-skills/skills/* .claude/skills/
```

Claude Code reads each skill's `description` and loads the right one when your
request matches. Keep each skill folder intact so its `scripts/` and `templates/`
stay next to `SKILL.md`.

**Cursor** — paste a `SKILL.md` body into a project rule (`.cursor/rules/<name>.mdc`) or the Rules panel.

**Codex / AGENTS.md tools** — list the paths in `AGENTS.md`:

```markdown
## Skills
- `skills/etsy-seo-listing-writer/SKILL.md` — use when creating or rewriting Etsy listings.
- `skills/png-print-prep-checker/SKILL.md` — use before uploading PNG sets.
- `skills/notion-formula-debugger/SKILL.md` — use when a Notion formula errors.
```

**Any chat assistant** — paste the `SKILL.md` text as your first message and attach the template you want filled in.

## Try it

- "Write an Etsy listing for my 2027 wellness planner — 48-page PDF, A4/A5, instant download."
- "Check `png_4000/` with the print-prep checker — is the ZIP under 20 MB?"
- "Fix this Notion formula: `if(prop("Due Date") = today(), "Today", "")`"

## Run the scripts

Requires **Python 3.10+**.

```bash
# PNG / ZIP pre-flight (needs Pillow: pip install pillow)
python3 skills/png-print-prep-checker/scripts/check_png.py png_4000/ --min-px 2400 --min-mp 4 --pack set.zip

# Notion Formula 2.0 linter (standard library only)
python3 skills/notion-formula-debugger/scripts/formula_lint.py 'if(empty(prop("Due Date")), 0, dateBetween(prop("Due Date"), now(), "days"))'
```

Every script supports `--help`. Exit code is `1` when a check fails, so they can gate a publish step.

## Download

- Grab the ZIP right here: [`Cozy_Agent_Skills_Free_Starter_3.zip`](Cozy_Agent_Skills_Free_Starter_3.zip)
- Or open the landing page: **https://nedayurn.github.io/cozy-agent-skills/**
- Or copy the `skills/` folders straight from this repo

## Want all 12 skills?

The full **Cozy Digital Studio — AI Agent Skills Pro Pack** adds 9 more skills,
14 templates and 7 Python scripts:

- `gumroad-payhip-copywriter` — hook–benefit–FAQ sales pages for digital products
- `notion-os-schema-architect` — multi-database Notion OS design
- `digital-planner-hyperlink-builder` — tab bar geometry + PDF link checker
- `png-alpha-decontamination` — white-halo removal, 300 DPI + sRGB
- `pinterest-seo-pin-planner` — boards, pins, UTM link mapping
- `seasonal-launch-calendar` — publish 3–4 weeks before every peak
- `free-seo-tool-funnel-builder` — free single-file tools → paid product funnel
- `digital-bundle-pricing-strategist` — fee-aware bundle pricing
- `digital-product-qa-auditor` — pre-launch folder audit

**Pro Pack — $12.99** (12 skills · 14 templates · 7 scripts · single-seat commercial license · free v1.x updates)
→ **[Get the Pro Pack](https://cozydigitalartstudio.gumroad.com/l/cozy-agent-skills-pro-pack?utm_source=github_pages&utm_medium=readme&utm_campaign=cozy-agent-skills)**

## License

Free to use in your own shop and client work, including commercial products. Do not
resell or redistribute the files themselves — share this repo link instead. See
[`LICENSE`](LICENSE) for the full text.

Etsy, Gumroad, Payhip, Ko-fi, Notion, Pinterest, Claude, Cursor and Codex are
trademarks of their respective owners and are not affiliated with this project.

---

Made by **Cozy Digital Art Studio** · If these save you time, a ⭐ helps others find them.
