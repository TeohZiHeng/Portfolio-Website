/* =========================================================
   KIRAKIRA · share.js — turns a summary (core.js) into the receipt
   on screen, a picture, or a link. Nothing here talks to a server:
   a link carries the whole bill after the "#", which browsers never send.
========================================================= */
const Share = (() => {
  'use strict';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- receipt on screen ---------- */
  function toHTML(rows, copy) {
    const lr = (cls, l, r, extra) => '<div class="r-' + cls + '"><span>' + esc(l) + (extra || '') + '</span><b>' + esc(r) + '</b></div>';
    return rows.map((r) => {
      switch (r.k) {
        case 'title': return '<h2 class="r-title">' + esc(r.t) + '</h2>';
        case 'meta': return '<p class="r-meta">' + esc(r.t) + '</p>';
        case 'big': return lr('big ' + (r.tone || ''), r.l, r.r);
        case 'head': return '<h3 class="r-head">' + esc(r.t) + '</h3>';
        case 'owe': return '<div class="r-owe' + (r.done ? ' done' : '') + '"><span>' + esc(r.from) + ' <i>' + (r.done ? 'paid' : 'pays') + '</i> ' + esc(r.to) + '</span><b>' + esc(r.r) + '</b></div>';
        case 'lr': return lr('lr' + (r.strong ? ' strong' : ''), r.l, r.r);
        case 'line': return lr('line', r.l, r.r, r.who ? '<small>' + esc(r.who) + '</small>' : '');
        case 'sub': return '<p class="r-sub">' + esc(r.t) + '</p>';
        case 'shares': return '<p class="r-shares">' + esc(r.t) + '</p>';
        case 'sum': return lr('sum' + (r.strong ? ' strong' : ''), r.l, r.r);
        case 'payline': return '<div class="r-pay' + (copy ? ' has' : '') + '"><span>' + esc(r.l) + '</span><b>' + esc(r.r) + '</b>' + (copy ? '<button type="button" class="btn small" data-do="copyText" data-text="' + esc(r.r) + '">Copy</button>' : '') + '</div>';
        case 'qr': return '<img class="r-qr" alt="Payment QR code" src="' + esc(r.img) + '">';
        default: return '';
      }
    }).join('');
  }

  /* ---------- receipt as a picture ---------- */
  const SERIF = '"Shippori Mincho", Georgia, serif', SANS = '"Zen Kaku Gothic New", system-ui, sans-serif', MONO = '"JetBrains Mono", ui-monospace, monospace';
  const C = { desk: '#d48a1b', paper: '#fdfaf2', ink: '#1a191e', sub: '#5c5048', line: '#d8d2c2', owe: '#a8321f', get: '#2c6a3a', tint: '#f3efe4' };

  const loadImage = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });

  async function toPicture(rows) {
    if (document.fonts && document.fonts.load) {
      const wait = Promise.all(['700 30px ' + SERIF, '400 14px ' + SANS, '700 15px ' + SANS, '500 14px ' + MONO, '700 14px ' + MONO].map((f) => document.fonts.load(f).catch(() => 0)));
      await Promise.race([wait, new Promise((r) => setTimeout(r, 2500))]);
    }
    const qr = rows.find((r) => r.k === 'qr');
    const qrImg = qr ? await loadImage(qr.img) : null;
    const W = 540, M = 22, L = M + 28, R = W - M - 28, TOP = 26;
    const cv = document.createElement('canvas');
    const g = cv.getContext('2d');

    function wrap(text, font, width) {
      g.font = font;
      const out = [];
      let line = '';
      const push = (w) => {
        const next = line ? line + ' ' + w : w;
        if (g.measureText(next).width <= width) { line = next; return; }
        if (line) { out.push(line); line = ''; }
        if (g.measureText(w).width <= width) { line = w; return; }
        let part = ''; // one very long word (or text without spaces)
        for (const ch of w) { if (g.measureText(part + ch).width > width) { out.push(part); part = ch; } else part += ch; }
        line = part;
      };
      String(text).split(' ').forEach(push);
      if (line) out.push(line);
      return out.length ? out : [''];
    }

    // runs twice: once to measure the height, once to draw
    function paint(draw) {
      let y = TOP + 40;
      const text = (s, x, yy, font, color, align) => { if (!draw) return; g.font = font; g.fillStyle = color; g.textAlign = align || 'left'; g.fillText(s, x, yy); };
      const rule = (yy, dash, color) => { if (!draw) return; g.save(); g.strokeStyle = color || C.line; g.lineWidth = 1; if (dash) g.setLineDash([4, 4]); g.beginPath(); g.moveTo(L, yy); g.lineTo(R, yy); g.stroke(); g.restore(); };
      const width = (s, font) => { g.font = font; return g.measureText(s).width; };
      const pair = (l, r, o) => {
        const x = L + (o.in || 0), rw = width(r, o.rf);
        const lines = wrap(l, o.lf, R - x - rw - 16);
        lines.forEach((s, i) => text(s, x, y + i * o.lh, o.lf, o.lc || C.ink));
        text(r, R, y, o.rf, o.rc || o.lc || C.ink, 'right');
        y += lines.length * o.lh;
      };
      const para = (s, font, color, lh, ind) => { wrap(s, font, R - L - (ind || 0)).forEach((t) => { text(t, L + (ind || 0), y, font, color); y += lh; }); };

      rows.forEach((r, i) => {
        const prev = rows[i - 1] || {}, next = rows[i + 1] || {};
        if (r.k === 'title') { const f = '700 31px ' + SERIF; para(r.t, f, C.ink, 38); y -= 10; }
        else if (r.k === 'meta') { para(r.t, '500 13px ' + SANS, C.sub, 19); y += 8; }
        else if (r.k === 'big') {
          const tone = r.tone === 'owe' ? C.owe : r.tone === 'get' || r.tone === 'done' ? C.get : C.ink;
          const rf = '700 25px ' + MONO, lf = '700 16px ' + SANS;
          const lines = wrap(r.l, lf, R - L - width(r.r, rf) - 48);
          const h = Math.max(56, lines.length * 21 + 24);
          if (draw) { g.fillStyle = C.tint; g.beginPath(); if (g.roundRect) g.roundRect(L - 10, y - 14, R - L + 20, h, 8); else g.rect(L - 10, y - 14, R - L + 20, h); g.fill(); }
          const mid = y - 14 + h / 2;
          lines.forEach((s, k) => text(s, L + 4, mid + 6 + (k - (lines.length - 1) / 2) * 21, lf, C.ink));
          text(r.r, R - 4, mid + 9, rf, tone, 'right');
          y += h + 8;
        } else if (r.k === 'head') { y += 12; rule(y - 6, true); y += 20; para(r.t, '700 15px ' + SANS, C.ink, 26); }
        else if (r.k === 'owe') {
          const color = r.done ? C.sub : C.ink;
          pair(r.from + (r.done ? ' paid ' : ' pays ') + r.to, r.r + (r.done ? ' ✓' : ''), { lf: (r.done ? '400' : '500') + ' 16px ' + SANS, rf: '700 16px ' + MONO, lh: 23, lc: color, rc: r.done ? C.get : C.owe }); y += 4;
        } else if (r.k === 'lr') {
          if (r.strong && prev.k !== 'head') y += 9;
          pair(r.l, r.r, r.strong ? { lf: '700 16px ' + SANS, rf: '700 15px ' + MONO, lh: 22 } : { lf: '400 15px ' + SANS, rf: '500 14px ' + MONO, lh: 23 });
        } else if (r.k === 'line') {
          pair(r.l, r.r, { in: 12, lf: '400 14px ' + SANS, rf: '500 13px ' + MONO, lh: 20 });
          if (r.who) para(r.who, '400 12.5px ' + SANS, C.sub, 18, 12);
        } else if (r.k === 'sub') para(r.t, '400 13px ' + SANS, C.sub, 19);
        else if (r.k === 'shares') { y += 2; para(r.t, '700 13.5px ' + SANS, C.ink, 20); }
        else if (r.k === 'sum') {
          if (prev.k !== 'sum') { y += 8; rule(y - 10, false); y += 10; }
          pair(r.l, r.r, { lf: (r.strong ? '700 17px ' : '500 15px ') + SANS, rf: '700 ' + (r.strong ? 17 : 15) + 'px ' + MONO, lh: 25 });
        } else if (r.k === 'payline') pair(r.l, r.r, { lf: '400 15px ' + SANS, rf: '700 15px ' + MONO, lh: 25 });
        else if (r.k === 'qr' && qrImg) {
          const s = 210, k = Math.min(s / qrImg.width, s / qrImg.height), w = qrImg.width * k, h = qrImg.height * k;
          if (draw) g.drawImage(qrImg, (W - w) / 2, y, w, h);
          y += h + 22;
        }
        if (!next.k) y += 6;
      });
      return y;
    }

    const paperEnd = Math.ceil(paint(false)) + 14;
    const H = paperEnd + 34;
    // phones refuse very large pictures, so very long bills are drawn a little smaller
    const scale = Math.min(2, 15000 / H, Math.sqrt(15.5e6 / (W * H)));
    cv.width = Math.round(W * scale);
    cv.height = Math.round(H * scale);
    g.scale(scale, scale);
    g.fillStyle = C.desk;
    g.fillRect(0, 0, W, H);
    g.beginPath();
    g.moveTo(M, TOP - 6);
    g.lineTo(W - M, TOP - 6);
    g.lineTo(W - M, paperEnd);
    const teeth = 24, tw = (W - 2 * M) / teeth;
    for (let i = 0; i < teeth; i++) { g.lineTo(W - M - tw * (i + 0.5), paperEnd + 9); g.lineTo(W - M - tw * (i + 1), paperEnd); }
    g.closePath();
    g.save();
    g.shadowColor = 'rgba(90,50,0,.35)'; g.shadowBlur = 14 * scale; g.shadowOffsetY = 4 * scale;
    g.fillStyle = C.paper; g.fill();
    g.restore();
    paint(true);
    return new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('picture'))), 'image/png'));
  }

  /* ---------- the link ---------- */
  const LIMIT = 2e6;
  const b64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

  async function encode(data) {
    const bytes = new TextEncoder().encode(JSON.stringify(data));
    if (typeof CompressionStream === 'function') {
      try {
        const zip = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
        return 'z' + b64(new Uint8Array(await new Response(zip).arrayBuffer()));
      } catch (e) { /* older browser: send it unzipped */ }
    }
    return 'j' + b64(bytes);
  }
  async function decode(code) {
    let bytes = unb64(code.slice(1));
    if (code[0] === 'z') {
      const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
      const parts = [];
      let size = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > LIMIT) { reader.cancel(); throw new Error('too big'); }
        parts.push(value);
      }
      bytes = new Uint8Array(size);
      let at = 0;
      parts.forEach((p) => { bytes.set(p, at); at += p.length; });
    } else if (code[0] !== 'j') throw new Error('unknown link');
    const raw = JSON.parse(new TextDecoder().decode(bytes));
    const bill = Core.cleanBill(raw && raw.b);
    if (!bill) throw new Error('empty link');
    const pay = Core.cleanPay(raw.p);
    const owner = bill.people.find((p) => p.me);
    return { bill, by: owner ? owner.n : '', pay: pay && owner ? { id: owner.id, name: owner.n, lines: pay.lines } : null };
  }
  const pack = (bill, pay) => encode({ b: Core.slim(bill), p: pay ? { lines: pay.lines } : undefined });

  /* ---------- handing things over ---------- */
  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 20000);
  }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* fall through */ }
    const t = document.createElement('textarea');
    t.value = text;
    t.style.cssText = 'position:fixed;opacity:0';
    (document.querySelector('dialog[open]') || document.body).appendChild(t);
    t.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { /* blocked */ }
    t.remove();
    return ok;
  }
  const fileName = (t, ext) => 'kirakira-' + (t.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'bill') + '.' + ext;

  return { esc, toHTML, toPicture, encode, decode, pack, download, copy, fileName };
})();
