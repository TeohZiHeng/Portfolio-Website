/* =========================================================
   一、单页栏目滚动导航
========================================================= */
function goToSection(id, clickedBtn) {
  showView('mainView');
  const target = document.getElementById(id);
  if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  setActiveNav(id, clickedBtn);
}
document.getElementById('navLogo').addEventListener('click', () => goToSection('home'));

function showView(viewId) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById(viewId).classList.add('active');
}

function openGallery(clickedBtn) {
  showView('galleryView');
  window.scrollTo({ top: 0, behavior: 'instant' });
  setActiveNav('gallery-view', clickedBtn);
  setTimeout(revealCheck, 50);
}
function closeGallery() {
  showView('mainView');
  window.scrollTo({ top: 0, behavior: 'instant' });
  setActiveNav('home');
}

function setActiveNav(targetId, clickedBtn) {
  document.querySelectorAll('#navLinks button').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('#mobileMenu button').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('#navLinks button').forEach(b => { if (b.getAttribute('data-target') === targetId) b.classList.add('active'); });
  document.querySelectorAll('#mobileMenu button').forEach(b => {
    const onclickAttr = b.getAttribute('onclick') || '';
    if (onclickAttr.includes(`'${targetId}'`) || (targetId === 'gallery-view' && onclickAttr.includes('openGallery'))) b.classList.add('active');
  });
}

function scrollToContact() {
  goToSection('home');
  requestAnimationFrame(() => { document.getElementById('contact').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
}

/* —— 单页滚动时的导航高亮自动跟随（scroll-spy） —— */
(function initScrollSpy() {
  const spyIds = ['home', 'about', 'experience', 'education', 'skills', 'portfolio', 'achievements', 'moments'];
  const spyObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting && document.getElementById('mainView').classList.contains('active')) {
        setActiveNav(entry.target.id);
      }
    });
  }, { rootMargin: '-40% 0px -50% 0px', threshold: 0 });
  spyIds.forEach(id => { const el = document.getElementById(id); if (el) spyObserver.observe(el); });
})();

/* =========================================================
   二、移动端菜单开关
========================================================= */
function setMenu(open) {
  const menu = document.getElementById('mobileMenu');
  const ham  = document.getElementById('hamburger');
  menu.classList.toggle('open', open);
  menu.setAttribute('aria-hidden', String(!open));
  ham.setAttribute('aria-expanded', String(open));
  ham.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  document.body.classList.toggle('menu-open', open);
}
function toggleMenu() { setMenu(!document.getElementById('mobileMenu').classList.contains('open')); }
function closeMobileMenu() { setMenu(false); }
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMobileMenu(); });
window.addEventListener('resize', () => { if (window.innerWidth > 960) closeMobileMenu(); });

/* —— 滚动进度条 / 导航阴影 / 回到顶部 —— */
(function initScrollUI() {
  const nav = document.querySelector('nav');
  const bar = document.getElementById('scrollProgress');
  const toTop = document.getElementById('toTop');
  let ticking = false;
  function update() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const y = window.scrollY;
    bar.style.setProperty('--progress', max > 0 ? (y / max).toFixed(4) : 0);
    nav.classList.toggle('is-scrolled', y > 8);
    toTop.classList.toggle('show', y > window.innerHeight * 1.2);
    ticking = false;
  }
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  update();
})();

/* —— 页脚 / 侧栏年份自动更新 —— */
(function setYear() {
  const y = new Date().getFullYear();
  document.querySelectorAll('[data-year]').forEach(el => { el.textContent = y; });
})();

/* =========================================================
   三、日 / 夜模式切换
========================================================= */
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  try { localStorage.setItem('tzh-theme', theme); } catch (e) {}
}
function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  applyTheme(current === 'dark' ? 'light' : 'dark');
}
(function initTheme() {
  let saved = null;
  try { saved = localStorage.getItem('tzh-theme'); } catch (e) {}
  if (saved === 'dark' || saved === 'light') { applyTheme(saved); }
  else {
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    applyTheme(prefersDark ? 'dark' : 'light');
  }
})();

/* =========================================================
   四、自定义光标（含悬停文字提示）
========================================================= */
const cursorState = { hasFinePointer: false };
(function initCustomCursor() {
  cursorState.hasFinePointer = !!(window.matchMedia && window.matchMedia('(pointer: fine)').matches);
  if (!cursorState.hasFinePointer) return;

  document.documentElement.classList.add('has-custom-cursor');
  const cursorEl = document.getElementById('custom-cursor');
  const ring = cursorEl.querySelector('.cursor-ring');
  const dot  = cursorEl.querySelector('.cursor-dot');
  const label = document.getElementById('cursorLabel');

  window.addEventListener('mousemove', (e) => {
    ring.style.left = e.clientX + 'px';
    ring.style.top  = e.clientY + 'px';
    dot.style.left  = e.clientX + 'px';
    dot.style.top   = e.clientY + 'px';
    label.style.left = e.clientX + 'px';
    label.style.top  = e.clientY + 'px';
  });

  const hoverSelector = 'a, button, .tool-tag, .trait-tag, .contact-row, .collage-photo, .hire-envelope, .pet, .pp-leaf, .bp-stub, .polaroid, .sw-tile';
  document.addEventListener('mouseover', (e) => { if (e.target.closest(hoverSelector)) cursorEl.classList.add('is-hover'); });
  document.addEventListener('mouseout', (e) => { if (e.target.closest(hoverSelector)) cursorEl.classList.remove('is-hover'); });

})();

/* =========================================================
   五、打字机特效 —— "Hello World, I'm ..." 循环展示
========================================================= */
(function initTypewriter() {
  const phrases = ["Teoh Zi Heng.", "a Data Analyst.", "an Automation Builder.", "a Curious Mind."];
  const el = document.getElementById('typewriterText');
  let phraseIndex = 0, charIndex = 0, deleting = false;

  function tick() {
    const current = phrases[phraseIndex];
    if (!deleting) {
      charIndex++;
      el.textContent = current.slice(0, charIndex);
      if (charIndex === current.length) {
        deleting = true;
        setTimeout(tick, 1400); // 打完一句后停留一会儿
        return;
      }
      setTimeout(tick, 75);
    } else {
      charIndex--;
      el.textContent = current.slice(0, charIndex);
      if (charIndex === 0) {
        deleting = false;
        phraseIndex = (phraseIndex + 1) % phrases.length;
        setTimeout(tick, 400);
        return;
      }
      setTimeout(tick, 40);
    }
  }
  tick();
})();

/* =========================================================
   六、头像 / 成就 / Gallery 照片「优先级探测」
========================================================= */
function detectImageByBase(imgEl, placeholderEl, base) {
  const formats = [`${base}.png`, `${base}.jpg`, `${base}.jpeg`];
  let tried = 0;
  function tryNext() {
    if (tried >= formats.length) return;
    imgEl.onload = function() { placeholderEl.style.display = 'none'; imgEl.style.display = 'block'; };
    imgEl.onerror = function() { tryNext(); };
    imgEl.src = formats[tried++];
  }
  tryNext();
}
detectImageByBase(document.getElementById('avatar-img'), document.getElementById('avatar-placeholder'), 'avatar');
(function detectAllFramedPhotos() {
  document.querySelectorAll('.achieve-photo-frame, .collage-photo-frame').forEach(frame => {
    const base = frame.getAttribute('data-photo-base');
    if (!base) return;
    const img = frame.querySelector('img');
    const placeholder = frame.querySelector('.achieve-photo-placeholder, .collage-photo-placeholder');
    detectImageByBase(img, placeholder, base);
  });
})();

/* =========================================================
   七、滚动渐入动效
========================================================= */
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('is-visible'); revealObserver.unobserve(entry.target); } });
}, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
function revealCheck() { document.querySelectorAll('.reveal').forEach(el => { if (!el.classList.contains('is-visible')) revealObserver.observe(el); }); }
revealCheck();

/* =========================================================
   八、技能条 / 语言条 动画
========================================================= */
(function animateBars() {
  document.querySelectorAll('.skill-bar-fill, .lang-bar-fill').forEach(bar => { bar._targetWidth = bar.style.width; bar.style.width = '0%'; });
  const barObs = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.querySelectorAll('.skill-bar-fill, .lang-bar-fill').forEach(bar => { setTimeout(() => { bar.style.width = bar._targetWidth; }, 100); });
        barObs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.2 });
  document.querySelectorAll('.skill-group, .lang-block').forEach(g => barObs.observe(g));
})();

/* =========================================================
   九、数字滚动计数动画（统计数据区）
========================================================= */
(function initCountUp() {
  function animateCount(el) {
    const target = parseFloat(el.getAttribute('data-count-target'));
    const suffix = el.getAttribute('data-count-suffix') || '';
    const isDecimal = el.getAttribute('data-count-decimal') === 'true';
    const duration = 1400;
    const startTime = performance.now();
    function frame(now) {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // easeOutCubic
      const value = target * eased;
      el.textContent = isDecimal ? value.toFixed(2) : Math.round(value) + suffix;
      if (progress < 1) requestAnimationFrame(frame);
      else el.textContent = isDecimal ? target.toFixed(2) : Math.round(target) + suffix;
    }
    requestAnimationFrame(frame);
  }
  const countObs = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) { animateCount(entry.target); countObs.unobserve(entry.target); }
    });
  }, { threshold: 0.4 });
  document.querySelectorAll('.stat-num').forEach(el => countObs.observe(el));
})();

/* =========================================================
   十、物理挂绳工牌（Verlet 绳索模拟）
   - 两条织带从顶部两个锚点垂下，汇合于金属扣（CLIP）
   - 工牌用 CLIP → BOTTOM 两点组成的刚体表示，自然摆动 / 旋转
   - 拖拽：抓住卡片任意位置，松手后保留速度（可以甩）
   - 轻点：翻转卡片；拖进信封：发送邮件
========================================================= */
const EMAIL = 'teohziheng2002@gmail.com';

function showToast(msg, ms = 2600) {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove('show'), ms);
}

function openEmail() {
  try { navigator.clipboard && navigator.clipboard.writeText(EMAIL).catch(() => {}); } catch (e) {}
  showToast('Opening your mail app… (' + EMAIL + ' copied)');
  setTimeout(() => {
    window.location.href = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent("Let's Work Together");
  }, 250);
}

(function buildBarcode() {
  const svg = document.getElementById('badgeBarcode');
  if (!svg) return;
  const seed = 'TZH0225DATAANALYST';
  let x = 0, bars = '';
  for (let i = 0; i < 46; i++) {
    const c = seed.charCodeAt(i % seed.length) * (i + 7);
    const w = 1 + (c % 3);
    if (i % 2 === 0) bars += `<rect x="${x}" y="0" width="${w}" height="24" fill="currentColor"/>`;
    x += w + (c % 2);
  }
  svg.setAttribute('viewBox', `0 0 ${x} 24`);
  svg.innerHTML = bars;
})();

(function initLanyard() {
  const stage    = document.getElementById('lanyardStage');
  const badge    = document.getElementById('badge');
  const envelope = document.getElementById('hireEnvelope');
  if (!stage || !badge) return;

  const straps = {};
  stage.querySelectorAll('.strap').forEach(g => { straps[g.dataset.side] = g.querySelectorAll('path'); });
  const cursorEl = document.getElementById('custom-cursor');
  const cursorLabel = document.getElementById('cursorLabel');
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

  const STEP = 1 / 120;             // 固定步长
  const GRAVITY = 2400 * STEP * STEP;
  const DAMPING = 0.992;
  const ITER = 14;
  const SEGS = 10;

  let P = [];                        // 粒子 {x, y, px, py, w}
  let C = [];                        // 约束 {a, b, len, rope}
  let ropeL = [], ropeR = [];
  let CLIP = -1, BOTTOM = -1;
  let cardW = 220, cardH = 400, ropeLen = 160, anchorMid = { x: 0, y: 0 };

  let drag = null;                   // {id, t, offX, tx, ty, sx, sy, time, moved}
  let sending = false;
  let visible = true;
  let tilt = 0, lastCx = 0;
  let acc = 0, lastT = performance.now(), simTime = 0;

  function addP(x, y, w) { P.push({ x, y, px: x, py: y, w }); return P.length - 1; }

  function build(dropIn) {
    const W = stage.clientWidth, H = stage.clientHeight;
    cardW = badge.offsetWidth;
    cardH = badge.offsetHeight;
    const ax = parseFloat(getComputedStyle(stage).getPropertyValue('--anchor-x')) || 0.5;
    const cx = W * ax;
    const spread = Math.min(34, cardW * 0.16);
    const drop = Math.max(110, Math.min(H - cardH - 18, 280));
    P = []; C = [];

    const makeRope = (axX) => {
      const ids = [];
      for (let i = 0; i < SEGS; i++) {
        const t = i / SEGS;
        ids.push(addP(axX + (cx - axX) * t, drop * t, i === 0 ? 0 : 1));
      }
      return ids;
    };
    ropeL = makeRope(cx - spread);
    ropeR = makeRope(cx + spread);
    CLIP = addP(cx, drop, 0.35);
    BOTTOM = addP(cx, drop + cardH, 0.35);
    ropeL.push(CLIP); ropeR.push(CLIP);
    ropeLen = Math.hypot(spread, drop);
    anchorMid = { x: cx, y: 0 };
    const seg = ropeLen / SEGS;
    [ropeL, ropeR].forEach(r => { for (let i = 0; i < r.length - 1; i++) C.push({ a: r[i], b: r[i + 1], len: seg, rope: true }); });
    C.push({ a: CLIP, b: BOTTOM, len: cardH, rope: false });

    if (dropIn) {                     // 从上方掉落入场
      const lift = drop + cardH + 80;
      P.forEach(p => { if (p.w) { p.y -= lift; p.py = p.y - 4; p.x += (Math.random() - 0.5) * 6; p.px = p.x; } });
      P[BOTTOM].x += 30; P[BOTTOM].px = P[BOTTOM].x;
    }
  }

  function step() {
    const dragging = !!drag;
    // 积分
    for (const p of P) {
      if (!p.w) continue;
      let vx = (p.x - p.px) * DAMPING, vy = (p.y - p.py) * DAMPING;
      const sp = Math.hypot(vx, vy);
      if (sp > 40) { vx *= 40 / sp; vy *= 40 / sp; }
      p.px = p.x; p.py = p.y;
      p.x += vx; p.y += vy + GRAVITY;
    }
    // 微风（静止时轻微晃动）
    if (!dragging && !reduceMotion && !sending) {
      const b = P[BOTTOM];
      b.x += (Math.sin(simTime * 0.9) * 0.6 + Math.sin(simTime * 2.1) * 0.25) * 0.012;
    }
    const clipW = P[CLIP].w;
    if (dragging) P[CLIP].w = 0;
    for (let k = 0; k < ITER; k++) {
      for (const c of C) {
        const a = P[c.a], b = P[c.b];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.0001;
        if (c.rope && d <= c.len) continue;       // 绳子只抗拉伸，可松弛
        const wsum = a.w + b.w;
        if (!wsum) continue;
        const diff = (d - c.len) / d / wsum;
        a.x += dx * diff * a.w; a.y += dy * diff * a.w;
        b.x -= dx * diff * b.w; b.y -= dy * diff * b.w;
      }
    }
    P[CLIP].w = clipW;
    if (dragging) {
      // 把抓取点刚性平移到指针位置
      const a = P[CLIP], b = P[BOTTOM];
      const gx = a.x + (b.x - a.x) * drag.t, gy = a.y + (b.y - a.y) * drag.t;
      const dx = drag.tx - gx, dy = drag.ty - gy;
      a.x += dx; a.y += dy; b.x += dx; b.y += dy;
    }
    simTime += STEP;
  }

  function pathFrom(ids) {
    const pts = ids.map(i => P[i]);
    let d = `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) / 2, my = (pts[i].y + pts[i + 1].y) / 2;
      d += ` Q${pts[i].x.toFixed(1)},${pts[i].y.toFixed(1)} ${mx.toFixed(1)},${my.toFixed(1)}`;
    }
    const l = pts[pts.length - 1];
    return d + ` L${l.x.toFixed(1)},${l.y.toFixed(1)}`;
  }

  function render() {
    // 左带自上而下、右带自下而上，让两边文字都正向可读
    const dL = pathFrom(ropeL), dR = pathFrom(ropeR.slice().reverse());
    straps.L.forEach(p => p.setAttribute('d', dL));
    straps.R.forEach(p => p.setAttribute('d', dR));

    const a = P[CLIP], b = P[BOTTOM];
    const ang = Math.atan2(b.x - a.x, b.y - a.y);   // 0 = 垂直向下
    const cx = (a.x + b.x) / 2;
    const vx = cx - lastCx; lastCx = cx;
    tilt += (Math.max(-28, Math.min(28, vx * 3.2)) - tilt) * 0.12;
    const deg = -ang * 180 / Math.PI;
    badge.style.transform =
      `translate3d(${(a.x - cardW / 2).toFixed(2)}px, ${a.y.toFixed(2)}px, 0) rotate(${deg.toFixed(2)}deg) perspective(900px) rotateY(${tilt.toFixed(2)}deg)`;
    badge.style.setProperty('--sheen', (50 + deg * 2.2 + tilt * 1.6).toFixed(1) + '%');
  }

  function loop(now) {
    if (!visible) { lastT = now; requestAnimationFrame(loop); return; }
    acc += Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    if (!sending) {
      while (acc >= STEP) { step(); acc -= STEP; }
    } else acc = 0;
    render();
    requestAnimationFrame(loop);
  }

  // —— 坐标换算 ——
  function toStage(clientX, clientY) {
    const r = stage.getBoundingClientRect();
    return { x: clientX - r.left, y: clientY - r.top };
  }
  // 拉得太远时增加阻力（弹性织带手感）
  function softClamp(x, y) {
    const dx = x - anchorMid.x, dy = y - anchorMid.y;
    const d = Math.hypot(dx, dy);
    const max = ropeLen * 2.3 + cardH * 0.6;
    if (d <= max) return { x, y };
    const nd = max + (d - max) * 0.35;
    return { x: anchorMid.x + dx / d * nd, y: anchorMid.y + dy / d * nd };
  }

  function overEnvelope() {
    if (!envelope) return false;
    const r = envelope.getBoundingClientRect();
    const br = badge.querySelector('.badge-inner').getBoundingClientRect();
    const cx = br.left + br.width / 2, cy = br.top + br.height * 0.55;
    const pad = 30;
    return cx > r.left - pad && cx < r.right + pad && cy > r.top - pad && cy < r.bottom + pad;
  }

  function setCursor(text) {
    if (!cursorLabel) return;
    if (text) { cursorLabel.textContent = text; cursorLabel.classList.add('show'); }
    else cursorLabel.classList.remove('show');
  }

  badge.addEventListener('pointerdown', (e) => {
    if (sending || e.button > 0) return;
    if (e.target.closest('a, button')) return;          // 背面的链接正常点击
    const s = toStage(e.clientX, e.clientY);
    const a = P[CLIP], b = P[BOTTOM];
    // 抓取点在卡片轴线上的比例 t
    const ax = b.x - a.x, ay = b.y - a.y;
    const t = Math.max(0.05, Math.min(1, ((s.x - a.x) * ax + (s.y - a.y) * ay) / (ax * ax + ay * ay)));
    drag = { id: e.pointerId, t, tx: s.x, ty: s.y, sx: e.clientX, sy: e.clientY, time: performance.now(), moved: false };
    badge.classList.add('is-dragging');
    cursorEl && cursorEl.classList.add('is-grabbing');
    setCursor('DRAG');
    try { badge.setPointerCapture(e.pointerId); } catch (err) {}
    e.preventDefault();
  });

  badge.addEventListener('pointermove', (e) => {
    if (!drag) {
      // 鼠标掠过时轻推一下
      if (e.pointerType === 'mouse' && !sending && P[BOTTOM]) P[BOTTOM].px -= (e.movementX || 0) * 0.06;
      return;
    }
    if (e.pointerId !== drag.id) return;
    if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6) drag.moved = true;
    const raw = toStage(e.clientX, e.clientY);
    const s = softClamp(raw.x, raw.y);
    drag.tx = s.x; drag.ty = s.y;
    const over = drag.moved && overEnvelope();
    envelope && envelope.classList.toggle('drop-ready', over);
    setCursor(over ? 'DROP' : 'DRAG');
  });

  function endDrag(e) {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    const wasTap = !drag.moved && performance.now() - drag.time < 400;
    const dropped = drag.moved && overEnvelope();
    drag = null;
    badge.classList.remove('is-dragging');
    cursorEl && cursorEl.classList.remove('is-grabbing');
    setCursor(badge.matches(':hover') && !coarse ? 'DRAG' : null);
    envelope && envelope.classList.remove('drop-ready');
    if (wasTap) { flip(); return; }
    if (dropped) sendToEnvelope();
  }
  badge.addEventListener('pointerup', endDrag);
  badge.addEventListener('pointercancel', endDrag);
  badge.addEventListener('lostpointercapture', endDrag);

  function flip() {
    badge.classList.toggle('is-flipped');
    window.SFX && SFX.play('flip');
    if (P[BOTTOM]) P[BOTTOM].px -= 2.2;               // 翻转时带一点摆动
  }
  badge.addEventListener('keydown', (e) => {
    if (e.target !== badge) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); }
  });

  // —— 放入信封 ——
  function sendToEnvelope() {
    sending = true;
    window.SFX && SFX.play('paper');
    envelope.classList.add('is-open');
    const er = envelope.querySelector('.envelope-body').getBoundingClientRect();
    const target = toStage(er.left + er.width / 2, er.top + er.height * 0.35);
    const a = P[CLIP], b = P[BOTTOM];
    const from = { ax: a.x, ay: a.y, bx: b.x, by: b.y };
    const t0 = performance.now(), dur = 520;
    const svg = document.getElementById('lanyardSvg');

    (function anim(now) {
      const k = Math.min(1, (now - t0) / dur);
      const e = k * k * (3 - 2 * k);
      // 卡片顶部移向信封口并摆正，同时缩小（以顶部为原点）、淡出
      a.x = a.px = from.ax + (target.x - from.ax) * e;
      a.y = a.py = from.ay + (target.y - from.ay) * e;
      b.x = b.px = from.bx + (target.x - from.bx) * e;
      b.y = b.py = from.by + (target.y + cardH - from.by) * e;
      badge.style.opacity = String(1 - e);
      badge.style.scale = String(1 - 0.7 * e);
      svg.style.opacity = String(1 - e);
      if (k < 1) requestAnimationFrame(anim);
      else {
        envelope.classList.remove('is-open');
        envelope.classList.add('is-sealed');
        window.SFX && SFX.play('thump');
        const st = document.getElementById('stampText');
        if (st) st.innerHTML = 'SENT<br>✓';
        setTimeout(openEmail, 380);
        setTimeout(respawn, 1700);
      }
    })(t0);
  }

  function respawn() {
    badge.style.scale = '';
    badge.classList.remove('is-flipped');
    build(true);
    badge.style.opacity = '';
    document.getElementById('lanyardSvg').style.opacity = '';
    sending = false;
    setTimeout(() => {
      envelope.classList.remove('is-sealed');
      const st = document.getElementById('stampText');
      if (st) st.innerHTML = 'HIRE<br>ME';
    }, 1200);
  }

  if (envelope) {
    envelope.addEventListener('click', () => { if (!sending) openEmail(); });
    envelope.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openEmail(); } });
  }

  // —— 光标提示 ——
  if (cursorLabel) {
    badge.addEventListener('mouseenter', () => { if (!drag) setCursor('DRAG · CLICK'); });
    badge.addEventListener('mouseleave', () => { if (!drag) setCursor(null); });
    if (envelope) {
      envelope.addEventListener('mouseenter', () => { if (!drag) setCursor('EMAIL'); });
      envelope.addEventListener('mouseleave', () => { if (!drag) setCursor(null); });
    }
  }

  // —— 初始化 / 自适应 ——
  const avatar = document.getElementById('avatar-img');
  function start() {
    build(!reduceMotion);
    render();
    badge.classList.add('is-ready');
    requestAnimationFrame(t => { lastT = t; requestAnimationFrame(loop); });
  }
  let lastW = 0;
  new ResizeObserver(() => {
    const w = stage.clientWidth;
    if (!P.length || Math.abs(w - lastW) < 2) { lastW = w; return; }
    lastW = w;
    if (!sending) { build(false); render(); }
  }).observe(stage);
  new IntersectionObserver(es => { es.forEach(en => { visible = en.isIntersecting; }); }, { rootMargin: '200px' }).observe(stage);

  // 等字体加载后再测量卡片尺寸
  const ready = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
  Promise.race([ready, new Promise(r => setTimeout(r, 1200))]).then(() => { lastW = stage.clientWidth; start(); });
  if (avatar) avatar.addEventListener('load', () => { if (P.length && !sending && Math.abs(badge.offsetHeight - cardH) > 2) build(false); });
})();

/* =========================================================
   十一、挂绳季节皮肤：织带文字 + 工牌贴纸跟随季节 / 节日变化
========================================================= */
(function initLanyardSeasonSkin() {
  const textR = document.getElementById('strapTextR');
  const textL = document.getElementById('strapTextL');
  const sticker = document.getElementById('badgeSticker');
  const DEFAULT_R = 'TEOH ZI HENG ✦ DATA ANALYST ✦ ';
  const DEFAULT_L = 'OPEN TO WORK ✦ PYTHON ✦ POWER BI ✦ TABLEAU ✦ SQL ✦ ';
  function applySkin() {
    const S = window.Seasons;
    const on = S && S.fx;
    const th = on ? S.themes[S.current] : null;
    if (textR) textR.textContent = (th ? th.strapText : DEFAULT_R).repeat(4);
    if (textL) textL.textContent = DEFAULT_L.repeat(3);
    if (sticker) {
      if (th) {
        sticker.innerHTML = S.icons[th.icon];
        sticker.style.setProperty('--tint', th.tint);
        sticker.title = th.label;
        sticker.classList.remove('show'); void sticker.offsetWidth; sticker.classList.add('show');
      } else sticker.classList.remove('show');
    }
  }
  document.addEventListener('seasonchange', applySkin);
  applySkin();
})();
