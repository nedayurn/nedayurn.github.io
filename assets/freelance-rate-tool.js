/* Cozy Digital Art Studio — freelance hourly rate & tax buffer calculator
   Used by /free-freelance-rate-calculator/
   Pure functions on top, DOM wiring only when a document exists, so the maths
   can be unit-tested outside a browser (module.exports / window.CozyFreelanceRate).
   Nothing is uploaded; the page keeps no server and no analytics. */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) { module.exports = api; }
  if (root) { root.CozyFreelanceRate = api; }
  if (typeof document !== 'undefined' && api.init) { api.init(); }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  var WEEKS_PER_YEAR = 52;
  var MONTHS_PER_YEAR = 12;

  function num(v, fallback) {
    var n = typeof v === 'number' ? v : parseFloat(String(v).replace(/[^0-9.\-]/g, ''));
    return isFinite(n) ? n : (typeof fallback === 'number' ? fallback : 0);
  }

  function round2(n) {
    return Math.round((n + Number.EPSILON) * 100) / 100;
  }

  function clamp(n, lo, hi) {
    return Math.min(hi, Math.max(lo, n));
  }

  function normalise(input) {
    input = input || {};
    return {
      targetNet: Math.max(0, num(input.targetNet)),
      taxPct: clamp(num(input.taxPct), 0, 90),
      fixedExpenses: Math.max(0, num(input.fixedExpenses)),
      weeklyHours: clamp(num(input.weeklyHours, 20), 0, 80),
      daysPerWeek: clamp(num(input.daysPerWeek, 5), 1, 7),
      vacationDays: clamp(num(input.vacationDays), 0, 200),
      sickDays: clamp(num(input.sickDays), 0, 200),
      holidayDays: clamp(num(input.holidayDays), 0, 200),
      adminSharePct: clamp(num(input.adminSharePct), 0, 80),
      cushionPct: clamp(num(input.cushionPct, 15), 0, 100),
      projectHours: Math.max(0, num(input.projectHours, 20))
    };
  }

  /* The core model: gross pay has to cover business costs, the tax on the profit,
     and the take-home you actually want — divided by the hours you can really bill. */
  function computeRate(input) {
    var p = normalise(input);

    var workDays = Math.max(0, WEEKS_PER_YEAR * p.daysPerWeek - p.vacationDays - p.sickDays - p.holidayDays);
    var billableWeeks = p.daysPerWeek > 0 ? workDays / p.daysPerWeek : 0;

    /* Part of the working week goes to admin, email and quoting rather than billed work. */
    var billableHours = billableWeeks * p.weeklyHours * (1 - p.adminSharePct / 100);
    var hoursLostToAdmin = billableWeeks * p.weeklyHours * (p.adminSharePct / 100);

    var taxRate = p.taxPct / 100;
    if (billableHours <= 0 || taxRate >= 1) {
      return {
        valid: false,
        reason: billableHours <= 0 ? 'no-billable-hours' : 'tax-rate',
        workDays: round2(workDays),
        billableWeeks: round2(billableWeeks),
        billableHours: round2(billableHours)
      };
    }

    var netAfterTaxNeeded = p.targetNet / (1 - taxRate);      /* what has to survive the tax */
    var grossRevenue = p.fixedExpenses + netAfterTaxNeeded;    /* plus the business costs */
    var hourlyRate = grossRevenue / billableHours;
    var hoursPerDay = p.daysPerWeek > 0 ? p.weeklyHours / p.daysPerWeek : 0;

    var taxableProfit = Math.max(0, grossRevenue - p.fixedExpenses);
    var taxOwed = taxableProfit * taxRate;

    return {
      valid: true,
      workDays: round2(workDays),
      billableWeeks: round2(billableWeeks),
      billableHours: round2(billableHours),
      hoursLostToAdmin: round2(hoursLostToAdmin),
      hoursPerDay: round2(hoursPerDay),
      grossRevenue: round2(grossRevenue),
      netAfterTaxNeeded: round2(netAfterTaxNeeded),
      fixedExpenses: round2(p.fixedExpenses),
      taxableProfit: round2(taxableProfit),
      taxOwed: round2(taxOwed),
      effectiveTaxPct: grossRevenue > 0 ? taxOwed / grossRevenue * 100 : 0,
      hourlyRate: round2(hourlyRate),
      hourlyRateExact: hourlyRate,
      dailyRate: round2(hourlyRate * hoursPerDay),
      weeklyRate: round2(hourlyRate * p.weeklyHours),
      monthlyRevenue: round2(grossRevenue / MONTHS_PER_YEAR),
      monthlyTaxBuffer: round2(taxOwed / MONTHS_PER_YEAR),
      monthlyFixed: round2(p.fixedExpenses / MONTHS_PER_YEAR),
      netPerHour: round2(p.targetNet / billableHours),
      projectQuote: round2(hourlyRate * p.projectHours * (1 + p.cushionPct / 100)),
      projectBase: round2(hourlyRate * p.projectHours),
      cushionPct: p.cushionPct,
      projectHours: p.projectHours,
      targetNet: round2(p.targetNet),
      taxPct: p.taxPct
    };
  }

  /* What the same living costs if you can only bill a different number of hours a week. */
  function scenarios(input, weeklyHoursList) {
    var list = weeklyHoursList || [10, 15, 20, 25, 30, 40];
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var copy = {};
      for (var k in input) { if (Object.prototype.hasOwnProperty.call(input, k)) { copy[k] = input[k]; } }
      copy.weeklyHours = list[i];
      var r = computeRate(copy);
      out.push({ weeklyHours: list[i], hourlyRate: r.valid ? r.hourlyRate : null, billableHours: r.billableHours });
    }
    return out;
  }

  /* The reverse question: at a given hourly rate, what would you actually take home? */
  function netFromRate(input, hourlyRate) {
    var p = normalise(input);
    var rate = Math.max(0, num(hourlyRate));
    var workDays = Math.max(0, WEEKS_PER_YEAR * p.daysPerWeek - p.vacationDays - p.sickDays - p.holidayDays);
    var billableHours = p.daysPerWeek > 0 ? (workDays / p.daysPerWeek) * p.weeklyHours * (1 - p.adminSharePct / 100) : 0;
    var gross = rate * billableHours;
    var profit = gross - p.fixedExpenses;
    var tax = Math.max(0, profit) * (p.taxPct / 100);
    return {
      gross: round2(gross),
      tax: round2(tax),
      net: round2(profit - tax),
      billableHours: round2(billableHours)
    };
  }

  /* ---------------------------------------------------------------- UI ---- */
  var FIELDS = [
    'targetNet', 'taxPct', 'fixedExpenses', 'weeklyHours', 'vacationDays', 'sickDays',
    'holidayDays', 'adminSharePct', 'projectHours', 'cushionPct'
  ];

  var SAMPLE = {
    targetNet: 48000, taxPct: 25, fixedExpenses: 5400, weeklyHours: 20,
    vacationDays: 15, sickDays: 5, holidayDays: 10, adminSharePct: 20,
    projectHours: 24, cushionPct: 15
  };

  function money(n) {
    if (n === null || n === undefined || !isFinite(n)) { return '—'; }
    return (n < 0 ? '-$' : '$') + Math.abs(n).toFixed(2);
  }

  function moneyShort(n) {
    if (n === null || n === undefined || !isFinite(n)) { return '—'; }
    return (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
  }

  function pct(n) {
    if (n === null || n === undefined || !isFinite(n)) { return '—'; }
    return n.toFixed(1) + '%';
  }

  function readForm() {
    var data = {};
    for (var i = 0; i < FIELDS.length; i++) {
      var el = document.getElementById(FIELDS[i]);
      if (el) { data[FIELDS[i]] = el.value; }
    }
    return data;
  }

  function render() {
    var data = readForm();
    var r = computeRate(data);

    var metrics = document.getElementById('metrics');
    if (metrics) {
      if (!r.valid) {
        metrics.innerHTML = '<div class="metric bad" style="grid-column:1/-1"><span>Cannot calculate</span><strong>—</strong>' +
          '<small>' + (r.reason === 'tax-rate' ? 'A tax rate of 100% or more leaves nothing to keep.' : 'Add the hours you can bill in a week, and how many holidays you take.') + '</small></div>';
      } else {
        metrics.innerHTML =
          '<div class="metric good"><span>Hourly rate</span><strong>' + money(r.hourlyRate) + '</strong><small>per billable hour, before tax is taken out</small></div>' +
          '<div class="metric"><span>Billable hours / year</span><strong>' + Math.round(r.billableHours).toLocaleString('en-US') +
            '</strong><small>' + Math.round(r.workDays) + ' work days, ' + Math.round(r.hoursLostToAdmin) + ' h on admin</small></div>' +
          '<div class="metric"><span>Revenue to hit that</span><strong>' + moneyShort(r.grossRevenue) +
            '</strong><small>' + moneyShort(r.fixedExpenses) + ' costs + ' + moneyShort(r.targetNet) + ' take-home</small></div>' +
          '<div class="metric"><span>Tax to set aside</span><strong>' + money(r.monthlyTaxBuffer) +
            '</strong><small>per month · ' + moneyShort(r.taxOwed) + ' a year</small></div>';
      }
    }

    var rates = document.getElementById('rates');
    if (rates) {
      if (!r.valid) {
        rates.innerHTML = '<p class="hint">Fill in the fields to see your rates.</p>';
      } else {
        var rows = [
          ['One billable hour', money(r.hourlyRate)],
          ['Half day (' + (r.hoursPerDay / 2).toFixed(1) + ' h)', money(r.hourlyRateExact * r.hoursPerDay / 2)],
          ['Day (' + r.hoursPerDay + ' h)', money(r.dailyRate)],
          ['Week (' + data.weeklyHours + ' h)', money(r.weeklyRate)],
          ['Month (revenue)', money(r.monthlyRevenue)],
          ['Net per billable hour', money(r.netPerHour)]
        ];
        var html = '';
        for (var i = 0; i < rows.length; i++) {
          html += '<div class="total-line"><span>' + rows[i][0] + '</span><span>' + rows[i][1] + '</span></div>';
        }
        html += '<div class="total-line grand"><span>Quote for a ' + r.projectHours + ' h project</span><span>' + money(r.projectQuote) + '</span></div>';
        html += '<p class="hint" style="margin-top:8px">The quote adds a ' + pct(r.cushionPct) +
          ' cushion for scope creep and revisions: ' + money(r.projectBase) + ' of hours plus ' +
          money(r.projectQuote - r.projectBase) + '.</p>';
        rates.innerHTML = html;
      }
    }

    var buffer = document.getElementById('buffer');
    if (buffer) {
      if (!r.valid) {
        buffer.innerHTML = '<p class="hint">Fill in the fields to see the monthly plan.</p>';
      } else {
        var bh = [
          ['Invoice each month', money(r.monthlyRevenue)],
          ['Business costs', '−' + money(r.monthlyFixed)],
          ['Tax set-aside', '−' + money(r.monthlyTaxBuffer)],
          ['Keep', money(r.monthlyRevenue - r.monthlyFixed - r.monthlyTaxBuffer)],
          ['Effective tax on revenue', pct(r.effectiveTaxPct)]
        ];
        var hh = '';
        for (var j = 0; j < bh.length; j++) {
          hh += '<div class="total-line"><span>' + bh[j][0] + '</span><span>' + bh[j][1] + '</span></div>';
        }
        buffer.innerHTML = hh;
      }
    }

    var sc = document.getElementById('scenarios');
    if (sc) {
      var rows2 = scenarios(data);
      var sh = '<thead><tr><th>Billable hours / week</th><th>Hours / year</th><th>Hourly rate you need</th></tr></thead><tbody>';
      for (var k = 0; k < rows2.length; k++) {
        var row = rows2[k];
        sh += '<tr' + (String(row.weeklyHours) === String(data.weeklyHours) ? ' class="milestone"' : '') + '>' +
          '<td><strong>' + row.weeklyHours + ' h</strong></td>' +
          '<td>' + Math.round(row.billableHours).toLocaleString('en-US') + '</td>' +
          '<td>' + (row.hourlyRate === null ? '—' : money(row.hourlyRate)) + '</td></tr>';
      }
      sh += '</tbody>';
      sc.innerHTML = sh;
    }

    var check = document.getElementById('rateCheck');
    if (check) {
      var rateEl = document.getElementById('checkRate');
      var rate = rateEl && rateEl.value !== '' ? rateEl.value : (r.valid ? r.hourlyRate : 0);
      var res = netFromRate(data, rate);
      check.innerHTML = 'At <strong>' + money(rate) + '/hour</strong> you would bill ' + Math.round(res.billableHours).toLocaleString('en-US') +
        ' hours, invoice ' + moneyShort(res.gross) + ', pay about ' + moneyShort(res.tax) + ' in tax and keep <strong>' +
        moneyShort(res.net) + '</strong> a year after business costs.';
    }
  }

  function setValues(values) {
    for (var k in values) {
      if (Object.prototype.hasOwnProperty.call(values, k)) {
        var el = document.getElementById(k);
        if (el) { el.value = values[k]; }
      }
    }
    render();
  }

  function init() {
    var form = document.getElementById('rate-form');
    if (!form) { return; }

    form.addEventListener('input', render);
    form.addEventListener('change', render);

    var checkRate = document.getElementById('checkRate');
    if (checkRate) { checkRate.addEventListener('input', render); }

    var sample = document.getElementById('loadSample');
    if (sample) { sample.addEventListener('click', function () { setValues(SAMPLE); }); }

    var reset = document.getElementById('resetTool');
    if (reset) {
      reset.addEventListener('click', function () {
        for (var i = 0; i < FIELDS.length; i++) {
          var el = document.getElementById(FIELDS[i]);
          if (el) { el.value = ''; }
        }
        var cr = document.getElementById('checkRate');
        if (cr) { cr.value = ''; }
        render();
      });
    }

    setValues(SAMPLE);
  }

  return {
    WEEKS_PER_YEAR: WEEKS_PER_YEAR,
    normalise: normalise,
    computeRate: computeRate,
    scenarios: scenarios,
    netFromRate: netFromRate,
    round2: round2,
    init: init
  };
});
