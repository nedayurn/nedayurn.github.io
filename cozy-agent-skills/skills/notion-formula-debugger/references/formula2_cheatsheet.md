# Notion Formula 2.0 Cheat Sheet

> Function names follow the Notion Formula 2.0 docs at the time of writing (2027
> edition). If Notion's formula editor flags a name, trust the editor's autocomplete.

## Operators

| Operator | Meaning | Example |
|---|---|---|
| `+` `-` `*` `/` `^` `%` | math (also `+` joins text) | `prop("Price") * 2` |
| `==` `!=` | equality / inequality | `prop("Status") == "Done"` |
| `<` `<=` `>` `>=` | comparisons (numbers, dates) | `prop("Due") < now()` |
| `and(a, b)` `or(a, b)` `not(a)` | logic functions — **not** `&&`, `\|\|`, `!` | `and(prop("Done"), prop("Paid"))` |
| `.` | method call on a list/text/number | `prop("Tags").length()` |
| `[a, b, c]` | list literal | `["Low", "Medium", "High"]` |

Notion has **no `=` comparison** and **no comment syntax**.

## Logic & control

| Function | Returns | Example |
|---|---|---|
| `if(cond, a, b)` | a if true else b | `if(prop("Done"), "✓", "…")` |
| `ifs(c1, v1, c2, v2, default)` | first matching value | `ifs(x < 3, "Low", x < 7, "Mid", "High")` |
| `and(a, b, …)` / `or(a, b, …)` / `not(a)` | checkbox | `not(empty(prop("Due")))` |
| `empty(v)` | true if blank/empty list | `if(empty(prop("Due")), 0, …)` |
| `true` / `false` | checkbox literals | `if(prop("Paid"), true, false)` |

## Text

| Function | Example |
|---|---|
| `format(v)` | `format(prop("Score")) + " pts"` |
| `length(text)` or `text.length()` | `prop("Name").length()` |
| `contains(text, "x")` | `contains(prop("Email"), "@")` |
| `replace(text, "a", "b")` | first match only |
| `replaceAll(text, "a", "b")` | all matches |
| `split(text, ",")` | returns a list |
| `join(list, ", ")` | list → text |
| `substring(text, start, end)` | `substring(prop("Code"), 0, 3)` |
| `lower(text)` / `upper(text)` / `trim(text)` | case and whitespace |
| `startsWith(text, "x")` / `endsWith(text, "x")` | checkbox |
| `repeat(text, n)` | `repeat("★", prop("Rating"))` |
| `style(text, "b")` | bold/italic/code/strikethrough in some views |

## Numbers

| Function | Notes |
|---|---|
| `toNumber(text)` | text → number; pair with `replaceAll(…, ",", "")` for "1,200" |
| `round(n)` / `round(n, digits)` | half-up rounding |
| `floor(n)` / `ceil(n)` | round down / up |
| `abs(n)` | absolute value |
| `min(a, b)` / `max(a, b)` | two numbers or a list |
| `mod(a, b)` | remainder |
| `sqrt(n)` / `cbrt(n)` / `exp(n)` / `ln(n)` / `log10(n)` / `sign(n)` | math |
| `percent(n)` | number → percent display helper in some contexts |

## Dates & times

| Function | Example | Result |
|---|---|---|
| `now()` | `now()` | current date + time |
| `today()` | `today()` | current date, midnight |
| `parseDate("2027-01-15")` | `parseDate(prop("Text Date"))` | date |
| `dateAdd(d, 7, "days")` | `dateAdd(prop("Start"), 14, "days")` | date + 2 weeks |
| `dateBetween(a, b, "days")` | `dateBetween(prop("Due"), today(), "days")` | whole days |
| `dateStart(d)` / `dateEnd(d)` | start/end of a date or range | date |
| `dateRange(start, end)` | date range | range |
| `formatDate(d, "YYYY-MM-DD")` | `formatDate(prop("Due"), "MMM D, YYYY")` | text |
| `timestamp(d)` / `toTimestamp(d)` | milliseconds | number |
| `fromTimestamp(n)` | ms → date | date |
| `year(d)` `month(d)` `day(d)` `hour(d)` `minute(d)` | parts as numbers | number |
| `weekday(d)` / `week(d)` | day of week / week number | number |

`dateBetween(a, b, "days")` is positive when `b` is after `a`, negative when `b` is
before `a` — passing `(today(), prop("Due"))` gives "days from today until due".

## Lists, relations and rollups

| Function | Example |
|---|---|
| `.first()` / `.last()` | `prop("Client").first()` |
| `.at(i)` | `prop("Items").at(0)` |
| `.length()` | `prop("Tasks").length()` |
| `.map(x, expr)` | `prop("Tasks").map(current.Priority)` |
| `.filter(x, cond)` | `prop("Tasks").filter(current.Done == false)` |
| `.find(x, cond)` / `.findIndex(x, cond)` | first match |
| `.some(x, cond)` / `.every(x, cond)` | checkbox test |
| `.sum()` / `.mean()` / `.median()` / `.min()` / `.max()` | numeric summaries |
| `.join(", ")` | list → text |
| `.sort()` / `.reverse()` / `.unique()` | ordering / dedupe |
| `.includes(v)` / `.contains` | membership |
| `.flat()` / `.slice(a, b)` / `.concat(other)` | list shaping |

Inside `.map()`, `.filter()` and friends, use `current` for the current element
(`current.Property Name` inside relations).

## Patterns you will reuse

```notion
// 1. Safe number from text
if(empty(prop("Amount")), 0, toNumber(replaceAll(prop("Amount"), ",", "")))

// 2. Status label from a checkbox
if(prop("Done"), "✅ Done", "⏳ Open")

// 3. Days overdue (0 if not overdue)
max(0, dateBetween(today(), prop("Due Date"), "days"))

// 4. Progress bar as text
repeat("█", floor(prop("Progress") * 10)) + " " + format(round(prop("Progress") * 100)) + "%"

// 5. Rollup: sum of a related formula safely
if(empty(prop("Line Items")), 0, prop("Line Items").map(current.Amount).sum())

// 6. Month label from a date
formatDate(prop("Date"), "YYYY-MM")

// 7. Deadline flag
ifs(empty(prop("Due")), "No date", prop("Due") < today(), "Overdue", dateBetween(today(), prop("Due"), "days") <= 3, "Soon", "On track")

// 8. Month label for grouping
formatDate(prop("Date"), "MMM")
```

## Type rules that cause most errors

- A **Relation** or **Rollup** property is a list. You cannot compare it to a number
  or text directly — use `.first()`, `.length()`, `.sum()` or `.map()` first.
- **Select** returns text for its option name; compare with the exact option text:
  `prop("Status") == "Done"`.
- **Checkbox** is already a boolean: `prop("Done")`, not `prop("Done") == "true"`.
- **Date** values are dates, not text — use `prop("Due") < now()`, not `formatDate()`.
- Rollup of a formula property works, but a formula cannot read a rollup that reads
  back the same formula (circular error).
