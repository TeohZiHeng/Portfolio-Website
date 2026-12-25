/* =========================================================
   KIRAKIRA · app.js — the screens.
   Everything is saved on this device (localStorage + IndexedDB for photos).
   There is no account and no server.

   How it works: `S` is the saved data, `ui` is what's on screen right now.
   Any change calls render(), which builds the screen as text and patches
   only what differs, so typing is never interrupted.
========================================================= */
(() => {
  'use strict';
  const C = Core, { icon } = Art, esc = Share.esc;
  const root = document.getElementById('app');
  const dlg = document.getElementById('dlg');
  const toastEl = document.getElementById('toast');
  const BASE = location.origin + location.pathname.replace(/[^/]*$/, '');

  /* =========================================================
     1 · SAVED DATA
  ========================================================= */
  const KEY = 'kira:state';
  const blank = () => ({ v: 1, me: '', cur: 'MYR', theme: 'auto', pay: { lines: [], qr: '' }, friends: [], bills: [], rates: {} });
  function readState(raw) {
    const s = blank();
    if (!raw || typeof raw !== 'object') return s;
    s.me = String(raw.me || '').slice(0, 40);
    if (C.CURRENCIES[raw.cur]) s.cur = raw.cur;
    if (['auto', 'light', 'dark'].includes(raw.theme)) s.theme = raw.theme;
    s.pay.lines = (C.cleanPay(raw.pay) || { lines: [] }).lines;
    if (raw.pay && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(raw.pay.qr || '')) s.pay.qr = raw.pay.qr;
    s.friends = (Array.isArray(raw.friends) ? raw.friends : []).filter((f) => typeof f === 'string' && f.trim()).map((f) => f.slice(0, 40)).slice(0, 200);
    s.bills = (Array.isArray(raw.bills) ? raw.bills : []).map(C.cleanBill).filter(Boolean);
    if (raw.rates && typeof raw.rates === 'object') s.rates = raw.rates;
    return s;
  }
  function loadState() {
    try { return readState(JSON.parse(localStorage.getItem(KEY))); } catch (e) { return blank(); }
  }
  let S = loadState();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch (e) {
      toast('Couldn’t save: this browser’s storage is full or blocked. Download a backup in Settings.');
      return false;
    }
  }
  addEventListener('storage', (e) => { if (e.key === KEY && e.newValue) { S = loadState(); render(); } });

  /* photos live in IndexedDB because they are too big for localStorage */
  const Photos = (() => {
    let db;
    const open = () => db || (db = new Promise((res, rej) => {
      const r = indexedDB.open('kirakira', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('photos');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    }));
    const run = (mode, fn) => open().then((d) => new Promise((res, rej) => {
      const q = fn(d.transaction('photos', mode).objectStore('photos'));
      q.onsuccess = () => res(q.result);
      q.onerror = () => rej(q.error);
    }));
    const urls = {};
    return {
      put: (id, blob) => run('readwrite', (s) => s.put(blob, id)),
      get: (id) => run('readonly', (s) => s.get(id)),
      del: (id) => run('readwrite', (s) => s.delete(id)),
      keys: () => run('readonly', (s) => s.getAllKeys()),
      url(id) { // returns the picture's address if ready, otherwise fetches it and redraws
        if (urls[id] !== undefined) return urls[id];
        urls[id] = '';
        this.get(id).then((b) => { if (b) { urls[id] = URL.createObjectURL(b); render(); } }).catch(() => {});
        return '';
      },
    };
  })();
  // tidy up photos whose expense is gone
  Photos.keys().then((ks) => {
    const used = new Set();
    S.bills.forEach((b) => b.expenses.forEach((e) => e.photo && used.add(e.photo)));
    ks.forEach((k) => { if (!used.has(k)) Photos.del(k); });
  }).catch(() => {});

  async function shrink(file, max, type, quality) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('image')); i.src = url; });
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(img.naturalWidth * k));
      cv.height = Math.max(1, Math.round(img.naturalHeight * k));
      const g = cv.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, cv.width, cv.height);
      g.drawImage(img, 0, 0, cv.width, cv.height);
      return cv;
    } finally { URL.revokeObjectURL(url); }
  }
  const toBlob = (cv, type, q) => new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('image'))), type, q));
  const toDataURL = (blob) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(blob); });

  /* =========================================================
     2 · SCREEN STATE AND PATCHING
  ========================================================= */
  const ui = { tab: 'spend', dlg: null, draft: null, share: { who: '', items: true, pay: true, tab: 'pic' }, find: '', shared: null, install: null, focus: '', routeKey: '' };

  function patch(host, html) {
    const t = document.createElement('template');
    t.innerHTML = html;
    kids(host, t.content);
  }
  const keyOf = (n) => (n.nodeType === 1 ? n.getAttribute('data-key') || '' : '');
  const same = (a, b) => a.nodeType === b.nodeType && a.nodeName === b.nodeName && keyOf(a) === keyOf(b) && (a.type || '') === (b.type || '');
  function kids(a, b) {
    let cur = a.firstChild;
    [...b.childNodes].forEach((n) => {
      const k = keyOf(n);
      if (k && !(cur && same(cur, n))) {
        let f = cur;
        while (f && !same(f, n)) f = f.nextSibling;
        if (f) { a.insertBefore(f, cur); cur = f; }
      }
      if (cur && same(cur, n)) { node(cur, n); cur = cur.nextSibling; } else a.insertBefore(n, cur);
    });
    while (cur) { const nx = cur.nextSibling; cur.remove(); cur = nx; }
  }
  function node(a, b) {
    if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
    [...a.attributes].forEach((x) => { if (!b.hasAttribute(x.name) && !(a.nodeName === 'DETAILS' && x.name === 'open')) a.removeAttribute(x.name); });
    [...b.attributes].forEach((x) => { if (a.getAttribute(x.name) !== x.value) a.setAttribute(x.name, x.value); });
    if (a.nodeName === 'TEXTAREA') { if (a.value !== b.value) a.value = b.value; return; }
    kids(a, b);
    if (a.nodeName === 'INPUT') {
      if (a.type === 'checkbox' || a.type === 'radio') a.checked = b.hasAttribute('checked');
      else if (a.type !== 'file' && a.value !== (b.getAttribute('value') || '')) a.value = b.getAttribute('value') || '';
    } else if (a.nodeName === 'SELECT' && a.value !== b.value) a.value = b.value;
  }

  function route() {
    const h = location.hash.slice(1);
    if (/^s=/.test(h)) return { k: 'shared', code: h.slice(2), key: h };
    const p = h.split('/').filter(Boolean).map(decodeURIComponent);
    if (p[0] === 'b' && S.bills.some((b) => b.id === p[1])) {
      const bill = S.bills.find((b) => b.id === p[1]);
      if (p[2] === 'e') return { k: 'edit', bill, eid: p[3] || 'new', key: h };
      if (p[2] === 'share') return { k: 'share', bill, key: 'share/' + p[1] };
      return { k: 'bill', bill, key: h };
    }
    if (p[0] === 'settings') return { k: 'settings', key: h };
    return { k: 'home', make: p[0] === 'new', key: 'home' };
  }
  // `trail` mirrors the browser history, so the arrow at the top and the phone's
  // own Back button always do the same thing
  const trail = [];
  const at = () => location.hash.slice(1) || '/';
  function go(h, replace) {
    if (h === at()) return onRoute();
    history[replace ? 'replaceState' : 'pushState'](null, '', '#' + h);
    if (replace) trail.pop();
    onRoute();
  }
  function goBack(to) { if (trail[trail.length - 2] === to) history.back(); else go(to, true); }
  const scrolls = {};
  function onRoute() {
    const now = at();
    if (trail[trail.length - 2] === now) trail.pop(); else if (trail[trail.length - 1] !== now) trail.push(now);
    const r = route();
    if (ui.routeKey) scrolls[ui.routeKey] = scrollY;
    ui.dlg = null;
    if (ui.draft && r.k !== 'edit') {
      const d = ui.draft;
      const typed = d.amtS || d.t.trim() || d.note.trim() || d.photo || d.items.some((i) => i.n.trim() || i.pS);
      if (d.dirty && (typed || !d.isNew)) toast('That expense wasn’t saved.', 'Keep editing', () => { ui.draft = d; go('/b/' + d.bill + '/e/' + (d.isNew ? 'new' : d.id)); });
      ui.draft = null;
    }
    if (r.k === 'edit' && !(ui.draft && ui.draft.bill === r.bill.id)) {
      const e = r.bill.expenses.find((x) => x.id === r.eid);
      ui.draft = e ? toDraft(r.bill, e) : newDraft(r.bill);
      ui.tried = false;
    }
    if (r.k === 'home' && r.make) { history.replaceState(null, '', '#/'); trail[trail.length - 1] = '/'; openNew(); }
    if (r.k === 'shared' && (!ui.shared || ui.shared.code !== r.code)) {
      ui.shared = { code: r.code, who: '' };
      Share.decode(r.code).then((d) => { if (ui.shared && ui.shared.code === r.code) { Object.assign(ui.shared, d); render(); } }, () => { ui.shared.bad = true; render(); });
    }
    const moved = r.key !== ui.routeKey;
    const first = !ui.routeKey;
    ui.routeKey = r.key;
    render();
    if (moved) {
      scrollTo(0, r.k === 'edit' || r.k === 'share' ? 0 : scrolls[r.key] || 0);
      if (!first && !ui.dlg) { const h = root.querySelector('h1'); if (h) h.focus({ preventScroll: true }); }
    }
  }
  addEventListener('hashchange', onRoute);

  const VIEW = {};
  let hues = {}; // each person in the bill on screen gets their own colour
  let drawing = false;
  function render() {
    if (drawing) return;
    drawing = true;
    try {
      const r = route();
      if (r.k === 'edit' && !ui.draft) return; // on the way back to the bill
      const crowd = r.bill || (r.k === 'shared' && ui.shared && ui.shared.bill);
      hues = {};
      if (crowd) crowd.people.forEach((p, i) => { hues[p.id] = i % 8; });
      document.title = r.k === 'shared' ? (ui.shared && ui.shared.bill ? ui.shared.bill.t + ' · your share' : 'Shared bill') : r.bill ? r.bill.t + ' · Kirakira' : 'Kirakira';
      patch(root, '<div class="view v-' + r.k + '" data-key="' + esc(r.key.slice(0, 80)) + '">' + VIEW[r.k](r) + '</div>');
      if (ui.dlg) {
        patch(dlg, '<div class="sheet" data-key="' + ui.dlg.k + '">' + DLG[ui.dlg.k](ui.dlg) + '</div>');
        if (!dlg.open) dlg.showModal();
      } else if (dlg.open) dlg.close();
      if (ui.focus) { const el = document.querySelector(ui.focus); if (el) { el.focus(); if (el.select && el.type !== 'date') el.select(); } ui.focus = ''; }
      if (r.k === 'share') prepare(r.bill);
    } finally { drawing = false; }
  }

  /* messages at the bottom, with an optional action such as Undo */
  let toastTimer, toastAct = null;
  function toast(text, label, act) {
    toastAct = act || null;
    toastEl.innerHTML = '<span>' + esc(text) + '</span>' + (label ? '<button type="button" data-do="toastAct">' + esc(label) + '</button>' : '');
    toastEl.className = 'on';
    // a dialog sits above the page, so the message has to move inside it to be seen
    (dlg.open ? dlg : document.body).appendChild(toastEl);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.className = ''; }, label ? 7000 : 3800);
  }

  /* =========================================================
     3 · SMALL PIECES
  ========================================================= */
  const money = (v, c) => esc(C.money(v, c));
  const person = (bill, id) => bill.people.find((p) => p.id === id) || { id, n: '?' };
  const label = (p) => (p.me ? 'You' : p.n);
  const hue = (p) => (p.id in hues ? hues[p.id] : C.seedOf(p.n.toLowerCase()) % 8);
  const face = (p) => '<span class="face h' + hue(p) + '" aria-hidden="true">' + esc([...p.n][0] || '?').toUpperCase() + '</span>';
  const btn = (act, text, cls, data) => '<button type="button" class="btn ' + (cls || '') + '" data-do="' + act + '"' + attrs(data) + '>' + text + '</button>';
  const attrs = (o) => Object.entries(o || {}).map(([k, v]) => (v === false || v == null ? '' : ' ' + (/^(aria-|disabled|title|role)/.test(k) ? k : 'data-' + k) + '="' + esc(v === true ? '' : v) + '"')).join('');
  const iconBtn = (act, ic, text, data) => '<button type="button" class="icon-btn" data-do="' + act + '" aria-label="' + esc(text) + '" title="' + esc(text) + '"' + attrs(data) + '>' + icon(ic) + '</button>';
  const chip = (act, text, on, data) => '<button type="button" class="chip" aria-pressed="' + !!on + '" data-do="' + act + '"' + attrs(data) + '>' + text + '</button>';
  const top = (back, title, right) => '<header class="top">' + iconBtn('back', 'back', 'Back', { to: back }) + '<h1 tabindex="-1">' + title + '</h1><div class="top-r">' + (right || '') + '</div></header>';
  const curOptions = (sel) => Object.entries(C.CURRENCIES).map(([k, v]) => '<option value="' + k + '"' + (k === sel ? ' selected' : '') + '>' + k + ' · ' + esc(v[2]) + '</option>').join('');
  const field = (m, val, o) => '<input data-m="' + m + '" value="' + esc(val) + '"' + attrs2(o) + '>';
  const attrs2 = (o) => Object.entries(o || {}).map(([k, v]) => (v === false || v == null ? '' : ' ' + k + '="' + esc(v === true ? '' : v) + '"')).join('');
  const switchRow = (m, on, text, sub) => '<label class="switch"><span><b>' + text + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span><input type="checkbox" role="switch" data-m="' + m + '"' + (on ? ' checked' : '') + '><i aria-hidden="true"></i></label>';
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const pays = (bill, t) => { const a = person(bill, t.from), b = person(bill, t.to); return esc(label(a)) + (a.me ? ' pay ' : ' pays ') + esc(b.me ? 'you' : b.n); };

  function touch(bill) { bill.upd = Date.now(); save(); }
  function findBill(id) { return S.bills.find((b) => b.id === id); }
  const here = () => route().bill;

  /* =========================================================
     4 · HOME
  ========================================================= */
  function standing() { // who owes me / whom I owe across every open bill
    const by = {};
    S.bills.filter((b) => !b.archived).forEach((b) => {
      const me = b.people.find((p) => p.me);
      if (!me) return;
      C.settle(b).forEach((t) => {
        if (t.from !== me.id && t.to !== me.id) return;
        const o = person(b, t.from === me.id ? t.to : t.from);
        const k = o.n.trim().toLowerCase() + '|' + b.cur;
        by[k] = by[k] || { n: o.n, cur: b.cur, v: 0, bills: [] };
        by[k].v += t.to === me.id ? t.amt : -t.amt;
        by[k].bills.push(b.id);
      });
    });
    return Object.values(by).filter((x) => x.v).sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
  }
  function billRow(b) {
    const t = C.totals(b), todo = C.settle(b, t), me = b.people.find((p) => p.me);
    const net = me ? t.per[me.id].net : 0;
    const state = !b.expenses.length ? '<span class="mute">No expenses yet</span>'
      : !todo.length ? '<span class="get">Settled</span>'
        : net > 0 ? '<span class="get">You get back ' + money(net, b.cur) + '</span>'
          : net < 0 ? '<span class="owe">You owe ' + money(-net, b.cur) + '</span>' : '<span class="mute">Others still owe</span>';
    const when = C.span(b) || C.day(new Date(b.made).toISOString().slice(0, 10), true);
    return '<li data-key="' + b.id + '"><a class="bill-row" href="#/b/' + b.id + '"><span class="bill-main"><b>' + esc(b.t) + '</b><small>' + esc(when) + ' · ' + plural(b.people.length, 'person').replace('persons', 'people') + '</small></span><span class="bill-side"><b class="num">' + money(t.spent, b.cur) + '</b><small>' + state + '</small></span></a></li>';
  }
  VIEW.home = () => {
    const q = ui.find.trim().toLowerCase();
    const hit = (b) => !q || b.t.toLowerCase().includes(q) || b.people.some((p) => p.n.toLowerCase().includes(q)) || b.expenses.some((e) => e.t.toLowerCase().includes(q));
    const sorted = S.bills.slice().sort((a, b) => b.upd - a.upd).filter(hit);
    const open = sorted.filter((b) => !b.archived), old = sorted.filter((b) => b.archived);
    const st = standing();
    const sums = {};
    st.forEach((x) => { sums[x.cur] = sums[x.cur] || { get: 0, owe: 0 }; if (x.v > 0) sums[x.cur].get += x.v; else sums[x.cur].owe -= x.v; });
    const big = Object.entries(sums).map(([c, v]) => (v.get ? '<div class="stand get"><span>Friends owe you</span><b class="num">' + money(v.get, c) + '</b></div>' : '') + (v.owe ? '<div class="stand owe"><span>You owe</span><b class="num">' + money(v.owe, c) + '</b></div>' : '')).join('');
    let h = '<header class="top home-top"><h1 tabindex="-1" class="brand">Kirakira</h1><div class="top-r">' + iconBtn('open', 'gear', 'Settings', { to: '/settings' }) + '</div></header>';
    if (!S.bills.length) {
      h += '<section class="empty">' + Art.kiki + '<h2>No bills yet</h2><p>Make one for tonight’s dinner or a whole trip. Add what everyone paid, and Kirakira works out who pays who.</p>' + btn('newBill', 'New bill', 'main') + '<p class="fine">Saved only on this device. No account, no server.</p></section>';
      return h;
    }
    h += '<section class="standing">' + (big || '<div class="stand calm"><span>You’re all square.</span></div>');
    if (st.length) h += '<ul class="who-list">' + st.map((x) => '<li data-key="' + esc(x.n + x.cur) + '"><button type="button" data-do="openWho" data-ids="' + x.bills.join(',') + '">' + face({ n: x.n }) + '<span>' + esc(x.n) + ' <small>' + (x.v > 0 ? 'owes you' : 'you owe') + '</small></span><b class="num ' + (x.v > 0 ? 'get' : 'owe') + '">' + money(Math.abs(x.v), x.cur) + '</b></button></li>').join('') + '</ul>';
    h += '</section>';
    if (S.bills.length > 5 || q) h += '<label class="find">' + icon('search') + '<input type="search" data-m="find" value="' + esc(ui.find) + '" placeholder="Search bills, people, expenses" aria-label="Search bills"></label>';
    h += '<h2 class="sec">Bills</h2>' + (open.length ? '<ul class="bills">' + open.map(billRow).join('') + '</ul>' : '<p class="mute pad">' + (q ? 'Nothing matches “' + esc(ui.find) + '”.' : 'No open bills.') + '</p>');
    if (old.length) h += '<details class="old"' + (q ? ' open' : '') + '><summary>Archived (' + old.length + ')</summary><ul class="bills">' + old.map(billRow).join('') + '</ul></details>';
    return h + '<div class="dock">' + btn('newBill', icon('plus') + 'New bill', 'main wide') + '</div>';
  };

  /* =========================================================
     5 · ONE BILL
  ========================================================= */
  VIEW.bill = ({ bill }) => {
    const t = C.totals(bill), todo = C.settle(bill, t), me = bill.people.find((p) => p.me);
    const mine = me && t.per[me.id];
    const cur = bill.cur;
    const tabs = [['spend', 'Expenses'], ['settle', 'Settle up'], ['stats', 'Breakdown']];
    let status = '';
    if (bill.expenses.length) {
      status = !todo.length ? '<p class="verdict get">All settled</p>'
        : !mine ? '' : mine.net > 0 ? '<p class="verdict get">You get back <b class="num">' + money(mine.net, cur) + '</b></p>'
          : mine.net < 0 ? '<p class="verdict owe">You owe <b class="num">' + money(-mine.net, cur) + '</b></p>' : '<p class="verdict">You’re square. Others still owe.</p>';
    }
    let h = top('/', esc(bill.t), iconBtn('menu', 'more', 'Bill options'));
    h += '<section class="stub"><div class="stub-in"><div><span>Total spent</span><b class="num">' + money(t.spent, cur) + '</b></div>' + (mine ? '<div><span>Your share</span><b class="num">' + money(mine.owed, cur) + '</b></div>' : '') + '</div>' + status +
      '<button type="button" class="faces" data-do="editBill" aria-label="People in this bill: ' + esc(bill.people.map(label).join(', ')) + '. Edit">' + bill.people.slice(0, 8).map(face).join('') + '<span>' + esc(bill.people.length > 4 ? bill.people.length + ' people' : bill.people.map(label).join(', ')) + '</span></button></section>';
    h += '<div class="tabs" role="tablist">' + tabs.map(([k, n]) => '<button type="button" role="tab" id="t-' + k + '" aria-controls="p-' + k + '" aria-selected="' + (ui.tab === k) + '" data-do="tab" data-k="' + k + '">' + n + '</button>').join('') + '</div>';
    const pane = (k, body) => '<section class="pane' + (ui.tab === k ? ' on' : '') + '" role="tabpanel" id="p-' + k + '" aria-labelledby="t-' + k + '">' + body + '</section>';
    h += '<div class="panes">' + pane('spend', spendPane(bill, t, me)) + '<div class="side">' + pane('settle', settlePane(bill, t, todo)) + pane('stats', statsPane(bill, t)) + '</div></div>';
    h += '<div class="dock">' + btn('open', icon('plus') + 'Add expense', 'main wide', { to: '/b/' + bill.id + '/e/new' }) + btn('open', icon('share') + 'Share', '', { to: '/b/' + bill.id + '/share', disabled: !bill.expenses.length }) + '</div>';
    return h;
  };
  function spendPane(bill, t, me) {
    if (!bill.expenses.length) return '<div class="quiet"><h2>Nothing here yet</h2><p>Add the first thing someone paid for.</p></div>';
    const days = {};
    bill.expenses.forEach((e) => { (days[e.d] = days[e.d] || []).push(e); });
    return Object.keys(days).sort().reverse().map((d) => '<h3 class="day">' + (C.day(d, d.slice(0, 4) !== C.today().slice(0, 4)) || 'No date') + '</h3><ul class="spends">' + days[d].slice().reverse().map((e) => {
      const b = t.each[e.id];
      const who = Object.keys(b.paid).filter((id) => b.paid[id]);
      const by = who.length === 1 ? label(person(bill, who[0])) + ' paid' : plural(who.length, 'person').replace('persons', 'people') + ' paid';
      const part = me ? (b.owed[me.id] ? 'your share ' + money(b.owed[me.id], bill.cur) : 'you’re not in this') : '';
      return '<li data-key="' + e.id + '"><a href="#/b/' + bill.id + '/e/' + e.id + '"><span class="cat">' + icon(e.cat) + '</span><span class="sp-main"><b>' + esc(e.t) + '</b><small>' + esc(by) + (b.foreign ? ' ' + money(b.calc.total, e.cur) : '') + (e.photo ? ' · photo' : '') + '</small></span><span class="sp-side"><b class="num">' + money(b.total, bill.cur) + '</b><small>' + part + '</small></span></a></li>';
    }).join('') + '</ul>').join('');
  }
  function settlePane(bill, t, todo) {
    const cur = bill.cur;
    let h = '<h2 class="pane-h">Who pays who</h2>';
    if (!bill.expenses.length) return h + '<p class="mute">This fills in once there’s an expense.</p>';
    if (!todo.length) h += '<div class="happy">' + Art.meimei + '<p><b>All settled.</b> Nobody owes anybody.</p></div>';
    else {
      h += '<ul class="owes">' + todo.map((x) => {
        const f = person(bill, x.from), o = person(bill, x.to), d = { from: x.from, to: x.to, amt: x.amt };
        return '<li data-key="' + x.from + x.to + '"><div class="owe-line">' + face(f) + '<span class="owe-names">' + pays(bill, x) + '</span><b class="num">' + money(x.amt, cur) + '</b></div><div class="owe-acts">' + btn('markPaid', icon('check') + 'Mark paid', 'small', d) + btn('payPart', 'Paid part', 'small plain', d) + (f.me ? '' : btn('remind', o.me ? 'Remind' : 'Send', 'small plain', { who: x.from, 'aria-label': (o.me ? 'Remind ' : 'Send to ') + f.n })) + '</div></li>';
      }).join('') + '</ul>';
    }
    if (bill.people.length > 2) h += switchRow('bill.simplify', bill.simplify !== false, 'Fewest payments', bill.simplify !== false ? 'Debts are combined, so fewer transfers are needed.' : 'Everyone pays back exactly the person who paid for them.');
    const next = bill.people.slice().sort((a, b) => t.per[a.id].net - t.per[b.id].net)[0];
    if (todo.length) h += '<p class="hint">Who should pay next? <b>' + esc(label(next)) + '</b>, ' + (next.me ? 'you’re' : 'they’re') + ' the most behind.</p>';
    if (bill.payments.length) {
      h += '<h3 class="pane-h">Payments made</h3><ul class="paid">' + bill.payments.slice().reverse().map((x) => { const a = person(bill, x.from), b = person(bill, x.to); return '<li data-key="' + x.id + '">' + icon('check') + '<span>' + esc(label(a)) + ' paid ' + esc(b.me ? 'you' : b.n) + (x.d ? ' <small>' + C.day(x.d) + '</small>' : '') + '</span><b class="num">' + money(x.amt, cur) + '</b>' + iconBtn('delPay', 'close', 'Remove this payment', { id: x.id }) + '</li>'; }).join('') + '</ul>';
    }
    return h + btn('payOther', 'Record another payment', 'plain');
  }
  function statsPane(bill, t) {
    const cur = bill.cur;
    if (!bill.expenses.length) return '<h2 class="pane-h">Breakdown</h2><p class="mute">Spending by person and type shows up here.</p>';
    const max = Math.max(1, ...bill.people.map((p) => Math.max(t.per[p.id].paid, t.per[p.id].owed)));
    const bar = (v, m, cls) => '<i class="bar ' + (cls || '') + '" style="width:' + Math.max(v > 0 ? 1.5 : 0, (v / m) * 100).toFixed(1) + '%"></i>';
    let h = '<h2 class="pane-h">Each person</h2><p class="legend"><span><i class="bar paid"></i>Paid</span><span><i class="bar"></i>Their share</span></p><ul class="people-stats">' + bill.people.map((p) => {
      const r = t.per[p.id];
      return '<li data-key="' + p.id + '"><button type="button" data-do="remind" data-who="' + p.id + '" aria-label="See ' + esc(p.me ? 'your' : p.n + '’s') + ' summary"><span class="ps-top">' + face(p) + '<b>' + esc(label(p)) + '</b><span class="' + (r.net > 0 ? 'get' : r.net < 0 ? 'owe' : 'mute') + '">' + (r.net > 0 ? 'gets back ' + money(r.net, cur) : r.net < 0 ? 'owes ' + money(-r.net, cur) : 'settled') + '</span></span><span class="ps-row">' + bar(r.paid, max, 'paid') + '<small class="num">' + money(r.paid, cur) + '</small></span><span class="ps-row">' + bar(r.owed, max) + '<small class="num">' + money(r.owed, cur) + '</small></span></button></li>';
    }).join('') + '</ul>';
    const cats = Object.entries(t.cats).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    if (cats.length) h += '<h2 class="pane-h">Where it went</h2><ul class="cat-stats">' + cats.map(([k, v]) => '<li data-key="' + k + '">' + icon(k) + '<span class="cs"><span><b>' + C.CATS[k][0] + '</b><small class="num">' + money(v, cur) + ' · ' + Math.round((v / t.spent) * 100) + '%</small></span>' + bar(v, cats[0][1]) + '</span></li>').join('') + '</ul>';
    return h + '<p class="hint">About <b class="num">' + money(Math.round(t.spent / bill.people.length), cur) + '</b> per person on average.</p>';
  }

  /* =========================================================
     6 · ADDING AND EDITING AN EXPENSE
  ========================================================= */
  const MODES = [['equal', 'Equally'], ['items', 'By item'], ['exact', 'Amounts'], ['percent', 'Percent'], ['shares', 'Shares'], ['adjust', 'Plus / minus']];
  const MODE_HELP = {
    equal: 'Everyone ticked pays the same.', items: 'Put in each dish or item, then tap who had it.', exact: 'Type what each person pays.',
    percent: 'Give each person a percentage of the bill.', shares: 'For families or couples: 2 shares pays double.', adjust: 'Split equally, then someone pays a bit more or less.',
  };
  function newDraft(bill) {
    const me = bill.people.find((p) => p.me) || bill.people[0];
    const last = bill.expenses[bill.expenses.length - 1];
    const d = { bill: bill.id, isNew: true, id: C.uid(), t: '', cat: 'food', catAuto: true, d: C.today(), cur: last && last.cur !== bill.cur ? last.cur : bill.cur, rateS: '', note: '', photo: '', mode: 'equal', amtS: '', inc: {}, valS: { exact: {}, percent: {}, shares: {}, adjust: {} }, items: [], discK: 'amt', discS: '', discAfter: false, scS: '', taxS: '', taxOnSc: false, tipK: 'amt', tipS: '', round: false, multi: false, payer: me.id, payS: {}, dirty: false };
    bill.people.forEach((p) => { d.inc[p.id] = true; d.valS.shares[p.id] = '1'; });
    if (d.cur !== bill.cur) useKnownRate(d, bill);
    return d;
  }
  function toDraft(bill, e) {
    const d = newDraft(bill), x = e.x || {}, m = (v) => C.toInput(v, e.cur);
    Object.assign(d, { isNew: false, id: e.id, t: e.t, cat: e.cat, catAuto: false, d: e.d, cur: e.cur, note: e.note || '', photo: e.photo || '', mode: e.mode, amtS: e.mode === 'items' ? '' : m(e.amt) });
    d.rateS = e.cur !== bill.cur && e.rate ? rateToInput(e.rate, e.cur, bill.cur) : '';
    if (e.inc && e.inc.length) bill.people.forEach((p) => { d.inc[p.id] = e.inc.includes(p.id); });
    if (d.valS[e.mode]) { d.valS[e.mode] = {}; Object.entries(e.vals || {}).forEach(([k, v]) => { d.valS[e.mode][k] = e.mode === 'exact' || e.mode === 'adjust' ? m(v) : String(v); }); }
    if (e.items) d.items = e.items.map((it) => ({ id: it.id, n: it.n, qS: String(it.q), pS: m(it.p), who: it.who ? Object.assign({}, it.who) : null, uneven: !!it.who && new Set(Object.values(it.who)).size > 1 }));
    if (x.disc) { d.discK = x.disc.k; d.discS = x.disc.k === 'pct' ? String(x.disc.v) : m(x.disc.v); d.discAfter = !!x.disc.after; }
    if (x.sc) d.scS = String(x.sc);
    if (x.tax) d.taxS = String(x.tax);
    d.taxOnSc = !!x.taxOnSc;
    if (x.tip) { d.tipK = x.tip.k; d.tipS = x.tip.k === 'pct' ? String(x.tip.v) : m(x.tip.v); }
    d.round = !!x.round;
    d.multi = e.payers.length > 1;
    d.payer = (e.payers[0] || { p: d.payer }).p;
    if (d.multi) e.payers.forEach((p) => { d.payS[p.p] = m(p.a); });
    return d;
  }
  const val = (s) => { const v = C.evaluate(s); return isFinite(v) ? v : 0; };
  function build(d, bill) {
    const amt = (s) => C.parseMinor(s, d.cur) || 0;
    const e = { id: d.id, t: d.t.trim() || (d.cat === 'other' ? 'Expense' : C.CATS[d.cat][0]), cat: d.cat, d: d.d, cur: d.cur, mode: d.mode, amt: d.mode === 'items' ? 0 : amt(d.amtS), inc: bill.people.filter((p) => d.inc[p.id]).map((p) => p.id), vals: {}, payers: [], x: {} };
    if (d.cur !== bill.cur) e.rate = inputToRate(d.rateS, d.cur, bill.cur);
    if (d.valS[d.mode]) bill.people.forEach((p) => { const s = d.valS[d.mode][p.id]; const v = d.mode === 'exact' || d.mode === 'adjust' ? amt(s) : Math.max(0, val(s)); if (v) e.vals[p.id] = v; });
    if (d.mode === 'items') e.items = d.items.filter((it) => it.n.trim() || amt(it.pS)).map((it) => ({ id: it.id, n: it.n.trim() || 'Item', q: Math.max(0, val(it.qS)) || 1, p: amt(it.pS), who: it.who ? Object.assign({}, it.who) : null }));
    const cap = (s) => Math.min(100, Math.max(0, val(s)));
    if (cap(d.scS)) e.x.sc = cap(d.scS);
    if (cap(d.taxS)) e.x.tax = cap(d.taxS);
    if (d.taxOnSc && e.x.sc && e.x.tax) e.x.taxOnSc = true;
    const disc = d.discK === 'pct' ? cap(d.discS) : Math.max(0, amt(d.discS));
    if (disc) { e.x.disc = { k: d.discK, v: disc }; if (d.discAfter) e.x.disc.after = true; }
    const tip = d.tipK === 'pct' ? cap(d.tipS) : Math.max(0, amt(d.tipS));
    if (tip) e.x.tip = { k: d.tipK, v: tip };
    if (d.round && C.dec(d.cur) === 2) e.x.round = true;
    e.payers = d.multi ? bill.people.map((p) => ({ p: p.id, a: Math.max(0, amt(d.payS[p.id])) })).filter((p) => p.a) : [{ p: d.payer, a: 0 }];
    if (d.note.trim()) e.note = d.note.trim();
    if (d.photo) e.photo = d.photo;
    return e;
  }
  function problem(d, e, c, bill) { // plain words for whatever still needs fixing
    const m = (v) => C.money(Math.abs(v), d.cur);
    if (d.cur !== bill.cur && !e.rate) return 'Add the exchange rate first.';
    if (d.multi && e.payers.length < 2 && c.total > 0) return 'Fill in what each person paid.';
    switch (c.ok ? '' : c.error) {
      case '': return '';
      case 'amount': return d.mode === 'items' ? 'Add a price to an item.' : 'Enter how much it cost.';
      case 'noitems': return 'Add at least one item.';
      case 'itemnobody': return 'One item has nobody on it.';
      case 'nobody': return 'Pick who shares this.';
      case 'left': return c.diff > 0 ? m(c.diff) + ' left to share out.' : m(c.diff) + ' too much.';
      case 'percent': return c.diff > 0 ? c.diff + '% left to share out.' : -c.diff + '% too much.';
      case 'adjust': return 'The extras add up to more than the bill.';
      case 'adjustneg': return 'Someone would pay less than zero.';
      case 'payers': return c.diff > 0 ? 'Payments are ' + m(c.diff) + ' short of the total.' : 'Payments are ' + m(c.diff) + ' over the total.';
      default: return 'Pick who paid.';
    }
  }

  /* exchange rates: written the natural way round for each currency */
  const flipped = (cur, base) => C.dec(cur) === 0 && C.dec(base) > 0; // "RM 1 = ¥ __" instead of "¥ 1 = RM 0.0__"
  const tidy = (v) => (v >= 1000 ? v.toFixed(0) : v >= 10 ? v.toFixed(2) : v >= 0.01 ? v.toFixed(4) : v.toPrecision(4)).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
  const rateToInput = (r, cur, base) => tidy(flipped(cur, base) ? 1 / r : r);
  const inputToRate = (s, cur, base) => { const v = val(s); return v > 0 ? (flipped(cur, base) ? 1 / v : v) : 0; };
  function useKnownRate(d, bill) {
    d.rateS = ''; d.rateInfo = '';
    const last = bill.expenses.slice().reverse().find((e) => e.cur === d.cur && e.rate);
    if (last) { d.rateS = rateToInput(last.rate, d.cur, bill.cur); d.rateInfo = 'Same rate as your last ' + d.cur + ' expense.'; } else getRate(d, bill);
  }
  async function getRate(d, bill) {
    const base = bill.cur, want = d.cur;
    d.rateInfo = 'Getting today’s rate…';
    const apply = (r, note) => { if (ui.draft !== d || d.cur !== want) return; if (r && r.rates && r.rates[want] > 0) { d.rateS = rateToInput(1 / r.rates[want], want, base); d.rateInfo = note; } else d.rateInfo = 'Couldn’t get the rate. Type it in.'; render(); };
    try {
      const r = await fetch('https://open.er-api.com/v6/latest/' + base, { signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined }).then((x) => x.json());
      if (r.result !== 'success') throw new Error('rate');
      const keep = {};
      Object.keys(C.CURRENCIES).forEach((k) => { if (r.rates[k] > 0) keep[k] = r.rates[k]; });
      S.rates[base] = { d: C.today(), rates: keep };
      save();
      apply(S.rates[base], 'Today’s market rate. Change it to match your card or money changer.');
    } catch (err) {
      const old = S.rates[base];
      apply(old, old ? 'You’re offline, so this is the rate from ' + C.day(old.d) + '.' : '');
    }
  }

  VIEW.edit = ({ bill }) => {
    const d = ui.draft, cur = d.cur;
    const e = build(d, bill), c = C.compute(e, bill.people), bad = problem(d, e, c, bill);
    const isItems = d.mode === 'items';
    const sum = C.evaluate(d.amtS), isSum = /[+\-*/×÷xX]/.test(d.amtS.replace(/^\s*-/, '')) && isFinite(sum);
    let h = top('/b/' + bill.id, d.isNew ? 'New expense' : 'Edit expense');
    h += '<form class="edit" data-submit="saveExpense" novalidate>';
    // amount
    h += '<section class="amount"><label for="amt">' + (isItems ? 'Total, from the items' : 'How much?') + '</label><div class="amount-row"><select data-m="draft.cur" data-after="curChange" aria-label="Currency">' + Object.keys(C.CURRENCIES).map((k) => '<option' + (k === cur ? ' selected' : '') + '>' + k + '</option>').join('') + '</select>' +
      (isItems ? '<output id="amt" class="amt num">' + esc(C.num(c.total, cur)) + '</output>' : field('draft.amtS', d.amtS, { id: 'amt', class: 'amt num', inputmode: 'decimal', autocomplete: 'off', placeholder: C.dec(cur) ? '0.00' : '0', enterkeyhint: 'next', 'aria-describedby': 'amt-sum' })) + '</div>' +
      (isItems ? '' : '<div class="ops"><span id="amt-sum" class="num">' + (isSum ? '= ' + money(C.parseMinor(d.amtS, cur) || 0, cur) : '') + '</span>' + ['+', '−', '×', '÷'].map((o) => '<button type="button" data-do="op" data-o="' + o + '" aria-label="' + { '+': 'plus', '−': 'minus', '×': 'times', '÷': 'divided by' }[o] + '">' + o + '</button>').join('') + '</div>');
    if (cur !== bill.cur) {
      const f = flipped(cur, bill.cur);
      h += '<div class="rate"><label for="rate">' + esc(C.sym(f ? bill.cur : cur)) + ' 1 = ' + esc(C.sym(f ? cur : bill.cur)) + '</label>' + field('draft.rateS', d.rateS, { id: 'rate', class: 'num', inputmode: 'decimal', autocomplete: 'off' }) + btn('todayRate', 'Today’s rate', 'small plain') + '<p>' + esc(d.rateInfo || '') + (c.total && e.rate ? ' <b class="num">' + money(C.convert(c.total, cur, bill.cur, e.rate), bill.cur) + '</b> on this bill.' : '') + '</p></div>';
    }
    h += '</section>';
    // what and when
    h += '<section class="block"><label class="f"><span>What was it for?</span>' + field('draft.t', d.t, { type: 'text', maxlength: 80, placeholder: 'Dinner at Jalan Alor', autocomplete: 'off', 'data-after': 'guess' }) + '</label><div class="chips scroll" role="group" aria-label="Type">' + Object.entries(C.CATS).map(([k, v]) => chip('cat', icon(k) + v[0], d.cat === k, { k })).join('') + '</div><label class="f half"><span>Date</span>' + field('draft.d', d.d, { type: 'date' }) + '</label></section>';
    // who paid
    h += '<section class="block"><h2>Who paid?</h2>';
    if (!d.multi) h += '<div class="chips" role="group" aria-label="Who paid">' + bill.people.map((p) => chip('payer', face(p) + esc(label(p)), d.payer === p.id, { id: p.id })).join('') + '</div>' + (bill.people.length > 1 ? btn('multi', 'More than one person paid', 'link') : '');
    else {
      h += '<ul class="rows">' + bill.people.map((p) => '<li data-key="' + p.id + '">' + face(p) + '<label for="pay-' + p.id + '">' + esc(label(p)) + '</label>' + field('draft.payS.' + p.id, d.payS[p.id] || '', { id: 'pay-' + p.id, class: 'num small-in', inputmode: 'decimal', placeholder: C.toInput(0, cur), autocomplete: 'off' }) + '</li>').join('') + '</ul>';
      const paid = e.payers.reduce((a, p) => a + p.a, 0);
      h += '<p class="tally ' + (paid === c.total && paid ? 'get' : '') + '">' + money(paid, cur) + ' of ' + money(c.total, cur) + ' paid</p>' + btn('multi', 'Just one person paid', 'link');
    }
    h += '</section>';
    // how to split
    h += '<section class="block"><h2>How to split it?</h2><div class="modes" role="group" aria-label="How to split">' + MODES.map(([k, n]) => chip('mode', n, d.mode === k, { k })).join('') + '</div><p class="help">' + MODE_HELP[d.mode] + '</p>' + (isItems ? itemsPanel(d, bill, c) : peoplePanel(d, bill, c, e)) + '</section>';
    // charges
    const on = [];
    if (e.x.sc) on.push('service ' + e.x.sc + '%');
    if (e.x.tax) on.push('tax ' + e.x.tax + '%');
    if (e.x.disc) on.push('discount');
    if (e.x.tip) on.push('tip');
    if (e.x.round) on.push('rounding');
    const pick = (m, s, opts, id, name) => '<div class="charge"><label for="' + id + '">' + name + '</label><div class="pick">' + opts.map((o) => chip('preset', o + '%', val(s) === o, { m, v: o })).join('') + '<span class="unit">' + field(m, s, { id, class: 'num', inputmode: 'decimal', placeholder: '0', autocomplete: 'off' }) + '<i>%</i></span></div></div>';
    const either = (m, k, s, id, name) => '<div class="charge"><label for="' + id + '">' + name + '</label><div class="pick">' + chip('unit', esc(C.sym(cur)), k === 'amt', { m: m + 'K', v: 'amt', 'aria-label': name + ' as an amount' }) + chip('unit', '%', k === 'pct', { m: m + 'K', v: 'pct', 'aria-label': name + ' as a percentage' }) + '<span class="unit">' + field('draft.' + m + 'S', s, { id, class: 'num', inputmode: 'decimal', placeholder: k === 'pct' ? '0' : C.toInput(0, cur), autocomplete: 'off' }) + '</span></div></div>';
    h += '<section class="block"><details class="charges" data-key="charges"' + (on.length ? ' open' : '') + '><summary><b>Service charge, tax, discount, tip</b><small>' + (on.length ? esc(on.join(', ')) : 'Only if they’re not already in the amount') + '</small></summary>' +
      pick('draft.scS', d.scS, [10], 'sc', 'Service charge') + pick('draft.taxS', d.taxS, [6, 8], 'tax', 'Tax (SST)') + (e.x.sc && e.x.tax ? switchRow('draft.taxOnSc', d.taxOnSc, 'Tax on the service charge too', 'Try this if the total doesn’t match your receipt.') : '') +
      either('disc', d.discK, d.discS, 'disc', 'Discount') + (e.x.disc ? switchRow('draft.discAfter', d.discAfter, 'Take it off after charges', 'For vouchers used on the final total.') : '') + either('tip', d.tipK, d.tipS, 'tip', 'Tip') + (C.dec(cur) === 2 ? switchRow('draft.round', d.round, 'Round to the nearest 5 sen') : '') + '<p class="help">Shared in proportion: whoever ordered more pays more of the charges.</p></details>';
    if (on.length && c.sub) h += '<dl class="lines num">' + [['Before charges', c.sub], ['Discount', c.disc], ['Service charge', c.sc], ['Tax', c.tax], ['Tip', c.tip], ['Rounding', c.round]].filter((x, i) => !i || x[1]).map((x) => '<div><dt>' + x[0] + '</dt><dd>' + esc(C.num(x[1], cur)) + '</dd></div>').join('') + '<div class="t"><dt>Total</dt><dd>' + money(c.total, cur) + '</dd></div></dl>';
    h += '</section>';
    // note and photo
    const src = d.photo && Photos.url(d.photo);
    h += '<section class="block"><label class="f"><span>Note (optional)</span><textarea data-m="draft.note" rows="2" maxlength="500">' + esc(d.note) + '</textarea></label>' +
      (d.photo ? '<div class="photo"><button type="button" data-do="viewPhoto" aria-label="View receipt photo">' + (src ? '<img alt="Receipt photo" src="' + src + '">' : '') + '</button>' + btn('dropPhoto', 'Remove photo', 'small plain') + '</div>' : '<label class="btn plain file">' + icon('camera') + 'Attach receipt photo<input type="file" accept="image/*" data-file="photo"></label>') + '</section>';
    if (!d.isNew) h += '<section class="block row">' + btn('dupExpense', icon('copy') + 'Duplicate', 'plain') + btn('delExpense', icon('trash') + 'Delete', 'plain danger') + '</section>';
    h += '<div class="dock"><p class="dock-note ' + (bad && ui.tried ? 'owe' : '') + '" role="status">' + (bad ? esc(bad) : money(c.total, cur) + ' split ' + plural(Object.values(c.rows).filter((r) => r.total).length, 'way')) + '</p><button type="submit" class="btn main">Save</button></div></form>';
    return h;
  };
  const stepper = (m, v, name, min) => '<span class="step"><button type="button" data-do="step" data-m2="' + m + '" data-n="-1" data-min="' + (min || 0) + '" aria-label="Fewer for ' + esc(name) + '">−</button><b class="num">' + esc(v) + '</b><button type="button" data-do="step" data-m2="' + m + '" data-n="1" aria-label="More for ' + esc(name) + '">+</button></span>';
  function peoplePanel(d, bill, c, e) {
    const cur = d.cur, m = d.mode, tick = m === 'equal' || m === 'adjust';
    let h = '<ul class="rows split">' + bill.people.map((p) => {
      const r = c.rows[p.id], id = 'v-' + p.id, on = tick ? d.inc[p.id] : true;
      let ctl = '';
      if (m === 'shares') ctl = stepper('draft.valS.shares.' + p.id, d.valS.shares[p.id] || '0', p.n);
      if (m === 'exact' || (m === 'adjust' && on)) ctl = field('draft.valS.' + m + '.' + p.id, d.valS[m][p.id] || '', { id, class: 'num small-in', inputmode: m === 'adjust' ? 'text' : 'decimal', placeholder: m === 'adjust' ? '+/−' : C.toInput(0, cur), autocomplete: 'off' });
      if (m === 'percent') ctl = '<span class="unit">' + field('draft.valS.percent.' + p.id, d.valS.percent[p.id] || '', { id, class: 'num', inputmode: 'decimal', placeholder: '0', autocomplete: 'off' }) + '<i>%</i></span>';
      const name = tick ? '<label class="tick"><input type="checkbox" data-m="draft.inc.' + p.id + '"' + (on ? ' checked' : '') + '><i aria-hidden="true"></i>' + face(p) + '<span>' + esc(label(p)) + '</span></label>' : face(p) + '<label for="' + id + '">' + esc(label(p)) + '</label>';
      const showShare = m !== 'exact' || Object.keys(e.x).length;
      return '<li data-key="' + p.id + '" class="' + (on ? '' : 'off') + '">' + name + ctl + (showShare ? '<b class="num share">' + money(r.total, cur) + '</b>' : '') + '</li>';
    }).join('') + '</ul>';
    const helpers = [];
    if (tick) { const all = bill.people.every((p) => d.inc[p.id]); helpers.push(btn('all', all ? 'Untick everyone' : 'Tick everyone', 'link', { v: all ? 0 : 1 })); }
    if (m === 'exact' && c.error === 'left' && c.diff > 0) helpers.push(btn('fill', 'Split the remaining ' + money(c.diff, cur), 'link'));
    if (m === 'percent') helpers.push(btn('fill', 'Make it even', 'link'));
    helpers.push(btn('addPerson', 'Add a person', 'link'));
    return h + '<div class="row">' + helpers.join('') + '</div>';
  }
  function itemsPanel(d, bill, c) {
    const cur = d.cur;
    let h = '<ul class="items">' + d.items.map((it, i) => {
      const p = 'draft.items.' + i + '.', q = val(it.qS), line = Math.round(q * (C.parseMinor(it.pS, cur) || 0));
      const nm = it.n || 'item ' + (i + 1);
      return '<li data-key="' + it.id + '"><div class="it-top">' + field(p + 'n', it.n, { class: 'it-n', id: 'n-' + it.id, placeholder: 'Item name', 'aria-label': 'Item name', maxlength: 80, autocomplete: 'off', enterkeyhint: 'next' }) + iconBtn('delItem', 'close', 'Remove ' + nm, { i }) + '</div><div class="it-mid">' + field(p + 'qS', it.qS, { class: 'num it-q', inputmode: 'decimal', 'aria-label': 'Quantity of ' + nm, autocomplete: 'off' }) + '<span>×</span>' + field(p + 'pS', it.pS, { class: 'num it-p', inputmode: 'decimal', placeholder: 'Price each', 'aria-label': 'Price of one ' + nm, autocomplete: 'off', 'data-enter': 'addItem' }) + '<b class="num">' + money(line, cur) + '</b></div>' +
        (it.uneven ? '<ul class="uneven">' + bill.people.map((x) => '<li>' + face(x) + '<span>' + esc(label(x)) + '</span>' + stepper(p + 'who.' + x.id, String((it.who || {})[x.id] || 0), x.n) + '</li>').join('') + '</ul>'
          : '<div class="chips who">' + chip('itemAll', 'Everyone', !it.who, { i }) + bill.people.map((x) => chip('itemWho', esc(label(x)), it.who && it.who[x.id], { i, id: x.id })).join('') + '</div>') +
        btn('uneven', it.uneven ? 'Share it evenly' : 'Someone had more', 'link', { i }) + '</li>';
    }).join('') + '</ul><div class="row">' + btn('addItem', icon('plus') + 'Add item', 'plain') + btn('pasteOpen', icon('paste') + 'Paste a receipt', 'plain') + btn('addPerson', 'Add a person', 'link') + '</div>';
    const typed = C.parseMinor(d.amtS, cur) || 0; // a total typed before switching to items is a handy check
    if (typed && c.total) h += '<p class="tally ' + (typed === c.total ? 'get' : '') + '">' + (typed === c.total ? 'Matches the total you typed.' : 'You typed ' + money(typed, cur) + '. The items come to ' + money(c.total, cur) + ', ' + money(Math.abs(typed - c.total), cur) + (typed > c.total ? ' less.' : ' more.')) + '</p>';
    if (c.total) h += '<h3 class="mini">Each person pays</h3><ul class="rows">' + bill.people.map((p) => '<li data-key="' + p.id + '">' + face(p) + '<span class="grow">' + esc(label(p)) + ' <small>' + (c.rows[p.id].items.length ? esc(plural(c.rows[p.id].items.length, 'item')) : 'nothing yet') + '</small></span><b class="num share">' + money(c.rows[p.id].total, cur) + '</b></li>').join('') + '</ul>';
    return h;
  }

  /* =========================================================
     7 · SHARING A BILL
  ========================================================= */
  function payFor(bill, withQR) {
    const me = bill.people.find((p) => p.me);
    if (!me || !ui.share.pay || !(S.pay.lines.length || (withQR && S.pay.qr))) return null;
    return { id: me.id, name: me.n, lines: S.pay.lines.length ? S.pay.lines : [{ l: '', v: 'Scan the QR code' }], qr: withQR ? S.pay.qr : '' };
  }
  VIEW.share = ({ bill }) => {
    const o = ui.share, who = bill.people.some((p) => p.id === o.who) ? o.who : '';
    const opts = { who, items: o.items };
    const sum = C.summary(bill, Object.assign({ pay: payFor(bill, o.tab === 'pic') }, opts));
    const text = o.tab === 'msg' ? C.toText(sum.rows) : '';
    const hasPay = S.pay.lines.length || S.pay.qr;
    const canShare = !!navigator.share;
    const tabs = [['pic', 'Picture'], ['msg', 'Message'], ['link', 'Link']];
    let h = top('/b/' + bill.id, 'Share', '') + '<div class="share-grid"><div class="share-opts">';
    h += '<div class="tabs" role="tablist">' + tabs.map(([k, n]) => '<button type="button" role="tab" aria-selected="' + (o.tab === k) + '" data-do="shareTab" data-k="' + k + '">' + n + '</button>').join('') + '</div>';
    if (o.tab !== 'link') {
      h += '<h2 class="mini">Who is it for?</h2><div class="chips">' + chip('shareWho', 'The whole group', !who, { id: '' }) + bill.people.map((p) => chip('shareWho', face(p) + esc(p.me ? 'Just you' : 'Just ' + p.n), who === p.id, { id: p.id })).join('') + '</div>';
      h += switchRow('share.items', o.items, 'Show every item and charge');
    }
    h += hasPay ? switchRow('share.pay', o.pay, 'Show how to pay you', 'Appears when someone owes you.') : '<p class="help">Want friends to see where to transfer? ' + btn('open', 'Add your payment details', 'link', { to: '/settings' }) + '</p>';
    h += '</div><div class="share-prev">';
    if (o.tab === 'pic') h += '<article class="receipt">' + Share.toHTML(sum.rows) + '</article>';
    if (o.tab === 'msg') h += '<pre class="msg">' + esc(text) + '</pre>';
    if (o.tab === 'link') {
      const url = ui.link && ui.link.url;
      h += '<div class="link-card"><p>Your friend opens the link, taps their name, and sees everything they had, what they owe, and how to pay you. No app needed.</p><p class="link-url">' + (url ? esc(url.length > 120 ? url.slice(0, 120) + '…' : url) : 'Making the link…') + '</p>' + (url ? '<a class="btn plain" href="' + esc(url) + '" target="_blank" rel="noopener">See what they’ll see</a>' : '') + '<p class="fine">The bill is stored inside the link itself, so it shows the bill as it is right now. If you change something, send a new link. Anyone who has the link can read it.' + (url && url.length > 8000 ? ' This one is very long, so some chat apps may cut it off. A picture is safer.' : '') + '</p></div>';
    }
    h += '</div></div><div class="dock">';
    const ready = o.tab === 'pic' ? ui.pic && ui.pic.blob : o.tab === 'link' ? ui.link && ui.link.url : true;
    const off = { disabled: ready ? false : true };
    if (o.tab === 'pic') h += (canShare ? btn('sendPic', icon('share') + 'Send picture', 'main wide', off) : '') + btn('savePic', icon('save') + 'Save', canShare ? '' : 'main wide', off) + iconBtn('print', 'print', 'Print or save as PDF');
    else h += btn('whatsapp', 'WhatsApp', 'main wide', off) + (canShare ? btn('sendText', icon('share') + 'Other', '', off) : '') + btn('copyShare', icon('copy') + 'Copy', '', off);
    return h + '</div>';
  };
  // the picture and link are made ahead of time, because phones only allow
  // sharing in the instant right after a tap
  function prepare(bill) {
    const o = ui.share;
    if (o.tab === 'pic') {
      const key = JSON.stringify([bill.id, bill.upd, o.who, o.items, o.pay, S.pay]);
      if (ui.pic && ui.pic.key === key) return;
      const job = (ui.pic = { key, blob: null });
      const rows = C.summary(bill, { who: bill.people.some((p) => p.id === o.who) ? o.who : '', items: o.items, pay: payFor(bill, true) }).rows;
      Share.toPicture(rows).then((b) => { job.blob = b; if (ui.pic === job) render(); }, () => { if (ui.pic === job) toast('Couldn’t make the picture. Try Message or Link.'); });
    } else if (o.tab === 'link') {
      const key = JSON.stringify([bill.id, bill.upd, o.pay, S.pay.lines]);
      if (ui.link && ui.link.key === key) return;
      const job = (ui.link = { key, url: '' });
      const pay = payFor(bill, false);
      Share.pack(bill, pay && S.pay.lines.length ? pay : null).then((code) => { job.url = BASE + '#s=' + code; if (ui.link === job) render(); });
    }
  }
  const shareText = (bill) => {
    const who = bill.people.some((p) => p.id === ui.share.who) ? ui.share.who : '';
    return ui.share.tab === 'link' ? bill.t + ': see your share and who pays who.\n' + ui.link.url : C.toText(C.summary(bill, { who, items: ui.share.items, pay: payFor(bill, false) }).rows);
  };

  /* =========================================================
     8 · WHAT A FRIEND SEES
  ========================================================= */
  VIEW.shared = () => {
    const x = ui.shared || {};
    if (x.bad) return '<section class="empty">' + Art.kiki + '<h1 tabindex="-1">This link is broken</h1><p>Part of it may have been cut off when it was copied. Ask your friend to send it again.</p></section>';
    if (!x.bill) return '<section class="empty"><p>Opening the bill…</p></section>';
    const b = x.bill;
    const rows = C.summary(b, { who: x.who, items: true, pay: x.pay }).rows;
    return '<header class="shared-top"><p>' + (x.by ? esc(x.by) + ' shared a bill with you' : 'Shared bill') + '</p><h1 tabindex="-1">Which one are you?</h1><div class="chips">' + b.people.map((p) => chip('iAm', face(p) + esc(p.n), x.who === p.id, { id: p.id })).join('') + chip('iAm', 'Show everything', !x.who, { id: '' }) + '</div></header><article class="receipt" data-key="r' + esc(x.who) + '">' + Share.toHTML(rows, true) + '</article><div class="after">' + btn('keepCopy', 'Save a copy to edit', 'plain') + btn('print', 'Print or save as PDF', 'plain') + '<p class="fine">This shows the bill as it was when it was sent. Later changes won’t appear here.</p></div>';
  };

  /* =========================================================
     9 · SETTINGS
  ========================================================= */
  VIEW.settings = () => {
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    let h = top('/', 'Settings') + '<div class="settings">';
    if (!installed) h += '<section class="block"><h2>Put it on your home screen</h2>' + (ui.install ? '<p>Opens like an app, full screen, and works without internet.</p>' + btn('install', 'Install', 'main') : ios ? '<p>In Safari, tap the Share button, then <b>Add to Home Screen</b>. Open it from there afterwards, because the home screen app keeps its own separate bills.</p>' : '<p>In your browser’s menu, choose <b>Install app</b> or <b>Add to Home screen</b>.</p>') + '</section>';
    h += '<section class="block"><h2>You</h2><label class="f"><span>Your name</span>' + field('S.me', S.me, { maxlength: 40, autocomplete: 'given-name', 'data-after': 'renameMe' }) + '</label><label class="f"><span>Usual currency</span><select data-m="S.cur">' + curOptions(S.cur) + '</select></label><div class="f"><span>Theme</span><div class="chips">' + [['auto', 'Match phone'], ['light', 'Light'], ['dark', 'Dark']].map(([k, n]) => chip('theme', n, S.theme === k, { k })).join('') + '</div></div></section>';
    h += '<section class="block"><h2>How friends pay you</h2><p class="help">Added to what you share when someone owes you. Kept on this device until you share it.</p><ul class="paylines">' + S.pay.lines.map((l, i) => '<li>' + field('S.pay.lines.' + i + '.l', l.l, { placeholder: 'DuitNow, TNG, bank', 'aria-label': 'Payment type', maxlength: 40, autocomplete: 'off' }) + field('S.pay.lines.' + i + '.v', l.v, { placeholder: 'Number and name', 'aria-label': 'Payment details', maxlength: 120, autocomplete: 'off' }) + iconBtn('delLine', 'close', 'Remove', { i }) + '</li>').join('') + '</ul><div class="row">' + (S.pay.lines.length < 6 ? btn('addLine', icon('plus') + 'Add account or number', 'plain') : '') + '</div>' +
      (S.pay.qr ? '<div class="photo"><img alt="Your payment QR code" src="' + esc(S.pay.qr) + '">' + btn('dropQR', 'Remove QR code', 'small plain') + '</div>' : '<label class="btn plain file">' + icon('camera') + 'Add your QR code<input type="file" accept="image/*" data-file="qr"></label>') + '<p class="help">The QR code appears on pictures only, since links and messages can’t carry it.</p></section>';
    h += '<section class="block"><h2>Friends</h2>' + (S.friends.length ? '<div class="chips">' + S.friends.map((n) => '<span class="tag">' + esc(n) + iconBtn('delFriend', 'close', 'Remove ' + n, { n }) + '</span>').join('') + '</div><p class="help">These show up as shortcuts when you start a bill. Removing one doesn’t change old bills.</p>' : '<p class="help">People you add to bills show up here.</p>') + '</section>';
    h += '<section class="block"><h2>Backup</h2><p>Your bills exist only on this device. Save a backup now and then, or to move to a new phone.</p><div class="row">' + btn('backup', icon('save') + 'Save backup', 'plain') + '<label class="btn plain file">' + icon('box') + 'Restore backup<input type="file" accept="application/json,.json" data-file="restore"></label></div>' + btn('wipeAsk', 'Delete everything on this device', 'link danger') + '</section>';
    return h + '<p class="fine">Exchange rates by <a href="https://www.exchangerate-api.com" target="_blank" rel="noopener">Exchange Rate API</a>.</p></div>';
  };

  /* =========================================================
     10 · DIALOGS
  ========================================================= */
  const DLG = {};
  const head = (t) => '<header><h2 id="dlg-title">' + t + '</h2>' + iconBtn('closeDlg', 'close', 'Close') + '</header>';
  function openNew() { ui.dlg = { k: 'bill', isNew: true, t: '', cur: S.cur, me: S.me, people: [], add: '' }; }
  DLG.bill = (f) => {
    const bill = f.isNew ? null : findBill(f.id);
    const taken = new Set(f.people.map((p) => p.n.toLowerCase()).concat((f.me || '').toLowerCase()));
    const ideas = S.friends.filter((n) => !taken.has(n.toLowerCase())).slice(0, 12);
    return head(f.isNew ? 'New bill' : 'Edit bill') + '<form data-submit="saveBill"><label class="f"><span>Name</span>' + field('dlg.t', f.t, { maxlength: 60, placeholder: 'Friday dinner, Penang trip', autocomplete: 'off', autofocus: true }) + '</label>' +
      (f.isNew && !S.me ? '<label class="f"><span>Your name</span>' + field('dlg.me', f.me, { maxlength: 40, autocomplete: 'given-name', placeholder: 'How friends know you' }) + '</label>' : '') +
      '<div class="f"><span id="who-l">Who’s in?</span><ul class="members">' + (f.isNew ? (f.me ? '<li>' + face({ n: f.me }) + '<span>' + esc(f.me) + ' (you)</span></li>' : '') : '') + f.people.map((p, i) => '<li data-key="' + esc(p.id || p.n) + '">' + face(p) + (f.isNew ? '<span>' + esc(p.n) + '</span>' : field('dlg.people.' + i + '.n', p.n, { 'aria-label': 'Name', maxlength: 40, autocomplete: 'off' }) + (p.me ? '<small>you</small>' : '')) + (p.me ? '' : iconBtn('dropMember', 'close', 'Remove ' + p.n, { i })) + '</li>').join('') + '</ul><div class="adder">' + field('dlg.add', f.add, { id: 'add-name', placeholder: 'Friend’s name', 'aria-labelledby': 'who-l', maxlength: 200, autocomplete: 'off', enterkeyhint: 'done', 'data-enter': 'addMember' }) + btn('addMember', 'Add') + '</div>' + (ideas.length ? '<div class="chips">' + ideas.map((n) => chip('addIdea', icon('plus') + esc(n), false, { n })).join('') + '</div>' : '') + '</div>' +
      (!f.isNew && f.people.some((p) => !p.id) && bill.expenses.length ? switchRow('dlg.join', f.join, 'Include new people in earlier expenses', 'Adds them to anything that was shared by everyone.') : '') +
      '<label class="f"><span>Currency</span><select data-m="dlg.cur"' + (bill && (bill.expenses.length || bill.payments.length) ? ' disabled' : '') + '>' + curOptions(f.cur) + '</select>' + (bill && (bill.expenses.length || bill.payments.length) ? '<small>Fixed once there are expenses. Each expense can still use another currency.</small>' : '') + '</label>' + (f.err ? '<p class="owe" role="alert">' + esc(f.err) + '</p>' : '') + '<button type="submit" class="btn main wide">' + (f.isNew ? 'Create bill' : 'Save') + '</button></form>';
  };
  DLG.menu = () => {
    const b = here();
    return head(esc(b.t)) + '<div class="menu">' + [['editBill', 'edit', 'Edit name and people'], ['dupBill', 'copy', 'Start a new bill with the same people'], ['csv', 'save', 'Download as spreadsheet'], ['archive', 'box', b.archived ? 'Move back to open bills' : 'Archive']].map(([a, i, n]) => '<button type="button" data-do="' + a + '">' + icon(i) + n + '</button>').join('') + '<button type="button" class="danger" data-do="delBill">' + icon('trash') + 'Delete bill</button></div>';
  };
  DLG.pay = (f) => {
    const b = here(), opt = (sel) => b.people.map((p) => '<option value="' + p.id + '"' + (p.id === sel ? ' selected' : '') + '>' + esc(label(p)) + '</option>').join('');
    return head('Record a payment') + '<form data-submit="savePay"><div class="two"><label class="f"><span>Who paid?</span><select data-m="dlg.from">' + opt(f.from) + '</select></label><label class="f"><span>To whom?</span><select data-m="dlg.to">' + opt(f.to) + '</select></label></div><label class="f"><span>Amount (' + b.cur + ')</span>' + field('dlg.amtS', f.amtS, { id: 'pay-amt', class: 'num', inputmode: 'decimal', autocomplete: 'off', autofocus: true }) + '</label><label class="f"><span>Date</span>' + field('dlg.d', f.d, { type: 'date' }) + '</label>' + (f.err ? '<p class="owe" role="alert">' + esc(f.err) + '</p>' : '') + '<button type="submit" class="btn main wide">Save payment</button></form>';
  };
  DLG.paste = (f) => {
    const d = ui.draft, got = C.parseReceipt(f.text, d.cur), sum = got.items.reduce((a, i) => a + i.q * i.p, 0);
    return head('Paste a receipt') + '<form data-submit="usePaste"><p class="help">On your phone, open the receipt photo, press and hold on the text, choose Select All, then Copy. Paste it here, one item per line.</p><label class="f"><span>Receipt text</span><textarea data-m="dlg.text" rows="7" placeholder="2 Teh Tarik 5.00&#10;Nasi Lemak 12.50&#10;Service charge 10%" autofocus>' + esc(f.text) + '</textarea></label>' + (f.text.trim() ? (got.items.length ? '<ul class="found">' + got.items.map((i) => '<li><span>' + (i.q > 1 ? i.q + '× ' : '') + esc(i.n) + '</span><b class="num">' + esc(C.num(i.q * i.p, d.cur)) + '</b></li>').join('') + '</ul><p class="tally">' + plural(got.items.length, 'item') + ', ' + money(sum, d.cur) + (got.x.sc ? ', service ' + got.x.sc + '%' : '') + (got.x.tax ? ', tax ' + got.x.tax + '%' : '') + (got.x.disc ? ', discount ' + money(got.x.disc.v, d.cur) : '') + '</p>' : '<p class="tally">No prices found yet. Each line needs a name and a price.</p>') : '') + '<button type="submit" class="btn main wide"' + (got.items.length ? '' : ' disabled') + '>Add ' + (got.items.length ? plural(got.items.length, 'item') : 'items') + '</button></form>';
  };
  DLG.person = (f) => head('Add a person') + '<form data-submit="savePerson"><label class="f"><span>Name</span>' + field('dlg.n', f.n, { maxlength: 40, autocomplete: 'off', autofocus: true }) + '</label>' + (f.err ? '<p class="owe" role="alert">' + esc(f.err) + '</p>' : '') + '<button type="submit" class="btn main wide">Add to this bill</button></form>';
  DLG.photo = () => head('Receipt') + '<img class="full" alt="Receipt photo" src="' + (Photos.url(ui.draft.photo) || '') + '">';
  DLG.wipe = () => head('Delete everything?') + '<p>This removes every bill, friend, photo and payment detail from this device. It can’t be undone. Save a backup first if you might want them back.</p><div class="row end">' + btn('closeDlg', 'Keep everything') + btn('wipe', 'Delete everything', 'danger-fill') + '</div>';
  DLG.replace = () => head('You already have this bill') + '<p>Replace your copy with the one from this link, or keep both?</p><div class="row end">' + btn('keepBoth', 'Keep both') + btn('replaceCopy', 'Replace mine', 'main') + '</div>';

  /* =========================================================
     11 · ACTIONS
  ========================================================= */
  function remember(names) {
    names.forEach((n) => { n = n.trim(); if (n && n.toLowerCase() !== S.me.toLowerCase() && !S.friends.some((f) => f.toLowerCase() === n.toLowerCase())) S.friends.unshift(n); });
    S.friends = S.friends.slice(0, 200);
  }
  const splitNames = (s) => s.split(/[,\n、，]/).map((x) => x.trim().slice(0, 40)).filter(Boolean);
  function takeAdder(f) { // whatever is typed in the "friend's name" box
    let dup = '';
    splitNames(f.add || '').forEach((n) => {
      const me = f.isNew ? (f.me || '').trim().toLowerCase() : '';
      if (n.toLowerCase() === me || f.people.some((p) => p.n.toLowerCase() === n.toLowerCase())) dup = n; else f.people.push({ n });
    });
    f.add = '';
    f.err = dup ? dup + ' is already in this bill.' : '';
    const el = document.getElementById('add-name');
    if (el) el.value = '';
  }
  // someone new joins: put them into whatever was shared by everybody before
  function joinEarlier(bill, before, ids) {
    bill.expenses.forEach((e) => {
      if ((e.mode === 'equal' || e.mode === 'adjust') && before.every((id) => e.inc.includes(id))) e.inc = e.inc.concat(ids);
      if (e.items) e.items.forEach((it) => { if (it.who && before.every((id) => it.who[id]) && new Set(before.map((id) => it.who[id])).size === 1) ids.forEach((id) => { it.who[id] = it.who[before[0]]; }); });
    });
  }
  const inUse = (bill, id) => bill.payments.some((t) => t.from === id || t.to === id) || bill.expenses.some((e) => { const r = C.compute(e, bill.people); return r.rows[id].in || r.rows[id].total || r.paid[id]; });
  const setPath = (path, v) => {
    const ks = path.split('.');
    let o = ks[0] === 'S' ? S : ks[0] === 'bill' ? here() : ks[0] === 'find' ? null : ui[ks[0]];
    if (ks.length === 1) { ui[ks[0]] = v; return; }
    ks.slice(1, -1).forEach((k) => { o = o[k] || (o[k] = {}); });
    o[ks[ks.length - 1]] = v;
  };
  const getPath = (path) => { const ks = path.split('.'); let o = ks[0] === 'S' ? S : ui[ks[0]]; ks.slice(1).forEach((k) => { o = o == null ? o : o[k]; }); return o; };
  const dirty = () => { if (ui.draft) ui.draft.dirty = true; };
  const newItem = () => ({ id: C.uid(), n: '', qS: '1', pS: '', who: null, uneven: false });
  function applyTheme() {
    const dark = S.theme === 'dark' || (S.theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]').content = dark ? '#0a0a0a' : '#f3efe4';
  }
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

  const AFTER = {
    guess() { const d = ui.draft; if (d.catAuto) d.cat = d.t.trim() ? C.guessCat(d.t) : 'food'; },
    curChange() { const d = ui.draft, b = here(); d.rateS = ''; d.rateInfo = ''; if (d.cur !== b.cur) useKnownRate(d, b); },
    renameMe() { const n = S.me.trim(); if (n) S.bills.forEach((b) => b.people.forEach((p) => { if (p.me) p.n = n; })); },
  };

  const DO = {
    toastAct() { toastEl.className = ''; if (toastAct) { const f = toastAct; toastAct = null; f(); } },
    back(el) { goBack(el.dataset.to); },
    open(el) { if (el.dataset.to === '/settings') ui.dlg = null; go(el.dataset.to); },
    closeDlg() { ui.dlg = null; },
    tab(el) { ui.tab = el.dataset.k; },
    menu() { ui.dlg = { k: 'menu' }; },

    /* bills */
    newBill() { openNew(); },
    openWho(el) { const ids = el.dataset.ids.split(','); ui.tab = 'settle'; go('/b/' + ids[0]); if (ids.length > 1) toast('This is 1 of ' + ids.length + ' bills you share.'); },
    editBill() { const b = here(); ui.dlg = { k: 'bill', id: b.id, t: b.t, cur: b.cur, people: b.people.map((p) => Object.assign({}, p)), add: '', join: true }; },
    addMember() { takeAdder(ui.dlg); ui.focus = '#add-name'; },
    addIdea(el) { ui.dlg.people.push({ n: el.dataset.n }); ui.dlg.err = ''; },
    dropMember(el) {
      const f = ui.dlg, p = f.people[+el.dataset.i];
      if (p.id && inUse(findBill(f.id), p.id)) { f.err = p.n + ' is part of an expense or payment. Take them out of those first.'; return; }
      f.people.splice(+el.dataset.i, 1); f.err = '';
    },
    dupBill() { const b = here(); ui.dlg = { k: 'bill', isNew: true, t: '', cur: b.cur, me: S.me || (b.people.find((p) => p.me) || { n: '' }).n, people: b.people.filter((p) => !p.me).map((p) => ({ n: p.n })), add: '' }; },
    csv() { const b = here(); Share.download(new Blob([C.toCSV(b)], { type: 'text/csv;charset=utf-8' }), Share.fileName(b.t, 'csv')); ui.dlg = null; toast('Spreadsheet downloaded.'); },
    archive() { const b = here(); b.archived = !b.archived; save(); ui.dlg = null; toast(b.archived ? 'Archived. Find it at the bottom of your bills.' : 'Back in your open bills.', 'Undo', () => { b.archived = !b.archived; save(); render(); }); if (b.archived) goBack('/'); },
    delBill() { const b = here(), i = S.bills.indexOf(b); S.bills.splice(i, 1); save(); ui.dlg = null; goBack('/'); toast('“' + b.t + '” deleted.', 'Undo', () => { S.bills.splice(i, 0, b); save(); go('/b/' + b.id); }); },

    /* settling up */
    markPaid(el) { const b = here(), t = { id: C.uid(), from: el.dataset.from, to: el.dataset.to, amt: +el.dataset.amt, d: C.today() }; b.payments.push(t); touch(b); toast('Marked as paid.', 'Undo', () => { b.payments = b.payments.filter((x) => x !== t); touch(b); render(); }); },
    payPart(el) { ui.dlg = { k: 'pay', from: el.dataset.from, to: el.dataset.to, amtS: C.toInput(+el.dataset.amt, here().cur), d: C.today() }; },
    payOther() { const b = here(), me = b.people.find((p) => p.me) || b.people[0]; const o = b.people.find((p) => p !== me); if (!o) { toast('Add someone else to this bill first.'); return; } ui.dlg = { k: 'pay', from: o.id, to: me.id, amtS: '', d: C.today() }; },
    delPay(el) { const b = here(), i = b.payments.findIndex((x) => x.id === el.dataset.id), t = b.payments[i]; b.payments.splice(i, 1); touch(b); toast('Payment removed.', 'Undo', () => { b.payments.splice(i, 0, t); touch(b); render(); }); },
    remind(el) { ui.share.who = el.dataset.who; if (ui.share.tab === 'link') ui.share.tab = 'pic'; go('/b/' + here().id + '/share'); },

    /* the expense form */
    op(el) {
      const inp = document.getElementById('amt'), s = inp.value.replace(/[+\-*/×÷−\s]+$/, '');
      if (!s) return;
      inp.value = ui.draft.amtS = s + ' ' + el.dataset.o + ' ';
      inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); dirty();
    },
    cat(el) { ui.draft.cat = el.dataset.k; ui.draft.catAuto = false; dirty(); },
    payer(el) { ui.draft.payer = el.dataset.id; dirty(); },
    multi() { const d = ui.draft; d.multi = !d.multi; dirty(); },
    mode(el) {
      const d = ui.draft, m = el.dataset.k;
      if (m === 'items' && !d.items.length) { const it = newItem(); d.items.push(it); if (d.isNew) ui.focus = '#n-' + it.id; }
      if (d.mode === 'items' && m !== 'items' && !d.amtS) { const c = C.compute(build(d, here()), here().people); if (c.sub) d.amtS = C.toInput(c.sub, d.cur); }
      d.mode = m; dirty();
    },
    preset(el) { const m = el.dataset.m, v = el.dataset.v; setPath(m, String(val(getPath(m)) === +v ? '' : v)); dirty(); },
    unit(el) { ui.draft[el.dataset.m] = el.dataset.v; dirty(); },
    step(el) { const m = el.dataset.m2, v = Math.max(+(el.dataset.min || 0), Math.min(99, Math.round(val(getPath(m))) + +el.dataset.n)); setPath(m, /\.who\./.test(m) ? v : String(v)); dirty(); },
    all(el) { here().people.forEach((p) => { ui.draft.inc[p.id] = el.dataset.v === '1'; }); dirty(); },
    fill() {
      const d = ui.draft, b = here();
      if (d.mode === 'percent') { C.allocate(10000, b.people.map(() => 1)).forEach((v, i) => { d.valS.percent[b.people[i].id] = String(v / 100); }); dirty(); return; }
      const vals = d.valS.exact, left = C.compute(build(d, b), b.people).diff;
      let blanks = b.people.filter((p) => !(C.parseMinor(vals[p.id], d.cur) > 0));
      if (!blanks.length) blanks = b.people;
      C.allocate(left, blanks.map(() => 1), null, C.seedOf(d.id)).forEach((v, i) => { const id = blanks[i].id; vals[id] = C.toInput((C.parseMinor(vals[id], d.cur) || 0) + v, d.cur); });
      dirty();
    },
    addItem() { const it = newItem(); ui.draft.items.push(it); ui.focus = '#n-' + it.id; dirty(); },
    delItem(el) { const d = ui.draft, i = +el.dataset.i, it = d.items[i]; d.items.splice(i, 1); dirty(); if (it.n || it.pS) toast((it.n || 'Item') + ' removed.', 'Undo', () => { d.items.splice(i, 0, it); render(); }); },
    itemAll(el) { ui.draft.items[+el.dataset.i].who = null; dirty(); },
    itemWho(el) {
      const it = ui.draft.items[+el.dataset.i], id = el.dataset.id, n = here().people.length;
      const w = Object.assign({}, it.who);
      if (w[id]) delete w[id]; else w[id] = 1;
      const k = Object.keys(w).length;
      it.who = !k || k === n ? null : w; // nobody or everybody both mean "shared by everyone"
      dirty();
    },
    uneven(el) { const it = ui.draft.items[+el.dataset.i]; it.uneven = !it.uneven; if (it.uneven) { const w = {}; here().people.forEach((p) => { w[p.id] = it.who ? it.who[p.id] || 0 : 1; }); it.who = w; } else { const on = Object.keys(it.who || {}).filter((k) => it.who[k]); it.who = !on.length || on.length === here().people.length ? null : Object.fromEntries(on.map((k) => [k, 1])); } dirty(); },
    pasteOpen() { ui.dlg = { k: 'paste', text: '' }; },
    todayRate() { getRate(ui.draft, here()); },
    addPerson() { ui.dlg = { k: 'person', n: '' }; },
    viewPhoto() { ui.dlg = { k: 'photo' }; },
    dropPhoto() { ui.draft.photo = ''; dirty(); },
    dupExpense() { const b = here(), e = JSON.parse(JSON.stringify(b.expenses.find((x) => x.id === ui.draft.id))); e.id = C.uid(); e.d = C.today(); delete e.photo; b.expenses.push(e); touch(b); ui.draft = null; goBack('/b/' + b.id); toast('Copied “' + e.t + '” with today’s date.', 'Edit copy', () => go('/b/' + b.id + '/e/' + e.id)); },
    delExpense() { const b = here(), i = b.expenses.findIndex((x) => x.id === ui.draft.id), e = b.expenses[i]; b.expenses.splice(i, 1); touch(b); ui.draft = null; goBack('/b/' + b.id); toast('“' + e.t + '” deleted.', 'Undo', () => { b.expenses.splice(i, 0, e); touch(b); render(); }); },

    /* sharing */
    shareTab(el) { ui.share.tab = el.dataset.k; },
    shareWho(el) { ui.share.who = el.dataset.id; },
    async sendPic() {
      const b = here(), f = new File([ui.pic.blob], Share.fileName(b.t, 'png'), { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch (e) { if (e.name !== 'AbortError') { Share.download(ui.pic.blob, f.name); toast('Sharing was blocked, so the picture was saved instead.'); } } } else { Share.download(ui.pic.blob, f.name); toast('Picture saved. Attach it in your chat.'); }
    },
    savePic() { Share.download(ui.pic.blob, Share.fileName(here().t, 'png')); toast('Picture saved.'); },
    whatsapp() { window.open('https://wa.me/?text=' + encodeURIComponent(shareText(here())), '_blank', 'noopener'); },
    async sendText() { try { await navigator.share({ text: shareText(here()) }); } catch (e) { if (e.name !== 'AbortError') DO.copyShare(); } },
    async copyShare() { const ok = await Share.copy(ui.share.tab === 'link' ? ui.link.url : shareText(here())); toast(ok ? 'Copied.' : 'Copying was blocked by the browser.'); },
    async copyText(el) { const ok = await Share.copy(el.dataset.text); toast(ok ? 'Copied ' + el.dataset.text : 'Copying was blocked by the browser.'); },
    print() { window.print(); },

    /* friend's view */
    iAm(el) { ui.shared.who = el.dataset.id; },
    keepCopy() { if (S.bills.some((b) => b.id === ui.shared.bill.id)) ui.dlg = { k: 'replace' }; else importShared(false); },
    keepBoth() { importShared(true); },
    replaceCopy() { importShared(false); },

    /* settings */
    theme(el) { S.theme = el.dataset.k; save(); applyTheme(); },
    addLine() { S.pay.lines.push({ l: '', v: '' }); },
    delLine(el) { S.pay.lines.splice(+el.dataset.i, 1); save(); },
    dropQR() { S.pay.qr = ''; save(); },
    delFriend(el) { S.friends = S.friends.filter((n) => n !== el.dataset.n); save(); },
    async install() { const p = ui.install; ui.install = null; p.prompt(); await p.userChoice; render(); },
    async backup() {
      const photos = {};
      for (const b of S.bills) for (const e of b.expenses) if (e.photo) { const p = await Photos.get(e.photo).catch(() => null); if (p) photos[e.photo] = await toDataURL(p); }
      Share.download(new Blob([JSON.stringify({ app: 'kirakira', v: 1, saved: new Date().toISOString(), state: S, photos })], { type: 'application/json' }), 'kirakira-backup-' + C.today() + '.json');
      toast('Backup saved. Keep it somewhere safe.');
    },
    wipeAsk() { ui.dlg = { k: 'wipe' }; },
    async wipe() { S = blank(); try { localStorage.removeItem(KEY); } catch (e) { /* blocked */ } const ks = await Photos.keys().catch(() => []); ks.forEach((k) => Photos.del(k)); ui.dlg = null; applyTheme(); go('/', true); toast('Everything on this device was deleted.'); },
  };
  function importShared(copy) {
    const x = ui.shared, b = JSON.parse(JSON.stringify(x.bill));
    if (copy) { b.id = C.uid(); b.t = (b.t + ' (copy)').slice(0, 60); }
    const mine = S.bills.find((o) => o.id === b.id);
    if (mine) { // photos never travel in a link, so keep the ones already here
      b.expenses.forEach((e) => { const o = mine.expenses.find((z) => z.id === e.id); if (o && o.photo) e.photo = o.photo; });
      const was = mine.people.find((p) => p.me);
      b.people.forEach((p) => { delete p.me; if (was && p.n === was.n) p.me = true; });
    } else {
      b.people.forEach((p) => { delete p.me; if (p.id === x.who) p.me = true; });
      if (!x.who && S.me) { const m = b.people.find((p) => p.n.toLowerCase() === S.me.toLowerCase()); if (m) m.me = true; }
    }
    const me = b.people.find((p) => p.me);
    if (me && !S.me) S.me = me.n;
    b.upd = Date.now();
    S.bills = S.bills.filter((o) => o.id !== b.id).concat(b);
    remember(b.people.filter((p) => !p.me).map((p) => p.n));
    save();
    ui.dlg = null; ui.shared = null;
    go('/b/' + b.id);
    toast('Saved to this device.');
  }

  const SUBMIT = {
    saveBill() {
      const f = ui.dlg;
      takeAdder(f);
      if (f.err) return;
      if (f.isNew) {
        const me = (f.me || '').trim();
        if (!me) { f.err = 'Add your name so it knows which share is yours.'; ui.focus = '[data-m="dlg.me"]'; return; }
        if (!f.people.length) { f.err = 'Add at least one other person.'; ui.focus = '#add-name'; return; }
        if (!S.me) S.me = me;
        const now = Date.now();
        const b = { id: C.uid(), t: f.t.trim() || C.day(C.today()) + ' bill', cur: f.cur, people: [{ id: C.uid(), n: me, me: true }].concat(f.people.map((p) => ({ id: C.uid(), n: p.n }))), expenses: [], payments: [], simplify: true, archived: false, made: now, upd: now };
        remember(f.people.map((p) => p.n));
        S.bills.push(b); save();
        ui.dlg = null; ui.tab = 'spend';
        if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
        go('/b/' + b.id);
        go('/b/' + b.id + '/e/new');
        return;
      }
      const b = findBill(f.id), names = f.people.map((p) => p.n.trim());
      if (names.some((n) => !n)) { f.err = 'Everyone needs a name.'; return; }
      if (new Set(names.map((n) => n.toLowerCase())).size < names.length) { f.err = 'Two people have the same name. Make them different so it’s clear who’s who.'; return; }
      const before = b.people.map((p) => p.id), fresh = [];
      b.t = f.t.trim() || b.t;
      if (!b.expenses.length && !b.payments.length) b.cur = f.cur;
      b.people = f.people.map((p) => { const o = Object.assign({}, p, { n: p.n.trim(), id: p.id || C.uid() }); if (!p.id) fresh.push(o.id); return o; });
      if (fresh.length && f.join) joinEarlier(b, before.filter((id) => b.people.some((p) => p.id === id)), fresh);
      const me = b.people.find((p) => p.me);
      if (me && me.n !== S.me) { S.me = me.n; AFTER.renameMe(); }
      remember(b.people.filter((p) => !p.me).map((p) => p.n));
      touch(b); ui.dlg = null;
    },
    savePerson() {
      const f = ui.dlg, b = here(), n = f.n.trim();
      if (!n) { f.err = 'Type a name first.'; return; }
      if (b.people.some((p) => p.n.toLowerCase() === n.toLowerCase())) { f.err = n + ' is already in this bill.'; return; }
      const p = { id: C.uid(), n };
      b.people.push(p); remember([n]); touch(b);
      ui.draft.inc[p.id] = true; ui.draft.valS.shares[p.id] = '1';
      ui.dlg = null; toast(n + ' added. Earlier expenses are unchanged.');
    },
    savePay() {
      const f = ui.dlg, b = here(), amt = C.parseMinor(f.amtS, b.cur);
      if (f.from === f.to) { f.err = 'Pick two different people.'; return; }
      if (!(amt > 0)) { f.err = 'Enter the amount paid.'; ui.focus = '#pay-amt'; return; }
      b.payments.push({ id: C.uid(), from: f.from, to: f.to, amt, d: f.d }); touch(b); ui.dlg = null; toast('Payment recorded.');
    },
    usePaste() {
      const d = ui.draft, got = C.parseReceipt(ui.dlg.text, d.cur);
      if (!got.items.length) return;
      d.items = d.items.filter((i) => i.n.trim() || i.pS).concat(got.items.map((i) => Object.assign(newItem(), { n: i.n, qS: String(i.q), pS: C.toInput(i.p, d.cur) })));
      if (got.x.sc) d.scS = String(got.x.sc);
      if (got.x.tax) d.taxS = String(got.x.tax);
      if (got.x.round) d.round = true;
      if (got.x.disc) { d.discK = 'amt'; d.discS = C.toInput(got.x.disc.v, d.cur); }
      ui.dlg = null; dirty(); toast('Items added. Now tap who had what.');
    },
    saveExpense() {
      const d = ui.draft, b = here(), e = build(d, b), c = C.compute(e, b.people), bad = problem(d, e, c, b);
      ui.tried = true;
      if (bad) { if (c.error === 'amount' && d.mode !== 'items') ui.focus = '#amt'; return; }
      if (e.items) e.items.forEach((it) => { // remember who "everyone" was today
        const w = {};
        b.people.forEach((p) => { const v = it.who ? it.who[p.id] || 0 : 1; if (v) w[p.id] = v; });
        it.who = w;
      });
      const i = b.expenses.findIndex((x) => x.id === e.id);
      if (i < 0) b.expenses.push(e); else b.expenses[i] = e;
      b.archived = false;
      touch(b);
      d.dirty = false; ui.draft = null; ui.tab = 'spend';
      goBack('/b/' + b.id);
    },
  };

  const FILES = {
    async photo(file) { const d = ui.draft, id = C.uid(); await Photos.put(id, await toBlob(await shrink(file, 1500), 'image/jpeg', 0.75)); if (ui.draft === d) { d.photo = id; dirty(); } },
    async qr(file) { S.pay.qr = (await shrink(file, 640)).toDataURL('image/jpeg', 0.88); save(); },
    async restore(file) {
      const raw = JSON.parse(await file.text());
      if (!raw || raw.app !== 'kirakira' || !raw.state) throw new Error('not a backup');
      const old = readState(raw.state);
      let n = 0;
      old.bills.forEach((b) => { const i = S.bills.findIndex((x) => x.id === b.id); if (i < 0) { S.bills.push(b); n++; } else if (b.upd > S.bills[i].upd) { S.bills[i] = b; n++; } });
      if (!S.me) { S.me = old.me; S.cur = old.cur; }
      if (!S.pay.lines.length) S.pay.lines = old.pay.lines;
      if (!S.pay.qr) S.pay.qr = old.pay.qr;
      remember(old.friends);
      for (const [id, url] of Object.entries(raw.photos || {})) if (/^[\w-]{1,40}$/.test(id) && /^data:image\/jpeg;base64,/.test(url)) await Photos.put(id, await fetch(url).then((r) => r.blob()));
      save();
      toast(n ? plural(n, 'bill') + ' restored.' : 'Everything in that backup is already here.');
    },
  };

  /* =========================================================
     12 · EVENTS
  ========================================================= */
  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-do]');
    if (!el || el.disabled) return;
    const r = DO[el.dataset.do](el, ev);
    if (r && r.then) r.then(render, () => toast('That didn’t work. Try again.'));
    render();
  });
  // keep the keyboard up while tapping + − × ÷
  document.addEventListener('pointerdown', (ev) => { if (ev.target.closest('.ops button')) ev.preventDefault(); });
  document.addEventListener('mousedown', (ev) => { if (ev.target.closest('.ops button')) ev.preventDefault(); });
  document.addEventListener('input', (ev) => {
    const el = ev.target, m = el.dataset && el.dataset.m;
    if (!m) return;
    setPath(m, el.type === 'checkbox' ? el.checked : el.value);
    if (/^draft\./.test(m)) dirty();
    if (el.dataset.after) AFTER[el.dataset.after]();
    if (/^S\./.test(m)) save();
    if (/^bill\./.test(m)) touch(here());
    render();
  });
  document.addEventListener('change', (ev) => {
    const el = ev.target, k = el.dataset && el.dataset.file;
    if (!k || !el.files[0]) return;
    const f = el.files[0];
    el.value = '';
    FILES[k](f).then(render, () => toast(k === 'restore' ? 'That file isn’t a Kirakira backup.' : 'That picture couldn’t be opened. Try a JPG or a screenshot.'));
  });
  document.addEventListener('submit', (ev) => {
    const k = ev.target.dataset.submit;
    if (!k) return;
    ev.preventDefault();
    SUBMIT[k]();
    render();
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter' || ev.isComposing || ev.target.nodeName !== 'INPUT') return;
    const a = ev.target.dataset.enter;
    if (a) { ev.preventDefault(); if (a !== 'addMember' || ev.target.value.trim()) { DO[a](ev.target); render(); } else ev.target.form.requestSubmit(); return; }
    if (ev.target.closest('.edit')) { // Enter moves to the next box instead of saving half a form
      ev.preventDefault();
      const all = [...root.querySelectorAll('.edit input:not([type=checkbox]):not([type=file]), .edit textarea')].filter((x) => x.offsetParent);
      const n = all[all.indexOf(ev.target) + 1];
      if (n) n.focus();
    }
  });
  dlg.addEventListener('cancel', () => { ui.dlg = null; });
  dlg.addEventListener('close', () => { if (ui.dlg) { ui.dlg = null; } document.body.appendChild(toastEl); });
  let downOnEdge = false;
  dlg.addEventListener('pointerdown', (ev) => { downOnEdge = ev.target === dlg; });
  dlg.addEventListener('click', (ev) => { if (ev.target === dlg && downOnEdge) { ui.dlg = null; render(); } });
  addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); ui.install = ev; if (route().k === 'settings') render(); });
  addEventListener('beforeunload', (ev) => { if (ui.draft && ui.draft.dirty) ev.preventDefault(); });

  if ('serviceWorker' in navigator && /\/$/.test(location.pathname)) navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => {});
  onRoute();
})();
