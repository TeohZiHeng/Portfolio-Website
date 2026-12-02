/* =========================================================
   Phase 2 交互：护照翻页 + 签证盖章 / 登机牌撕存根 / 成绩单卷轴
========================================================= */
(function () {
  'use strict';

  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sfx = (name) => { if (window.SFX) window.SFX.play(name); };

  /* —— 墨迹粗糙滤镜（印章用） —— */
  (function injectInkFilter() {
    if (document.getElementById('inkRough')) return;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.position = 'absolute';
    svg.innerHTML =
      '<filter id="inkRough" x="-10%" y="-10%" width="120%" height="120%">' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" result="n"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" xChannelSelector="R" yChannelSelector="G" result="d"/>' +
      '<feComponentTransfer in="n" result="speck"><feFuncA type="discrete" tableValues="1 1 1 1 1 0.15 1 1"/></feComponentTransfer>' +
      '<feComposite in="d" in2="speck" operator="in"/>' +
      '</filter>';
    document.body.appendChild(svg);
  })();

  /* =========================================================
     一、护照
  ========================================================= */
  function initPassport() {
    const root = document.getElementById('passport');
    if (!root) return;
    const pagesWrap = root.querySelector('.pp-pages');
    const pages = Array.from(pagesWrap.querySelectorAll('.pp-page'));
    const [p1, p2, p3, p4] = pages;
    const prevBtn = root.querySelector('.pp-btn[data-dir="-1"]');
    const nextBtn = root.querySelector('.pp-btn[data-dir="1"]');
    const indicator = root.querySelector('.pp-indicator');
    const stamps = Array.from(root.querySelectorAll('.stamp'));
    const mq = window.matchMedia('(min-width: 960px)');

    let mode = null;      // 'book' | 'cards'
    let spread = 0;       // 书本模式：0 = P1|P2, 1 = P3|P4
    let stamped = false;
    let stage = null, leaf = null;

    /* —— 盖章 —— */
    function stampAll() {
      if (stamped) return;
      stamped = true;
      stamps.forEach((s, i) => {
        setTimeout(() => {
          s.classList.add('is-stamped');
          if (i < 3 || i === stamps.length - 1) sfx('thump');
        }, reduceMotion ? 0 : 260 + i * 210);
      });
    }
    stamps.forEach((s) => {
      s.addEventListener('click', () => {
        s.classList.remove('is-stamped');
        void s.offsetWidth;
        s.classList.add('is-stamped');
        sfx('thump');
      });
    });

    /* —— 书本模式 —— */
    function buildBook() {
      stage = document.createElement('div');
      stage.className = 'pp-book-stage';
      stage.innerHTML =
        '<div class="pp-spread">' +
          '<div class="pp-side left"></div>' +
          '<div class="pp-side right"></div>' +
          '<div class="pp-leaf" role="button" tabindex="0" aria-label="Turn the passport page">' +
            '<div class="pp-face front"><span class="pp-curl"></span></div>' +
            '<div class="pp-face back"><span class="pp-curl"></span></div>' +
          '</div>' +
        '</div>';
      stage.querySelector('.pp-side.left').appendChild(p1);
      stage.querySelector('.pp-side.right').appendChild(p4);
      stage.querySelector('.pp-face.front').prepend(p2);
      stage.querySelector('.pp-face.back').prepend(p3);
      leaf = stage.querySelector('.pp-leaf');
      leaf.addEventListener('click', (e) => { if (!e.target.closest('a, .stamp')) go(spread ? -1 : 1); });
      leaf.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(spread ? -1 : 1); }
      });
      root.insertBefore(stage, root.querySelector('.pp-controls'));
      root.classList.add('pp-book');
      root.classList.toggle('is-flipped', spread === 1);
    }
    function destroyBook() {
      if (!stage) return;
      [p1, p2, p3, p4].forEach((p) => pagesWrap.appendChild(p));
      stage.remove(); stage = leaf = null;
      root.classList.remove('pp-book', 'is-flipped', 'is-turning');
    }

    /* —— 卡片模式（手机） —— */
    function cardIndex() {
      const w = pages[0].getBoundingClientRect().width + 14;
      return Math.max(0, Math.min(pages.length - 1, Math.round(pagesWrap.scrollLeft / w)));
    }
    function scrollToCard(i) {
      const target = pages[Math.max(0, Math.min(pages.length - 1, i))];
      pagesWrap.scrollTo({ left: target.offsetLeft - (pagesWrap.clientWidth - target.offsetWidth) / 2 - pagesWrap.offsetLeft, behavior: reduceMotion ? 'auto' : 'smooth' });
    }

    function update() {
      if (mode === 'book') {
        indicator.textContent = 'Spread ' + (spread + 1) + ' / 2';
        prevBtn.disabled = spread === 0;
        nextBtn.disabled = spread === 1;
        if (leaf) leaf.setAttribute('aria-label', spread ? 'Turn back to page 2' : 'Turn to page 3');
      } else {
        const i = cardIndex();
        indicator.textContent = 'Page ' + (i + 1) + ' / ' + pages.length;
        prevBtn.disabled = i === 0;
        nextBtn.disabled = i === pages.length - 1;
        if (i === pages.length - 1) stampAll();
      }
    }

    function go(dir) {
      if (mode === 'book') {
        const next = Math.max(0, Math.min(1, spread + dir));
        if (next === spread) return;
        spread = next;
        root.classList.add('is-turning');
        root.classList.toggle('is-flipped', spread === 1);
        sfx('paper');
        setTimeout(() => root.classList.remove('is-turning'), 1000);
        if (spread === 1) setTimeout(stampAll, reduceMotion ? 0 : 700);
        update();
      } else {
        scrollToCard(cardIndex() + dir);
        sfx('paper');
      }
    }

    prevBtn.addEventListener('click', () => go(-1));
    nextBtn.addEventListener('click', () => go(1));

    let scrollRaf = 0;
    pagesWrap.addEventListener('scroll', () => {
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => { scrollRaf = 0; if (mode === 'cards') update(); });
    }, { passive: true });

    function setMode() {
      const want = mq.matches ? 'book' : 'cards';
      if (want === mode) return;
      mode = want;
      if (mode === 'book') buildBook(); else destroyBook();
      update();
    }
    setMode();
    if (mq.addEventListener) mq.addEventListener('change', setMode); else mq.addListener(setMode);

    // 卡片模式下：签证页进入视口也会盖章（例如用户直接横向滑到最后）
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting && mode === 'cards' && en.intersectionRatio > 0.6) { stampAll(); io.disconnect(); }
        });
      }, { threshold: [0.6] });
      io.observe(p4);
    }
  }

  /* =========================================================
     二、登机牌
  ========================================================= */
  function initBoardingPasses() {
    const log = document.getElementById('flightLog');
    if (!log) return;
    const passes = Array.from(log.querySelectorAll('.bpass'));

    passes.forEach((pass) => {
      const btn = pass.querySelector('.bp-tear');
      const stub = pass.querySelector('.bp-stub');
      const toggle = () => {
        const open = !pass.classList.contains('is-open');
        pass.classList.toggle('is-open', open);
        btn.setAttribute('aria-expanded', String(open));
        if (open) {
          pass.classList.remove('is-tearing'); void pass.offsetWidth; pass.classList.add('is-tearing');
          setTimeout(() => pass.classList.remove('is-tearing'), 600);
          sfx('paper');
        } else {
          sfx('tap');
        }
      };
      btn.addEventListener('click', (e) => { e.stopPropagation(); toggle(); });
      stub.addEventListener('click', (e) => { if (e.target === stub || !e.target.closest('button')) toggle(); });
    });

    // 飞机随滚动沿航线移动
    const plane = log.querySelector('.flight-plane');
    if (!plane) return;
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const r = log.getBoundingClientRect();
        const vh = window.innerHeight;
        const p = Math.max(0, Math.min(1, (vh * 0.55 - r.top) / Math.max(1, r.height)));
        plane.style.setProperty('--p', p.toFixed(4));
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    onScroll();
  }

  /* =========================================================
     三、成绩单卷轴
  ========================================================= */
  function initReportCard() {
    const report = document.getElementById('reportCard');
    if (!report) return;
    const paper = report.querySelector('.rc-paper');
    const btn = report.querySelector('.rc-toggle');
    let open = false, autoDone = false, stampTimer = 0;

    function setOpen(next, silent) {
      if (next === open) return;
      open = next;
      clearTimeout(stampTimer);
      btn.setAttribute('aria-expanded', String(open));
      if (open) {
        paper.style.height = paper.scrollHeight + 'px';
        report.classList.add('is-open');
        const done = () => { if (open) paper.style.height = 'auto'; };
        if (reduceMotion) done(); else paper.addEventListener('transitionend', function te(e) {
          if (e.propertyName !== 'height') return;
          paper.removeEventListener('transitionend', te); done();
        });
        if (!silent) {
          sfx('paper');
          stampTimer = setTimeout(() => sfx('thump'), reduceMotion ? 0 : 1850);
        }
      } else {
        paper.style.height = paper.scrollHeight + 'px';
        void paper.offsetHeight;
        paper.style.height = '0px';
        report.classList.remove('is-open');
        if (!silent) sfx('paper');
      }
    }

    // JS 可用时才卷起；无 JS 时内容保持展开
    paper.style.height = '0px';
    btn.addEventListener('click', () => { autoDone = true; setOpen(!open); });

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting && !autoDone) { autoDone = true; setTimeout(() => setOpen(true), 250); io.disconnect(); }
        });
      }, { threshold: 0, rootMargin: '0px 0px -35% 0px' });
      io.observe(report.querySelector('.rc-top'));
    } else {
      setOpen(true, true);
    }
  }

  /* =========================================================
     Phase 3 通用工具
  ========================================================= */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const wait = (ms) => new Promise((r) => setTimeout(r, reduceMotion ? 0 : ms));

  function onceVisible(el, cb, opts) {
    if (!('IntersectionObserver' in window)) { cb(); return; }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { io.disconnect(); cb(); }
    }, opts || { threshold: 0.3 });
    io.observe(el);
  }

  // 按 .png → .jpg → .jpeg → .webp 依次尝试加载
  function loadByBase(img, base, onOk) {
    const exts = ['png', 'jpg', 'jpeg', 'webp'];
    let i = 0;
    const next = () => {
      if (i >= exts.length) return;
      img.onerror = next;
      img.onload = () => { img.onerror = null; onOk(); };
      img.src = base + '.' + exts[i++];
    };
    next();
  }

  /* =========================================================
     四、技能终端
  ========================================================= */
  function initTerminal() {
    const term = document.getElementById('skillTerm');
    if (!term) return;
    const screen = document.getElementById('termScreen');
    const data = document.getElementById('termData');
    const form = document.getElementById('termForm');
    const input = document.getElementById('termIn');

    const skills = Array.from(data.querySelectorAll('li[data-pct]')).map((li) => ({
      group: li.dataset.group, name: li.dataset.name, detail: li.dataset.detail || '',
      pct: +li.dataset.pct, level: li.dataset.level,
    }));
    const listOf = (key) => Array.from(data.querySelectorAll('[data-list="' + key + '"] li')).map((li) => li.textContent.trim());
    const tools = listOf('tools');
    const soft = listOf('soft');

    const out = document.createElement('div');
    out.className = 'term-out';
    screen.appendChild(out);
    term.classList.add('is-live');

    const PROMPT = 'tzh@portfolio:~$';
    const scrollDown = () => { screen.scrollTop = screen.scrollHeight; };
    function line(html, cls) {
      const d = document.createElement('div');
      d.className = 't-line' + (cls ? ' ' + cls : '');
      d.innerHTML = html;
      out.appendChild(d);
      scrollDown();
      return d;
    }
    const cells = () => (window.innerWidth < 700 ? 12 : 20);
    function barHTML(v) {
      const n = cells();
      const on = Math.round((n * v) / 100);
      return '<span class="t-bar">' + '█'.repeat(on) + '<span class="off">' + '░'.repeat(n - on) + '</span></span> ' +
        '<span class="t-acc">' + String(Math.round(v)).padStart(3, ' ') + '%</span>';
    }
    function animateBars(rows) {
      if (reduceMotion) { rows.forEach((r) => { r.el.innerHTML = barHTML(r.pct); }); return; }
      const t0 = performance.now();
      const step = (now) => {
        const p = Math.min(1, (now - t0) / 1100);
        const e = 1 - Math.pow(1 - p, 3);
        rows.forEach((r) => { r.el.innerHTML = barHTML(r.pct * e); });
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
    const tagsHTML = (arr) => '<div class="t-tags">' + arr.map((t) => '<span>' + esc(t) + '</span>').join('') + '</div>';

    const COMMANDS = {
      help: { desc: 'list commands', run() {
        line('<span class="t-dim">available commands:</span>');
        Object.keys(COMMANDS).filter((k) => !COMMANDS[k].hidden).forEach((k) => {
          line('  <span class="t-acc">' + k.padEnd(9, ' ') + '</span><span class="t-dim">' + esc(COMMANDS[k].desc) + '</span>');
        });
      } },
      skills: { desc: 'core skills with levels', async run() {
        const groups = [...new Set(skills.map((s) => s.group))];
        const rows = [];
        for (const g of groups) {
          line('# ' + esc(g), 't-head-l');
          for (const s of skills.filter((x) => x.group === g)) {
            const d = line(
              '<span class="t-name">' + esc(s.name) + (s.detail ? '<small>' + esc(s.detail) + '</small>' : '') + '</span>' +
              '<span class="t-meter"></span><span class="t-lvl">' + esc(s.level.toUpperCase()) + '</span>', 't-row');
            const el = d.querySelector('.t-meter');
            el.innerHTML = barHTML(0);
            rows.push({ el, pct: s.pct });
            await wait(70);
          }
        }
        animateBars(rows);
        await wait(1100);
        line('<span class="t-dim">' + skills.length + ' skills loaded. try </span><span class="t-acc">tools</span><span class="t-dim"> or </span><span class="t-acc">soft-skills</span>');
      } },
      tools: { desc: 'tools & platforms', run() { line('# Tools & Platforms', 't-head-l'); line(tagsHTML(tools)); } },
      'soft-skills': { desc: 'professional skills', run() { line('# Professional Skills', 't-head-l'); line(tagsHTML(soft)); } },
      whoami: { desc: 'who is this?', run() {
        line('<span class="t-acc">Teoh Zi Heng</span> · Data Analyst &amp; BI');
        line('<span class="t-dim">based in</span> Malaysia  <span class="t-dim">status</span> <span class="t-ok">open to work</span>');
        line('<span class="t-dim">speaks</span> English · 中文 · Bahasa Melayu');
      } },
      contact: { desc: 'ways to reach me', run() {
        line('<span class="t-dim">email   </span> <a href="mailto:teohziheng2002@gmail.com">teohziheng2002@gmail.com</a>');
        line('<span class="t-dim">linkedin</span> <a href="https://www.linkedin.com/in/zihengteoh" target="_blank" rel="noopener">linkedin.com/in/zihengteoh</a>');
        line('<span class="t-dim">resume  </span> <a href="resume.pdf" target="_blank" rel="noopener">resume.pdf</a>');
      } },
      pets: { desc: 'check on the office dogs', run() {
        line('<span class="t-acc">kiki</span>    <span class="t-dim">status:</span> on guard duty, barking at strangers');
        line('<span class="t-acc">meimei</span>  <span class="t-dim">status:</span> following you, asking for snacks');
        if (window.Pets) line('<span class="t-dim">tip: type </span><span class="t-acc">critter</span><span class="t-dim"> to send in a visitor</span>');
      } },
      critter: { desc: 'send a visitor to the dogs', hidden: true, run() {
        if (window.Pets && window.Pets.spawnCritter) { window.Pets.spawnCritter(); line('<span class="t-ok">✓</span> something is coming in from the right…'); }
        else line('<span class="t-dim">the dogs are asleep.</span>');
      } },
      season: { desc: 'current season edition', run() {
        const S = window.Seasons;
        const th = S && S.themes && S.themes[S.current];
        line(th ? 'edition: <span class="t-acc">' + esc(th.label) + '</span>' : '<span class="t-dim">seasons are off</span>');
      } },
      hire: { desc: 'the important one', run() {
        line('<span class="t-dim">[sudo] checking candidate…</span>');
        line('<span class="t-ok">✓ access granted.</span> <a href="mailto:teohziheng2002@gmail.com?subject=Let\'s%20Work%20Together">say hello →</a>');
      } },
      clear: { desc: 'clear the screen', run() { out.innerHTML = ''; } },
    };
    const ALIASES = { ls: 'skills', soft: 'soft-skills', 'sudo hire': 'hire', 'sudo hire-me': 'hire', 'hire-me': 'hire', '?': 'help', cls: 'clear' };

    const history = [];
    let hIndex = -1;
    let queue = Promise.resolve();

    function exec(raw, typed) {
      queue = queue.then(async () => {
        const cmd = raw.trim().toLowerCase().replace(/\s+/g, ' ');
        const d = line('<span class="t-p">' + PROMPT + '</span> <span class="t-c"></span>', 'cmd');
        const c = d.querySelector('.t-c');
        if (typed && !reduceMotion) {
          for (const ch of raw) { c.textContent += ch; await wait(45); }
          await wait(160);
        } else {
          c.textContent = raw;
        }
        if (!cmd) return;
        const key = ALIASES[cmd] || cmd;
        const def = COMMANDS[key];
        if (def) { await def.run(); }
        else line('<span class="t-err">command not found:</span> ' + esc(raw.trim()) + ' <span class="t-dim">— try</span> <span class="t-acc">help</span>');
        sfx('tap');
      });
      return queue;
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = input.value;
      input.value = '';
      if (v.trim()) { history.unshift(v); hIndex = -1; }
      exec(v, false);
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp' && history.length) {
        e.preventDefault(); hIndex = Math.min(history.length - 1, hIndex + 1); input.value = history[hIndex];
      } else if (e.key === 'ArrowDown') {
        e.preventDefault(); hIndex = Math.max(-1, hIndex - 1); input.value = hIndex >= 0 ? history[hIndex] : '';
      } else if (e.key === 'Tab') {
        const v = input.value.trim().toLowerCase();
        if (!v) return;
        const hit = Object.keys(COMMANDS).find((k) => k.startsWith(v));
        if (hit) { e.preventDefault(); input.value = hit; }
      }
    });
    term.querySelectorAll('.term-chips button').forEach((b) => {
      b.addEventListener('click', () => exec(b.dataset.cmd === 'soft' ? 'soft-skills' : b.dataset.cmd, true));
    });
    // 点击屏幕空白处聚焦输入框（仅精确指针设备，避免手机弹出键盘）
    screen.addEventListener('click', (e) => {
      if (e.target.closest('a') || window.getSelection().toString()) return;
      if (window.matchMedia('(pointer: fine)').matches) input.focus({ preventScroll: true });
    });

    onceVisible(term, () => {
      const d = new Date();
      line('<span class="t-dim">last login: ' + d.toDateString() + ' · type </span><span class="t-acc">help</span><span class="t-dim"> for commands</span>');
      exec('skills', true);
    }, { threshold: 0.35 });
  }

  /* =========================================================
     五、文件柜
  ========================================================= */
  function initCabinet() {
    const cab = document.getElementById('cabinet');
    if (!cab) return;
    const projects = window.PROJECTS || [];
    const STATUS = { live: ['LIVE', 'live'], 'in-progress': ['IN PROGRESS', 'soon'], 'coming-soon': ['COMING SOON', 'soon'] };
    const drawers = Array.from(cab.querySelectorAll('.drawer'));

    function setOpen(dr, open) {
      dr.classList.toggle('is-open', open);
      dr.querySelector('.drawer-front').setAttribute('aria-expanded', String(open));
      const body = dr.querySelector('.drawer-body');
      if ('inert' in body) body.inert = !open;
    }

    drawers.forEach((dr) => {
      const cat = dr.dataset.cat;
      const list = projects.filter((p) => p.category === cat);
      const box = dr.querySelector('.folders');
      list.forEach((p) => {
        const st = STATUS[p.status] || STATUS.live;
        const a = document.createElement('a');
        a.className = 'folder';
        a.href = 'archive.html?category=' + encodeURIComponent(cat);
        a.innerHTML =
          '<span class="folder-tab ' + st[1] + '">' + st[0] + '</span>' +
          '<b>' + esc(p.title.replace(/-/g, ' ')) + '</b>' +
          '<span class="folder-tags">' + (p.tags || []).slice(0, 3).map((t) => '<span>' + esc(t) + '</span>').join('') + '</span>';
        box.appendChild(a);
      });
      const n = list.length;
      dr.querySelector('.drawer-count').textContent = n + (n === 1 ? ' FILE' : ' FILES');
      setOpen(dr, false);
      dr.querySelector('.drawer-front').addEventListener('click', () => {
        const open = !dr.classList.contains('is-open');
        drawers.forEach((o) => { if (o !== dr) setOpen(o, false); });
        setOpen(dr, open);
        sfx(open ? 'whoosh' : 'tap');
      });
    });

    onceVisible(cab, () => {
      if (!drawers.some((d) => d.classList.contains('is-open'))) setTimeout(() => { setOpen(drawers[0], true); sfx('whoosh'); }, 300);
    }, { threshold: 0.45 });
  }

  /* =========================================================
     六、软木板
  ========================================================= */
  function initCorkboard() {
    const board = document.getElementById('corkboard');
    if (!board) return;
    board.querySelectorAll('.pol-photo[data-photo-base]').forEach((f) => {
      loadByBase(f.querySelector('img'), f.dataset.photoBase, () => f.classList.add('has-photo'));
    });

    const pols = Array.from(board.querySelectorAll('.polaroid'));
    let z = 0;
    const flip = (p) => { p.classList.toggle('is-flipped'); sfx('flip'); };

    pols.forEach((p) => {
      p._off = { x: 0, y: 0 };
      let drag = null;
      let moved = false;

      p.addEventListener('pointerdown', (e) => {
        moved = false;
        drag = null;
        if (e.button !== 0 || e.pointerType !== 'mouse' || window.innerWidth <= 760) return;
        const r = p.getBoundingClientRect();
        const b = board.getBoundingClientRect();
        const o = p._off;
        drag = {
          id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: o.x, oy: o.y,
          minX: o.x + (b.left + 18 - r.left), maxX: o.x + (b.right - 18 - r.right),
          minY: o.y + (b.top + 56 - r.top), maxY: o.y + (b.bottom - 18 - r.bottom),
        };
      });
      p.addEventListener('pointermove', (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
        if (!moved) {
          if (Math.hypot(dx, dy) < 6) return;
          moved = true;
          try { p.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
          p.classList.add('is-dragging');
          p.style.zIndex = String(30 + (++z));
          sfx('pop');
        }
        const x = Math.max(drag.minX, Math.min(drag.maxX, drag.ox + dx));
        const y = Math.max(drag.minY, Math.min(drag.maxY, drag.oy + dy));
        p._off = { x, y };
        p.style.translate = x + 'px ' + y + 'px';
      });
      const end = () => {
        if (moved) { p.classList.remove('is-dragging'); p.style.zIndex = String(10 + z); sfx('tap'); }
        drag = null;
      };
      p.addEventListener('pointerup', end);
      p.addEventListener('pointercancel', end);
      p.addEventListener('click', (e) => {
        if (moved) { moved = false; e.preventDefault(); return; }
        flip(p);
      });
      p.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(p); }
      });
    });

    const tidy = document.getElementById('corkTidy');
    if (tidy) tidy.addEventListener('click', () => {
      pols.forEach((p) => {
        p.style.transition = 'translate 0.6s cubic-bezier(0.16,1,0.3,1), transform 0.4s';
        p._off = { x: 0, y: 0 };
        p.style.translate = '';
        p.style.zIndex = '';
        p.classList.remove('is-flipped');
        setTimeout(() => { p.style.transition = ''; }, 650);
      });
      sfx('whoosh');
    });
  }

  /* =========================================================
     七、生活片段
  ========================================================= */
  function initMoments() {
    const strip = document.getElementById('momentsStrip');
    if (!strip) return;
    const list = window.MOMENTS || [];
    const box = document.getElementById('momentBox');
    const tilts = [-3, 2, -1.5, 3, -2.5, 1.5];
    const placeholder = (m) =>
      '<span class="moment-ph"><b>✦</b>' + (m.photo ? esc(m.photo.split('/').pop()) + '<br>photo coming soon' : 'saved for later') + '</span>';

    // 照片扩展名不必写对：先试 moments.js 里写的路径，再依次试其它常见图片格式（含大写，Vercel 区分大小写）
    const PHOTO_EXTS = ['jpg', 'jpeg', 'png', 'webp', 'avif', 'gif', 'JPG', 'JPEG', 'PNG', 'WEBP', 'AVIF', 'GIF'];
    const photoCache = new Map(); // photo 路径 → 找到的 src（null = 找不到）
    const photoWaiting = new Map(); // photo 路径 → 等待结果的回调

    function findPhoto(photo, cb) {
      if (photoCache.has(photo)) { cb(photoCache.get(photo)); return; }
      if (photoWaiting.has(photo)) { photoWaiting.get(photo).push(cb); return; }
      photoWaiting.set(photo, [cb]);

      const m = photo.match(/^(.*?)(?:\.([a-z0-9]+))?$/i);
      const base = m[1];
      const candidates = [];
      if (m[2]) candidates.push(photo);
      PHOTO_EXTS.forEach((e) => { const p = base + '.' + e; if (!candidates.includes(p)) candidates.push(p); });

      let i = 0;
      const done = (src) => {
        photoCache.set(photo, src);
        photoWaiting.get(photo).forEach((f) => f(src));
        photoWaiting.delete(photo);
      };
      const next = () => {
        if (i >= candidates.length) { done(null); return; }
        const src = candidates[i++];
        const probe = new Image();
        probe.onload = () => done(src);
        probe.onerror = next;
        probe.src = src;
      };
      next();
    }

    function fillPhoto(container, m) {
      container.innerHTML = placeholder(m);
      if (!m.photo) return;
      const token = {};
      container._photoToken = token;
      findPhoto(m.photo, (src) => {
        if (!src || container._photoToken !== token) return;
        const img = new Image();
        img.alt = m.title || '';
        img.decoding = 'async';
        img.src = src;
        container.innerHTML = '';
        container.appendChild(img);
      });
    }

    list.forEach((m, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'moment';
      b.style.setProperty('--tilt', tilts[i % tilts.length] + 'deg');
      b.innerHTML = '<span class="moment-photo"></span>' +
        '<span class="moment-title">' + esc(m.title) + '</span>' +
        '<span class="moment-meta">' + esc([m.date, m.place].filter(Boolean).join(' · ')) + '</span>';
      fillPhoto(b.querySelector('.moment-photo'), m);
      b.addEventListener('click', () => openBox(m));
      strip.appendChild(b);
    });

    function openBox(m) {
      if (!box || typeof box.showModal !== 'function') return;
      fillPhoto(box.querySelector('.mb-photo'), m);
      box.querySelector('.mb-meta').textContent = [m.date, m.place].filter(Boolean).join(' · ');
      box.querySelector('h3').textContent = m.title || '';
      box.querySelector('.mb-note').textContent = m.note || '';
      box.showModal();
      sfx('paper');
    }
    if (box) {
      box.querySelector('.mb-close').addEventListener('click', () => box.close());
      box.addEventListener('click', (e) => { if (e.target === box) box.close(); });
    }

    document.querySelectorAll('[data-mdir]').forEach((btn) => {
      btn.addEventListener('click', () => {
        strip.scrollBy({ left: +btn.dataset.mdir * Math.max(240, strip.clientWidth * 0.7), behavior: reduceMotion ? 'auto' : 'smooth' });
      });
    });
  }

  /* =========================================================
     八、数据墙
  ========================================================= */
  function initStatsWall() {
    const wall = document.getElementById('statsWall');
    if (!wall) return;
    const tiles = Array.from(wall.querySelectorAll('.sw-tile'));
    const fmt = (el, v) => {
      const dec = +(el.dataset.decimals || 0);
      return (el.dataset.prefix || '') + v.toFixed(dec) + (el.dataset.suffix || '');
    };
    const nums = tiles.map((t) => t.querySelector('.sw-num'));
    if ('IntersectionObserver' in window && !reduceMotion) nums.forEach((n) => { n.textContent = fmt(n, +(n.dataset.from || 0)); });

    function count(el) {
      const from = +(el.dataset.from || 0), to = +el.dataset.to;
      if (reduceMotion) { el.textContent = fmt(el, to); return; }
      const t0 = performance.now();
      const step = (now) => {
        const p = Math.min(1, (now - t0) / 1300);
        const e = 1 - Math.pow(1 - p, 3);
        el.textContent = fmt(el, from + (to - from) * e);
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
    const stamp = (t, loud) => {
      t.classList.remove('is-stamped'); void t.offsetWidth; t.classList.add('is-stamped');
      if (loud) sfx('thump');
    };

    onceVisible(wall, () => {
      nums.forEach(count);
      tiles.forEach((t, i) => setTimeout(() => stamp(t, i % 3 === 0), reduceMotion ? 0 : 1200 + i * 170));
    }, { threshold: 0.25 });
    tiles.forEach((t) => t.addEventListener('click', () => stamp(t, true)));
  }

  function init() {
    initPassport();
    initBoardingPasses();
    initReportCard();
    initTerminal();
    initCabinet();
    initCorkboard();
    initMoments();
    initStatsWall();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
