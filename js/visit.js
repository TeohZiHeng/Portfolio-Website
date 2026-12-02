/* =========================================================
   Visitor ping — tells /api/visit (api/visit.js) that someone opened the
   site, so you get an email. At most one ping per browser every 30 minutes.

   Your own visits: open https://ziheng.my/?me once on each of your
   devices and browsers, and they stop pinging. https://ziheng.my/?me=off
   turns pings back on for that browser.
========================================================= */
(function () {
  const ME_KEY = 'tzh-me';
  const LAST_KEY = 'tzh-last-ping';
  const GAP_MS = 30 * 60 * 1000;

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} },
  };

  function toast(msg) {
    const t = document.createElement('div');
    t.textContent = msg;
    t.setAttribute('role', 'status');
    t.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:9999;' +
      'padding:10px 16px;border-radius:999px;background:#1f1a14;color:#F3EFE4;font:13px/1.3 monospace;' +
      'box-shadow:0 6px 20px rgba(0,0,0,.25)';
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 3500);
  }

  // ?me / ?me=off : mark this browser as yours (or not), then tidy the URL.
  const params = new URLSearchParams(location.search);
  if (params.has('me')) {
    const off = params.get('me') === 'off';
    if (off) store.del(ME_KEY); else store.set(ME_KEY, '1');
    params.delete('me');
    const qs = params.toString();
    history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
    const say = () => toast(off ? 'Visit emails back on for this browser' : 'Got it, your visits here won’t email you');
    if (document.body) say(); else addEventListener('DOMContentLoaded', say);
    return;
  }

  if (!/(^|\.)ziheng\.my$/.test(location.hostname)) return; // only on the live site
  if (store.get(ME_KEY)) return;                                 // you
  if (navigator.webdriver) return;                               // automated browsers
  const last = +store.get(LAST_KEY) || 0;
  if (Date.now() - last < GAP_MS) return;                        // already pinged recently
  store.set(LAST_KEY, String(Date.now()));

  const data = JSON.stringify({
    page: location.pathname + location.hash,
    ref: document.referrer,
    lang: navigator.language || '',
  });
  try {
    if (navigator.sendBeacon && navigator.sendBeacon('/api/visit', new Blob([data], { type: 'application/json' }))) return;
  } catch (e) {}
  fetch('/api/visit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: data, keepalive: true }).catch(() => {});
})();
