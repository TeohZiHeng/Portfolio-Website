/* =========================================================
   KIRAKIRA · core.js — the money maths. No screens in here.

   Every amount is a whole number of the currency's smallest unit
   (sen for MYR, yen for JPY), so nothing is ever lost to decimals.
   Whenever an amount can't be divided evenly, the leftover sen are
   handed out one by one, so the shares always add up to the bill.
========================================================= */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Core = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- currencies: code → [symbol, decimals, name] ---------- */
  const CURRENCIES = {
    MYR: ['RM', 2, 'Malaysian ringgit'], SGD: ['S$', 2, 'Singapore dollar'], THB: ['฿', 2, 'Thai baht'],
    IDR: ['Rp', 0, 'Indonesian rupiah'], VND: ['₫', 0, 'Vietnamese dong'], PHP: ['₱', 2, 'Philippine peso'],
    BND: ['B$', 2, 'Brunei dollar'], KHR: ['៛', 0, 'Cambodian riel'], CNY: ['CN¥', 2, 'Chinese yuan'],
    HKD: ['HK$', 2, 'Hong Kong dollar'], MOP: ['MOP$', 2, 'Macau pataca'], TWD: ['NT$', 0, 'Taiwan dollar'],
    JPY: ['¥', 0, 'Japanese yen'], KRW: ['₩', 0, 'South Korean won'], INR: ['₹', 2, 'Indian rupee'],
    USD: ['US$', 2, 'US dollar'], CAD: ['CA$', 2, 'Canadian dollar'], AUD: ['A$', 2, 'Australian dollar'],
    NZD: ['NZ$', 2, 'New Zealand dollar'], EUR: ['€', 2, 'Euro'], GBP: ['£', 2, 'British pound'],
    CHF: ['CHF', 2, 'Swiss franc'], TRY: ['₺', 2, 'Turkish lira'], AED: ['AED', 2, 'UAE dirham'],
    SAR: ['SAR', 2, 'Saudi riyal'],
  };
  const dec = (cur) => (CURRENCIES[cur] ? CURRENCIES[cur][1] : 2);
  const sym = (cur) => (CURRENCIES[cur] ? CURRENCIES[cur][0] : cur);

  /* plain number text, e.g. 1234567 → "12,345.67" */
  function num(minor, cur) {
    const d = dec(cur);
    const v = Math.abs(minor) / Math.pow(10, d);
    return (minor < 0 ? '−' : '') + v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  /* with the currency, e.g. "RM 12.50" */
  function money(minor, cur) {
    const s = sym(cur);
    const gap = /[A-Za-z]$/.test(s) ? '\u00a0' : '';
    return (minor < 0 ? '−' : '') + s + gap + num(Math.abs(minor), cur);
  }

  /* ---------- typing amounts: "12.50", "1,200", "8+3.50*2" ---------- */
  function evaluate(input) {
    let s = String(input == null ? '' : input).trim();
    if (!s) return NaN;
    s = s.replace(/[×xX]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/\s+/g, '');
    // "12,50" is a decimal comma; every other comma separates thousands
    s = /^\d+,\d{1,2}$/.test(s) ? s.replace(',', '.') : s.replace(/,/g, '');
    s = s.replace(/[+\-*/]+$/, ''); // still typing: ignore a trailing operator
    let i = 0;
    const fail = () => { throw new Error('bad'); };
    function atom() {
      if (s[i] === '(') { i++; const v = sum(); if (s[i] === ')') i++; return v; }
      if (s[i] === '-') { i++; return -atom(); }
      const m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i));
      if (!m) fail();
      i += m[0].length;
      return parseFloat(m[0]);
    }
    function product() {
      let v = atom();
      while (s[i] === '*' || s[i] === '/') { const op = s[i++]; const r = atom(); v = op === '*' ? v * r : v / r; }
      return v;
    }
    function sum() {
      let v = product();
      while (s[i] === '+' || s[i] === '-') { const op = s[i++]; const r = product(); v = op === '+' ? v + r : v - r; }
      return v;
    }
    try {
      const v = sum();
      return i === s.length && isFinite(v) ? v : NaN;
    } catch (e) { return NaN; }
  }
  const MAX_MINOR = 1e12;
  function parseMinor(input, cur) {
    const v = evaluate(input);
    if (!isFinite(v)) return NaN;
    const m = Math.round((v + (v >= 0 ? 1e-9 : -1e-9)) * Math.pow(10, dec(cur)));
    return Math.abs(m) > MAX_MINOR ? NaN : m;
  }
  /* minor units → text for an input box, without grouping */
  const toInput = (minor, cur) => (minor / Math.pow(10, dec(cur))).toFixed(dec(cur));

  /* ---------- fair division ----------
     Splits `total` by `weights` into whole units that add up exactly.
     `carry` remembers each person's leftover fraction between calls, so the
     same person doesn't collect the extra sen on every line. `turn` decides
     who is first in line when it's a tie. */
  function allocate(total, weights, carry, turn) {
    const n = weights.length;
    const out = new Array(n).fill(0);
    if (!n || !total) return out;
    const any = weights.some((x) => x > 0);
    const w = any ? weights.map((x) => Math.max(0, x)) : weights.map(() => 1);
    const W = w.reduce((a, b) => a + b, 0);
    const c = carry || new Array(n).fill(0);
    const first = (turn || 0) % n;
    const sign = total < 0 ? -1 : 1;
    const T = Math.abs(total);
    // only people with a weight take part; everyone else stays at exactly 0
    const list = [];
    w.forEach((x, i) => {
      if (!x) return;
      const exact = (T * x) / W + sign * c[i];
      const v = Math.max(0, Math.floor(exact + 1e-7));
      list.push({ i, exact, v, f: exact - v, t: (i - first + n) % n });
    });
    let left = T - list.reduce((a, x) => a + x.v, 0);
    list.sort((a, b) => (Math.abs(a.f - b.f) > 1e-7 ? b.f - a.f : a.t - b.t));
    for (let k = 0; left > 0; k = (k + 1) % list.length, left--) list[k].v++;
    for (let k = list.length - 1; left < 0; k = (k - 1 + list.length) % list.length) if (list[k].v > 0) { list[k].v--; left++; }
    list.forEach((x) => { out[x.i] = sign * x.v; if (carry) carry[x.i] = sign * (x.exact - x.v); });
    return out;
  }
  function seedOf(text) {
    let h = 7;
    for (const ch of String(text)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return h;
  }

  /* ---------- one expense ----------
     Works out the bill lines and what each person pays.
     Returns { ok, error, diff, sub, disc, sc, tax, tip, round, total,
               rows: { personId: {base, disc, sc, tax, tip, round, total, items[]} },
               paid: { personId: amount } }                                      */
  const pctOf = (amount, pct) => Math.round((amount * (pct || 0)) / 100);

  function compute(e, people) {
    const ids = people.map((p) => p.id);
    const turn = seedOf(e.id);
    const rows = {};
    ids.forEach((id) => { rows[id] = { base: 0, disc: 0, sc: 0, tax: 0, tip: 0, round: 0, total: 0, items: [], in: false }; });
    const res = { ok: true, error: '', diff: 0, sub: 0, disc: 0, sc: 0, tax: 0, tip: 0, round: 0, total: 0, rows, paid: {} };
    const stop = (error, diff) => { if (res.ok) { res.ok = false; res.error = error; res.diff = diff || 0; } };

    // 1 · each person's share of the listed prices
    const carry = new Array(ids.length).fill(0);
    if (e.mode === 'items') {
      const items = e.items || [];
      if (!items.length) stop('noitems');
      items.forEach((it) => {
        const amount = Math.round((it.q || 0) * (it.p || 0));
        res.sub += amount;
        const w = ids.map((id) => (it.who ? it.who[id] || 0 : 1));
        const W = w.reduce((a, b) => a + b, 0);
        if (!W) { stop('itemnobody'); return; }
        const parts = allocate(amount, w, carry, turn);
        ids.forEach((id, i) => {
          if (!w[i]) return;
          rows[id].in = true;
          rows[id].base += parts[i];
          rows[id].items.push({ n: it.n, q: it.q, amt: parts[i], w: w[i], of: W, people: w.filter(Boolean).length, full: amount });
        });
      });
    } else {
      const amount = e.amt || 0;
      res.sub = amount;
      const vals = e.vals || {};
      const inc = ids.map((id) => (e.inc || []).includes(id));
      if (e.mode === 'exact') {
        const sum = ids.reduce((a, id) => a + (vals[id] || 0), 0);
        ids.forEach((id) => { rows[id].base = vals[id] || 0; rows[id].in = !!vals[id]; });
        if (sum !== amount) stop('left', amount - sum);
      } else {
        let w, extra = null, pool = amount;
        if (e.mode === 'percent') {
          w = ids.map((id) => Math.max(0, vals[id] || 0));
          const sum = w.reduce((a, b) => a + b, 0);
          if (Math.abs(sum - 100) > 0.05) stop('percent', Math.round((100 - sum) * 100) / 100);
        } else if (e.mode === 'shares') {
          w = ids.map((id) => Math.max(0, vals[id] || 0));
          if (!w.some(Boolean)) stop('nobody');
        } else if (e.mode === 'adjust') {
          w = inc.map((x) => (x ? 1 : 0));
          extra = ids.map((id, i) => (inc[i] ? vals[id] || 0 : 0));
          pool = amount - extra.reduce((a, b) => a + b, 0);
          if (!w.some(Boolean)) stop('nobody');
          else if (pool < 0) stop('adjust', -pool);
        } else {
          w = inc.map((x) => (x ? 1 : 0));
          if (!w.some(Boolean)) stop('nobody');
        }
        const parts = allocate(pool, w, carry, turn);
        ids.forEach((id, i) => {
          rows[id].base = (w[i] ? parts[i] : 0) + (extra ? extra[i] : 0);
          rows[id].in = w[i] > 0;
          if (rows[id].base < 0) stop('adjustneg');
        });
      }
    }

    // 2 · service charge, tax, discount, tip and rounding, shared in proportion
    const x = e.x || {};
    const discount = (on) => (!x.disc ? 0 : Math.min(on, x.disc.k === 'pct' ? pctOf(on, x.disc.v) : x.disc.v || 0));
    let run = res.sub;
    if (x.disc && !x.disc.after) { res.disc = -discount(run); run += res.disc; }
    const net = run;
    res.sc = pctOf(net, x.sc);
    res.tax = pctOf(x.taxOnSc ? net + res.sc : net, x.tax);
    run += res.sc + res.tax;
    if (x.disc && x.disc.after) { res.disc = -discount(run); run += res.disc; }
    if (x.tip) { res.tip = x.tip.k === 'pct' ? pctOf(net, x.tip.v) : x.tip.v || 0; run += res.tip; }
    if (x.round) { res.round = Math.round(run / 5) * 5 - run; run += res.round; }
    res.total = run;

    let weights = ids.map((id) => Math.max(0, rows[id].base));
    if (!weights.some(Boolean)) weights = ids.map((id) => (rows[id].in ? 1 : 0));
    ['disc', 'sc', 'tax', 'tip', 'round'].forEach((k) => {
      if (!res[k]) return;
      const parts = allocate(res[k], weights, carry, turn);
      ids.forEach((id, i) => { rows[id][k] = parts[i]; });
    });
    ids.forEach((id) => { const r = rows[id]; r.total = r.base + r.disc + r.sc + r.tax + r.tip + r.round; });

    // 3 · who paid
    const payers = e.payers || [];
    if (payers.length <= 1) {
      if (!payers.length || !rows[payers[0].p]) stop('nopayer');
      else res.paid[payers[0].p] = res.total;
    } else {
      let sum = 0;
      payers.forEach((p) => { if (p.a) { res.paid[p.p] = (res.paid[p.p] || 0) + p.a; sum += p.a; } });
      if (sum !== res.total) stop('payers', res.total - sum);
    }
    if (res.total <= 0) { res.ok = false; res.error = res.error === 'noitems' ? 'noitems' : 'amount'; }
    return res;
  }

  /* an expense's totals in the bill's own currency */
  function convert(minor, from, to, rate) {
    if (from === to) return minor;
    return Math.round(minor * (rate || 0) * Math.pow(10, dec(to) - dec(from)));
  }
  function inBill(e, bill) {
    const c = compute(e, bill.people);
    const ids = bill.people.map((p) => p.id);
    const foreign = e.cur && e.cur !== bill.cur;
    const total = foreign ? convert(c.total, e.cur, bill.cur, e.rate) : c.total;
    const spread = (map) => {
      if (!foreign) return map;
      const parts = allocate(total, ids.map((id) => map[id] || 0), null, seedOf(e.id));
      const out = {};
      ids.forEach((id, i) => { out[id] = map[id] ? parts[i] : 0; });
      return out;
    };
    const owedMap = {};
    ids.forEach((id) => { owedMap[id] = c.rows[id].total; });
    return { calc: c, total, owed: spread(owedMap), paid: spread(c.paid), foreign: !!foreign };
  }

  /* ---------- a whole bill ---------- */
  function totals(bill) {
    const per = {};
    bill.people.forEach((p) => { per[p.id] = { paid: 0, owed: 0, sent: 0, got: 0, net: 0 }; });
    let spent = 0;
    const each = {};
    const cats = {};
    (bill.expenses || []).forEach((e) => {
      const b = inBill(e, bill);
      each[e.id] = b;
      spent += b.total;
      cats[e.cat] = (cats[e.cat] || 0) + b.total;
      bill.people.forEach((p) => {
        per[p.id].paid += b.paid[p.id] || 0;
        per[p.id].owed += b.owed[p.id] || 0;
      });
    });
    (bill.payments || []).forEach((t) => {
      if (per[t.from]) per[t.from].sent += t.amt;
      if (per[t.to]) per[t.to].got += t.amt;
    });
    bill.people.forEach((p) => { const r = per[p.id]; r.net = r.paid - r.owed + r.sent - r.got; });
    return { spent, per, each, cats };
  }

  /* fewest payments: find the groups that cancel out among themselves,
     then settle inside each group (exact for up to 12 people) */
  function simplify(nets) {
    const list = Object.entries(nets).filter(([, v]) => v !== 0).map(([id, v]) => ({ id, v }));
    const groups = [];
    const n = list.length;
    if (n && n <= 12) {
      const size = 1 << n;
      const sum = new Array(size).fill(0);
      const best = new Array(size).fill(0);
      const from = new Array(size).fill(-1);
      for (let m = 1; m < size; m++) {
        const low = m & -m;
        sum[m] = sum[m ^ low] + list[Math.log2(low)].v;
        let b = -1;
        for (let i = 0; i < n; i++) {
          if (!(m & (1 << i))) continue;
          if (best[m ^ (1 << i)] > b) { b = best[m ^ (1 << i)]; from[m] = i; }
        }
        best[m] = b + (sum[m] === 0 ? 1 : 0);
      }
      let m = size - 1, g = [];
      while (m) {
        if (sum[m] === 0 && g.length) { groups.push(g); g = []; }
        g.push(list[from[m]]);
        m ^= 1 << from[m];
      }
      if (g.length) groups.push(g);
    } else if (n) groups.push(list);

    const out = [];
    groups.forEach((g) => {
      const owe = g.filter((x) => x.v < 0).map((x) => ({ id: x.id, v: -x.v }));
      const get = g.filter((x) => x.v > 0).map((x) => ({ id: x.id, v: x.v }));
      while (owe.length && get.length) {
        owe.sort((a, b) => b.v - a.v);
        get.sort((a, b) => b.v - a.v);
        const o = owe[0];
        const r = get.find((x) => x.v === o.v) || get[0];
        const amt = Math.min(o.v, r.v);
        out.push({ from: o.id, to: r.id, amt });
        o.v -= amt; r.v -= amt;
        if (!o.v) owe.shift();
        if (!r.v) get.splice(get.indexOf(r), 1);
      }
    });
    return out.sort((a, b) => b.amt - a.amt);
  }

  /* direct debts: everyone pays back exactly the person who paid for them */
  function pairwise(bill, t) {
    const ids = bill.people.map((p) => p.id);
    const debt = {};
    ids.forEach((a) => { debt[a] = {}; ids.forEach((b) => { debt[a][b] = 0; }); });
    (bill.expenses || []).forEach((e) => {
      const b = t.each[e.id];
      const left = ids.map((id) => b.paid[id] || 0);
      ids.forEach((p) => {
        const owed = b.owed[p] || 0;
        if (owed <= 0 || !left.some((v) => v > 0)) return;
        const parts = allocate(owed, left);
        ids.forEach((q, i) => { left[i] -= parts[i]; if (q !== p) debt[p][q] += parts[i]; });
      });
    });
    (bill.payments || []).forEach((x) => { if (debt[x.to] && debt[x.from]) debt[x.to][x.from] += x.amt; });
    const out = [];
    ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => {
      const v = debt[a][b] - debt[b][a];
      if (v > 0) out.push({ from: a, to: b, amt: v });
      if (v < 0) out.push({ from: b, to: a, amt: -v });
    }));
    return out.sort((a, b) => b.amt - a.amt);
  }

  function settle(bill, t) {
    t = t || totals(bill);
    if (bill.simplify === false) return pairwise(bill, t);
    const nets = {};
    bill.people.forEach((p) => { nets[p.id] = t.per[p.id].net; });
    return simplify(nets);
  }

  /* ---------- reading a receipt pasted as text ---------- */
  function parseReceipt(text, cur) {
    const items = [];
    const x = {};
    const d = dec(cur);
    const priceRe = d
      ? /(?:RM|MYR|[A-Z]{0,3}\$|[฿₱₹€£¥])?\s*(-?\d{1,3}(?:,\d{3})+\.\d{1,2}|-?\d+[.,]\d{2})\s*(?:SR|S|T|Z|ZR|\*)?$/i
      : /(?:Rp|NT\$|[¥₩₫៛])?\s*(-?\d{1,3}(?:[.,]\d{3})+|-?\d+)\s*(?:円|원|đ)?$/i;
    let pending = '';
    String(text || '').split(/\r?\n/).forEach((raw) => {
      const line = raw.replace(/\s+/g, ' ').trim();
      if (!line) return;
      const pct = /(\d+(?:\.\d+)?)\s*%/.exec(line);
      if (/service\s*(charge|chg)|svc\s*(chg|charge)|\bS\.?C\b.*%/i.test(line)) { if (pct) x.sc = +pct[1]; pending = ''; return; }
      if (/\b(SST|GST|VAT|service tax|sales tax|tax)\b/i.test(line)) { if (pct && !/total|summary/i.test(line)) x.tax = +pct[1]; pending = ''; return; }
      if (/round/i.test(line)) { x.round = true; pending = ''; return; }
      const m = priceRe.exec(line);
      if (/discount|voucher|promo/i.test(line)) {
        if (m) { const v = Math.abs(parseMinor(m[1].replace(',', d ? (/,\d{2}$/.test(m[1]) ? '.' : '') : ''), cur)); if (v) x.disc = { k: 'amt', v }; }
        pending = ''; return;
      }
      if (/\b(sub\s*-?total|total|amount|cash|change|paid|payment|balance|visa|master|card|debit|credit|tng|e-?wallet|invoice|receipt|bill\s*no|table|pax|date|time|cashier|tel|phone|thank)\b/i.test(line)) { pending = ''; return; }
      if (!m) { pending = /[A-Za-z\u00c0-\uffff]{2}/.test(line) ? line : ''; return; }
      let price = m[1];
      if (d) price = /,\d{2}$/.test(price) ? price.replace(',', '.') : price.replace(/,/g, '');
      else price = price.replace(/[.,]/g, '');
      const amount = parseMinor(price, cur);
      if (!(amount > 0)) return;
      let name = line.slice(0, m.index).replace(/\s*(?:@|x)?\s*(?:RM|\$)?\s*\d+[.,]\d{2}\s*$/i, '').trim();
      let q = 1;
      const front = /^(\d{1,2})\s*[x×*]?\s+(?=\D)/i.exec(name) || /^(\d{1,2})[x×*](?=\D)/i.exec(name);
      const back = /\s[x×*]\s*(\d{1,2})$/i.exec(name);
      if (front) { q = +front[1]; name = name.slice(front[0].length); } else if (back) { q = +back[1]; name = name.slice(0, back.index); }
      name = name.replace(/^[\s.\-–:*]+|[\s.\-–:*]+$/g, '');
      if (!/[A-Za-z\u00c0-\uffff]/.test(name)) name = pending;
      pending = '';
      if (!name) name = 'Item ' + (items.length + 1);
      if (q > 1 && amount % q === 0) items.push({ n: name.slice(0, 80), q, p: amount / q });
      else items.push({ n: ((q > 1 ? q + '× ' : '') + name).slice(0, 80), q: 1, p: amount });
    });
    return { items, x };
  }

  /* ---------- category guess from the title ---------- */
  const CATS = {
    food: ['Food', /nasi|mee|kopitiam|mamak|dinner|lunch|breakfast|brunch|supper|bbq|steamboat|hotpot|sushi|ramen|pizza|burger|kfc|mcd|satay|food|makan|restaurant|cafe|dim ?sum|bak kut|seafood|buffet|roti|curry|dessert|cake/i],
    drinks: ['Drinks', /coffee|kopi|tea|teh|boba|tealive|zus|starbucks|beer|wine|bar|drinks?|cocktail|juice/i],
    groceries: ['Groceries', /grocer|market|lotus|aeon|jaya|mydin|7-?eleven|convenience|snacks?/i],
    transport: ['Transport', /grab|taxi|uber|bus|train|mrt|lrt|ktm|flight|airasia|ferry|petrol|fuel|toll|parking|car|rental|shinkansen/i],
    stay: ['Stay', /hotel|airbnb|hostel|homestay|resort|villa|agoda|booking|room|camp/i],
    fun: ['Activities', /ticket|movie|cinema|karaoke|museum|tour|park|diving|hike|badminton|futsal|court|concert|game|spa|massage/i],
    shopping: ['Shopping', /shop|gift|present|clothes|souvenir|uniqlo|shopee|lazada/i],
    home: ['Home bills', /rent|wifi|internet|electric|tnb|water|utility|gas|clean/i],
    other: ['Other', null],
  };
  function guessCat(title) {
    for (const k in CATS) if (CATS[k][1] && CATS[k][1].test(title || '')) return k;
    return 'other';
  }

  /* ---------- cleaning data that came from outside (links, backups) ---------- */
  const MODES = ['equal', 'items', 'exact', 'percent', 'shares', 'adjust'];
  const str = (v, max) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '').replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, max || 120);
  const int = (v) => (typeof v === 'number' && isFinite(v) && Math.abs(v) <= MAX_MINOR ? Math.round(v) : 0);
  const pos = (v, max) => (typeof v === 'number' && isFinite(v) && v > 0 ? Math.min(v, max || 1e9) : 0);
  const list = (v, max) => (Array.isArray(v) ? v.slice(0, max || 500) : []).filter((o) => o && typeof o === 'object');
  const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
  let idn = 0;
  const uid = () => Date.now().toString(36) + (idn++).toString(36) + Math.random().toString(36).slice(2, 7);
  const cleanId = (v) => (typeof v === 'string' && /^[\w-]{1,40}$/.test(v) && !(v in Object.prototype) ? v : '');

  function cleanBill(b) {
    if (!b || typeof b !== 'object') return null;
    const people = [];
    const seen = new Set();
    list(b.people, 60).forEach((p) => {
      const id = cleanId(p.id);
      if (!id || seen.has(id)) return;
      seen.add(id);
      people.push(Object.assign({ id, n: str(p.n, 40).trim() || 'Someone' }, p.me ? { me: true } : {}));
    });
    if (!people.length) return null;
    const cur = CURRENCIES[b.cur] ? b.cur : 'MYR';
    const mapOf = (m, fn) => {
      const o = {};
      if (m && typeof m === 'object') people.forEach((p) => { if (Object.prototype.hasOwnProperty.call(m, p.id)) { const v = fn(m[p.id]); if (v) o[p.id] = v; } });
      return o;
    };
    const expenses = list(b.expenses, 1000).map((e) => {
      const x = e.x && typeof e.x === 'object' ? e.x : {};
      const side = (s) => (s && typeof s === 'object' && pos(s.v, MAX_MINOR) ? { k: s.k === 'pct' ? 'pct' : 'amt', v: s.k === 'pct' ? pos(s.v, 100) : int(s.v) } : null);
      const disc = side(x.disc);
      if (disc && x.disc.after) disc.after = true;
      const extra = {};
      if (disc) extra.disc = disc;
      if (pos(x.sc, 100)) extra.sc = pos(x.sc, 100);
      if (pos(x.tax, 100)) extra.tax = pos(x.tax, 100);
      if (x.taxOnSc) extra.taxOnSc = true;
      if (side(x.tip)) extra.tip = side(x.tip);
      if (x.round) extra.round = true;
      const ecur = CURRENCIES[e.cur] ? e.cur : cur;
      const mode = MODES.includes(e.mode) ? e.mode : 'equal';
      const out = {
        id: cleanId(e.id) || uid(), t: str(e.t, 80).trim() || 'Expense', cat: Object.prototype.hasOwnProperty.call(CATS, e.cat) ? e.cat : 'other',
        d: isDate(e.d) ? e.d : '', cur: ecur, mode, amt: int(e.amt),
        inc: (Array.isArray(e.inc) ? e.inc : []).filter((id) => seen.has(id)),
        vals: mapOf(e.vals, (v) => (mode === 'percent' || mode === 'shares' ? pos(v, 1e6) : int(v))),
        payers: list(e.payers, 60).filter((p) => seen.has(p.p)).map((p) => ({ p: p.p, a: int(p.a) })),
        x: extra,
      };
      if (ecur !== cur) out.rate = pos(e.rate, 1e9) || 1;
      if (e.items) out.items = list(e.items, 300).map((it) => ({ id: cleanId(it.id) || uid(), n: str(it.n, 80), q: pos(it.q, 9999) || 1, p: int(it.p), who: it.who ? mapOf(it.who, (v) => pos(v, 999)) : null }));
      if (e.note) out.note = str(e.note, 500);
      if (cleanId(e.photo)) out.photo = e.photo;
      return out;
    });
    return {
      id: cleanId(b.id) || uid(), t: str(b.t, 60).trim() || 'Bill', cur, people, expenses,
      payments: list(b.payments, 500).filter((t) => seen.has(t.from) && seen.has(t.to) && t.from !== t.to && int(t.amt) > 0)
        .map((t) => ({ id: cleanId(t.id) || uid(), from: t.from, to: t.to, amt: int(t.amt), d: isDate(t.d) ? t.d : '' })),
      simplify: b.simplify !== false,
      archived: !!b.archived,
      made: pos(b.made, 1e14) || Date.now(),
      upd: pos(b.upd, 1e14) || Date.now(),
    };
  }
  function cleanPay(p) {
    if (!p || typeof p !== 'object') return null;
    const lines = list(p.lines, 8).map((l) => ({ l: str(l.l, 40).trim(), v: str(l.v, 120).trim() })).filter((l) => l.v);
    return lines.length ? { lines } : null;
  }

  /* smaller copy of a bill for a link: short ids, no photos */
  function slim(bill) {
    const pid = {};
    bill.people.forEach((p, i) => { pid[p.id] = 'p' + i; });
    const remap = (m) => { const o = {}; Object.keys(m || {}).forEach((k) => { if (pid[k] && m[k]) o[pid[k]] = m[k]; }); return o; };
    return {
      id: bill.id, t: bill.t, cur: bill.cur, made: bill.made, upd: bill.upd, simplify: bill.simplify !== false,
      people: bill.people.map((p) => Object.assign({ id: pid[p.id], n: p.n }, p.me ? { me: true } : {})),
      expenses: bill.expenses.map((e) => {
        const o = { id: e.id, t: e.t, /* same id = same person gets the spare sen */  cat: e.cat, d: e.d, cur: e.cur, mode: e.mode, payers: e.payers.map((p) => ({ p: pid[p.p], a: p.a })) };
        if (e.rate && e.cur !== bill.cur) o.rate = e.rate;
        if (e.mode === 'items') o.items = e.items.map((it, j) => ({ id: 'i' + j, n: it.n, q: it.q, p: it.p, who: it.who ? remap(it.who) : null }));
        else { o.amt = e.amt; if (e.mode === 'equal' || e.mode === 'adjust') o.inc = e.inc.map((k) => pid[k]).filter(Boolean); if (e.mode !== 'equal') o.vals = remap(e.vals); }
        if (e.x && Object.keys(e.x).length) o.x = e.x;
        if (e.note) o.note = e.note;
        return o;
      }),
      payments: bill.payments.map((t, i) => ({ id: 't' + i, from: pid[t.from], to: pid[t.to], amt: t.amt, d: t.d })),
    };
  }

  /* ---------- dates ---------- */
  const two = (n) => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()); };
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function day(iso, withYear) {
    if (!isDate(iso)) return '';
    const [y, m, d] = iso.split('-').map(Number);
    return d + ' ' + MONTHS[m - 1] + (withYear ? ' ' + y : '');
  }
  function span(bill) {
    const ds = bill.expenses.map((e) => e.d).filter(isDate).sort();
    if (!ds.length) return '';
    const a = ds[0], z = ds[ds.length - 1];
    if (a === z) return day(a, true);
    if (a.slice(0, 7) === z.slice(0, 7)) return +a.slice(8) + '–' + day(z, true);
    return day(a, a.slice(0, 4) !== z.slice(0, 4)) + ' – ' + day(z, true);
  }

  /* ---------- the summary friends see ----------
     One list of rows, drawn three ways: on screen, as a picture, as text. */
  const MODE_TEXT = { equal: 'split equally', items: 'split by what each person had', exact: 'split by exact amounts', percent: 'split by percent', shares: 'split by shares', adjust: 'split equally, plus or minus' };
  const and = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);

  function summary(bill, opts) {
    const o = Object.assign({ who: '', items: true, pay: null }, opts);
    const t = totals(bill);
    const todo = settle(bill, t);
    const cur = bill.cur;
    const name = (id) => (bill.people.find((p) => p.id === id) || { n: '?' }).n;
    const $ = (v, c) => money(v, c || cur);
    const rows = [];
    const add = (k, r) => rows.push(Object.assign({ k }, r));
    const expenses = bill.expenses.slice().sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
    const paidBy = (b) => and(Object.keys(b.paid).filter((id) => b.paid[id]).map(name));
    const extras = (e, r) => {
      const c = e.cur || cur, x = e.x || {}, out = [];
      if (r.disc) out.push([x.disc && x.disc.k === 'pct' ? 'Discount ' + x.disc.v + '%' : 'Discount', r.disc]);
      if (r.sc) out.push(['Service charge ' + x.sc + '%', r.sc]);
      if (r.tax) out.push(['Tax ' + x.tax + '%', r.tax]);
      if (r.tip) out.push([x.tip && x.tip.k === 'pct' ? 'Tip ' + x.tip.v + '%' : 'Tip', r.tip]);
      if (r.round) out.push(['Rounding', r.round]);
      return out.map(([l, v]) => ({ l, r: num(v, c) }));
    };
    const howPay = () => {
      if (!o.pay || !o.pay.lines || !o.pay.lines.length) return;
      add('head', { t: 'How to pay ' + o.pay.name });
      o.pay.lines.forEach((l) => add('payline', { l: l.l, r: l.v }));
      if (o.pay.qr) add('qr', { img: o.pay.qr });
    };

    if (o.who) {
      /* one person's own statement */
      const me = o.who, r = t.per[me];
      const out = todo.filter((x) => x.from === me), inn = todo.filter((x) => x.to === me);
      add('title', { t: bill.t });
      add('meta', { t: ['For ' + name(me), span(bill)].filter(Boolean).join(' · ') });
      if (out.length) out.forEach((x) => add('big', { l: 'You pay ' + name(x.to), r: $(x.amt), tone: 'owe' }));
      else if (inn.length) inn.forEach((x) => add('big', { l: name(x.from) + ' pays you', r: $(x.amt), tone: 'get' }));
      else add('big', { l: 'All settled', r: $(0), tone: 'done' });
      if (o.pay && out.some((x) => x.to === o.pay.id)) howPay();
      add('head', { t: 'What you had' });
      expenses.forEach((e) => {
        const b = t.each[e.id], c = b.calc, mine = c.rows[me], ec = e.cur || cur;
        if (!mine || !b.owed[me]) return;
        add('lr', { l: e.t, r: $(b.owed[me]), strong: true });
        const n = Object.values(c.rows).filter((x) => x.total).length;
        const how = e.mode === 'equal' ? (n > 1 ? $(c.total, ec) + ' split ' + n + ' ways' : 'just you') : 'your part of ' + $(c.total, ec);
        add('sub', { t: [day(e.d), paidBy(b) + ' paid', how].filter(Boolean).join(' · ') });
        if (o.items) {
          if (e.mode === 'items') {
            mine.items.forEach((it) => add('line', { l: (it.q > 1 ? it.q + '× ' : '') + (it.n || 'Item') + (it.people > 1 ? (it.w * it.people === it.of ? ' (shared by ' + it.people + ')' : ' (' + it.w + ' of ' + it.of + ')') : ''), r: num(it.amt, ec) }));
          } else if (extras(e, mine).length) add('line', { l: 'Before charges', r: num(mine.base, ec) });
          extras(e, mine).forEach((x) => add('line', x));
        }
        if (b.foreign) add('sub', { t: $(mine.total, ec) + ' at ' + rateText(e, cur) });
        if (e.note) add('sub', { t: 'Note: ' + e.note });
      });
      add('sum', { l: 'Your share', r: $(r.owed) });
      const did = expenses.filter((e) => t.each[e.id].paid[me]);
      const moves = bill.payments.filter((x) => x.from === me || x.to === me);
      if (did.length || moves.length) {
        add('head', { t: 'What you already paid' });
        did.forEach((e) => add('lr', { l: e.t, r: $(t.each[e.id].paid[me]) }));
        moves.forEach((x) => add('lr', { l: (x.from === me ? 'Sent to ' + name(x.to) : 'Received from ' + name(x.from)) + (x.d ? ', ' + day(x.d) : ''), r: $(x.from === me ? x.amt : -x.amt) }));
        add('sum', { l: 'Paid so far', r: $(r.paid + r.sent - r.got) });
      }
      add('sum', { l: r.net < 0 ? 'Still to pay' : r.net > 0 ? 'To get back' : 'Balance', r: $(Math.abs(r.net)), strong: true });
    } else {
      /* the whole bill */
      add('title', { t: bill.t });
      add('meta', { t: [span(bill), bill.people.length + ' people', bill.expenses.length + (bill.expenses.length === 1 ? ' expense' : ' expenses')].filter(Boolean).join(' · ') });
      add('big', { l: 'Total', r: $(t.spent) });
      add('head', { t: 'Who pays who' });
      if (!todo.length) add('sub', { t: bill.expenses.length ? 'Everyone is settled up.' : 'Nothing to split yet.' });
      todo.forEach((x) => add('owe', { from: name(x.from), to: name(x.to), r: $(x.amt) }));
      bill.payments.forEach((x) => add('owe', { from: name(x.from), to: name(x.to), r: $(x.amt), done: true }));
      if (o.pay && todo.some((x) => x.to === o.pay.id)) howPay();
      add('head', { t: 'Each person' });
      bill.people.forEach((p) => {
        const r = t.per[p.id];
        add('lr', { l: p.n, r: $(r.owed), strong: true });
        const bits = [r.paid ? 'paid ' + $(r.paid) : 'paid nothing upfront'];
        if (r.sent) bits.push('sent ' + $(r.sent));
        if (r.got) bits.push('received ' + $(r.got));
        bits.push(r.net > 0 ? 'gets back ' + $(r.net) : r.net < 0 ? 'still owes ' + $(-r.net) : 'settled');
        add('sub', { t: bits.join(' · ') });
      });
      add('head', { t: 'Every expense' });
      expenses.forEach((e) => {
        const b = t.each[e.id], c = b.calc, ec = e.cur || cur;
        add('lr', { l: e.t, r: $(b.total), strong: true });
        add('sub', { t: [day(e.d), paidBy(b) + ' paid', MODE_TEXT[e.mode]].filter(Boolean).join(' · ') });
        if (b.foreign) add('sub', { t: $(c.total, ec) + ' at ' + rateText(e, cur) });
        if (o.items) {
          if (e.mode === 'items') {
            e.items.forEach((it) => {
              const who = it.who ? bill.people.filter((p) => it.who[p.id]) : bill.people;
              const uneven = it.who && new Set(who.map((p) => it.who[p.id])).size > 1;
              const names = who.length === bill.people.length && !uneven ? 'everyone' : who.map((p) => p.n + (uneven ? ' ×' + it.who[p.id] : '')).join(', ');
              add('line', { l: (it.q > 1 ? it.q + '× ' : '') + (it.n || 'Item'), r: num(Math.round(it.q * it.p), ec), who: names });
            });
          }
          const ex = extras(e, c);
          if (ex.length && e.mode !== 'items') add('line', { l: 'Before charges', r: num(c.sub, ec) });
          ex.forEach((x) => add('line', x));
        }
        const involved = bill.people.filter((p) => b.owed[p.id]);
        const same = involved.length > 1 && new Set(involved.map((p) => b.owed[p.id])).size === 1;
        if (same && involved.length === bill.people.length) add('shares', { t: 'Everyone ' + $(b.owed[involved[0].id]) + ' each' });
        else if (same) add('shares', { t: involved.map((p) => p.n).join(', ') + ': ' + $(b.owed[involved[0].id]) + ' each' });
        else add('shares', { t: involved.map((p) => p.n + ' ' + $(b.owed[p.id])).join(' · ') });
        if (e.note) add('sub', { t: 'Note: ' + e.note });
      });
    }
    return { rows, todo, totals: t };
  }
  function rateText(e, cur) {
    const r = e.rate || 0;
    const nice = (v) => (v >= 100 ? v.toFixed(1) : v >= 1 ? v.toFixed(3) : v.toPrecision(3)).replace(/\.?0+$/, '');
    // write it the way round that reads naturally: "RM 1 = ₩322" rather than "₩1 = RM 0.0031"
    return r >= 0.1 || !r ? sym(e.cur) + ' 1 = ' + sym(cur) + ' ' + nice(r) : sym(cur) + ' 1 = ' + sym(e.cur) + ' ' + nice(1 / r);
  }

  /* the same rows as a chat message (WhatsApp bold = *stars*) */
  function toText(rows) {
    const out = [];
    const bold = (s) => '*' + String(s).replace(/\*/g, '') + '*';
    rows.forEach((r, i) => {
      const prev = rows[i - 1];
      if (r.k === 'title') out.push(bold(r.t));
      else if (r.k === 'meta') out.push(r.t);
      else if (r.k === 'big') { if (!prev || prev.k !== 'big') out.push(''); out.push(bold(r.l + ': ' + r.r)); }
      else if (r.k === 'head') out.push('', bold(r.t.toUpperCase()));
      else if (r.k === 'owe') out.push((r.done ? '✅ ' : '• ') + r.from + ' → ' + r.to + ': ' + (r.done ? r.r + ' (paid)' : bold(r.r)));
      else if (r.k === 'lr') { if (r.strong && prev && prev.k !== 'head') out.push(''); out.push(r.strong ? bold(r.l) + ': ' + r.r : '• ' + r.l + ': ' + r.r); }
      else if (r.k === 'line') out.push('   ' + r.l + ' ' + r.r + (r.who ? ' (' + r.who + ')' : ''));
      else if (r.k === 'sub') out.push(r.t);
      else if (r.k === 'shares') out.push('→ ' + r.t);
      else if (r.k === 'payline') out.push((r.l ? r.l + ': ' : '') + r.r);
      else if (r.k === 'sum') { if (prev && prev.k !== 'sum') out.push(''); out.push(r.strong ? bold(r.l + ': ' + r.r) : r.l + ': ' + r.r); }
    });
    return out.join('\n').replace(/\u00a0/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  }

  /* spreadsheet export */
  function toCSV(bill) {
    const t = totals(bill);
    const q = (v) => { let s = String(v == null ? '' : v); if (/^[=+\-@]/.test(s) && !/^-?\d/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const plain = (v, c) => toInput(v, c || bill.cur);
    const lines = [['Date', 'Expense', 'Category', 'Paid by', 'Currency', 'Amount', 'Amount in ' + bill.cur].concat(bill.people.map((p) => p.n + ' share'))];
    bill.expenses.slice().sort((a, b) => (a.d < b.d ? -1 : 1)).forEach((e) => {
      const b = t.each[e.id];
      lines.push([e.d, e.t, CATS[e.cat][0], bill.people.filter((p) => b.paid[p.id]).map((p) => p.n).join(' & '), e.cur, plain(b.calc.total, e.cur), plain(b.total)].concat(bill.people.map((p) => plain(b.owed[p.id] || 0))));
    });
    lines.push(['', 'Total', '', '', bill.cur, '', plain(t.spent)].concat(bill.people.map((p) => plain(t.per[p.id].owed))));
    lines.push([], ['Payments']);
    bill.payments.forEach((x) => lines.push([x.d, bill.people.find((p) => p.id === x.from).n + ' paid ' + bill.people.find((p) => p.id === x.to).n, '', '', bill.cur, '', plain(x.amt)]));
    return '\ufeff' + lines.map((l) => l.map(q).join(',')).join('\r\n');
  }

  return {
    CURRENCIES, CATS, MODES, dec, sym, num, money, evaluate, parseMinor, toInput, allocate, seedOf, compute, inBill, convert,
    totals, simplify, pairwise, settle, parseReceipt, guessCat, cleanBill, cleanPay, slim, uid, today, day, span, summary, toText, toCSV, rateText, and, MODE_TEXT,
  };
});
