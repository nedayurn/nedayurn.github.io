#!/usr/bin/env python3
"""
formula_lint.py - offline static checker for Notion Formula 2.0 expressions.

Catches the errors Notion reports as "syntax error" / "type error" before you
paste a formula, without needing a Notion connection.

Usage:
    python3 formula_lint.py 'if(empty(prop("Due Date")), 0, dateBetween(prop("Due Date"), now(), "days"))'
    python3 formula_lint.py --file formula.txt
    python3 formula_lint.py --file formula.txt --props "Due Date,Status,Done"
    python3 formula_lint.py --file formula.txt --json

Exit codes: 0 = no errors (warnings allowed), 1 = errors found, 2 = usage error.

Part of Cozy Digital Studio - AI Agent Skills Pro Pack. Single-seat commercial license.
"""
from __future__ import annotations

import argparse
import difflib
import json
import re
import sys

# ---------------------------------------------------------------------------
# Known Formula 2.0 function / method names (broad list to avoid false alarms)
# ---------------------------------------------------------------------------
KNOWN_FUNCTIONS = {
    # logic / control
    "if", "ifs", "and", "or", "not", "empty", "equal",
    # text
    "format", "length", "contains", "replace", "replaceAll", "split", "join",
    "substring", "lower", "upper", "trim", "startsWith", "endsWith", "repeat",
    "style", "unstyle", "link",
    # number
    "toNumber", "round", "floor", "ceil", "abs", "min", "max", "mod", "sqrt",
    "cbrt", "exp", "ln", "log", "log10", "sign",
    # date / time
    "now", "today", "parseDate", "dateAdd", "dateBetween", "dateStart",
    "dateEnd", "dateRange", "formatDate", "timestamp", "fromTimestamp",
    "year", "month", "day", "hour", "minute", "weekday", "week",
    # property / list / aggregate
    "prop", "first", "last", "at", "map", "filter", "find", "findIndex",
    "some", "every", "flat", "slice", "sort", "unique", "reverse", "concat",
    "includes", "indexOf", "sum", "mean", "median", "flatMap", "reduce",
}

KEYWORDS = {"true", "false", "current", "null"}

SMART_QUOTES = "\u201c\u201d\u2018\u2019\u00b4\u2032\u2033"
UNICODE_OPS = {"\u2260": "!=", "\u2264": "<=", "\u2265": ">=", "\u00d7": "*", "\u00f7": "/"}


class Issue:
    def __init__(self, severity: str, code: str, message: str, hint: str = "", pos: int = 0):
        self.severity = severity  # "E" or "W"
        self.code = code
        self.message = message
        self.hint = hint
        self.pos = pos
        self.line = 1
        self.col = 1

    def as_dict(self):
        return {
            "severity": self.severity,
            "code": self.code,
            "message": self.message,
            "hint": self.hint,
            "line": self.line,
            "col": self.col,
        }


def compute_line_col(text: str, pos: int):
    line = text.count("\n", 0, pos) + 1
    last_nl = text.rfind("\n", 0, pos)
    col = pos - last_nl  # 1-based within the line
    return line, col


def tokenize(text: str, issues: list):
    """Very small tokenizer that keeps strings and reports unterminated ones."""
    tokens = []
    i, n = 0, len(text)
    two_char_ops = {"==", "!=", "<=", ">=", "&&", "||"}
    while i < n:
        ch = text[i]
        if ch in " \t\r\n":
            i += 1
            continue
        if ch == '"':
            j = i + 1
            while j < n:
                if text[j] == "\\":
                    j += 2
                    continue
                if text[j] == '"':
                    break
                if text[j] == "\n":
                    break
                j += 1
            if j >= n or text[j] != '"':
                issues.append(Issue("E", "UNTERMINATED_STRING",
                                    "Unterminated text literal (missing closing double quote).",
                                    'Close the string with a straight double quote: "text".', i))
                tokens.append(("string", text[i + 1:j], i))
                i = j
            else:
                tokens.append(("string", text[i + 1:j], i))
                i = j + 1
            continue
        if ch in SMART_QUOTES:
            issues.append(Issue("E", "SMART_QUOTE",
                                f"Curly/smart quote character '{ch}' found.",
                                "Replace it with a straight double quote \" or ASCII apostrophe '.", i))
            # treat the smart-quoted span as a string token to avoid cascading noise
            closer = {"\u201c": "\u201d", "\u201d": "\u201d", "\u2018": "\u2019", "\u2019": "\u2019"}.get(ch)
            j = i + 1
            while j < n and closer is not None and text[j] != closer:
                j += 1
            tokens.append(("string", text[i + 1:j], i))
            i = j + 1 if (j < n and closer is not None and text[j] == closer) else i + 1
            continue
        if ch in UNICODE_OPS:
            issues.append(Issue("E", "UNICODE_OPERATOR",
                                f"Unicode operator '{ch}' is not valid in Notion formulas.",
                                f"Use '{UNICODE_OPS[ch]}' instead.", i))
            tokens.append(("op", UNICODE_OPS[ch], i))
            i += 1
            continue
        if ch.isdigit() or (ch == "." and i + 1 < n and text[i + 1].isdigit()):
            j = i
            while j < n and (text[j].isdigit() or text[j] == "."):
                j += 1
            tokens.append(("number", text[i:j], i))
            i = j
            continue
        if ch.isalpha() or ch == "_":
            j = i
            while j < n and (text[j].isalnum() or text[j] == "_"):
                j += 1
            tokens.append(("ident", text[i:j], i))
            i = j
            continue
        if i + 1 < n and text[i:i + 2] in two_char_ops:
            tokens.append(("op", text[i:i + 2], i))
            i += 2
            continue
        tokens.append(("punct" if ch in "()[],{}." else "op", ch, i))
        i += 1
    return tokens


def find_matching(text: str, open_pos: int, open_ch="(", close_ch=")"):
    """Return index of matching close bracket, respecting strings. -1 if not found."""
    depth = 0
    i = open_pos
    n = len(text)
    while i < n:
        ch = text[i]
        if ch == '"':
            i += 1
            while i < n:
                if text[i] == "\\":
                    i += 2
                    continue
                if text[i] == '"':
                    break
                i += 1
        elif ch == open_ch:
            depth += 1
        elif ch == close_ch:
            depth -= 1
            if depth == 0:
                return i
        i += 1
    return -1


def lint(formula: str, props=None):
    issues = []
    props = props or []
    text = formula.strip()
    if not text:
        issues.append(Issue("E", "EMPTY", "Formula is empty."))
        return issues

    tokens = tokenize(text, issues)

    # 1. bracket balance
    stack = []
    pairs = {")": "(", "]": "[", "}": "{"}
    for kind, val, pos in tokens:
        if kind == "punct" and val in "([{":
            stack.append((val, pos))
        elif kind == "punct" and val in ")]}":
            if not stack:
                issues.append(Issue("E", "UNBALANCED", f"Unexpected closing '{val}'.",
                                    "Remove it or add the matching opening bracket.", pos))
            elif stack[-1][0] != pairs[val]:
                op, opos = stack[-1]
                issues.append(Issue("E", "UNBALANCED",
                                    f"Bracket mismatch: '{op}' is closed by '{val}'.",
                                    "Check the order of parentheses.", pos))
                stack.pop()
            else:
                stack.pop()
    for op, opos in stack:
        issues.append(Issue("E", "UNBALANCED", f"Opening '{op}' is never closed.",
                            "Add the matching closing bracket.", opos))

    # 2. operators / logic
    for idx, (kind, val, pos) in enumerate(tokens):
        if kind == "op":
            if val == "=":
                issues.append(Issue("E", "SINGLE_EQUAL",
                                    "'=' is assignment, not comparison in Notion.",
                                    "Use '==' for equality.", pos))
            elif val == "&&":
                issues.append(Issue("E", "LOGIC_OPERATOR", "'&&' is not valid in Notion formulas.",
                                    "Use and(condition1, condition2).", pos))
            elif val == "||":
                issues.append(Issue("E", "LOGIC_OPERATOR", "'||' is not valid in Notion formulas.",
                                    "Use or(condition1, condition2).", pos))
            elif val == "!":
                issues.append(Issue("E", "LOGIC_OPERATOR", "'!' is not valid in Notion formulas.",
                                    "Use not(condition).", pos))
            elif val == "/":
                issues.append(Issue("W", "DIVISION",
                                    "Division used — Notion errors if the divisor is 0 on empty rows.",
                                    'Wrap it: if(prop("Total") > 0, a / prop("Total"), 0).', pos))

    # 3. function names, prop() usage, bare identifiers
    allowed = KNOWN_FUNCTIONS | KEYWORDS

    # indices that are part of a "current.Property Name" path (may contain spaces)
    current_path = set()
    for k in range(len(tokens) - 2):
        if tokens[k][0] == "ident" and tokens[k][1] == "current" and tokens[k + 1][1] == ".":
            current_path.add(k + 1)
            j = k + 2
            while j < len(tokens) and tokens[j][0] == "ident":
                current_path.add(j)
                j += 1

    i = 0
    while i < len(tokens):
        if i in current_path:
            i += 1
            continue
        kind, val, pos = tokens[i]
        prev = tokens[i - 1] if i > 0 else None
        nxt = tokens[i + 1] if i + 1 < len(tokens) else None

        if kind == "ident":
            is_call = nxt is not None and nxt[1] == "(" and nxt[0] == "punct"
            is_method = prev is not None and prev[1] == "." and prev[0] == "punct"
            is_prop_after_current = prev is not None and prev[0] == "ident" and prev[1] == "current"

            if val == "prop" and nxt is not None and nxt[1] == "(":
                close = find_matching(text, nxt[2], "(", ")")
                if close != -1:
                    inner = text[nxt[2] + 1:close]
                    inner_strip = inner.strip()
                    if not inner_strip:
                        issues.append(Issue("E", "PROP_EMPTY", "prop() has no property name.",
                                            'Write prop("Property Name").', pos))
                    elif not (inner_strip.startswith('"') and inner_strip.endswith('"')):
                        issues.append(Issue("E", "PROP_UNQUOTED",
                                            f"prop({inner_strip}) is not quoted.",
                                            f'Write prop("{inner_strip.strip()}") with straight double quotes.', pos))
                    else:
                        name = inner_strip[1:-1]
                        if name != name.strip():
                            issues.append(Issue("E", "PROP_SPACE",
                                                f'Property name "{name}" has leading/trailing spaces.',
                                                "Remove extra spaces inside prop().", pos))
                        if props:
                            clean = [p.strip() for p in props if p.strip()]
                            if name not in clean:
                                close_m = difflib.get_close_matches(name, clean, n=2, cutoff=0.5)
                                extra = f" Did you mean: {', '.join(close_m)}?" if close_m else ""
                                issues.append(Issue("E", "PROP_NOT_FOUND",
                                                    f'Property "{name}" is not in the property list ({len(clean)} given).{extra}',
                                                    "Property names are case- and space-sensitive.", pos))
            elif is_call:
                fname = val
                if fname not in allowed:
                    close_m = difflib.get_close_matches(fname, sorted(KNOWN_FUNCTIONS), n=2, cutoff=0.6)
                    extra = f" Did you mean: {', '.join(close_m)}?" if close_m else ""
                    issues.append(Issue("E", "UNKNOWN_FUNCTION",
                                        f"'{fname}(…)' is not a known Notion Formula 2.0 function.{extra}",
                                        "Check the spelling or the function name in Notion's editor autocomplete.", pos))
            elif is_method:
                if val not in allowed:
                    issues.append(Issue("W", "UNKNOWN_METHOD",
                                        f"Method '.{val}()' is not a common Formula 2.0 method.",
                                        "Confirm it exists in the Notion formula editor.", pos))
            elif val in KEYWORDS:
                pass
            elif is_prop_after_current:
                pass
            else:
                # property path after "current." can contain spaces -> skip following idents
                if prev is not None and prev[0] == "ident" and i >= 2 and tokens[i - 2][1] == "current" and tokens[i - 1][1] == ".":
                    pass  # first word after current.
                elif prev is not None and prev[0] == "ident" and i >= 2 and tokens[i - 2][0] == "ident":
                    # could be "current.Due Date" continuation; be quiet only if recent "current"
                    recent = [t[1] for t in tokens[max(0, i - 4):i]]
                    if "current" in recent and "." in recent:
                        pass
                    else:
                        issues.append(Issue("W", "BARE_IDENTIFIER",
                                            f"Bare word '{val}' is not quoted and is not a known function/keyword.",
                                            'Text values must be in double quotes: "text".', pos))
                else:
                    issues.append(Issue("W", "BARE_IDENTIFIER",
                                        f"Bare word '{val}' is not quoted and is not a known function/keyword.",
                                        'Text values must be in double quotes: "text".', pos))
        i += 1

    for it in issues:
        it.line, it.col = compute_line_col(text, it.pos)
    return issues


def main(argv=None):
    ap = argparse.ArgumentParser(description="Static linter for Notion Formula 2.0 expressions.")
    ap.add_argument("formula", nargs="?", help="Formula text (quote it in the shell).")
    ap.add_argument("--file", "-f", help="Read formula from a text file.")
    ap.add_argument("--props", default="", help='Comma-separated exact property names used in prop("…").')
    ap.add_argument("--json", action="store_true", help="Machine-readable output.")
    args = ap.parse_args(argv)

    if args.file:
        try:
            with open(args.file, encoding="utf-8") as fh:
                formula = fh.read().strip()
        except OSError as exc:
            print(f"error: cannot read {args.file}: {exc}", file=sys.stderr)
            return 2
    elif args.formula is not None:
        formula = args.formula
    else:
        ap.print_help()
        return 2

    props = [p for p in args.props.split(",")] if args.props else []
    issues = lint(formula, props)
    errors = [i for i in issues if i.severity == "E"]
    warnings = [i for i in issues if i.severity == "W"]

    if args.json:
        print(json.dumps({
            "ok": not errors,
            "error_count": len(errors),
            "warning_count": len(warnings),
            "issues": [i.as_dict() for i in issues],
        }, ensure_ascii=False, indent=2))
    else:
        print("formula_lint — Notion Formula 2.0")
        if not issues:
            print("  no issues found")
        for it in sorted(issues, key=lambda x: x.pos):
            print(f"[{it.severity}] line {it.line} col {it.col}  {it.code}: {it.message}")
            if it.hint:
                print(f"      → {it.hint}")
        print(f"Result: {len(errors)} error(s), {len(warnings)} warning(s) — "
              f"{'OK' if not errors else 'NOT OK'}")
    return 0 if not errors else 1


if __name__ == "__main__":
    sys.exit(main())
