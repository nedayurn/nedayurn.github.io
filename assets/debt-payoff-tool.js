/* Cozy Digital Art Studio — snowball vs avalanche debt payoff calculator
   Used by /free-debt-payoff-calculator/
   Pure simulation on top, DOM wiring only when a document exists, so the maths
   can be unit-tested outside a browser (module.exports / window.CozyDebtPayoff).
   Nothing is uploaded; the page keeps no server and no analytics. */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) { module.exports = api; }
  if (root) { root.CozyDebtPayoff = api; }
  if (typeof document !== 'undefined' && api.init) { api.init(); }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  var MAX_MONTHS = 1200;   /* 100 years: anything longer is "never" for a real budget */
  var CENT = 0.005;

  function num(v, fallback) {
    var n = typeof v === 'number' ? v : parseFloat(String(v).replace(/[^0-9.\-]/g, ''));
    return isFinite(n) ? n : (typeof fallback === 'number' ? fallback : 0);
  }

  function round2(n) {
    return Math.round((n + Number.EPSILON) * 100) / 100;
  }

  function normaliseDebts(debts) {
    var out = [];
    var list = debts || [];
    for (var i = 0; i < list.length; i++) {
      var d = list[i] || {};
      var balance = Math.max(0, num(d.balance));
      var name = String(d.name || '').trim() || ('Debt ' + (i + 1));
      out.push({
        name: name,
        balance: balance,
        apr: Math.max(0, Math.min(99.99, num(d.apr))),
        minPayment: Math.max(0, num(d.minPayment))
      });
    }
    return out;
  }

  function todayISO() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function parseISO(iso) {
    var p = String(iso || '').split('-');
    if (p.length < 2) {
      var now = new Date();
      return new Date(now.getFullYear(), now.getMonth(), 1);
    }
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2] || 1));
  }

  /* The month a payment number refers to: payment 1 is the next month after the start. */
  function addMonths(date, months) {
    var d = new Date(date.getFullYear(), date.getMonth() + Number(months || 0), 1);
    return d;
  }

  function monthLabel(iso, months) {
    var d = addMonths(parseISO(iso), months);
    var names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return names[d.getMonth()] + ' ' + d.getFullYear();
  }

  function monthISO(iso, months) {
    var d = addMonths(parseISO(iso), months);
    var m = String(d.getMonth() + 1).padStart(2, '0');
    return d.getFullYear() + '-' + m;
  }

  /* Order in which debts get the extra money.
     snowball: smallest balance first (quick wins), avalanche: highest APR first (least interest). */
  function priorityOrder(debts, strategy) {
    var idx = [];
    for (var i = 0; i < debts.length; i++) {
      if (debts[i].balance > CENT) { idx.push(i); }
    }
    idx.sort(function (a, b) {
      if (strategy === 'avalanche') {
        if (debts[b].apr !== debts[a].apr) { return debts[b].apr - debts[a].apr; }
        return debts[b].balance - debts[a].balance;
      }
      if (debts[a].balance !== debts[b].balance) { return debts[a].balance - debts[b].balance; }
      return debts[b].apr - debts[a].apr;
    });
    return idx;
  }

  function simulate(debts, extraPayment, strategy, startDate) {
    var list = normaliseDebts(debts);
    var extra = Math.max(0, num(extraPayment));
    var plan = strategy === 'snowball' ? 'snowball' : 'avalanche';
    var start = startDate || todayISO();

    var working = [];
    var startingBalance = 0;
    var startingMinimums = 0;
    for (var i = 0; i < list.length; i++) {
      working.push({
        name: list[i].name,
        apr: list[i].apr,
        minPayment: list[i].minPayment,
        balance: list[i].balance,
        paidOffMonth: null
      });
      startingBalance += list[i].balance;
      startingMinimums += Math.min(list[i].minPayment, list[i].balance);
    }

    var schedule = [];
    var totalInterest = 0;
    var totalPaid = 0;
    var months = 0;
    var failed = false;
    var firstMonthPayment = 0;
    var payoffOrder = [];
    var finished = startingBalance <= CENT;

    if (finished) {
      for (var f = 0; f < working.length; f++) { working[f].paidOffMonth = 0; payoffOrder.push(working[f].name); }
    }

    while (!finished && months < MAX_MONTHS) {
      months++;

      /* 1. interest accrues on what is left */
      var monthInterest = 0;
      for (var a = 0; a < working.length; a++) {
        var w = working[a];
        if (w.balance <= CENT) { continue; }
        var interest = w.balance * (w.apr / 100) / 12;
        w.balance += interest;
        monthInterest += interest;
      }
      totalInterest += monthInterest;

      /* 2. the money available this month: every minimum plus the extra */
      var pool = extra;
      for (var b = 0; b < working.length; b++) {
        if (working[b].balance > CENT) { pool += Math.min(working[b].minPayment, working[b].balance); }
      }
      var poolStart = pool;

      /* 3. pay in priority order until the money runs out */
      var order = priorityOrder(working, plan);
      var monthPaid = 0;
      var payments = {};
      for (var o = 0; o < order.length && pool > CENT; o++) {
        var target = working[order[o]];
        var pay = Math.min(pool, target.balance);
        target.balance -= pay;
        pool -= pay;
        monthPaid += pay;
        payments[target.name] = (payments[target.name] || 0) + pay;
      }
      totalPaid += monthPaid;
      if (months === 1) { firstMonthPayment = monthPaid; }

      /* 4. who is now clear? */
      var remaining = 0;
      for (var c = 0; c < working.length; c++) {
        var w2 = working[c];
        if (w2.balance <= CENT) {
          w2.balance = 0;
          if (w2.paidOffMonth === null) { w2.paidOffMonth = months; payoffOrder.push(w2.name); }
        } else {
          remaining += w2.balance;
        }
      }

      schedule.push({
        month: months,
        label: monthLabel(start, months),
        iso: monthISO(start, months),
        interest: monthInterest,
        paid: monthPaid,
        pool: poolStart,
        balance: remaining,
        payments: payments
      });

      if (remaining <= CENT) { finished = true; }

      /* nothing moved: minimum payments cannot even cover the interest */
      if (monthPaid <= CENT) { failed = true; break; }
    }

    if (!finished && months >= MAX_MONTHS) { failed = true; }

    var payoffMonths = finished ? months : null;

    return {
      strategy: plan,
      months: payoffMonths,
      years: payoffMonths === null ? null : round2(payoffMonths / 12),
      payoffDate: payoffMonths === null ? null : monthISO(start, payoffMonths),
      payoffLabel: payoffMonths === null ? null : monthLabel(start, payoffMonths),
      startingBalance: round2(startingBalance),
      startingMinimums: round2(startingMinimums),
      extraPayment: round2(extra),
      firstMonthPayment: round2(firstMonthPayment),
      totalInterest: round2(totalInterest),
      totalPaid: round2(totalPaid),
      totalOutOfPocket: round2(totalPaid),
      failed: failed,
      payoffOrder: payoffOrder,
      schedule: schedule
    };
  }

  function compare(debts, extraPayment, startDate) {
    var avalanche = simulate(debts, extraPayment, 'avalanche', startDate);
    var snowball = simulate(debts, extraPayment, 'snowball', startDate);

    var interestSaved = null;
    var monthsSaved = null;
    if (!avalanche.failed && !snowball.failed) {
      interestSaved = round2(snowball.totalInterest - avalanche.totalInterest);
      monthsSaved = snowball.months - avalanche.months;
    }

    return {
      avalanche: avalanche,
      snowball: snowball,
      interestSaved: interestSaved,
      monthsSaved: monthsSaved,
      recommended: (interestSaved !== null && interestSaved > 0.5) ? 'avalanche'
        : (monthsSaved !== null && monthsSaved > 0 ? 'snowball' : 'either')
    };
  }

  /* How much more per month it takes to be debt-free within a chosen number of months. */
  function extraForMonths(debts, targetMonths, strategy, startDate) {
    var lo = 0;
    var hi = Math.max(100, num(debts && debts[0] && debts[0].balance));
    for (var i = 0; i < (debts || []).length; i++) { hi += num(debts[i].balance); }
    var best = null;
    for (var step = 0; step < 60; step++) {
      var mid = (lo + hi) / 2;
      var r = simulate(debts, mid, strategy || 'avalanche', startDate);
      if (!r.failed && r.months !== null && r.months <= targetMonths) { best = mid; hi = mid; }
      else { lo = mid; }
    }
    return best === null ? null : round2(best);
  }

  /* ---------------------------------------------------------------- UI ---- */
  function money(n) {
    if (n === null || n === undefined || !isFinite(n)) { return '—'; }
    return (n < 0 ? '-$' : '$') + Math.abs(n).toFixed(2);
  }

  function moneyShort(n) {
    if (n === null || n === undefined || !isFinite(n)) { return '—'; }
    return (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
  }

  function monthPhrase(months) {
    if (months === null || months === undefined) { return 'never'; }
    if (months === 0) { return 'already clear'; }
    var y = Math.floor(months / 12);
    var m = months % 12;
    var parts = [];
    if (y > 0) { parts.push(y + (y === 1 ? ' year' : ' years')); }
    if (m > 0) { parts.push(m + (m === 1 ? ' month' : ' months')); }
    return parts.join(' ') || '1 month';
  }

  var rowCount = 0;

  function addDebtRow(data) {
    var body = document.getElementById('debtRows');
    if (!body) { return; }
    rowCount++;
    var id = 'debt' + rowCount;
    var d = data || {};
    var wrap = document.createElement('div');
    wrap.className = 'debt-row';
    wrap.innerHTML =
      '<div class="field"><label for="' + id + 'Name">Debt</label>' +
        '<input type="text" id="' + id + 'Name" class="d-name" placeholder="Card, loan, BNPL" value="' + escapeAttr(d.name || '') + '"></div>' +
      '<div class="field"><label for="' + id + 'Balance">Balance ($)</label>' +
        '<input type="number" min="0" step="0.01" id="' + id + 'Balance" class="d-balance" placeholder="0" value="' + escapeAttr(d.balance !== undefined ? d.balance : '') + '"></div>' +
      '<div class="field"><label for="' + id + 'Apr">APR %</label>' +
        '<input type="number" min="0" step="0.01" id="' + id + 'Apr" class="d-apr" placeholder="0" value="' + escapeAttr(d.apr !== undefined ? d.apr : '') + '"></div>' +
      '<div class="field"><label for="' + id + 'Min">Minimum ($)</label>' +
        '<input type="number" min="0" step="0.01" id="' + id + 'Min" class="d-min" placeholder="0" value="' + escapeAttr(d.minPayment !== undefined ? d.minPayment : '') + '"></div>' +
      '<button type="button" class="row-del" title="Remove this debt" aria-label="Remove this debt">×</button>';
    body.appendChild(wrap);
    var del = wrap.querySelector('.row-del');
    del.addEventListener('click', function () {
      var rows = document.querySelectorAll('#debtRows .debt-row');
      if (rows.length <= 1) { return; }
      body.removeChild(wrap);
      recalc();
    });
    wrap.addEventListener('input', recalc);
    return wrap;
  }

  function escapeAttr(s) {
    return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  }

  function readDebts() {
    var rows = document.querySelectorAll('#debtRows .debt-row');
    var out = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      out.push({
        name: r.querySelector('.d-name').value,
        balance: r.querySelector('.d-balance').value,
        apr: r.querySelector('.d-apr').value,
        minPayment: r.querySelector('.d-min').value
      });
    }
    return out;
  }

  var selectedStrategy = 'avalanche';
  var lastResult = null;

  function setStrategy(plan) {
    selectedStrategy = plan === 'snowball' ? 'snowball' : 'avalanche';
    var buttons = document.querySelectorAll('#strategySeg button');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute('aria-pressed', buttons[i].getAttribute('data-plan') === selectedStrategy ? 'true' : 'false');
    }
    recalc();
  }

  function recalc() {
    var debts = readDebts();
    var extra = document.getElementById('extraPayment');
    var start = document.getElementById('startMonth');
    var extraVal = extra ? extra.value : 0;
    var startVal = start && start.value ? start.value + '-01' : todayISO();

    var result = compare(debts, extraVal, startVal);
    lastResult = result;

    var chosen = selectedStrategy === 'snowball' ? result.snowball : result.avalanche;
    var other = selectedStrategy === 'snowball' ? result.avalanche : result.snowball;

    var metrics = document.getElementById('metrics');
    if (metrics) {
      var html = '';
      html += '<div class="metric ' + (chosen.failed ? 'bad' : 'good') + '"><span>' + (selectedStrategy === 'snowball' ? 'Snowball' : 'Avalanche') +
        ' debt-free</span><strong>' + (chosen.failed ? 'never' : monthPhrase(chosen.months)) + '</strong><small>' +
        (chosen.failed ? 'minimums do not cover the interest' : chosen.payoffLabel) + '</small></div>';
      html += '<div class="metric"><span>Interest paid</span><strong>' + moneyShort(chosen.totalInterest) +
        '</strong><small>' + (chosen.failed ? 'still growing' : 'over the whole payoff') + '</small></div>';
      html += '<div class="metric"><span>Total paid</span><strong>' + moneyShort(chosen.totalPaid) +
        '</strong><small>of ' + moneyShort(chosen.startingBalance) + ' borrowed</small></div>';
      html += '<div class="metric"><span>Paid in month 1</span><strong>' + money(chosen.firstMonthPayment) +
        '</strong><small>' + money(chosen.startingMinimums) + ' minimums + ' + money(chosen.extraPayment) + ' extra</small></div>';
      metrics.innerHTML = html;
    }

    var cmp = document.getElementById('compare');
    if (cmp) {
      var av = result.avalanche;
      var sn = result.snowball;
      var rows = [
        ['Highest rate first', 'Avalanche', av],
        ['Smallest balance first', 'Snowball', sn]
      ];
      var h = '<table class="grid"><thead><tr><th>Plan</th><th>Debt-free in</th><th>Date</th><th>Interest</th><th>Total paid</th></tr></thead><tbody>';
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i][2];
        h += '<tr' + (rows[i][1].toLowerCase() === selectedStrategy ? ' class="milestone"' : '') + '>' +
          '<td><strong>' + rows[i][1] + '</strong><br><span style="font-weight:400;color:#5C6B62">' + rows[i][0] + '</span></td>' +
          '<td>' + (r.failed ? 'never' : monthPhrase(r.months)) + '</td>' +
          '<td>' + (r.failed ? '—' : r.payoffLabel) + '</td>' +
          '<td>' + money(r.totalInterest) + '</td>' +
          '<td>' + money(r.totalPaid) + '</td></tr>';
      }
      h += '</tbody></table>';
      cmp.innerHTML = h;
    }

    var verdict = document.getElementById('verdict');
    if (verdict) {
      var msg;
      if (result.avalanche.failed && result.snowball.failed) {
        msg = 'The minimum payments do not cover the monthly interest, so neither plan ever clears. Add an extra payment or raise the minimums.';
        verdict.className = 'note-box warn';
      } else if (result.interestSaved !== null && result.interestSaved > 1) {
        msg = '<strong>Avalanche saves ' + money(result.interestSaved) + '</strong> in interest' +
          (result.monthsSaved > 0 ? ' and finishes ' + monthPhrase(result.monthsSaved) + ' sooner' : ' over the same number of months') +
          '. Snowball is only worth it if the small quick wins are what keeps you going.';
        verdict.className = 'note-box ok';
      } else if (result.monthsSaved !== null && result.monthsSaved > 0) {
        msg = '<strong>Snowball finishes ' + monthPhrase(result.monthsSaved) + ' sooner</strong> on these numbers, and costs ' +
          money(-(result.interestSaved || 0)) + ' less interest.';
        verdict.className = 'note-box ok';
      } else if (result.interestSaved !== null) {
        msg = 'Both plans land in the same place on these numbers. Pay the highest rate first anyway — it is the safer default.';
        verdict.className = 'note-box info';
      } else {
        msg = 'Add the balances, rates and minimums above to compare the two plans.';
        verdict.className = 'note-box info';
      }
      verdict.innerHTML = msg;
    }

    renderSchedule(chosen);
  }

  var showAll = false;

  function renderSchedule(result) {
    var host = document.getElementById('schedule');
    if (!host) { return; }
    if (!result.schedule.length) {
      host.innerHTML = '<p class="hint" style="margin:6px 0">No payments needed — there is no balance left.</p>';
      return;
    }
    var names = [];
    var seen = {};
    for (var i = 0; i < result.payoffOrder.length; i++) {
      var n0 = result.payoffOrder[i];
      if (!seen[n0]) { seen[n0] = true; names.push(n0); }
    }
    for (var s = 0; s < result.schedule.length; s++) {
      for (var key in result.schedule[s].payments) {
        if (Object.prototype.hasOwnProperty.call(result.schedule[s].payments, key) && !seen[key]) {
          seen[key] = true; names.push(key);
        }
      }
    }
    var limit = showAll ? result.schedule.length : Math.min(24, result.schedule.length);

    var h = '<table class="grid"><thead><tr><th>Month</th>';
    for (var n = 0; n < names.length; n++) { h += '<th>' + escapeAttr(names[n]) + '</th>'; }
    h += '<th>Interest</th><th>Balance left</th></tr></thead><tbody>';

    for (var m = 0; m < limit; m++) {
      var row = result.schedule[m];
      h += '<tr><td><strong>' + row.label + '</strong></td>';
      for (var k = 0; k < names.length; k++) {
        var paid = row.payments[names[k]];
        h += '<td>' + (paid ? money(paid) : '—') + '</td>';
      }
      h += '<td>' + money(row.interest) + '</td><td>' + money(row.balance) + '</td></tr>';
    }
    h += '</tbody></table>';
    host.innerHTML = h;

    var more = document.getElementById('showMore');
    if (more) {
      more.style.display = result.schedule.length > 24 ? 'inline-flex' : 'none';
      more.textContent = showAll ? 'Show the first 24 months' : 'Show all ' + result.schedule.length + ' months';
      more.onclick = function () { showAll = !showAll; renderSchedule(result); };
    }

    var foot = document.getElementById('scheduleNote');
    if (foot) {
      foot.textContent = 'Showing ' + limit + ' of ' + result.schedule.length + ' months · interest is charged at APR ÷ 12 on the balance at the start of each month.';
    }
  }

  function init() {
    if (!document.getElementById('debtRows')) { return; }

    addDebtRow({ name: 'Credit card', balance: 4200, apr: 24.9, minPayment: 105 });
    addDebtRow({ name: 'Car loan', balance: 7600, apr: 7.5, minPayment: 210 });

    var addBtn = document.getElementById('addDebt');
    if (addBtn) { addBtn.addEventListener('click', function () { addDebtRow({}); recalc(); }); }

    var extra = document.getElementById('extraPayment');
    if (extra) { extra.addEventListener('input', recalc); }
    var start = document.getElementById('startMonth');
    if (start) { start.addEventListener('input', recalc); }

    var buttons = document.querySelectorAll('#strategySeg button');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener('click', function () {
        setStrategy(this.getAttribute('data-plan'));
      });
    }

    var startEl = document.getElementById('startMonth');
    if (startEl && !startEl.value) {
      var now = new Date();
      startEl.value = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
    }

    var reset = document.getElementById('resetTool');
    if (reset) {
      reset.addEventListener('click', function () {
        var body = document.getElementById('debtRows');
        body.innerHTML = '';
        addDebtRow({});
        var ex = document.getElementById('extraPayment');
        if (ex) { ex.value = ''; }
        showAll = false;
        recalc();
      });
    }

    recalc();
  }

  return {
    MAX_MONTHS: MAX_MONTHS,
    normaliseDebts: normaliseDebts,
    priorityOrder: priorityOrder,
    simulate: simulate,
    compare: compare,
    extraForMonths: extraForMonths,
    monthLabel: monthLabel,
    monthISO: monthISO,
    round2: round2,
    init: init
  };
});
