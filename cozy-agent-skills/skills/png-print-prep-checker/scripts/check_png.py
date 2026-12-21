#!/usr/bin/env python3
"""
check_png.py - pre-flight check for print-ready transparent PNGs and delivery ZIPs.

Checks per PNG: format/mode, pixel size, megapixels, DPI metadata, ICC profile,
alpha transparency, transparent margins (canvas clipping), edge ratio and
white-halo score. Optionally verifies or builds a delivery ZIP and enforces the
size limit (default 20 MB).

Requires: Pillow   (pip install pillow)

Usage:
    python3 check_png.py png_4000/ --min-px 4000 --min-mp 4 --dpi 300
    python3 check_png.py png_4000/ --zip Cozy_Botanical_Set_5PNG.zip --max-zip-mb 20
    python3 check_png.py png_4000/ --pack out.zip
    python3 check_png.py --zip out.zip --zip-only
    python3 check_png.py png_4000/ --json > qa_report.json

Exit codes: 0 = no FAIL, 1 = at least one FAIL, 2 = usage error.

Part of Cozy Digital Studio - AI Agent Skills Pro Pack. Single-seat commercial license.
"""
from __future__ import annotations

import argparse
import fnmatch
import json
import os
import sys
import zipfile

from PIL import Image

try:
    Image.MAX_IMAGE_PIXELS = None
except Exception:
    pass


def collect(path: str, glob_pat: str):
    if os.path.isfile(path):
        return [path] if os.path.basename(path).lower().endswith(".png") else []
    out = []
    for root, _dirs, names in os.walk(path):
        for n in sorted(names):
            if n.lower().endswith(".png") and fnmatch.fnmatch(n, glob_pat):
                out.append(os.path.join(root, n))
    return sorted(out)


def check_png(path: str, args) -> dict:
    res = {"file": path, "name": os.path.basename(path), "checks": [], "status": "PASS"}

    def add(level, code, msg):
        res["checks"].append({"level": level, "code": code, "message": msg})
        if level == "FAIL":
            res["status"] = "FAIL"
        elif level == "WARN" and res["status"] == "PASS":
            res["status"] = "WARN"

    try:
        im = Image.open(path)
        im.load()
    except Exception as exc:
        add("FAIL", "OPEN", f"cannot open PNG: {exc}")
        return res

    w, h = im.size
    mp = round(w * h / 1_000_000, 2)
    res.update({"width": w, "height": h, "mp": mp, "mode": im.mode})

    # mode / alpha
    has_alpha = im.mode in ("RGBA", "LA", "PA") or (im.mode == "P" and "transparency" in im.info)
    if not has_alpha:
        add("FAIL", "NO_ALPHA", f"no alpha channel (mode {im.mode}); export RGBA with transparency")
    elif im.mode not in ("RGBA", "LA"):
        add("WARN", "ALPHA_MODE", f"alpha present but mode is {im.mode}; RGBA is the safest delivery mode")

    # pixel size
    long_edge = max(w, h)
    short_edge = min(w, h)
    if long_edge < args.min_px:
        add("FAIL", "MIN_PX", f"long edge {long_edge}px < required {args.min_px}px")
    if mp < args.min_mp:
        add("FAIL", "MIN_MP", f"{mp} MP < required {args.min_mp} MP")
    if args.square and w != h:
        add("WARN", "NOT_SQUARE", f"{w}x{h} is not square (many clipart listings expect square)")

    # DPI
    dpi = im.info.get("dpi")
    if dpi is None:
        add("FAIL" if args.strict_dpi else "WARN", "DPI_MISSING",
            f"no DPI metadata; expected {args.dpi} DPI (use save(..., dpi=({args.dpi},{args.dpi})))")
        res["dpi"] = None
    else:
        dx = round(float(dpi[0]), 1)
        res["dpi"] = dx
        if abs(dx - args.dpi) > 1:
            add("FAIL" if args.strict_dpi else "WARN", "DPI_VALUE",
                f"DPI metadata is {dx}; expected {args.dpi}")

    # ICC
    icc = im.info.get("icc_profile")
    res["icc"] = bool(icc)
    if not icc:
        add("WARN", "ICC_MISSING", "no ICC profile embedded; embed sRGB for consistent colour")

    # alpha analysis
    if has_alpha:
        rgba = im.convert("RGBA")
        a = rgba.getchannel("A")
        hist = a.histogram()
        total = w * h
        transparent = hist[0]
        opaque = hist[255]
        semi = total - transparent - opaque
        res["alpha_pct"] = round(100.0 * transparent / total, 1)
        res["edge_pct"] = round(100.0 * semi / total, 2)

        if transparent == 0:
            add("FAIL", "OPAQUE", "no transparent pixels — is the background really transparent?")
        elif transparent / total > 0.99:
            add("FAIL", "EMPTY", "more than 99% of the canvas is transparent — image looks empty")

        bbox = a.getbbox()
        if bbox is None:
            add("FAIL", "NO_BBOX", "alpha channel is completely empty")
        else:
            left, top, right, bottom = bbox
            margins = {"left": left, "top": top, "right": w - right, "bottom": h - bottom}
            res["bbox"] = list(bbox)
            res["margins"] = margins
            touching = [k for k, v in margins.items() if v == 0]
            if touching:
                add("WARN", "EDGE_TOUCH", f"artwork touches canvas edge ({', '.join(touching)}); add padding")
            # halo score on semi-transparent edge pixels (PIL-only, fast)
            if semi > 0:
                from PIL import ImageChops

                small = rgba
                # downsample only for very large images to keep memory bounded
                if max(w, h) > 4000:
                    scale = 4000 / max(w, h)
                    small = rgba.resize((max(1, int(w * scale)), max(1, int(h * scale))), Image.BILINEAR)
                r_ch, g_ch, b_ch, a_ch = small.split()
                edge_mask = a_ch.point(lambda v: 255 if 0 < v < 250 else 0)
                min_rgb = ImageChops.darker(ImageChops.darker(r_ch, g_ch), b_ch)
                white_mask = min_rgb.point(lambda v: 255 if v > 230 else 0)
                both = ImageChops.multiply(edge_mask, white_mask)
                edge = edge_mask.histogram()[255]
                whiteish = both.histogram()[255]
                halo = (100.0 * whiteish / edge) if edge else 0.0
                res["halo_pct"] = round(halo, 1)
                if halo > args.max_halo_fail:
                    add("FAIL", "HALO", f"white-halo score {halo:.1f}% > {args.max_halo_fail}% — run decontamination first")
                elif halo > args.max_halo_warn:
                    add("WARN", "HALO", f"white-halo score {halo:.1f}% > {args.max_halo_warn}% — check on a dark background")
            else:
                res["halo_pct"] = 0.0
    return res


def check_zip(path: str, max_mb: float, expected_count: int | None = None) -> dict:
    out = {"file": path, "checks": [], "status": "PASS"}

    def add(level, code, msg):
        out["checks"].append({"level": level, "code": code, "message": msg})
        if level == "FAIL":
            out["status"] = "FAIL"
        elif level == "WARN" and out["status"] == "PASS":
            out["status"] = "WARN"

    if not os.path.exists(path):
        add("FAIL", "ZIP_MISSING", "zip file does not exist")
        return out
    size = os.path.getsize(path)
    out["size_bytes"] = size
    out["size_mb"] = round(size / (1024 * 1024), 2)
    if size >= max_mb * 1024 * 1024:
        add("FAIL", "ZIP_TOO_BIG", f"zip is {out['size_mb']} MB ≥ limit {max_mb} MB — compress harder or split")

    try:
        with zipfile.ZipFile(path) as zf:
            bad = zf.testzip()
            if bad is not None:
                add("FAIL", "ZIP_CRC", f"corrupt member: {bad}")
            infos = [i for i in zf.infolist() if not i.is_dir()]
            out["entries"] = len(infos)
            out["uncompressed_mb"] = round(sum(i.file_size for i in infos) / (1024 * 1024), 2)
            out["largest_entry"] = max(infos, key=lambda i: i.file_size).filename if infos else None
            if expected_count is not None and len(infos) != expected_count:
                add("WARN", "ZIP_COUNT", f"zip has {len(infos)} files but {expected_count} PNG were checked")
    except zipfile.BadZipFile as exc:
        add("FAIL", "ZIP_BAD", f"not a valid zip: {exc}")
    return out


def pack_zip(files, out_path: str, base_dir: str):
    os.makedirs(os.path.dirname(os.path.abspath(out_path)) or ".", exist_ok=True)
    base_dir = os.path.abspath(base_dir) if os.path.isdir(base_dir) else os.path.dirname(os.path.abspath(base_dir))
    with zipfile.ZipFile(out_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for f in files:
            arc = os.path.relpath(os.path.abspath(f), base_dir).replace(os.sep, "/")
            zf.write(f, arcname=arc)


def main(argv=None):
    ap = argparse.ArgumentParser(description="Pre-flight check for print-ready PNGs and delivery ZIPs.")
    ap.add_argument("input", nargs="?", default="", help="PNG file or folder")
    ap.add_argument("--glob", default="*.png", help="Filename pattern for folder input (default *.png)")
    ap.add_argument("--min-px", type=int, default=2400, help="Minimum long-edge pixels (default 2400)")
    ap.add_argument("--min-mp", type=float, default=4.0, help="Minimum megapixels (default 4.0)")
    ap.add_argument("--dpi", type=int, default=300, help="Expected DPI metadata (default 300)")
    ap.add_argument("--strict-dpi", action="store_true", help="Treat a wrong/missing DPI as FAIL instead of WARN")
    ap.add_argument("--square", action="store_true", help="Warn if an image is not square")
    ap.add_argument("--max-halo-warn", type=float, default=2.0, help="Halo %% that triggers WARN (default 2)")
    ap.add_argument("--max-halo-fail", type=float, default=10.0, help="Halo %% that triggers FAIL (default 10)")
    ap.add_argument("--zip", default="", help="Existing ZIP to verify")
    ap.add_argument("--pack", default="", help="Create a ZIP at this path from the PNG files, then verify it")
    ap.add_argument("--max-zip-mb", type=float, default=20.0, help="ZIP size limit in MB (default 20)")
    ap.add_argument("--zip-only", action="store_true", help="Only check --zip, skip PNGs")
    ap.add_argument("--json", action="store_true", help="Print JSON report")
    args = ap.parse_args(argv)

    if not args.input and not args.zip:
        ap.print_help()
        return 2

    files = [] if (args.zip_only or not args.input) else collect(args.input, args.glob)
    if args.input and not args.zip_only and not files:
        print(f"error: no PNG files found at {args.input}", file=sys.stderr)
        return 2

    results = [check_png(f, args) for f in files]

    zip_path = args.pack or args.zip
    zip_report = None
    if args.pack:
        base = args.input if os.path.isdir(args.input) else os.path.dirname(os.path.abspath(args.input))
        pack_zip(files, args.pack, base)
        zip_report = check_zip(args.pack, args.max_zip_mb, expected_count=len(files))
    elif args.zip:
        zip_report = check_zip(args.zip, args.max_zip_mb, expected_count=(len(files) if files else None))

    fails = sum(1 for r in results if r["status"] == "FAIL") + (1 if zip_report and zip_report["status"] == "FAIL" else 0)
    warns = sum(1 for r in results if r["status"] == "WARN") + (1 if zip_report and zip_report["status"] == "WARN" else 0)
    passes = sum(1 for r in results if r["status"] == "PASS") + (1 if zip_report and zip_report["status"] == "PASS" else 0)

    if args.json:
        print(json.dumps({"png": results, "zip": zip_report,
                          "summary": {"pass": passes, "warn": warns, "fail": fails}},
                         ensure_ascii=False, indent=2))
        return 1 if fails else 0

    if results:
        print(f"check_png — {len(results)} PNG · rules: min {args.min_px}px / {args.min_mp}MP / {args.dpi} DPI")
        hdr = f"{'file':<32} {'px':<11} {'MP':>5} {'dpi':>5} {'icc':>3} {'alpha%':>6} {'margins l,t,r,b':<20} {'halo%':>5} {'verdict':>7}"
        print(hdr)
        print("-" * len(hdr))
        for r in results:
            px = f"{r.get('width', '?')}x{r.get('height', '?')}"
            dpi = str(r.get("dpi")) if r.get("dpi") is not None else "—"
            icc = "yes" if r.get("icc") else "NO"
            apct = f"{r.get('alpha_pct', 0):.1f}"
            m = r.get("margins")
            margins = f"{m['left']},{m['top']},{m['right']},{m['bottom']}" if m else "—"
            halo = f"{r.get('halo_pct', 0):.1f}"
            print(f"{r['name']:<32} {px:<11} {r.get('mp', 0):>5.2f} {dpi:>5} {icc:>3} {apct:>6} {margins:<20} {halo:>5} {r['status']:>7}")
        print()
        for r in results:
            if r["checks"]:
                print(f"{r['name']}:")
                for c in r["checks"]:
                    print(f"  [{c['level']}] {c['code']}: {c['message']}")
        print()

    if zip_report:
        z = zip_report
        print(f"ZIP: {z['file']} · {z.get('size_mb', '?')} MB (limit {args.max_zip_mb} MB) · "
              f"{z.get('entries', '?')} files · uncompressed {z.get('uncompressed_mb', '?')} MB — {z['status']}")
        for c in z["checks"]:
            print(f"  [{c['level']}] {c['code']}: {c['message']}")
        print()

    print(f"Result: {passes} PASS · {warns} WARN · {fails} FAIL")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
