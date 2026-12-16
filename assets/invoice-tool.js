/* Cozy Digital Art Studio — free invoice generator (client-side, no signup, no server)
   Shared by /free-invoice-generator/ and /free-invoice-generator/freelancer-invoice-template/
   Data never leaves the browser: everything is stored in localStorage on this device. */
(function () {
  'use strict';

  var KEY = 'cozy-invoice-v1';

  var LABELS = {
    en: {
      invoice: 'Invoice', billTo: 'Bill to', from: 'From', invoiceNo: 'Invoice #',
      issue: 'Issue date', due: 'Due date', terms: 'Payment terms',
      description: 'Description', qty: 'Qty', rate: 'Rate', amount: 'Amount',
      subtotal: 'Subtotal', discount: 'Discount', shipping: 'Shipping / fee',
      tax: 'Tax', total: 'Amount due', notes: 'Notes', payment: 'Payment details',
      thanks: 'Thank you for your business.'
    },
    es: {
      invoice: 'Factura', billTo: 'Facturar a', from: 'De', invoiceNo: 'Factura n.º',
      issue: 'Fecha de emisión', due: 'Vencimiento', terms: 'Condiciones de pago',
      description: 'Descripción', qty: 'Cant.', rate: 'Precio', amount: 'Importe',
      subtotal: 'Subtotal', discount: 'Descuento', shipping: 'Envío / gastos',
      tax: 'Impuesto', total: 'Total a pagar', notes: 'Notas', payment: 'Datos de pago',
      thanks: 'Gracias por su confianza.'
    },
    ko: {
      invoice: '청구서', billTo: '받는 사람', from: '보내는 사람', invoiceNo: '청구서 번호',
      issue: '발행일', due: '지불 기한', terms: '지불 조건',
      description: '항목', qty: '수량', rate: '단가', amount: '금액',
      subtotal: '소계', discount: '할인', shipping: '배송비 / 수수료',
      tax: '세금', total: '청구 금액', notes: '메모', payment: '입금 정보',
      thanks: '이용해 주셔서 감사합니다.'
    }
  };

  var TERMS = {
    en: function (n) { return n === 0 ? 'Due on receipt' : 'Net ' + n + ' days'; },
    es: function (n) { return n === 0 ? 'Vencimiento inmediato' : 'Neto ' + n + ' días'; },
    ko: function (n) { return n === 0 ? '즉시 지불' : n + '일 이내'; }
  };

  var LOCALE = { en: 'en-US', es: 'es-ES', ko: 'ko-KR' };
  var ZERO_DECIMAL = { JPY: true, KRW: true };

  function todayISO() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function addDaysISO(iso, days) {
    if (!iso) return '';
    var p = iso.split('-');
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    d.setDate(d.getDate() + Number(days || 0));
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function defaultState() {
    return {
      lang: 'en',
      currency: 'USD',
      bizName: '', bizEmail: '', bizPhone: '', bizAddr: '', taxLabel: 'VAT number', taxValue: '',
      logo: '',
      invNo: 'INV-2027-0001',
      issueDate: todayISO(),
      dueDate: addDaysISO(todayISO(), 14),
      termsDays: 14,
      clientName: '', clientEmail: '', clientAddr: '',
      items: [{ desc: '', qty: 1, rate: 0 }],
      taxRate: 0,
      discountRate: 0,
      shipping: 0,
      notes: '',
      payDetails: ''
    };
  }

  /* ---------- money + totals ---------- */
  function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }

  function money(n, currency, locale) {
    var zero = ZERO_DECIMAL[currency];
    try {
      return new Intl.NumberFormat(locale || 'en-US', {
        style: 'currency', currency: currency || 'USD',
        minimumFractionDigits: zero ? 0 : 2, maximumFractionDigits: zero ? 0 : 2
      }).format(Number(n) || 0);
    } catch (e) {
      return (currency || 'USD') + ' ' + (Math.round((Number(n) || 0) * 100) / 100).toFixed(zero ? 0 : 2);
    }
  }

  function computeTotals(s) {
    var sub = 0;
    (s.items || []).forEach(function (it) {
      sub += (Number(it.qty) || 0) * (Number(it.rate) || 0);
    });
    sub = round2(sub);
    var discount = round2(sub * (Number(s.discountRate) || 0) / 100);
    var shipping = round2(s.shipping);
    var taxable = round2(sub - discount + shipping);
    var tax = round2(taxable * (Number(s.taxRate) || 0) / 100);
    var total = round2(taxable + tax);
    return { subtotal: sub, discount: discount, shipping: shipping, tax: tax, total: total };
  }

  /* ---------- rendering ---------- */
  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function fmtDate(iso, locale) {
    if (!iso) return '';
    var p = iso.split('-');
    if (p.length !== 3) return iso;
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    if (isNaN(d.getTime())) return iso;
    try {
      return new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric' }).format(d);
    } catch (e) {
      return iso;
    }
  }

  function renderItems(state) {
    var body = document.getElementById('itemsBody');
    if (!body) return;
    body.innerHTML = state.items.map(function (it, i) {
      var amt = (Number(it.qty) || 0) * (Number(it.rate) || 0);
      return '<tr data-i="' + i + '">' +
        '<td><input type="text" data-k="desc" value="' + esc(it.desc) + '" placeholder="Website design — 5 pages" aria-label="Item description"></td>' +
        '<td class="num"><input type="number" data-k="qty" min="0" step="1" value="' + esc(it.qty) + '" aria-label="Quantity"></td>' +
        '<td class="num"><input type="number" data-k="rate" min="0" step="0.01" value="' + esc(it.rate) + '" aria-label="Rate"></td>' +
        '<td class="amt">' + esc(money(amt, state.currency, LOCALE[state.lang])) + '</td>' +
        '<td style="width:36px"><button type="button" class="row-del" data-del="' + i + '" title="Remove line" aria-label="Remove line">&times;</button></td>' +
        '</tr>';
    }).join('');
  }

  function renderSheet(state) {
    var L = LABELS[state.lang] || LABELS.en;
    var loc = LOCALE[state.lang] || 'en-US';
    var t = computeTotals(state);
    var cur = state.currency;
    var sheet = document.getElementById('invoice-sheet');
    if (!sheet) return;

    var bizMeta = [];
    if (state.bizEmail) bizMeta.push(esc(state.bizEmail));
    if (state.bizPhone) bizMeta.push(esc(state.bizPhone));
    if (state.bizAddr) bizMeta.push(esc(state.bizAddr));
    if (state.taxValue) bizMeta.push(esc(state.taxLabel) + ': ' + esc(state.taxValue));

    var clientMeta = [];
    if (state.clientEmail) clientMeta.push(esc(state.clientEmail));
    if (state.clientAddr) clientMeta.push(esc(state.clientAddr));

    var rows = state.items.filter(function (it) {
      return (String(it.desc || '').trim() !== '' || Number(it.qty) || Number(it.rate));
    }).map(function (it) {
      var amt = (Number(it.qty) || 0) * (Number(it.rate) || 0);
      return '<tr><td>' + (esc(it.desc) || '&nbsp;') + '</td>' +
        '<td class="r">' + esc(it.qty) + '</td>' +
        '<td class="r">' + esc(money(it.rate, cur, loc)) + '</td>' +
        '<td class="r">' + esc(money(amt, cur, loc)) + '</td></tr>';
    }).join('');
    if (!rows) rows = '<tr><td>&nbsp;</td><td class="r"></td><td class="r"></td><td class="r"></td></tr>';

    var sums = '';
    sums += '<div class="row"><span>' + L.subtotal + '</span><span>' + esc(money(t.subtotal, cur, loc)) + '</span></div>';
    if (t.discount > 0) sums += '<div class="row"><span>' + L.discount + (state.discountRate ? ' (' + esc(state.discountRate) + '%)' : '') + '</span><span>&minus;' + esc(money(t.discount, cur, loc)) + '</span></div>';
    if (t.shipping > 0) sums += '<div class="row"><span>' + L.shipping + '</span><span>' + esc(money(t.shipping, cur, loc)) + '</span></div>';
    if (t.tax > 0 || Number(state.taxRate)) sums += '<div class="row"><span>' + L.tax + (Number(state.taxRate) ? ' (' + esc(state.taxRate) + '%)' : '') + '</span><span>' + esc(money(t.tax, cur, loc)) + '</span></div>';
    sums += '<div class="row due"><span>' + L.total + '</span><span>' + esc(money(t.total, cur, loc)) + '</span></div>';

    var termsTxt = TERMS[state.lang] ? TERMS[state.lang](Number(state.termsDays) || 0) : '';

    sheet.innerHTML =
      '<div class="sheet-top">' +
        '<div class="who">' +
          (state.logo ? '<img class="sheet-logo" src="' + esc(state.logo) + '" alt="">' : '') +
          '<p class="biz-name">' + (esc(state.bizName) || 'Your business name') + '</p>' +
          (bizMeta.length ? '<p>' + bizMeta.join('\n') + '</p>' : '') +
        '</div>' +
        '<div class="doc-title">' +
          '<h3>' + L.invoice + '</h3>' +
          '<div class="no">' + (esc(state.invNo) ? esc(state.invNo) : '') + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="meta">' +
        '<div><span>' + L.issue + '</span><strong>' + esc(fmtDate(state.issueDate, loc)) + '</strong></div>' +
        '<div><span>' + L.due + '</span><strong>' + esc(fmtDate(state.dueDate, loc)) + '</strong></div>' +
        '<div><span>' + L.terms + '</span><strong>' + esc(termsTxt) + '</strong></div>' +
      '</div>' +
      '<div class="billto">' +
        '<span>' + L.billTo + '</span>' +
        '<div class="name">' + (esc(state.clientName) || 'Client name') + '</div>' +
        (clientMeta.length ? '<p>' + clientMeta.join('\n') + '</p>' : '') +
      '</div>' +
      '<table class="lines"><thead><tr><th>' + L.description + '</th><th class="r" style="width:60px">' + L.qty + '</th>' +
        '<th class="r" style="width:96px">' + L.rate + '</th><th class="r" style="width:104px">' + L.amount + '</th></tr></thead>' +
        '<tbody>' + rows + '</tbody></table>' +
      '<div class="sums">' + sums + '</div>' +
      ((state.notes || state.payDetails) ?
        '<div class="paynote">' +
          (state.notes ? '<h4>' + L.notes + '</h4><p>' + esc(state.notes) + '</p>' : '') +
          (state.payDetails ? '<h4>' + L.payment + '</h4><p>' + esc(state.payDetails) + '</p>' : '') +
        '</div>' : '') +
      '<div class="foot">' + L.thanks + '</div>';
  }

  function syncForm(state) {
    var set = function (id, v) { var el = document.getElementById(id); if (el && el.value !== String(v)) el.value = v; };
    set('bizName', state.bizName); set('bizEmail', state.bizEmail); set('bizPhone', state.bizPhone);
    set('bizAddr', state.bizAddr); set('taxLabel', state.taxLabel); set('taxValue', state.taxValue);
    set('lang', state.lang); set('currency', state.currency); set('invNo', state.invNo);
    set('issueDate', state.issueDate); set('dueDate', state.dueDate); set('termsDays', state.termsDays);
    set('clientName', state.clientName); set('clientEmail', state.clientEmail); set('clientAddr', state.clientAddr);
    set('taxRate', state.taxRate); set('discountRate', state.discountRate); set('shipping', state.shipping);
    set('notes', state.notes); set('payDetails', state.payDetails);
    var lp = document.getElementById('logoPreview');
    if (lp) {
      if (state.logo) { lp.src = state.logo; lp.style.display = 'block'; }
      else { lp.removeAttribute('src'); lp.style.display = 'none'; }
    }
  }

  function paint(state) {
    renderItems(state);
    renderSheet(state);
  }

  function save(state) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* private mode / quota */ }
  }

  function load() {
    var base = defaultState();
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return base;
      var saved = JSON.parse(raw);
      if (!saved || typeof saved !== 'object') return base;
      Object.keys(base).forEach(function (k) {
        if (saved[k] !== undefined) base[k] = saved[k];
      });
      if (!Array.isArray(base.items) || !base.items.length) base.items = [{ desc: '', qty: 1, rate: 0 }];
      return base;
    } catch (e) {
      return base;
    }
  }

  function init() {
    var app = document.getElementById('invoice-app');
    if (!app) return;
    var state = load();
    syncForm(state);
    paint(state);

    function update(fn) {
      fn();
      paint(state);
      save(state);
    }

    app.addEventListener('input', function (ev) {
      var el = ev.target;
      if (!el) return;
      var id = el.id;

      if (el.dataset && el.dataset.k) {
        var tr = el.closest('tr');
        var i = tr ? Number(tr.getAttribute('data-i')) : NaN;
        if (!isNaN(i) && state.items[i]) {
          var k = el.dataset.k;
          state.items[i][k] = (k === 'desc') ? el.value : (el.value === '' ? 0 : Number(el.value));
          /* Do not rebuild the item rows here: it would destroy the input the
             visitor is typing into. Update only that row's amount and the sheet. */
          if (tr) {
            var cell = tr.querySelector('.amt');
            if (cell) cell.textContent = money((Number(state.items[i].qty) || 0) * (Number(state.items[i].rate) || 0), state.currency, LOCALE[state.lang]);
          }
          renderSheet(state);
          save(state);
        }
        return;
      }

      switch (id) {
        case 'bizName': case 'bizEmail': case 'bizPhone': case 'bizAddr':
        case 'taxLabel': case 'taxValue': case 'lang': case 'currency': case 'invNo':
        case 'clientName': case 'clientEmail': case 'clientAddr':
        case 'notes': case 'payDetails':
          state[id] = el.value; break;
        case 'issueDate':
          state.issueDate = el.value;
          state.dueDate = addDaysISO(state.issueDate, Number(state.termsDays) || 0);
          syncForm(state);
          break;
        case 'dueDate': state.dueDate = el.value; break;
        case 'termsDays':
          state.termsDays = Number(el.value) || 0;
          state.dueDate = addDaysISO(state.issueDate, state.termsDays);
          syncForm(state);
          break;
        case 'taxRate': case 'discountRate': case 'shipping':
          state[id] = el.value === '' ? 0 : Number(el.value);
          break;
        default: return;
      }
      update(function () {});
    });

    app.addEventListener('click', function (ev) {
      var t = ev.target;
      if (!t) return;
      if (t.id === 'addItem') {
        ev.preventDefault();
        update(function () { state.items.push({ desc: '', qty: 1, rate: 0 }); });
        var rows = document.querySelectorAll('#itemsBody tr');
        var last = rows[rows.length - 1];
        if (last) { var inp = last.querySelector('input'); if (inp) inp.focus(); }
        return;
      }
      if (t.dataset && t.dataset.del !== undefined) {
        ev.preventDefault();
        var idx = Number(t.dataset.del);
        update(function () {
          state.items.splice(idx, 1);
          if (!state.items.length) state.items.push({ desc: '', qty: 1, rate: 0 });
        });
        return;
      }
      if (t.id === 'printInvoice') {
        ev.preventDefault();
        renderSheet(state);
        window.print();
        return;
      }
      if (t.id === 'sampleInvoice') {
        ev.preventDefault();
        update(function () {
          state.bizName = 'Cozy Studio (sample)';
          state.bizEmail = 'hello@example.com';
          state.bizPhone = '+1 555 0100';
          state.bizAddr = '12 Harbor Lane\nSuite 4\nPortland, OR 97201';
          state.taxLabel = 'EIN';
          state.taxValue = '00-0000000';
          state.clientName = 'Bright Side Coffee';
          state.clientEmail = 'accounts@example.com';
          state.clientAddr = '88 Market Street\nPortland, OR 97205';
          state.invNo = 'INV-2027-0007';
          state.issueDate = todayISO();
          state.dueDate = addDaysISO(todayISO(), Number(state.termsDays) || 14);
          state.items = [
            { desc: 'Brand refresh — logo, type and colour palette', qty: 1, rate: 850 },
            { desc: 'Menu and packaging layout', qty: 3, rate: 180 },
            { desc: 'Instagram template set (10 posts)', qty: 1, rate: 240 }
          ];
          state.taxRate = 8.5;
          state.discountRate = 0;
          state.shipping = 0;
          state.notes = 'Delivered as PDF and source files. Balance due before final handover.';
          state.payDetails = 'Bank transfer: Example Bank · Acct 0000-0000 · Routing 000000000';
          syncForm(state);
        });
        return;
      }
      if (t.id === 'clearInvoice') {
        ev.preventDefault();
        if (!window.confirm('Clear every field on this invoice? Your saved draft on this device will be replaced.')) return;
        update(function () {
          var keep = { lang: state.lang, currency: state.currency };
          var fresh = defaultState();
          state = fresh;
          state.lang = keep.lang; state.currency = keep.currency;
          syncForm(state);
        });
        return;
      }
    });

    var logoInput = document.getElementById('logoFile');
    if (logoInput) {
      logoInput.addEventListener('change', function () {
        var f = logoInput.files && logoInput.files[0];
        if (!f) return;
        if (f.size > 400 * 1024) {
          window.alert('Please pick an image under 400 KB — bigger files make the saved draft slow.');
          logoInput.value = '';
          return;
        }
        var fr = new FileReader();
        fr.onload = function () {
          update(function () { state.logo = String(fr.result); });
        };
        fr.readAsDataURL(f);
      });
    }

    var logoClear = document.getElementById('logoClear');
    if (logoClear) {
      logoClear.addEventListener('click', function (ev) {
        ev.preventDefault();
        if (logoInput) logoInput.value = '';
        update(function () { state.logo = ''; });
      });
    }
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { computeTotals: computeTotals, addDaysISO: addDaysISO, defaultState: defaultState, renderSheet: renderSheet, renderItems: renderItems, money: money };
  }
})();
