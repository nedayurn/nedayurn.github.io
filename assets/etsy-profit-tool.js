/* Cozy Digital Art Studio — Etsy & handmade pricing / fee calculator
   Used by /free-etsy-profit-calculator/
   Pure functions on top, DOM wiring only when a document exists, so the maths
   can be unit-tested outside a browser (module.exports / window.CozyEtsyPricing).
   Nothing is uploaded; the page keeps no server and no analytics. */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) { module.exports = api; }
  if (root) { root.CozyEtsyPricing = api; }
  if (typeof document !== 'undefined' && api.init) { api.init(); }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  /* Etsy's published US fee rates, checked December 2026.
     Listing $0.20 flat · transaction 6.5% of item + shipping + gift wrap
     · Etsy Payments 3% + $0.25 (US bank) · Offsite Ads 15% (12% above $10k), capped at $100/order. */
  var DEFAULTS = {
    transactionPct: 6.5,
    paymentPct: 3,
    paymentFixed: 0.25,
    listingFee: 0.20,
    offsitePct: 0,
    offsiteCap: 100,
    targetMarginPct: 50
  };

  function num(v, fallback) {
    var n = typeof v === 'number' ? v : parseFloat(v);
    return isFinite(n) ? n : (typeof fallback === 'number' ? fallback : 0);
  }

  function clamp(n, lo, hi) {
    return Math.min(hi, Math.max(lo, n));
  }

  function round2(n) {
    return Math.round((n + Number.EPSILON) * 100) / 100;
  }

  /* Everything the user can type, normalised and ranged. */
  function normalise(input) {
    input = input || {};
    return {
      itemPrice: Math.max(0, num(input.itemPrice)),
      discountPct: clamp(num(input.discountPct), 0, 100),
      shipCharged: Math.max(0, num(input.shipCharged)),
      shipCost: Math.max(0, num(input.shipCost)),
      materials: Math.max(0, num(input.materials)),
      packaging: Math.max(0, num(input.packaging)),
      laborHours: Math.max(0, num(input.laborHours)),
      laborRate: Math.max(0, num(input.laborRate)),
      transactionPct: clamp(num(input.transactionPct, DEFAULTS.transactionPct), 0, 50),
      paymentPct: clamp(num(input.paymentPct, DEFAULTS.paymentPct), 0, 50),
      paymentFixed: Math.max(0, num(input.paymentFixed, DEFAULTS.paymentFixed)),
      listingFee: Math.max(0, num(input.listingFee, DEFAULTS.listingFee)),
      offsitePct: clamp(num(input.offsitePct, DEFAULTS.offsitePct), 0, 50),
      offsiteCap: Math.max(0, num(input.offsiteCap, DEFAULTS.offsiteCap)),
      targetMarginPct: clamp(num(input.targetMarginPct, DEFAULTS.targetMarginPct), 0, 95)
    };
  }

  /* Cost of one unit that does not depend on the price. */
  function unitCost(p) {
    var labor = round2(p.laborHours * p.laborRate);
    return {
      materials: round2(p.materials),
      packaging: round2(p.packaging),
      labor: labor,
      shipping: round2(p.shipCost),
      total: round2(p.materials + p.packaging + labor + p.shipCost)
    };
  }

  /* Full breakdown for one listed price. */
  function computePricing(input) {
    var p = normalise(input);

    var salePrice = round2(p.itemPrice * (1 - p.discountPct / 100));
    var revenue = round2(salePrice + p.shipCharged);

    var transactionFee = round2(revenue * p.transactionPct / 100);
    var paymentFee = round2(revenue * p.paymentPct / 100 + (revenue > 0 ? p.paymentFixed : 0));
    var listingFee = revenue > 0 ? round2(p.listingFee) : 0;
    var offsiteRaw = revenue * p.offsitePct / 100;
    var offsiteFee = revenue > 0 && p.offsitePct > 0 ? round2(Math.min(offsiteRaw, p.offsiteCap)) : 0;

    var totalFees = round2(transactionFee + paymentFee + listingFee + offsiteFee);
    var cost = unitCost(p);
    var profit = round2(revenue - totalFees - cost.total);

    return {
      itemPrice: p.itemPrice,
      discountPct: p.discountPct,
      salePrice: salePrice,
      shipCharged: round2(p.shipCharged),
      revenue: revenue,
      fees: {
        transaction: transactionFee,
        payment: paymentFee,
        listing: listingFee,
        offsite: offsiteFee,
        total: totalFees
      },
      totalFees: totalFees,
      feeRatePct: revenue > 0 ? totalFees / revenue * 100 : 0,
      cost: cost,
      profit: profit,
      marginPct: revenue > 0 ? profit / revenue * 100 : 0,
      markupPct: cost.total > 0 ? profit / cost.total * 100 : null,
      profitPerHour: p.laborHours > 0 ? profit / p.laborHours : null,
      takeHomePerOrder: profit
    };
  }

  /* The listed price that lands on a target profit margin (profit ÷ revenue). */
  function priceForMargin(input, targetMarginPct) {
    var p = normalise(input);
    var target = clamp(num(targetMarginPct, p.targetMarginPct), 0, 95) / 100;
    var cost = unitCost(p);

    var variableRate = (p.transactionPct + p.paymentPct + p.offsitePct) / 100;
    var fixedFees = p.paymentFixed + p.listingFee;
    var denominator = 1 - variableRate - target;
    var discountFactor = 1 - p.discountPct / 100;

    if (denominator <= 0.001 || discountFactor <= 0.001) {
      return {
        achievable: false,
        targetMarginPct: target * 100,
        target: target * 100,
        price: null,
        charmPrice: null,
        reason: denominator <= 0.001 ? 'fees-and-margin' : 'discount'
      };
    }

    var revenueNeeded = (cost.total + fixedFees) / denominator;
    var price = (revenueNeeded - p.shipCharged) / discountFactor;
    if (price < 0) { price = 0; }

    var charm = Math.floor(price) + 0.99;
    if (charm < price - 1e-9) { charm = Math.floor(price) + 1.99; }

    return {
      achievable: true,
      targetMarginPct: target * 100,
      target: target * 100,
      price: round2(price),
      charmPrice: round2(charm),
      revenue: round2(revenueNeeded),
      cost: cost.total,
      profit: round2(revenueNeeded - fixedFees - variableRate * revenueNeeded - cost.total)
    };
  }

  /* The price ladder: what you would have to charge for a few common margins. */
  function priceLadder(input, margins) {
    var list = margins || [20, 30, 40, 50, 60];
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var r = priceForMargin(input, list[i]);
      out.push(r);
    }
    return out;
  }

  /* Break-even: the lowest price that does not lose money. */
  function breakEvenPrice(input) {
    return priceForMargin(input, 0);
  }

  /* ---------------------------------------------------------------- UI ---- */
  var FIELDS = [
    'itemPrice', 'discountPct', 'shipCharged', 'shipCost', 'materials', 'packaging',
    'laborHours', 'laborRate', 'targetMarginPct',
    'transactionPct', 'paymentPct', 'paymentFixed', 'listingFee', 'offsitePct'
  ];

  var SAMPLE = {
    itemPrice: 32, discountPct: 15, shipCharged: 4.5, shipCost: 4.5,
    materials: 6.2, packaging: 1.4, laborHours: 0.75, laborRate: 18,
    targetMarginPct: 50,
    transactionPct: 6.5, paymentPct: 3, paymentFixed: 0.25, listingFee: 0.2, offsitePct: 0
  };

  function money(n) {
    if (n === null || n === undefined || !isFinite(n)) { return '—'; }
    return (n < 0 ? '-$' : '$') + Math.abs(n).toFixed(2);
  }

  function pct(n) {
    if (n === null || n === undefined || !isFinite(n)) { return '—'; }
    return (n >= 0 ? '' : '-') + Math.abs(n).toFixed(1) + '%';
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
    var r = computePricing(data);
    var target = priceForMargin(data, data.targetMarginPct);
    var be = breakEvenPrice(data);

    var metrics = document.getElementById('metrics');
    if (metrics) {
      var marginClass = r.profit > 0 ? 'good' : 'bad';
      metrics.innerHTML =
        '<div class="metric ' + marginClass + '"><span>Net profit per sale</span><strong>' + money(r.profit) +
          '</strong><small>' + pct(r.marginPct) + ' of what the buyer pays</small></div>' +
        '<div class="metric"><span>Etsy fees</span><strong>' + money(r.totalFees) +
          '</strong><small>' + pct(r.feeRatePct) + ' of revenue</small></div>' +
        '<div class="metric"><span>Your cost</span><strong>' + money(r.cost.total) +
          '</strong><small>' + (r.profitPerHour !== null ? money(r.profitPerHour) + ' profit / hour' : 'labour left out') + '</small></div>' +
        '<div class="metric"><span>Price for ' + (target.achievable ? pct(target.targetMarginPct) : '—') + ' margin</span><strong>' +
          (target.achievable ? money(target.price) : 'not possible') + '</strong><small>' +
          (target.achievable ? 'charm price ' + money(target.charmPrice) : 'lower fees or margin') + '</small></div>';
    }

    var body = document.getElementById('breakdown');
    if (body) {
      var rows = [
        ['Listed price', money(r.itemPrice)],
        ['After ' + pct(r.discountPct) + ' discount', money(r.salePrice)],
        ['Shipping charged to buyer', money(r.shipCharged)],
        ['<strong>Revenue</strong>', '<strong>' + money(r.revenue) + '</strong>'],
        ['Etsy transaction fee', '−' + money(r.fees.transaction)],
        ['Payment processing', '−' + money(r.fees.payment)],
        ['Listing fee', '−' + money(r.fees.listing)],
        ['Offsite Ads', '−' + money(r.fees.offsite)],
        ['Materials', '−' + money(r.cost.materials)],
        ['Packaging', '−' + money(r.cost.packaging)],
        ['Labour', '−' + money(r.cost.labor)],
        ['Actual shipping cost', '−' + money(r.cost.shipping)]
      ];
      var html = '';
      for (var i = 0; i < rows.length; i++) {
        html += '<div class="total-line"><span>' + rows[i][0] + '</span><span>' + rows[i][1] + '</span></div>';
      }
      html += '<div class="total-line grand ' + (r.profit >= 0 ? 'pos' : 'neg') + '"><span>Net profit</span><span>' + money(r.profit) + '</span></div>';
      body.innerHTML = html;
    }

    var ladder = document.getElementById('ladder');
    if (ladder) {
      var steps = priceLadder(data);
      var lh = '';
      for (var j = 0; j < steps.length; j++) {
        var s = steps[j];
        lh += '<tr><td><strong>' + pct(s.targetMarginPct) + ' margin</strong></td>' +
          '<td>' + (s.achievable ? money(s.price) : '—') + '</td>' +
          '<td>' + (s.achievable ? money(s.charmPrice) : '—') + '</td>' +
          '<td>' + (s.achievable ? money(s.profit) : '—') + '</td></tr>';
      }
      ladder.innerHTML = lh;
    }

    var beEl = document.getElementById('breakeven');
    if (beEl) {
      beEl.innerHTML = be.achievable
        ? 'Your break-even price is <strong>' + money(be.price) + '</strong> — below that, every sale costs you money.'
        : 'At these fee rates and this discount, no price breaks even. Check the fee percentages.';
    }

    var warnEl = document.getElementById('warn');
    if (warnEl) {
      var messages = [];
      if (r.revenue > 0 && r.profit < 0) {
        messages.push('This listing loses money on every sale. Raise the price to at least ' + money(be.price) + ' or cut the cost.');
      }
      if (r.profit >= 0 && r.marginPct < 20 && r.revenue > 0) {
        messages.push('A margin under 20% leaves no room for ads, returns or a sale. ' + money(target.price) + ' would put you at ' + pct(target.targetMarginPct) + '.');
      }
      if (num(data.laborHours) === 0) {
        messages.push('Labour is set to zero, so this profit still has to pay for your time — add your hours to see the real per-hour figure.');
      }
      if (r.revenue > 0 && r.marginPct >= 20) {
        messages.push('At ' + money(r.salePrice) + ' plus ' + money(r.shipCharged) + ' shipping you keep ' + money(r.profit) + ' per order.');
      }
      warnEl.className = 'note-box ' + (r.profit < 0 ? 'warn' : 'ok');
      warnEl.innerHTML = messages.join(' ');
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
    var form = document.getElementById('etsy-form');
    if (!form) { return; }

    form.addEventListener('input', render);
    form.addEventListener('change', render);

    var sample = document.getElementById('loadSample');
    if (sample) { sample.addEventListener('click', function () { setValues(SAMPLE); }); }

    var reset = document.getElementById('resetTool');
    if (reset) {
      reset.addEventListener('click', function () {
        for (var i = 0; i < FIELDS.length; i++) {
          var el = document.getElementById(FIELDS[i]);
          if (el) { el.value = ''; }
        }
        var t = document.getElementById('targetMarginPct');
        if (t) { t.value = DEFAULTS.targetMarginPct; }
        var tp = document.getElementById('transactionPct');
        if (tp) { tp.value = DEFAULTS.transactionPct; }
        var pp = document.getElementById('paymentPct');
        if (pp) { pp.value = DEFAULTS.paymentPct; }
        var pf = document.getElementById('paymentFixed');
        if (pf) { pf.value = DEFAULTS.paymentFixed; }
        var lf = document.getElementById('listingFee');
        if (lf) { lf.value = DEFAULTS.listingFee; }
        render();
      });
    }

    setValues(SAMPLE);
  }

  return {
    DEFAULTS: DEFAULTS,
    normalise: normalise,
    unitCost: unitCost,
    computePricing: computePricing,
    priceForMargin: priceForMargin,
    priceLadder: priceLadder,
    breakEvenPrice: breakEvenPrice,
    round2: round2,
    init: init
  };
});
