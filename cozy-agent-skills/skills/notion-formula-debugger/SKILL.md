---
name: notion-formula-debugger
description: Diagnoses and fixes Notion Formula 2.0 errors - syntax, type mismatches, wrong prop() references, rollup array errors, division by zero and date math. Use when a Notion formula shows an error, returns the wrong value, or when writing and checking formulas for a Notion template.
---

# Notion Formula Debugger

Find the cause of a Notion formula error quickly, fix it with the smallest possible
change, and add a guard so it cannot break again on empty rows.

## When to use

- Notion shows "There's a syntax error", "This formula has an error" or a type error
- The formula saves but returns the wrong value or nothing
- A rollup or relation returns a list where a number is expected
- You are writing Formula 2.0 properties for a template and want a pre-flight check

## Inputs

1. The **full formula text** exactly as written in Notion (including property names)
2. The **error message** if one is shown (copy it word for word)
3. The **property types** involved — Title, Text, Number, Date, Checkbox, Select,
   Relation, Rollup, Formula (and what the Rollup reads)
4. The **expected output** on a row that has data, and on an empty row

## Debug workflow

### Step 1 — Run the offline linter first

This skill ships a static linter that catches the most common errors before Notion
does. Run it on the formula text:

```bash
python3 scripts/formula_lint.py "if(empty(prop(\"Due Date\")), 0, dateBetween(prop(\"Due Date\"), now(), \"days\"))"
# or from a file
python3 scripts/formula_lint.py --file formula.txt --props "Due Date,Done,Total Tasks"
```

It checks: balanced parentheses and quotes, curly/smart quotes, unknown function
names, single `=` used as comparison, `&&`/`||`, unquoted text, `prop()` names
against your property list, and unguarded division.

### Step 2 — Classify the error

| Notion message / symptom | Most likely cause | Fix direction |
|---|---|---|
| "There's a syntax error" | Missing parenthesis, curly quotes, `=` instead of `==`, comma typo | Fix punctuation; linter catches it |
| "Type error" / "can't be used with" | Comparing or adding different types (text vs number, date vs number) | Convert with `toNumber()`, `format()`, or compare like with like |
| "The referenced property doesn't exist" | `prop("Name")` has a typo, extra space, or the property was renamed | Copy the exact name; watch trailing spaces |
| Rollup formula shows a list / `[]` | Relation or Rollup returns an array, not a single value | Use `.first()`, `.sum()`, `.map()`, `first(prop("…"))` or aggregate |
| Returns blank on some rows | Empty date/number/relation not handled | Wrap in `if(empty(...), fallback, …)` |
| Division error on empty rows | Divisor is 0 on empty rows | `if(divisor > 0, a / divisor, 0)` |
| Date math off by timezone or 1 day | `now()` includes time; `dateBetween` truncates | Use `today()` or `dateStart()`/`formatDate(…, "YYYY-MM-DD")` |
| `ifs()` returns the wrong branch | Branches don't alternate condition, result, … , default | Count arguments: pairs + 1 optional default |
| `and` / `or` always false | Uses `&&` or `||` (not valid in Notion) or non-boolean operands | Use `and(cond1, cond2)` / `or(…)`; make each cond a true/false test |

### Step 3 — Reproduce with literals

Replace `prop("X")` with a literal value to isolate the part that fails:

1. Replace all properties with sample values → does it still error?
   - Yes: the problem is syntax or function use, not the properties.
   - No: the problem is a property name or a property type.
2. Add properties back one at a time until it breaks again — that is the culprit.

### Step 4 — Apply the minimal fix

- Change one thing at a time and re-run the linter.
- Keep the fix as small as possible; do not rewrite a working formula.
- Add a guard only where empty/zero is possible. Do not wrap everything in `if()`.

### Step 5 — Verify

State the expected output for three rows and check each in Notion:

| Row | Input state | Expected |
|---|---|---|
| A | fully filled | value or text as designed |
| B | one input empty | fallback, no error |
| C | zero denominator / empty relation | fallback, no error |

Also confirm the formula's output type in the property settings matches what other
rollups/formulas expect from it.

## Formula 2.0 quick rules

- Equality is `==`, inequality is `!=` (not `=`).
- Logic is `and(a, b)`, `or(a, b)`, `not(a)` — `&&`, `||`, `!` are not valid.
- Text must be in straight double quotes `"text"` — no curly quotes.
- Property access is `prop("Exact Property Name")`.
- `if(condition, valueIfTrue, valueIfFalse)`; `ifs(cond1, val1, cond2, val2, …)`.
- Lists (relations, rollups) need array methods: `.first()`, `.length()`, `.map(x, …)`,
  `.filter(x, …)`, `.sum()`, `.join(", ")`.
- Dates: `now()`, `today()`, `parseDate("2027-01-01")`, `dateBetween(a, b, "days")`,
  `dateAdd(d, 7, "days")`, `formatDate(d, "YYYY-MM-DD")`, `toTimestamp(d)`,
  `fromTimestamp(n)`.
- Numbers: `toNumber(text)`, `round(n)`, `round(n, 2)`, `floor(n)`, `ceil(n)`,
  `abs(n)`, `min(a, b)`, `max(a, b)`, `mod(a, b)`.
- Text: `format(n)`, `length(t)`, `contains(t, "x")`, `replace(t, "a", "b")`,
  `replaceAll(t, "a", "b")`, `split(t, ",")`, `join(list, ", ")`, `lower(t)`,
  `upper(t)`, `trim(t)`, `substring(t, 0, 5)`.
- Type checks: `empty(v)` is true for blank text, null number/date, empty relation.

See `references/formula2_cheatsheet.md` for the full function map and copy-ready
patterns.

## Common fixes (copy-ready)

```notion
/* Guard a division */
if(prop("Total") > 0, prop("Done") / prop("Total"), 0)

/* Rollup of a relation of dates: latest date (not a list) */
if(empty(prop("Tasks")), "", formatDate(prop("Tasks").map(current.Due Date).max(), "YYYY-MM-DD"))

/* Count open tasks from a relation */
prop("Tasks").filter(current.Status != "Done").length()

/* Text that handles blank select */
if(empty(prop("Client")), "No client", prop("Client").first())

/* Days left, safe on blank date */
if(empty(prop("Due Date")), 999, dateBetween(prop("Due Date"), today(), "days"))
```

Note: Notion has no comment syntax — delete the `/* … */` line before pasting.

## Output format

```
## Diagnosis
- Error class: syntax / type / reference / array / empty / date
- Root cause: …
## Fixed formula
```notion
…
```
## What changed
- …
## Test rows
| State | Expected |
## Notes
- any property type or naming change needed
```

## Files in this skill

- `scripts/formula_lint.py` — offline static linter (no dependencies, Python 3.8+)
- `references/formula2_cheatsheet.md` — function map, operators and patterns
