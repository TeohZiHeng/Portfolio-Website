/* =========================================================
   Visitor email ping — a Vercel serverless function at /api/visit.

   The site calls this once per visit (see js/visit.js). It works out
   roughly where the visitor is (city/country from Vercel's own headers,
   no IP address is stored or sent), then emails you through Resend.

   Needs two Environment Variables in Vercel (Project → Settings →
   Environment Variables):
     RESEND_API_KEY  your Resend API key (starts with "re_")
     NOTIFY_EMAIL    the address to notify (the one you signed up to Resend with)
   Optional:
     NOTIFY_FROM     sender, defaults to "Portfolio <onboarding@resend.dev>"
     ALLOWED_HOSTS   comma-separated hosts allowed to ping, defaults to "ziheng.my"
========================================================= */

const BOT_UA = /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|whatsapp|telegram|discord|slack|linkedinbot|twitterbot|skype|headless|lighthouse|pagespeed|gtmetrix|pingdom|uptime|monitor|curl|wget|python|axios|node-fetch|go-http/i;

// Best effort: stops one person refreshing from flooding your inbox.
// (Serverless instances come and go, so this is not a hard limit.)
const recent = new Map();
const THROTTLE_MS = 10 * 60 * 1000;

function header(req, name) {
  const v = req.headers[name];
  if (!v) return '';
  try { return decodeURIComponent(Array.isArray(v) ? v[0] : v); } catch { return String(v); }
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function deviceOf(ua) {
  const os =
    /iPhone/.test(ua) ? 'iPhone' :
    /iPad/.test(ua) ? 'iPad' :
    /Android/.test(ua) ? (/Mobile/.test(ua) ? 'Android phone' : 'Android tablet') :
    /Windows/.test(ua) ? 'Windows' :
    /Macintosh|Mac OS X/.test(ua) ? 'Mac' :
    /CrOS/.test(ua) ? 'Chromebook' :
    /Linux/.test(ua) ? 'Linux' : 'Unknown device';
  const browser =
    /Edg\//.test(ua) ? 'Edge' :
    /OPR\/|Opera/.test(ua) ? 'Opera' :
    /SamsungBrowser/.test(ua) ? 'Samsung Internet' :
    /Chrome\//.test(ua) ? 'Chrome' :
    /Firefox\//.test(ua) ? 'Firefox' :
    /Safari\//.test(ua) ? 'Safari' : '';
  return browser ? os + ' · ' + browser : os;
}

function sourceOf(ref, host) {
  if (!ref) return 'Direct (typed the link, a bookmark or an app)';
  let h;
  try { h = new URL(ref).hostname.replace(/^www\./, ''); } catch { return 'Unknown'; }
  if (host && h.endsWith(host)) return 'Your own site';
  const known = [
    [/linkedin|lnkd\.in/, 'LinkedIn'], [/google\./, 'Google'], [/bing\.com/, 'Bing'],
    [/github\.com/, 'GitHub'], [/facebook|fb\.com/, 'Facebook'], [/instagram/, 'Instagram'],
    [/t\.co$|twitter|x\.com/, 'X / Twitter'], [/whatsapp/, 'WhatsApp'], [/jobstreet/, 'JobStreet'],
    [/indeed/, 'Indeed'], [/mail\.|outlook/, 'Email'],
  ];
  const hit = known.find(([re]) => re.test(h));
  return hit ? hit[1] + ' (' + h + ')' : h;
}

module.exports = async function handler(req, res) {
  // Always answer quickly with "no content"; the page never waits on this.
  const done = (code) => { res.statusCode = code; res.end(); };
  if (req.method !== 'POST') return done(405);

  const { RESEND_API_KEY, NOTIFY_EMAIL } = process.env;
  if (!RESEND_API_KEY || !NOTIFY_EMAIL) return done(204); // not set up yet: stay silent

  // Only accept pings sent from your own site.
  const allowed = (process.env.ALLOWED_HOSTS || 'ziheng.my').split(',').map((s) => s.trim()).filter(Boolean);
  let originHost = '';
  try { originHost = new URL(header(req, 'origin') || header(req, 'referer')).hostname; } catch {}
  if (!allowed.some((h) => originHost === h || originHost.endsWith('.' + h))) return done(204);

  const ua = header(req, 'user-agent');
  if (!ua || BOT_UA.test(ua)) return done(204);

  let body = req.body || {};
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const page = String(body.page || '/').slice(0, 200);
  const ref = String(body.ref || '').slice(0, 300);
  const lang = String(body.lang || '').slice(0, 20);

  const city = header(req, 'x-vercel-ip-city');
  const code = header(req, 'x-vercel-ip-country');
  let country = code;
  try { if (code) country = new Intl.DisplayNames(['en'], { type: 'region' }).of(code) || code; } catch {}
  const where = [city, country].filter(Boolean).join(', ') || 'Unknown location';

  // Throttle by rough location + device, never by IP.
  const key = where + '|' + ua;
  const now = Date.now();
  if (recent.has(key) && now - recent.get(key) < THROTTLE_MS) return done(204);
  recent.set(key, now);
  if (recent.size > 500) recent.clear();

  const device = deviceOf(ua);
  const source = sourceOf(ref, allowed[0]);
  const time = new Date().toLocaleString('en-MY', { timeZone: 'Asia/Kuala_Lumpur', dateStyle: 'medium', timeStyle: 'short' });

  const rows = [['Where', where], ['From', source], ['Page', page], ['Device', device], ['Language', lang || '—'], ['Time (MYT)', time]];
  const text = 'Someone just opened your portfolio.\n\n' + rows.map(([k, v]) => k + ': ' + v).join('\n');
  const html =
    '<div style="font-family:Georgia,serif;max-width:480px;padding:20px;background:#F3EFE4;color:#1f1a14;border-radius:8px">' +
    '<p style="margin:0 0 4px;font:12px monospace;letter-spacing:.1em;color:#d48a1b">ZIHENG.MY · NEW VISITOR</p>' +
    '<h2 style="margin:0 0 16px;font-weight:normal">Someone just opened your portfolio 👀</h2>' +
    '<table style="border-collapse:collapse;font-size:14px">' +
    rows.map(([k, v]) => '<tr><td style="padding:4px 16px 4px 0;color:#7a6f5f">' + esc(k) + '</td><td style="padding:4px 0">' + esc(v) + '</td></tr>').join('') +
    '</table></div>';

  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + RESEND_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.NOTIFY_FROM || 'Portfolio <onboarding@resend.dev>',
        to: [NOTIFY_EMAIL],
        subject: '👀 New visitor from ' + (city || country || 'somewhere') + ' · ' + device,
        text,
        html,
      }),
    });
    if (!r.ok) console.error('Resend error', r.status, await r.text());
  } catch (e) {
    console.error('Resend request failed', e);
  }
  return done(204);
};
