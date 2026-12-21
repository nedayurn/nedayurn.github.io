/* Cozy Digital Art Studio — 2027 Goal & Habit Scoreboard Generator
   Builds one self-contained SVG (in millimetres) from four quarterly goals and
   five habits, shows it as the live preview, prints it to PDF and downloads it
   as an .svg file. No dependencies, no analytics, no server.

   Exposed for tests:
     window.CozyScoreboard = { defaults, normalize, wrapText, buildSvg, buildScoreboard, pageDims, QUARTERS } */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) { module.exports = api; }
  if (root) { root.CozyScoreboard = api; }
  if (typeof document !== 'undefined' && api.init) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', api.init);
    else api.init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  var FONT = "-apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif";
  var INK = '#1E2A44';
  var BODY = '#41505F';
  var MUTED = '#5C6B62';
  var GREEN = '#2E6B4F';
  var GREEN_SOFT = '#E7EFE9';
  var SOFT = '#FBFAF6';
  var CREAM = '#F7F5F0';
  var LINE = '#DCD7CB';
  var HAIR = '#E7E2D7';
  var DOT = '#B9B3A5';
  var FAINT = '#CFC9BB';

  var QUARTERS = [
    { label: 'Q1', range: 'Jan – Mar' },
    { label: 'Q2', range: 'Apr – Jun' },
    { label: 'Q3', range: 'Jul – Sep' },
    { label: 'Q4', range: 'Oct – Dec' }
  ];
  var MONTHS_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

  var PAGES = {
    a4: { w: 297, h: 210, pw: 210, ph: 297, label: 'A4' },
    letter: { w: 279.4, h: 215.9, pw: 215.9, ph: 279.4, label: 'US Letter' }
  };

  function pageDims(pageSize, orientation) {
    var p = PAGES[pageSize === 'letter' ? 'letter' : 'a4'];
    if (orientation === 'portrait') {
      return { w: p.pw, h: p.ph, label: p.label, orientation: 'portrait', cssSize: p.label + ' portrait', filename: (pageSize === 'letter' ? 'letter' : 'a4') + '-portrait' };
    }
    return { w: p.w, h: p.h, label: p.label, orientation: 'landscape', cssSize: p.label + ' landscape', filename: (pageSize === 'letter' ? 'letter' : 'a4') + '-landscape' };
  }

  function defaults() {
    return {
      year: '2027',
      title: 'Goal & Habit Scoreboard',
      name: '',
      goals: [
        'Finish the first draft of my portfolio',
        'Save $1,000 toward my moving fund',
        'Run a 5K without stopping',
        'Read 12 books and review each one'
      ],
      habits: [
        'Drink 2 L of water',
        'Walk 8,000 steps',
        'Read 20 pages',
        'Study or practise 1 hour',
        'Lights out before 11 pm'
      ],
      pageSize: 'a4',
      orientation: 'landscape'
    };
  }

  function normalize(state) {
    var s = state || {};
    var d = defaults();
    var year = String(s.year == null ? d.year : s.year).replace(/[^0-9]/g, '').slice(0, 4) || d.year;
    var goals = [];
    var habits = [];
    for (var i = 0; i < 4; i++) goals.push(String((s.goals || [])[i] == null ? '' : s.goals[i]).replace(/\s+/g, ' ').trim());
    for (var j = 0; j < 5; j++) habits.push(String((s.habits || [])[j] == null ? '' : s.habits[j]).replace(/\s+/g, ' ').trim());
    return {
      year: year,
      title: String(s.title == null ? d.title : s.title).replace(/\s+/g, ' ').trim() || d.title,
      name: String(s.name == null ? '' : s.name).replace(/\s+/g, ' ').trim(),
      goals: goals,
      habits: habits,
      pageSize: s.pageSize === 'letter' ? 'letter' : 'a4',
      orientation: s.orientation === 'portrait' ? 'portrait' : 'landscape'
    };
  }

  function escXml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  }

  /* Rough advance width of one character in em — Latin ~0.5, CJK / Hangul 1.0. */
  function charEm(ch) {
    var code = ch.charCodeAt(0);
    var cjk = (code >= 0x1100 && code <= 0x115F) || (code >= 0x2E80 && code <= 0xA4CF) ||
      (code >= 0xAC00 && code <= 0xD7A3) || (code >= 0xF900 && code <= 0xFAFF) ||
      (code >= 0xFF00 && code <= 0xFF60);
    if (cjk) return 1.0;
    if (ch === ' ') return 0.3;
    if ('ilI.,:;\'|!'.indexOf(ch) >= 0) return 0.28;
    if ('mwMW@'.indexOf(ch) >= 0) return 0.8;
    if (ch >= 'A' && ch <= 'Z') return 0.62;
    if (ch >= '0' && ch <= '9') return 0.56;
    return 0.5;
  }

  function measureText(text, fontSize, factor) {
    var w = 0;
    var s = String(text == null ? '' : text);
    for (var i = 0; i < s.length; i++) w += charEm(s.charAt(i));
    return w * fontSize * (factor || 1);
  }

  /* Shrink a single-line headline so a long title (including Korean) still reads whole. */
  function fitFont(text, maxWidthMm, baseSize, minSize) {
    var w = measureText(text, baseSize, 1.1);
    if (w <= maxWidthMm || w <= 0) return baseSize;
    var size = baseSize * (maxWidthMm / w);
    return Math.max(minSize, Math.floor(size * 10) / 10);
  }

  /* Word-wrap to a width in millimetres, capped at maxLines with an ellipsis.
     The 1.1 width factor covers bold/semibold weights, which run about 10% wider
     than the regular-weight advance estimates in charEm. */
  function wrapText(text, maxWidthMm, fontSizeMm, maxLines) {
    var clean = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
    if (!clean) return [];
    var words = clean.split(' ');
    var lines = [];
    var cur = '';
    var spaceW = measureText(' ', fontSizeMm, 1.1);

    function pushLong(word) {
      var chunk = '';
      for (var i = 0; i < word.length; i++) {
        var next = chunk + word.charAt(i);
        if (chunk && measureText(next, fontSizeMm, 1.1) > maxWidthMm) {
          lines.push(chunk);
          chunk = word.charAt(i);
        } else {
          chunk = next;
        }
      }
      return chunk;
    }

    for (var w = 0; w < words.length; w++) {
      var word = words[w];
      if (!word) continue;
      var wordW = measureText(word, fontSizeMm, 1.1);
      if (wordW > maxWidthMm) {
        if (cur) { lines.push(cur); cur = ''; }
        cur = pushLong(word);
        continue;
      }
      if (!cur) {
        cur = word;
      } else if (measureText(cur, fontSizeMm, 1.1) + spaceW + wordW <= maxWidthMm) {
        cur += ' ' + word;
      } else {
        lines.push(cur);
        cur = word;
      }
    }
    if (cur) lines.push(cur);

    if (maxLines && lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      var last = lines[maxLines - 1];
      var ell = '…';
      while (last.length > 1 && measureText(last + ell, fontSizeMm, 1.1) > maxWidthMm) {
        last = last.slice(0, -1);
      }
      last = last.replace(/[\s,.;:–-]+$/, '');
      lines[maxLines - 1] = last + ell;
    }
    return lines;
  }

  function textEl(x, y, size, fill, weight, content, extra) {
    return '<text x="' + r2(x) + '" y="' + r2(y) + '" font-family="' + FONT + '" font-size="' + r2(size) +
      '" font-weight="' + (weight || 400) + '" fill="' + fill + '"' + (extra ? ' ' + extra : '') + '>' +
      escXml(content) + '</text>';
  }

  function r2(n) {
    return Math.round((Number(n) || 0) * 100) / 100;
  }

  /* Build the scoreboard SVG string plus its page metadata. */
  function buildScoreboard(input) {
    var s = normalize(input);
    var dims = pageDims(s.pageSize, s.orientation);
    var W = dims.w, H = dims.h;
    var portrait = s.orientation === 'portrait';
    var m = 10;
    var out = [];

    out.push('<rect x="0" y="0" width="' + r2(W) + '" height="' + r2(H) + '" fill="#FFFFFF"/>');

    /* ---------- header ---------- */
    var badgeW = portrait ? 38 : 42;
    var badgeH = 20;
    var badgeX = m, badgeY = m;
    out.push('<rect x="' + r2(badgeX) + '" y="' + r2(badgeY) + '" width="' + badgeW + '" height="' + badgeH + '" rx="3.2" fill="' + GREEN_SOFT + '"/>');
    var yearFont = portrait ? 11 : 12;
    out.push(textEl(badgeX + badgeW / 2, badgeY + badgeH / 2 + yearFont * 0.35, yearFont, GREEN, 800, s.year, 'text-anchor="middle" letter-spacing="0.4"'));

    var titleX = badgeX + badgeW + (portrait ? 5 : 6);
    var titleFontBase = portrait ? 7.2 : 8.2;
    var titleMaxW = W - m - titleX - (portrait ? 60 : 66);
    var titleFont = fitFont(s.title, titleMaxW, titleFontBase, 5.2);
    var titleLine = wrapText(s.title, titleMaxW, titleFont, 1);
    out.push(textEl(titleX, m + 8.2, titleFont, INK, 800, titleLine.length ? titleLine[0] : s.title, 'letter-spacing="0.05"'));
    var sub = s.name ? s.name + ' · ' + s.year : 'Year at a glance · ' + s.year;
    var subLine = wrapText(sub, W - m - titleX - (portrait ? 50 : 56), portrait ? 3.3 : 3.5, 1);
    out.push(textEl(titleX, m + 15.4, portrait ? 3.3 : 3.5, MUTED, 700, subLine.length ? subLine[0] : sub));

    out.push(textEl(W - m, m + 8.2, portrait ? 3.0 : 3.3, MUTED, 700, 'JANUARY – DECEMBER ' + s.year, 'text-anchor="end" letter-spacing="0.25"'));
    out.push(textEl(W - m, m + 15.4, portrait ? 2.8 : 3.0, MUTED, 400, '4 goals · 5 habits · 12 months', 'text-anchor="end"'));

    /* ---------- quarterly goals ---------- */
    var gTop = m + 22 + (portrait ? 4 : 3);
    out.push(textEl(m, gTop + 2.6, 2.7, GREEN, 800, 'QUARTERLY GOALS', 'letter-spacing="0.5"'));

    var gap = 4;
    var cardsTop = gTop + 5;
    var cardW, cardH, cols;
    if (portrait) {
      cols = 2;
      cardW = (W - 2 * m - gap) / cols;
      cardH = 42;
    } else {
      cols = 4;
      cardW = (W - 2 * m - gap * (cols - 1)) / cols;
      cardH = 56;
    }
    var cardFont = portrait ? 3.5 : 3.7;
    var cardLineH = portrait ? 5.0 : 5.2;
    var maxGoalLines = Math.max(1, Math.floor((cardH - 25) / cardLineH));

    for (var g = 0; g < 4; g++) {
      var cx = m + (g % cols) * (cardW + gap);
      var cy = cardsTop + Math.floor(g / cols) * (cardH + gap);
      out.push('<rect x="' + r2(cx) + '" y="' + r2(cy) + '" width="' + r2(cardW) + '" height="' + r2(cardH) + '" rx="3" fill="' + SOFT + '" stroke="' + LINE + '" stroke-width="0.3"/>');

      var pillX = cx + 4, pillY = cy + 4;
      out.push('<rect x="' + r2(pillX) + '" y="' + r2(pillY) + '" width="12" height="6.2" rx="3.1" fill="' + GREEN_SOFT + '"/>');
      out.push(textEl(pillX + 6, pillY + 3.1 + 1.15, 3.3, GREEN, 800, QUARTERS[g].label, 'text-anchor="middle"'));
      out.push(textEl(pillX + 15, pillY + 3.1 + 1.0, 2.7, MUTED, 700, QUARTERS[g].range, 'letter-spacing="0.15"'));

      var goalLines = wrapText(s.goals[g], cardW - 8, cardFont, maxGoalLines);
      for (var gl = 0; gl < goalLines.length; gl++) {
        out.push(textEl(cx + 4, cy + 16.5 + gl * cardLineH, cardFont, INK, 600, goalLines[gl]));
      }

      var boxY = cy + cardH - 7.2;
      out.push('<rect x="' + r2(cx + 4) + '" y="' + r2(boxY) + '" width="3.2" height="3.2" rx="0.7" fill="#FFFFFF" stroke="' + DOT + '" stroke-width="0.35"/>');
      out.push(textEl(cx + 8.6, boxY + 2.7, 2.6, MUTED, 700, 'DONE'));
    }

    var goalsBottom = cardsTop + (portrait ? (cardH * 2 + gap) : cardH);

    /* ---------- habit scoreboard ---------- */
    var hTop = goalsBottom + (portrait ? 5 : 6);
    out.push(textEl(m, hTop + 2.6, 2.7, GREEN, 800, 'HABIT SCOREBOARD', 'letter-spacing="0.5"'));
    out.push(textEl(W - m, hTop + 2.6, 2.5, MUTED, 400, 'Colour one dot for every month you kept the habit', 'text-anchor="end"'));

    var gridTop = hTop + 5;
    var gridLeft = m;
    var gridW = W - 2 * m;
    var nameW = portrait ? 56 : 74;
    var totalW = portrait ? 14 : 18;
    var monthW = (gridW - nameW - totalW) / 12;
    var monthStartX = gridLeft + nameW;
    var totalX = gridLeft + gridW - totalW;
    var headH = portrait ? 9 : 8;
    var rowH = portrait ? 14.5 : 12.2;
    var footReserve = 14;
    var contentBottom = H - footReserve;
    var gridBottom = gridTop + headH + 5 * rowH;

    /* header row */
    out.push('<rect x="' + r2(gridLeft) + '" y="' + r2(gridTop) + '" width="' + r2(gridW) + '" height="' + r2(headH) + '" rx="2.4" fill="' + GREEN_SOFT + '"/>');
    out.push(textEl(gridLeft + 3.5, gridTop + headH / 2 + 0.95, 2.6, GREEN, 800, 'HABIT', 'letter-spacing="0.35"'));
    for (var mIdx = 0; mIdx < 12; mIdx++) {
      out.push(textEl(monthStartX + (mIdx + 0.5) * monthW, gridTop + headH / 2 + 0.9, portrait ? 2.2 : 2.4, BODY, 700, MONTHS_SHORT[mIdx], 'text-anchor="middle"'));
    }
    out.push(textEl(totalX + totalW / 2, gridTop + headH / 2 + 0.9, portrait ? 2.2 : 2.4, BODY, 700, 'TOTAL', 'text-anchor="middle"'));

    var habitFont = portrait ? 3.1 : 3.4;
    var dotR = Math.min(monthW * 0.2, rowH * 0.24, 3.0);
    for (var hIdx = 0; hIdx < 5; hIdx++) {
      var ry = gridTop + headH + hIdx * rowH;
      out.push('<rect x="' + r2(gridLeft) + '" y="' + r2(ry) + '" width="' + r2(gridW) + '" height="' + r2(rowH) + '" fill="' + (hIdx % 2 === 0 ? SOFT : '#FFFFFF') + '" stroke="' + HAIR + '" stroke-width="0.3"/>');

      var hLines = wrapText(s.habits[hIdx], nameW - 7, habitFont, 2);
      if (hLines.length === 0) {
        out.push('<line x1="' + r2(gridLeft + 4) + '" y1="' + r2(ry + rowH / 2 + 1.2) + '" x2="' + r2(gridLeft + nameW - 4) + '" y2="' + r2(ry + rowH / 2 + 1.2) + '" stroke="' + FAINT + '" stroke-width="0.3" stroke-dasharray="0.8 1.4"/>');
      } else if (hLines.length === 1) {
        out.push(textEl(gridLeft + 4, ry + rowH / 2 + habitFont * 0.35, habitFont, INK, 700, hLines[0]));
      } else {
        out.push(textEl(gridLeft + 4, ry + rowH / 2 - 0.9, habitFont, INK, 700, hLines[0]));
        out.push(textEl(gridLeft + 4, ry + rowH / 2 + 0.9 + habitFont * 0.9, habitFont, INK, 700, hLines[1]));
      }

      for (var d = 0; d < 12; d++) {
        out.push('<circle cx="' + r2(monthStartX + (d + 0.5) * monthW) + '" cy="' + r2(ry + rowH / 2) + '" r="' + r2(dotR) + '" fill="#FFFFFF" stroke="' + DOT + '" stroke-width="0.35"/>');
      }
      var totW = totalW - 7;
      var totH = Math.min(5.2, rowH * 0.42);
      out.push('<rect x="' + r2(totalX + 3.5) + '" y="' + r2(ry + rowH / 2 - totH / 2) + '" width="' + r2(totW) + '" height="' + r2(totH) + '" rx="1.2" fill="#FFFFFF" stroke="' + LINE + '" stroke-width="0.35"/>');
    }

    /* ---------- notes / reward box when there is room ---------- */
    var notesTop = gridBottom + 4;
    var notesH = contentBottom - notesTop;
    if (notesH >= 12) {
      out.push('<rect x="' + r2(gridLeft) + '" y="' + r2(notesTop) + '" width="' + r2(gridW) + '" height="' + r2(notesH) + '" rx="3" fill="' + SOFT + '" stroke="' + LINE + '" stroke-width="0.3"/>');
      out.push(textEl(gridLeft + 4.5, notesTop + 4.8, 2.6, GREEN, 800, 'REWARD WHEN A FULL MONTH IS DONE & NOTES', 'letter-spacing="0.4"'));
      var lineGap = notesH > 30 ? 7.2 : 5.4;
      var maxLines = Math.max(0, Math.floor((notesH - 8.5) / lineGap));
      maxLines = Math.min(maxLines, notesH > 30 ? 6 : 1);
      for (var ln = 1; ln <= maxLines; ln++) {
        var ly = notesTop + 4.8 + ln * lineGap + 1.6;
        if (ly > notesTop + notesH - 1.5) break;
        out.push('<line x1="' + r2(gridLeft + 4.5) + '" y1="' + r2(ly) + '" x2="' + r2(gridLeft + gridW - 4.5) + '" y2="' + r2(ly) + '" stroke="' + FAINT + '" stroke-width="0.3" stroke-dasharray="0.7 1.5"/>');
      }
    }

    /* ---------- footer ---------- */
    out.push(textEl(m, H - 5, 2.3, '#98A29B', 700, 'COZY DIGITAL ART STUDIO · FREE ' + s.year + ' GOAL & HABIT SCOREBOARD', 'letter-spacing="0.3"'));
    out.push(textEl(W - m, H - 5, 2.3, '#98A29B', 400, 'nedayurn.github.io', 'text-anchor="end"'));

    var wAttr = r2(W) + 'mm';
    var hAttr = r2(H) + 'mm';
    var aria = s.year + ' goal and habit scoreboard — four quarterly goals and five habits with twelve monthly dots';
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + wAttr + '" height="' + hAttr + '" viewBox="0 0 ' + r2(W) + ' ' + r2(H) +
      '" role="img" aria-label="' + escXml(aria) + '" class="sheet-svg">' + out.join('') + '</svg>';

    return {
      svg: svg,
      widthMm: W,
      heightMm: H,
      pageLabel: dims.label,
      orientation: dims.orientation,
      cssSize: dims.cssSize,
      filename: s.year + '-goal-habit-scoreboard-' + dims.filename + '.svg',
      state: s
    };
  }

  function buildSvg(input) {
    return buildScoreboard(input).svg;
  }

  /* ------------------------------------------------------------------ */
  /* UI                                                                  */
  /* ------------------------------------------------------------------ */
  var KEY = 'cozy-scoreboard-v1';

  function readForm() {
    var g = function (id) { var el = document.getElementById(id); return el ? el.value : ''; };
    var goals = [], habits = [];
    for (var i = 1; i <= 4; i++) goals.push(g('goal' + i));
    for (var j = 1; j <= 5; j++) habits.push(g('habit' + j));
    return {
      year: g('sbYear'),
      title: g('sbTitle'),
      name: g('sbName'),
      goals: goals,
      habits: habits,
      pageSize: g('sbPageSize'),
      orientation: g('sbOrientation')
    };
  }

  function syncForm(s) {
    var set = function (id, v) { var el = document.getElementById(id); if (el) el.value = v; };
    set('sbYear', s.year);
    set('sbTitle', s.title);
    set('sbName', s.name);
    set('sbPageSize', s.pageSize);
    set('sbOrientation', s.orientation);
    for (var i = 0; i < 4; i++) set('goal' + (i + 1), s.goals[i] || '');
    for (var j = 0; j < 5; j++) set('habit' + (j + 1), s.habits[j] || '');
  }

  function setPrintRule(board) {
    var el = document.getElementById('page-rule');
    if (!el) {
      el = document.createElement('style');
      el.id = 'page-rule';
      document.head.appendChild(el);
    }
    el.textContent = '@page{ size:' + board.cssSize + '; margin:0; } ' +
      '@media print{ #scoreboard-preview svg{ width:' + r2(board.widthMm) + 'mm !important; height:' + r2(board.heightMm) +
      'mm !important; max-width:none !important; } }';
  }

  var lastBoard = null;

  function paint(state) {
    var target = document.getElementById('scoreboard-preview');
    if (!target) return null;
    var board = buildScoreboard(state);
    lastBoard = board;
    target.innerHTML = board.svg;
    setPrintRule(board);
    var meta = document.getElementById('pageMeta');
    if (meta) {
      meta.textContent = board.pageLabel + ' ' + board.orientation + ' · ' + r2(board.widthMm) + ' × ' + r2(board.heightMm) + ' mm · 1 page';
    }
    return board;
  }

  function save(state) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  function load() {
    var base = defaults();
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var saved = JSON.parse(raw);
        if (saved && typeof saved === 'object') {
          ['year', 'title', 'name', 'pageSize', 'orientation'].forEach(function (k) {
            if (saved[k] !== undefined && saved[k] !== null) base[k] = saved[k];
          });
          if (saved.goals && saved.goals.length) base.goals = [0, 1, 2, 3].map(function (i) { return saved.goals[i] || ''; });
          if (saved.habits && saved.habits.length) base.habits = [0, 1, 2, 3, 4].map(function (i) { return saved.habits[i] || ''; });
        }
      }
    } catch (e) {}
    return base;
  }

  function downloadSvg(board) {
    var data = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n' + board.svg;
    var blob = new Blob([data], { type: 'image/svg+xml;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = board.filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 300);
  }

  function init() {
    var app = document.getElementById('scoreboard-app');
    if (!app) return;
    var state = normalize(load());
    syncForm(state);
    paint(state);

    var timer = null;
    function schedule() {
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () {
        timer = null;
        state = readForm();
        paint(state);
        save(state);
      }, 140);
    }
    app.addEventListener('input', schedule);
    app.addEventListener('change', function () {
      if (timer) { clearTimeout(timer); timer = null; }
      state = readForm();
      paint(state);
      save(state);
    });

    var printBtn = document.getElementById('printBoard');
    if (printBtn) printBtn.addEventListener('click', function (ev) {
      ev.preventDefault();
      state = readForm();
      paint(state);
      window.print();
    });

    var svgBtn = document.getElementById('downloadSvg');
    if (svgBtn) svgBtn.addEventListener('click', function (ev) {
      ev.preventDefault();
      state = readForm();
      var board = paint(state);
      if (board) downloadSvg(board);
    });

    var sampleBtn = document.getElementById('fillSample');
    if (sampleBtn) sampleBtn.addEventListener('click', function (ev) {
      ev.preventDefault();
      state = defaults();
      syncForm(state);
      paint(state);
      save(state);
    });

    var resetBtn = document.getElementById('resetBoard');
    if (resetBtn) resetBtn.addEventListener('click', function (ev) {
      ev.preventDefault();
      state = defaults();
      state.goals = ['', '', '', ''];
      state.habits = ['', '', '', '', ''];
      state.name = '';
      syncForm(state);
      paint(state);
      save(state);
    });
  }

  return {
    defaults: defaults,
    normalize: normalize,
    wrapText: wrapText,
    measureText: measureText,
    fitFont: fitFont,
    buildSvg: buildSvg,
    buildScoreboard: buildScoreboard,
    pageDims: pageDims,
    QUARTERS: QUARTERS,
    MONTHS_SHORT: MONTHS_SHORT,
    init: init
  };
});
