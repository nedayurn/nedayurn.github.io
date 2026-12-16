/* Cozy Digital Art Studio — printable 2027 weekly planner generator
   Pure client-side date math + print CSS. No dependencies, no analytics, no server. */
(function () {
  'use strict';

  var KEY = 'cozy-planner-gen-v1';
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December'];
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  function pad(n) { return String(n).padStart(2, '0'); }
  function toISO(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function fromISO(iso) {
    var p = String(iso).split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }
  function addDays(d, n) {
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    x.setDate(x.getDate() + Number(n || 0));
    return x;
  }
  /* Move back to the wanted weekday (0 = Sunday, 1 = Monday). */
  function alignStart(d, weekStart) {
    var diff = (d.getDay() - weekStart + 7) % 7;
    return addDays(d, -diff);
  }
  function isoWeekNumber(d) {
    var date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    var dayNum = date.getUTCDay() || 7;
    date.setUTCDate(date.getUTCDate() + 4 - dayNum);
    var yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
    return Math.ceil((((date - yearStart) / 86400000) + 1) / 7);
  }

  function buildWeeks(startISO, weekStart, count) {
    var base = alignStart(fromISO(startISO), Number(weekStart));
    var weeks = [];
    for (var i = 0; i < count; i++) {
      var sd = addDays(base, i * 7);
      var days = [];
      for (var j = 0; j < 7; j++) days.push(addDays(sd, j));
      var ed = days[6];
      weeks.push({
        index: i + 1,
        weekNumber: isoWeekNumber(sd),
        start: toISO(sd),
        end: toISO(ed),
        days: days.map(toISO),
        startMonth: MONTHS[sd.getMonth()],
        endMonth: MONTHS[ed.getMonth()],
        startYear: sd.getFullYear(),
        endYear: ed.getFullYear()
      });
    }
    return weeks;
  }

  function rangeLabel(w) {
    var s = fromISO(w.start), e = fromISO(w.end);
    var left = MONTHS[s.getMonth()].slice(0, 3) + ' ' + s.getDate();
    var right = MONTHS[e.getMonth()].slice(0, 3) + ' ' + e.getDate() + ', ' + e.getFullYear();
    return left + ' – ' + right;
  }

  function titleMonth(w) {
    var s = fromISO(w.start), e = fromISO(w.end);
    if (s.getMonth() === e.getMonth()) return MONTHS[s.getMonth()] + ' ' + s.getFullYear();
    if (s.getFullYear() !== e.getFullYear()) return MONTHS[s.getMonth()] + ' ' + s.getFullYear() + ' / ' + MONTHS[e.getMonth()] + ' ' + e.getFullYear();
    return MONTHS[s.getMonth()] + ' / ' + MONTHS[e.getMonth()] + ' ' + s.getFullYear();
  }

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function defaults() {
    return {
      start: '2027-01-04',
      weeks: 4,
      weekStart: 1,
      pageSize: 'a4',
      todoLines: 8,
      focusLines: 3,
      habits: ['Water', 'Walk 30 min', 'Study 1 hour', 'Read 10 pages', 'Sleep before 11pm'],
      habitsOn: true,
      notesOn: true,
      focusOn: true
    };
  }

  function lines(n, cls) {
    var out = '';
    for (var i = 0; i < n; i++) out += '<div class="ln"></div>';
    return out;
  }

  function renderPage(w, s, total) {
    var dayNames = s.weekStart === 1
      ? ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']
      : ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

    var dayRows = w.days.map(function (iso, i) {
      var d = fromISO(iso);
      var weekend = (d.getDay() === 0 || d.getDay() === 6);
      return '<div class="p-day' + (weekend ? ' we' : '') + '">' +
        '<div class="p-dn"><span>' + dayNames[i] + '</span><b>' + d.getDate() + '</b></div>' +
        '<div class="p-lines">' + lines(Number(s.todoLines), 'ln') + '</div>' +
        '</div>';
    }).join('');

    var focus = s.focusOn
      ? '<div class="p-focus"><h4>Top priorities this week</h4>' + lines(Number(s.focusLines), 'fl') + '</div>'
      : '';

    var habitCols = '';
    for (var i = 0; i < 7; i++) habitCols += '<th>' + DAY_SHORT[(Number(s.weekStart) + i) % 7].slice(0, 1) + '</th>';
    var habitRows = (s.habits || []).filter(function (h) { return String(h).trim() !== ''; }).map(function (h) {
      var cells = '';
      for (var k = 0; k < 7; k++) cells += '<td></td>';
      return '<tr><td class="h">' + esc(h) + '</td>' + cells + '</tr>';
    }).join('');
    var habits = (s.habitsOn && habitRows)
      ? '<div class="p-habits"><h4>Habit tracker</h4><table><colgroup><col style="width:34%">' +
        '<col style="width:9.4%"><col style="width:9.4%"><col style="width:9.4%"><col style="width:9.4%">' +
        '<col style="width:9.4%"><col style="width:9.4%"><col style="width:9.4%"></colgroup>' +
        '<thead><tr><th></th>' + habitCols +
        '</tr></thead><tbody>' + habitRows + '</tbody></table></div>'
      : '';

    var notes = s.notesOn
      ? '<div class="p-note"><h4>Notes &amp; next week</h4>' + lines(2, 'ln') + '</div>'
      : '';

    return '<div class="planner-page' + (s.pageSize === 'letter' ? ' letter' : '') + '">' +
      '<div class="p-head">' +
        '<div><div class="p-title">' + titleMonth(w) + '</div>' +
        '<div class="p-range">' + rangeLabel(w) + '</div></div>' +
        '<div class="p-week">Week ' + w.weekNumber + ' · ' + w.index + ' of ' + total + '</div>' +
      '</div>' +
      focus +
      '<div class="p-days">' + dayRows + '</div>' +
      habits + notes +
      '<div class="p-foot"><span>Cozy Digital Art Studio · free printable planner</span><span>nedayurn.github.io</span></div>' +
      '</div>';
  }

  function setPageRule(size) {
    var el = document.getElementById('page-rule');
    if (!el) {
      el = document.createElement('style');
      el.id = 'page-rule';
      document.head.appendChild(el);
    }
    el.textContent = '@page{ size:' + (size === 'letter' ? 'Letter portrait' : 'A4 portrait') +
      '; margin:' + (size === 'letter' ? '9mm 10mm' : '9mm 9mm') + '; }';
  }

  function readForm() {
    var g = function (id) { var el = document.getElementById(id); return el ? el.value : ''; };
    var c = function (id) { var el = document.getElementById(id); return el ? el.checked : false; };
    var habits = [];
    for (var i = 1; i <= 5; i++) habits.push(g('habit' + i));
    return {
      start: g('startDate') || defaults().start,
      weeks: Math.max(1, Math.min(53, Number(g('weekCount')) || 4)),
      weekStart: Number(g('weekStart')) || 1,
      pageSize: g('pageSize') || 'a4',
      todoLines: Math.max(3, Math.min(16, Number(g('todoLines')) || 8)),
      focusLines: Math.max(0, Math.min(6, Number(g('focusLines')) || 3)),
      habits: habits,
      habitsOn: c('habitsOn'),
      notesOn: c('notesOn'),
      focusOn: c('focusOn')
    };
  }

  function paint(s) {
    var target = document.getElementById('planner-pages');
    if (!target) return;
    var weeks = buildWeeks(s.start, s.weekStart, s.weeks);
    target.innerHTML = weeks.map(function (w) { return renderPage(w, s, weeks.length); }).join('');
    setPageRule(s.pageSize);
    var count = document.getElementById('pageCount');
    if (count) count.textContent = weeks.length + (weeks.length === 1 ? ' page' : ' pages') + ' · ' +
      rangeLabel(weeks[0]) + ' → ' + rangeLabel(weeks[weeks.length - 1]);
  }

  function save(s) {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
  }

  function load() {
    var base = defaults();
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var saved = JSON.parse(raw);
        Object.keys(base).forEach(function (k) { if (saved && saved[k] !== undefined) base[k] = saved[k]; });
      }
    } catch (e) {}
    return base;
  }

  function syncForm(s) {
    var set = function (id, v) { var el = document.getElementById(id); if (el) el.value = v; };
    var chk = function (id, v) { var el = document.getElementById(id); if (el) el.checked = !!v; };
    set('startDate', s.start); set('weekCount', s.weeks); set('weekStart', s.weekStart);
    set('pageSize', s.pageSize); set('todoLines', s.todoLines); set('focusLines', s.focusLines);
    for (var i = 1; i <= 5; i++) set('habit' + i, (s.habits || [])[i - 1] || '');
    chk('habitsOn', s.habitsOn); chk('notesOn', s.notesOn); chk('focusOn', s.focusOn);
  }

  function init() {
    var app = document.getElementById('planner-app');
    if (!app) return;
    var state = load();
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

    var printBtn = document.getElementById('printPlanner');
    if (printBtn) printBtn.addEventListener('click', function (ev) {
      ev.preventDefault();
      paint(readForm());
      window.print();
    });

    var csvBtn = document.getElementById('printOne');
    if (csvBtn) csvBtn.addEventListener('click', function (ev) {
      ev.preventDefault();
      var prev = readForm();
      document.getElementById('weekCount').value = 1;
      paint(Object.assign({}, prev, { weeks: 1 }));
      window.print();
      setTimeout(function () {
        document.getElementById('weekCount').value = prev.weeks;
        paint(prev);
      }, 500);
    });

    var resetBtn = document.getElementById('resetPlanner');
    if (resetBtn) resetBtn.addEventListener('click', function (ev) {
      ev.preventDefault();
      try { localStorage.removeItem(KEY); } catch (e) {}
      state = defaults();
      syncForm(state);
      paint(state);
    });

    if (document.getElementById('startDate') && !document.getElementById('startDate').value) {
      document.getElementById('startDate').value = defaults().start;
    }
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { buildWeeks: buildWeeks, alignStart: alignStart, isoWeekNumber: isoWeekNumber, toISO: toISO, fromISO: fromISO, renderPage: renderPage, defaults: defaults };
  }
})();
