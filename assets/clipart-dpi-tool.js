/* Cozy Digital Art Studio — Digital Clipart & Sticker Print Size / DPI Calculator
   Pure client-side maths. No dependencies, no analytics, no server.

   Exposed for tests:
     window.CozyClipartDpi = { analyze, fitOnPaper, paperFitAll, simplifyRatio, toInches, fromInches, PAPER_SIZES } */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) { module.exports = api; }
  if (root) { root.CozyClipartDpi = api; }
  if (typeof document !== 'undefined' && api.init) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', api.init);
    else api.init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  var IN_PER_CM = 1 / 2.54;
  var IN_PER_MM = 1 / 25.4;

  /* Sheet sizes in millimetres, portrait width × height. */
  var PAPER_SIZES = [
    { id: 'a4', name: 'A4', wMm: 210, hMm: 297, note: 'Sticker sheet, wall print, journal page' },
    { id: 'letter', name: 'US Letter', wMm: 215.9, hMm: 279.4, note: 'US / Canada sticker sheet & print' },
    { id: 'a5', name: 'A5', wMm: 148, hMm: 210, note: 'Journal insert, greeting card' },
    { id: 'a6', name: 'A6 card', wMm: 105, hMm: 148, note: 'Postcard, small card' },
    { id: 'photo4x6', name: '4 × 6 in', wMm: 101.6, hMm: 152.4, note: 'Photo print, postcard' },
    { id: 'photo5x7', name: '5 × 7 in', wMm: 127, hMm: 177.8, note: 'Greeting card, frame' },
    { id: 'sq8', name: '8 × 8 in', wMm: 203.2, hMm: 203.2, note: 'Scrapbook, square sticker sheet' },
    { id: 'photo8x10', name: '8 × 10 in', wMm: 203.2, hMm: 254, note: 'Frame print' }
  ];

  function toInches(value, unit) {
    var v = Number(value) || 0;
    if (unit === 'cm') return v * IN_PER_CM;
    if (unit === 'mm') return v * IN_PER_MM;
    return v;
  }

  function fromInches(inches, unit) {
    var v = Number(inches) || 0;
    if (unit === 'cm') return v * 2.54;
    if (unit === 'mm') return v * 25.4;
    return v;
  }

  function gcd(a, b) {
    a = Math.abs(Math.round(a));
    b = Math.abs(Math.round(b));
    while (b) { var t = b; b = a % b; a = t; }
    return a || 1;
  }

  /* Closest readable ratio label for a pixel pair, e.g. 2400×2400 -> "1:1". */
  function simplifyRatio(w, h) {
    var a = Math.round(Number(w) || 0);
    var b = Math.round(Number(h) || 0);
    if (a <= 0 || b <= 0) return { w: 0, h: 0, label: '—', decimal: 0 };
    var g = gcd(a, b);
    var rw = a / g, rh = b / g;
    var label;
    if (rw <= 40 && rh <= 40) label = rw + ':' + rh;
    else label = (Math.round((a / b) * 100) / 100) + ' : 1';
    return { w: rw, h: rh, label: label, decimal: Math.round((a / b) * 1000) / 1000 };
  }

  function analyze(input) {
    input = input || {};
    var w = Math.round(Number(input.widthPx) || 0);
    var h = Math.round(Number(input.heightPx) || 0);
    var dpi = Number(input.targetDpi) || 300;
    var unit = (input.unit === 'cm' || input.unit === 'mm') ? input.unit : 'in';
    var rawW = Number(input.printW) || 0;
    var rawH = Number(input.printH) || 0;

    if (w <= 0 || h <= 0 || dpi <= 0) {
      return { valid: false, reason: 'Enter a pixel width and height greater than zero.' };
    }

    var pwIn = rawW > 0 ? toInches(rawW, unit) : 0;
    var phIn = rawH > 0 ? toInches(rawH, unit) : 0;
    var hasPrintSize = pwIn > 0 || phIn > 0;
    var aspectLocked = false;
    if (pwIn > 0 && phIn <= 0) { phIn = pwIn * (h / w); aspectLocked = true; }
    if (phIn > 0 && pwIn <= 0) { pwIn = phIn * (w / h); aspectLocked = true; }
    if (!hasPrintSize) {
      pwIn = w / dpi;
      phIn = h / dpi;
    }

    var maxWIn = w / dpi;
    var maxHIn = h / dpi;

    var needW = pwIn * dpi;
    var needH = phIn * dpi;
    var requiredW = Math.max(1, Math.ceil(needW - 1e-9));
    var requiredH = Math.max(1, Math.ceil(needH - 1e-9));

    var actualDpiW = w / pwIn;
    var actualDpiH = h / phIn;
    var actualDpi = Math.min(actualDpiW, actualDpiH);
    var limitingSide = 'both';
    if (Math.abs(actualDpiW - actualDpiH) > 0.5) limitingSide = actualDpiW < actualDpiH ? 'width' : 'height';

    var ratio = actualDpi / dpi;
    var status = ratio >= 1 - 1e-9 ? 'ready' : (ratio >= 0.5 - 1e-9 ? 'warn' : 'low');
    var achievedPct = Math.round(ratio * 100);

    var canvasRatio = w / h;
    var printRatio = pwIn / phIn;
    var aspectDiffPct = Math.abs(canvasRatio - printRatio) / printRatio * 100;
    var aspectMismatch = hasPrintSize && !aspectLocked && aspectDiffPct > 1.5;

    /* Largest print that fits inside the requested box while keeping the canvas ratio. */
    var fitW, fitH;
    if (canvasRatio >= printRatio) {
      fitW = Math.min(pwIn, maxWIn);
      fitH = fitW / canvasRatio;
    } else {
      fitH = Math.min(phIn, maxHIn);
      fitW = fitH * canvasRatio;
    }

    var shortW = Math.max(0, requiredW - w);
    var shortH = Math.max(0, requiredH - h);

    return {
      valid: true,
      widthPx: w, heightPx: h, targetDpi: dpi, unit: unit,
      printWIn: pwIn, printHIn: phIn,
      hasPrintSize: hasPrintSize, aspectLocked: aspectLocked,
      maxWIn: maxWIn, maxHIn: maxHIn,
      maxWOut: fromInches(maxWIn, unit), maxHOut: fromInches(maxHIn, unit),
      requiredW: requiredW, requiredH: requiredH,
      actualDpiW: actualDpiW, actualDpiH: actualDpiH, actualDpi: actualDpi,
      limitingSide: limitingSide,
      status: status, achievedPct: achievedPct,
      aspectRatio: simplifyRatio(w, h),
      boxRatio: simplifyRatio(Math.round(pwIn * 100), Math.round(phIn * 100)),
      aspectDiffPct: aspectDiffPct, aspectMismatch: aspectMismatch,
      fitWIn: fitW, fitHIn: fitH, shortW: shortW, shortH: shortH
    };
  }

  /* How one paper size works for a given analysis result. */
  function fitOnPaper(paper, res) {
    var pw = paper.wMm / 25.4;
    var ph = paper.hMm / 25.4;
    var maxWIn = res.maxWIn;
    var maxHIn = res.maxHIn;

    /* Largest size at the target DPI that fits the sheet, allowing a 90° turn. */
    var best = { w: 0, h: 0, rotated: false };
    var orientations = [[pw, ph, false], [ph, pw, true]];
    for (var i = 0; i < orientations.length; i++) {
      var o = orientations[i];
      var scale = Math.min(1, o[0] / maxWIn, o[1] / maxHIn);
      var w = maxWIn * scale;
      var h = maxHIn * scale;
      if (w * h > best.w * best.h) best = { w: w, h: h, rotated: o[2] };
    }
    var fitsFull = Math.abs(best.w - maxWIn) < 1e-6 && Math.abs(best.h - maxHIn) < 1e-6;

    var targetFits;
    if (res.hasPrintSize) {
      targetFits = (res.printWIn <= pw + 1e-9 && res.printHIn <= ph + 1e-9) ||
        (res.printWIn <= ph + 1e-9 && res.printHIn <= pw + 1e-9);
    } else {
      targetFits = fitsFull;
    }

    var copies = null;
    if (res.hasPrintSize) {
      var c1 = Math.floor(pw / res.printWIn + 1e-9) * Math.floor(ph / res.printHIn + 1e-9);
      var c2 = Math.floor(pw / res.printHIn + 1e-9) * Math.floor(ph / res.printWIn + 1e-9);
      copies = Math.max(c1, c2);
    }

    return {
      paper: paper,
      sheetWIn: pw, sheetHIn: ph,
      fitsFull: fitsFull,
      targetFits: targetFits,
      maxWIn: best.w, maxHIn: best.h,
      rotated: best.rotated,
      copies: copies
    };
  }

  function paperFitAll(res) {
    return PAPER_SIZES.map(function (p) { return fitOnPaper(p, res); });
  }

  /* ------------------------------------------------------------------ */
  /* UI                                                                  */
  /* ------------------------------------------------------------------ */
  function fmt(n, d) {
    if (!isFinite(n)) return '—';
    var v = Math.round(n * Math.pow(10, d)) / Math.pow(10, d);
    return v.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: d });
  }
  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function unitLabel(unit) {
    return unit === 'cm' ? 'cm' : (unit === 'mm' ? 'mm' : 'in');
  }

  function readForm() {
    var g = function (id) { var el = document.getElementById(id); return el ? el.value : ''; };
    return {
      widthPx: g('pxWidth'),
      heightPx: g('pxHeight'),
      targetDpi: g('targetDpi') || 300,
      unit: g('printUnit') || 'in',
      printW: g('printW'),
      printH: g('printH')
    };
  }

  function paint(res) {
    var metrics = document.getElementById('metrics');
    var statusBox = document.getElementById('statusBox');
    var aspectNote = document.getElementById('aspectNote');
    var paperBody = document.getElementById('paperBody');
    if (!metrics || !statusBox || !aspectNote || !paperBody) return;

    if (!res.valid) {
      metrics.innerHTML = '<p class="hint" style="margin:0">' + esc(res.reason) + '</p>';
      statusBox.className = 'note-box info';
      statusBox.textContent = 'Enter a pixel width and height to check the print size.';
      aspectNote.textContent = '';
      paperBody.innerHTML = '';
      return;
    }

    var u = unitLabel(res.unit);
    var statusText = res.status === 'ready' ? 'Print-ready' : (res.status === 'warn' ? 'Low for 300 DPI print' : 'Too low to print');
    var statusClass = res.status === 'ready' ? 'good' : (res.status === 'warn' ? 'warn' : 'bad');

    var printLabel = fmt(res.printWIn, 2) + ' × ' + fmt(res.printHIn, 2) + ' in';
    var maxLabel = fmt(res.maxWOut, 1) + ' × ' + fmt(res.maxHOut, 1) + ' ' + u;

    metrics.innerHTML =
      '<div class="metric ' + statusClass + '"><span>Result at ' + fmt(res.targetDpi, 0) + ' DPI</span><strong>' + esc(statusText) + '</strong>' +
        '<small>' + fmt(res.achievedPct, 0) + '% of the target resolution</small></div>' +
      '<div class="metric ' + statusClass + '"><span>Actual DPI at ' + esc(printLabel) + '</span><strong>' + fmt(res.actualDpi, 0) + ' DPI</strong>' +
        '<small>limited by ' + (res.limitingSide === 'both' ? 'width &amp; height' : 'the ' + res.limitingSide) + '</small></div>' +
      '<div class="metric"><span>Max print size at ' + fmt(res.targetDpi, 0) + ' DPI</span><strong>' + esc(maxLabel) + '</strong>' +
        '<small>' + esc(fmt(res.widthPx, 0)) + ' × ' + esc(fmt(res.heightPx, 0)) + ' px ÷ ' + fmt(res.targetDpi, 0) + '</small></div>' +
      '<div class="metric"><span>Pixels needed for ' + esc(fmt(fromInches(res.printWIn, res.unit), u === 'in' ? 2 : 1)) + ' × ' + esc(fmt(fromInches(res.printHIn, res.unit), u === 'in' ? 2 : 1)) + ' ' + u + '</span>' +
        '<strong>' + esc(fmt(res.requiredW, 0)) + ' × ' + esc(fmt(res.requiredH, 0)) + ' px</strong>' +
        '<small>' + (res.status === 'ready' ? 'You have enough pixels' : 'You are short ' + fmt(res.shortW, 0) + ' × ' + fmt(res.shortH, 0) + ' px') + '</small></div>';

    if (res.status === 'ready') {
      statusBox.className = 'note-box ok';
      statusBox.innerHTML = '<strong>Yes — this prints cleanly at ' + fmt(res.targetDpi, 0) + ' DPI.</strong> ' +
        'Your ' + fmt(res.widthPx, 0) + ' × ' + fmt(res.heightPx, 0) + ' px file gives ' + fmt(res.actualDpi, 0) + ' DPI at ' +
        fmt(res.printWIn, 2) + ' × ' + fmt(res.printHIn, 2) + ' in — ' + (res.actualDpi >= res.targetDpi * 2 ? 'more than double the target, so it stays crisp even enlarged.' :
        (res.actualDpi >= res.targetDpi ? 'at or above the ' + fmt(res.targetDpi, 0) + ' DPI print standard.' : 'below the target.')) +
        ' You can go up to ' + maxLabel + ' at ' + fmt(res.targetDpi, 0) + ' DPI.';
    } else if (res.status === 'warn') {
      statusBox.className = 'note-box warn';
      statusBox.innerHTML = '<strong>Below the ' + fmt(res.targetDpi, 0) + ' DPI print standard (' + fmt(res.actualDpi, 0) + ' DPI).</strong> ' +
        'Fine for small stickers or cards viewed up close, but edges can look soft on a full-page print. ' +
        'Print at ' + maxLabel + ' or smaller to reach ' + fmt(res.targetDpi, 0) + ' DPI, or use a larger canvas.';
    } else {
      statusBox.className = 'note-box warn';
      statusBox.innerHTML = '<strong>Not enough pixels for ' + fmt(res.printWIn, 2) + ' × ' + fmt(res.printHIn, 2) + ' in at ' + fmt(res.targetDpi, 0) + ' DPI.</strong> ' +
        'It would print at about ' + fmt(res.actualDpi, 0) + ' DPI and look blurry or pixelated. ' +
        'Keep the print at ' + maxLabel + ' or smaller, or use an image at least ' +
        fmt(res.requiredW, 0) + ' × ' + fmt(res.requiredH, 0) + ' px.';
    }

    if (res.aspectLocked) {
      aspectNote.innerHTML = '<strong>Aspect ratio ' + esc(res.aspectRatio.label) + '.</strong> Only one side was entered, so the other side was matched to the canvas ratio (' + esc(res.aspectRatio.label) + ').';
    } else if (res.aspectMismatch) {
      aspectNote.innerHTML = '<strong>Aspect ratio ' + esc(res.aspectRatio.label) + ' (' + fmt(res.widthPx / res.heightPx, 2) + ' : 1) does not match the ' +
        esc(res.boxRatio.label) + ' print box.</strong> Stretched to fill it, the artwork is ' + fmt(res.aspectDiffPct, 1) + '% ' +
        (res.widthPx / res.heightPx > res.printWIn / res.printHIn ? 'wider' : 'narrower') + ' than the box. ' +
        'Without stretching, the largest undistorted print that fits is ' + fmt(res.fitWIn, 2) + ' × ' + fmt(res.fitHIn, 2) + ' in (with white space on the other sides).';
    } else {
      aspectNote.innerHTML = '<strong>Canvas ratio ' + esc(res.aspectRatio.label) + ' matches the ' + esc(res.boxRatio.label) + ' print box</strong> — no cropping or distortion.';
    }

    var rows = paperFitAll(res);
    paperBody.innerHTML = rows.map(function (r) {
      var fitsText = r.targetFits
        ? '<strong style="color:#2E6B4F">Yes</strong>' + (r.rotated ? ' (turned 90°)' : '')
        : (r.fitsFull ? '<strong style="color:#9A6B2E">Full size, turned 90°</strong>' : '<span style="color:#9A3B33">No — too small</span>');
      var maxText = fmt(r.maxWIn, 2) + ' × ' + fmt(r.maxHIn, 2) + ' in';
      var copiesText = r.copies === null ? '—' : (r.copies > 0 ? r.copies + ' per sheet' : '0');
      return '<tr>' +
        '<td><strong>' + esc(r.paper.name) + '</strong><br><span class="hint">' + esc(r.paper.note) + '</span></td>' +
        '<td>' + fmt(r.sheetWIn, 2) + ' × ' + fmt(r.sheetHIn, 2) + ' in<br><span class="hint">' + fmt(r.paper.wMm, 0) + ' × ' + fmt(r.paper.hMm, 0) + ' mm</span></td>' +
        '<td>' + fitsText + '</td>' +
        '<td>' + maxText + '</td>' +
        '<td>' + copiesText + '</td>' +
        '</tr>';
    }).join('');
  }

  function init() {
    var form = document.getElementById('dpi-form');
    if (!form) return;

    function update() {
      paint(analyze(readForm()));
    }

    form.addEventListener('input', update);
    form.addEventListener('change', update);

    /* Canvas presets */
    form.addEventListener('click', function (ev) {
      var btn = ev.target && ev.target.closest ? ev.target.closest('[data-preset]') : null;
      if (btn) {
        var p = btn.getAttribute('data-preset').split('x');
        document.getElementById('pxWidth').value = p[0];
        document.getElementById('pxHeight').value = p[1];
        update();
        return;
      }
      var sizeBtn = ev.target && ev.target.closest ? ev.target.closest('[data-size]') : null;
      if (sizeBtn) {
        var s = sizeBtn.getAttribute('data-size').split('x');
        document.getElementById('printUnit').value = 'in';
        document.getElementById('printW').value = s[0];
        document.getElementById('printH').value = s[1];
        update();
        return;
      }
      var dpiBtn = ev.target && ev.target.closest ? ev.target.closest('[data-dpi-preset]') : null;
      if (dpiBtn) {
        document.getElementById('targetDpi').value = dpiBtn.getAttribute('data-dpi-preset');
        update();
      }
    });

    var resetBtn = document.getElementById('resetTool');
    if (resetBtn) resetBtn.addEventListener('click', function (ev) {
      ev.preventDefault();
      document.getElementById('pxWidth').value = 2400;
      document.getElementById('pxHeight').value = 2400;
      document.getElementById('targetDpi').value = '300';
      document.getElementById('printUnit').value = 'in';
      document.getElementById('printW').value = 4;
      document.getElementById('printH').value = 4;
      update();
    });

    update();
  }

  return {
    analyze: analyze,
    fitOnPaper: fitOnPaper,
    paperFitAll: paperFitAll,
    simplifyRatio: simplifyRatio,
    toInches: toInches,
    fromInches: fromInches,
    PAPER_SIZES: PAPER_SIZES,
    init: init
  };
});
