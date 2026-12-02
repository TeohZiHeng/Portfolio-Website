/* =========================================================
   季节 & 节日系统 SEASONS
   - 默认按日期自动选择：节日（新年 / 开斋节 / 中秋 / 屠妖节 / 圣诞）优先，否则按北半球四季
   - 访客可在导航栏的季节面板手动切换，或关闭特效；偏好保存在 localStorage
   - 切换时在 <html> 上设置 data-edition / data-season，并派发 'seasonchange' 事件
   - 飘落粒子用一个全屏 <canvas> 绘制（预渲染贴图，性能友好）
========================================================= */
(function () {
  /* —— 节日日期（农历 / 伊斯兰历每年不同，以下为马来西亚的预计日期，可按需修改） —— */
  const FESTIVAL_DATES = {
    cny:       ['2026-02-17', '2027-02-06', '2028-01-26', '2029-02-13', '2030-02-03', '2031-01-23'],
    raya:      ['2026-03-21', '2027-03-10', '2028-02-27', '2029-02-15', '2030-02-05', '2031-01-25'],
    midautumn: ['2026-09-25', '2027-09-15', '2028-10-03', '2029-09-22', '2030-09-12', '2031-10-01'],
    deepavali: ['2026-11-08', '2027-10-28', '2028-10-17', '2029-11-05', '2030-10-26', '2031-11-14'],
  };
  // 每个节日在当天前后显示的天数 [之前, 之后]
  const FESTIVAL_WINDOW = { cny: [10, 15], raya: [7, 14], midautumn: [10, 3], deepavali: [7, 4] };

  const ICONS = {
    snow:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17"/><path d="m9 4 3 2 3-2M9 20l3-2 3 2M4 10.5l3.5-.5-1.5-3.2M20 13.5l-3.5.5 1.5 3.2M4 13.5l3.5.5-1.5 3.2M20 10.5l-3.5-.5 1.5-3.2"/></svg>',
    sakura:  '<svg viewBox="0 0 24 24"><g fill="currentColor">' + [0, 72, 144, 216, 288].map(a => `<path transform="rotate(${a} 12 12)" d="M12 12c-2.2-2-2.6-5.2-1.2-7.6l1.2 1.1 1.2-1.1c1.4 2.4 1 5.6-1.2 7.6z"/>`).join('') + '</g><circle cx="12" cy="12" r="1.6" fill="#F6D27A"/></svg>',
    leaf:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19c0-8 5-14 15-15 0 10-6 15-14 15"/><path d="M5 19 14 10"/></svg>',
    maple:   '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2l1.6 3.6 2.4-1.2-.6 4 3.2-1.4-1 2.6 3.4.8-2.8 2.4 1 1.4-4.6-.2.4 3.2-3-1.6V22h-1v-4.4l-3 1.6.4-3.2-4.6.2 1-1.4L2 12.4l3.4-.8-1-2.6 3.2 1.4-.6-4 2.4 1.2z"/></svg>',
    sun:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    lantern: '<svg viewBox="0 0 24 24"><path d="M12 1.5v2.5" stroke="currentColor" stroke-width="1.5"/><rect x="9" y="4" width="6" height="2" rx=".6" fill="#E0A82E"/><ellipse cx="12" cy="12" rx="7" ry="6.2" fill="currentColor"/><path d="M12 5.8v12.4M8.6 6.8c-1.6 3.4-1.6 7 0 10.4M15.4 6.8c1.6 3.4 1.6 7 0 10.4" stroke="#00000033" stroke-width="1" fill="none"/><rect x="9" y="18" width="6" height="2" rx=".6" fill="#E0A82E"/><path d="M12 20v3" stroke="#E0A82E" stroke-width="1.5"/></svg>',
    ketupat: '<svg viewBox="0 0 24 24"><path d="M12 2.5l8.5 9.5-8.5 9.5L3.5 12z" fill="currentColor"/><path d="M7.8 7.2l8.5 9.5M12 2.5 7.8 7.2M16.2 7.2 7.8 16.8M12 21.5l4.2-4.7M5.6 9.6l8.5 9.5M9.9 4.9l8.5 9.5M18.4 9.6l-8.5 9.5M14.1 4.9l-8.5 9.5" stroke="#00000030" stroke-width="1"/><path d="M12 2.5V0M12 0c-2 .5-3 1.5-3 3" stroke="currentColor" stroke-width="1.3" fill="none"/></svg>',
    diya:    '<svg viewBox="0 0 24 24"><path d="M12 3c2 2.6 2.4 4.6 0 7-2.4-2.4-2-4.4 0-7z" fill="#F6B73C"/><path d="M12 5.5c.9 1.3 1 2.4 0 3.5-1-1.1-.9-2.2 0-3.5z" fill="#FFF2C2"/><path d="M3 13h18c-.8 4-4.2 6.5-9 6.5S3.8 17 3 13z" fill="currentColor"/><path d="M6 14.6h12" stroke="#00000030" stroke-width="1"/></svg>',
    moon:    '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5" fill="currentColor"/><circle cx="9" cy="10" r="1.4" fill="#00000022"/><circle cx="14.5" cy="14.5" r="2" fill="#00000018"/><circle cx="15" cy="8.5" r="1" fill="#00000018"/></svg>',
    tree:    '<svg viewBox="0 0 24 24"><path d="M12 2 6 10h3l-4 6h4l-3 4h12l-3-4h4l-4-6h3z" fill="currentColor"/><rect x="10.8" y="20" width="2.4" height="2.5" fill="#8A5A3C"/><circle cx="10" cy="12" r="1" fill="#F6D27A"/><circle cx="14" cy="16" r="1" fill="#E0533C"/><circle cx="13" cy="8.5" r=".9" fill="#E0533C"/></svg>',
    off:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><path d="m6.5 6.5 11 11"/></svg>',
  };

  const THEMES = {
    spring:    { label: 'Spring', icon: 'sakura', tint: '#E58FA5', particles: ['sakura'],
                 strap: ['#E9A9B8', '#4A2530'], strapText: 'SAKURA SEASON ✦ TEOH ZI HENG ✦ DATA ANALYST ✦ ' },
    summer:    { label: 'Summer', icon: 'sun', tint: '#5E9E5A', particles: ['leaf'],
                 strap: ['#5E9E5A', '#F3EFE4'], strapText: 'SUMMER ✦ TEOH ZI HENG ✦ DATA ANALYST ✦ ' },
    autumn:    { label: 'Autumn', icon: 'maple', tint: '#C4622D', particles: ['maple'],
                 strap: ['#C4622D', '#FBEBD3'], strapText: 'AUTUMN ✦ TEOH ZI HENG ✦ DATA ANALYST ✦ ' },
    winter:    { label: 'Winter', icon: 'snow', tint: '#7FA6C6', particles: ['snow'],
                 strap: ['#8FB3CF', '#1C2B3A'], strapText: 'WINTER ✦ TEOH ZI HENG ✦ DATA ANALYST ✦ ' },
    cny:       { label: 'Chinese New Year', short: 'CNY', icon: 'lantern', tint: '#C8322B', festival: true, particles: ['plum', 'gold'],
                 strap: ['#C8322B', '#F6D27A'], strapText: '新年快乐 ✦ GONG XI FA CAI ✦ HUAT AH ✦ ',
                 banner: { title: 'The Lunar New Year edition', text: 'Lanterns up, plum blossoms falling. 新年快乐 · Gong Xi Fa Cai!' } },
    raya:      { label: 'Hari Raya', short: 'Raya', icon: 'ketupat', tint: '#2E7D4F', festival: true, particles: ['gold'],
                 strap: ['#2E7D4F', '#F6D27A'], strapText: 'SELAMAT HARI RAYA ✦ MAAF ZAHIR & BATIN ✦ ',
                 banner: { title: 'The Hari Raya edition', text: 'Selamat Hari Raya Aidilfitri. Maaf zahir & batin.' } },
    midautumn: { label: 'Mid-Autumn', icon: 'moon', tint: '#E0A82E', festival: true, particles: ['lantern'],
                 strap: ['#2F3B6B', '#F6D27A'], strapText: '中秋节快乐 ✦ HAPPY MID-AUTUMN ✦ ',
                 banner: { title: 'The Mid-Autumn edition', text: 'Mooncakes on the desk, lanterns in the sky. 中秋节快乐!' } },
    deepavali: { label: 'Deepavali', icon: 'diya', tint: '#E07A1F', festival: true, particles: ['marigold', 'ember'],
                 strap: ['#B8325A', '#F6D27A'], strapText: 'HAPPY DEEPAVALI ✦ FESTIVAL OF LIGHTS ✦ ',
                 banner: { title: 'The Deepavali edition', text: 'Happy Deepavali! May the festival of lights shine on you.' } },
    christmas: { label: 'Christmas', icon: 'tree', tint: '#2F6B45', festival: true, particles: ['snow', 'star'],
                 strap: ['#B3302C', '#F7F3EA'], strapText: 'MERRY CHRISTMAS ✦ TEOH ZI HENG ✦ HO HO HIRE ME ✦ ',
                 banner: { title: 'The Christmas edition', text: 'Snow on the house until the 31st. Merry Christmas & happy holidays!' } },
  };
  const SEASON_IDS = ['spring', 'summer', 'autumn', 'winter'];
  const FESTIVAL_IDS = ['cny', 'raya', 'midautumn', 'deepavali', 'christmas'];

  const PREF_KEY = 'tzh-season';           // 'auto' | theme id
  const FX_KEY = 'tzh-season-fx';          // 'on' | 'off'
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  function calendarSeason(d) {
    const m = d.getMonth();                  // 0 = Jan
    if (m === 11 || m <= 1) return 'winter';
    if (m <= 4) return 'spring';
    if (m <= 7) return 'summer';
    return 'autumn';
  }
  function activeFestival(d) {
    const day = 864e5;
    const today = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    if (d.getMonth() === 11) return 'christmas';          // 整个十二月
    for (const id of ['cny', 'raya', 'midautumn', 'deepavali']) {
      const [before, after] = FESTIVAL_WINDOW[id];
      for (const s of FESTIVAL_DATES[id]) {
        const [y, mo, da] = s.split('-').map(Number);
        const t = new Date(y, mo - 1, da).getTime();
        if (today >= t - before * day && today <= t + after * day) return id;
      }
    }
    return null;
  }
  function autoId(d = new Date()) { return activeFestival(d) || calendarSeason(d); }

  /* =========================================================
     粒子画布
  ========================================================= */
  const canvas = document.createElement('canvas');
  canvas.className = 'season-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, DPR = 1;
  let parts = [];
  let sprites = {};
  let running = false, rafId = 0, lastT = 0, time = 0;
  let mouse = { x: -999, y: -999, vx: 0, vy: 0 };
  let lastScroll = window.scrollY;

  function isDark() { return document.documentElement.getAttribute('data-theme') === 'dark'; }

  // —— 预渲染贴图 ——
  function sprite(size, draw) {
    const c = document.createElement('canvas');
    c.width = c.height = Math.ceil(size * 2);
    const g = c.getContext('2d');
    g.translate(c.width / 2, c.height / 2);
    draw(g, size);
    return c;
  }
  function pathFromIcon(d, size) {
    const p = new Path2D(d);
    return (g) => { g.save(); g.scale(size / 24, size / 24); g.translate(-12, -12); g.fill(p); g.restore(); };
  }
  const MAPLE_D = 'M12 2l1.6 3.6 2.4-1.2-.6 4 3.2-1.4-1 2.6 3.4.8-2.8 2.4 1 1.4-4.6-.2.4 3.2-3-1.6V22h-1v-4.4l-3 1.6.4-3.2-4.6.2 1-1.4L2 12.4l3.4-.8-1-2.6 3.2 1.4-.6-4 2.4 1.2z';

  function buildSprites() {
    const dark = isDark();
    sprites = {
      snow: [0.7, 1, 1.3].map(k => sprite(7 * k, (g, s) => {
        const r = s * 0.55;
        if (!dark) { g.shadowColor = 'rgba(70,90,120,0.55)'; g.shadowBlur = s * 0.5; }
        const grd = g.createRadialGradient(0, 0, 0, 0, 0, r);
        grd.addColorStop(0, 'rgba(255,255,255,1)');
        grd.addColorStop(0.6, 'rgba(255,255,255,0.95)');
        grd.addColorStop(1, dark ? 'rgba(255,255,255,0)' : 'rgba(225,235,248,0.9)');
        g.fillStyle = grd; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
      })),
      sakura: ['#F4B6C4', '#F7C9D4', '#EEA0B4'].map(col => sprite(10, (g, s) => {
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(0, s * 0.9);
        g.bezierCurveTo(-s * 0.9, s * 0.2, -s * 0.6, -s * 0.8, -s * 0.12, -s * 0.9);
        g.lineTo(0, -s * 0.62);
        g.lineTo(s * 0.12, -s * 0.9);
        g.bezierCurveTo(s * 0.6, -s * 0.8, s * 0.9, s * 0.2, 0, s * 0.9);
        g.fill();
        g.strokeStyle = 'rgba(200,90,120,0.35)'; g.lineWidth = 0.8;
        g.beginPath(); g.moveTo(0, s * 0.8); g.lineTo(0, -s * 0.3); g.stroke();
      })),
      leaf: ['#5E9E5A', '#7DB46B', '#4C8A4E', '#9CC46E'].map(col => sprite(11, (g, s) => {
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(0, -s); g.quadraticCurveTo(s * 0.75, -s * 0.1, 0, s); g.quadraticCurveTo(-s * 0.75, -s * 0.1, 0, -s);
        g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(0, -s * 0.85); g.lineTo(0, s * 0.95); g.stroke();
      })),
      maple: ['#C4622D', '#D9822B', '#B23A26', '#E0A040'].map(col => sprite(13, (g, s) => {
        g.fillStyle = col; pathFromIcon(MAPLE_D, s * 2)(g);
      })),
      plum: ['#D6455A', '#E36B7A', '#F09AA6'].map(col => sprite(9, (g, s) => {
        g.fillStyle = col;
        for (let i = 0; i < 5; i++) {
          g.save(); g.rotate(i * Math.PI * 2 / 5);
          g.beginPath(); g.ellipse(0, -s * 0.48, s * 0.34, s * 0.46, 0, 0, Math.PI * 2); g.fill();
          g.restore();
        }
        g.fillStyle = '#F6D27A'; g.beginPath(); g.arc(0, 0, s * 0.22, 0, Math.PI * 2); g.fill();
      })),
      gold: [5, 7].map(sz => sprite(sz, (g, s) => {
        g.shadowColor = 'rgba(246,200,90,0.9)'; g.shadowBlur = s;
        g.fillStyle = '#F6CF6A';
        g.beginPath();
        for (let i = 0; i < 8; i++) {
          const r = i % 2 ? s * 0.28 : s;
          const a = i * Math.PI / 4;
          g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        g.closePath(); g.fill();
      })),
      star: [6].map(sz => sprite(sz, (g, s) => {
        g.shadowColor = 'rgba(255,220,120,0.9)'; g.shadowBlur = s;
        g.fillStyle = '#FFE08A';
        g.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 ? s * 0.42 : s;
          const a = i * Math.PI / 5 - Math.PI / 2;
          g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        g.closePath(); g.fill();
      })),
      lantern: ['#E2543B', '#F08A3A', '#E8B04A'].map(col => sprite(16, (g, s) => {
        const glow = g.createRadialGradient(0, 0, s * 0.2, 0, 0, s);
        glow.addColorStop(0, 'rgba(255,190,90,0.55)'); glow.addColorStop(1, 'rgba(255,170,60,0)');
        g.fillStyle = glow; g.beginPath(); g.arc(0, 0, s, 0, Math.PI * 2); g.fill();
        g.fillStyle = col; g.beginPath(); g.ellipse(0, 0, s * 0.42, s * 0.36, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,240,200,0.55)'; g.beginPath(); g.ellipse(0, 0, s * 0.2, s * 0.22, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#C9902E'; g.fillRect(-s * 0.16, -s * 0.44, s * 0.32, s * 0.1); g.fillRect(-s * 0.16, s * 0.34, s * 0.32, s * 0.1);
      })),
      marigold: ['#F4A019', '#F7C534', '#E8791E'].map(col => sprite(8, (g, s) => {
        g.fillStyle = col;
        g.beginPath(); g.ellipse(0, 0, s * 0.5, s * 0.85, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.ellipse(-s * 0.12, -s * 0.2, s * 0.15, s * 0.4, 0, 0, Math.PI * 2); g.fill();
      })),
      ember: [4].map(sz => sprite(sz, (g, s) => {
        const grd = g.createRadialGradient(0, 0, 0, 0, 0, s);
        grd.addColorStop(0, 'rgba(255,236,170,1)'); grd.addColorStop(0.4, 'rgba(255,170,60,0.9)'); grd.addColorStop(1, 'rgba(255,120,30,0)');
        g.fillStyle = grd; g.beginPath(); g.arc(0, 0, s, 0, Math.PI * 2); g.fill();
      })),
    };
  }

  // 每种粒子的运动参数
  const KINDS = {
    snow:     { dir: 1,  speed: [28, 60],  sway: [10, 30], spin: 0,    tumble: false, weight: 1 },
    sakura:   { dir: 1,  speed: [30, 55],  sway: [25, 55], spin: 1.2,  tumble: true,  weight: 1 },
    leaf:     { dir: 1,  speed: [35, 65],  sway: [30, 60], spin: 1.4,  tumble: true,  weight: 1 },
    maple:    { dir: 1,  speed: [38, 70],  sway: [30, 70], spin: 1.6,  tumble: true,  weight: 1 },
    plum:     { dir: 1,  speed: [30, 55],  sway: [20, 45], spin: 1.0,  tumble: true,  weight: 1 },
    gold:     { dir: 1,  speed: [18, 34],  sway: [10, 25], spin: 0.6,  tumble: false, weight: 0.55, twinkle: true },
    star:     { dir: 1,  speed: [20, 32],  sway: [8, 18],  spin: 0.3,  tumble: false, weight: 0.12, twinkle: true },
    lantern:  { dir: -1, speed: [14, 26],  sway: [12, 26], spin: 0,    tumble: false, weight: 0.45 },
    marigold: { dir: 1,  speed: [30, 55],  sway: [20, 45], spin: 1.3,  tumble: true,  weight: 1 },
    ember:    { dir: -1, speed: [22, 45],  sway: [8, 20],  spin: 0,    tumble: false, weight: 0.8, twinkle: true },
  };

  const rand = (a, b) => a + Math.random() * (b - a);
  function spawn(kind, initial) {
    const k = KINDS[kind];
    const depth = rand(0.45, 1);
    const list = sprites[kind];
    return {
      kind, depth,
      img: list[Math.floor(Math.random() * list.length)],
      x: rand(-20, W + 20),
      y: initial ? rand(-H * 0.1, H) : (k.dir > 0 ? rand(-60, -20) : H + rand(20, 60)),
      vx: 0, vy: 0,
      speed: rand(k.speed[0], k.speed[1]) * (0.6 + depth * 0.5),
      sway: rand(k.sway[0], k.sway[1]),
      swayF: rand(0.4, 1.1), phase: rand(0, Math.PI * 2),
      rot: rand(0, Math.PI * 2), spin: rand(-k.spin, k.spin),
      tumbleF: rand(1.2, 2.8),
      scale: (kind === 'lantern' ? rand(0.7, 1.15) : rand(0.6, 1.05)) * (0.7 + depth * 0.45),
      alpha: 0.55 + depth * 0.45,
    };
  }

  function targetCount(kinds) {
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    let n = Math.round(Math.min(80, Math.max(18, (W * H) / 21000)));
    if (coarse) n = Math.round(n * 0.6);
    return n;
  }

  function populate(kinds) {
    parts = [];
    const n = targetCount(kinds);
    let total = kinds.reduce((s, k) => s + KINDS[k].weight, 0);
    kinds.forEach(k => {
      let count = Math.round(n * KINDS[k].weight / total);
      if (k === 'lantern') count = Math.min(count, 14);
      for (let i = 0; i < count; i++) parts.push(spawn(k, true));
    });
  }

  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  }

  function frame(t) {
    const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016);
    lastT = t; time += dt;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const wind = Math.sin(time * 0.23) * 14 + Math.sin(time * 0.61) * 6;
    // 滚动视差：页面滚动时粒子也随之略微移动
    const sy = window.scrollY, dScroll = sy - lastScroll; lastScroll = sy;
    mouse.vx *= 0.9; mouse.vy *= 0.9;

    for (let i = 0; i < parts.length; i++) {
      const p = parts[i], k = KINDS[p.kind];
      // 鼠标拨动：靠近光标的粒子被推开
      const dx = p.x - mouse.x, dy = p.y - mouse.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < 120 * 120) {
        const d = Math.sqrt(d2) || 1, f = (1 - d / 120) * 260 * dt;
        p.vx += dx / d * f + mouse.vx * 0.02; p.vy += dy / d * f + mouse.vy * 0.02;
      }
      p.vx *= 0.96; p.vy *= 0.96;
      p.x += (Math.sin(time * p.swayF + p.phase) * p.sway * 0.9 + wind * p.depth) * dt + p.vx * dt * 10;
      p.y += k.dir * p.speed * dt + p.vy * dt * 10 - dScroll * (0.08 + p.depth * 0.22);
      p.rot += p.spin * dt;

      if ((k.dir > 0 && p.y > H + 40) || (k.dir < 0 && p.y < -40) || p.x < -60 || p.x > W + 60) {
        Object.assign(p, spawn(p.kind, false));
        if (p.x < -60 || p.x > W + 60) p.x = rand(0, W);
      }
      // 快速滚动时把粒子环绕回屏幕内，而不是一下子全部消失
      if (k.dir > 0 && p.y < -120) p.y += H + 120;
      if (k.dir < 0 && p.y > H + 120) p.y -= H + 120;

      let a = p.alpha;
      if (k.twinkle) a *= 0.55 + 0.45 * Math.sin(time * 3 * p.swayF + p.phase);
      ctx.globalAlpha = Math.max(0, Math.min(1, a));
      const sx = k.tumble ? Math.cos(time * p.tumbleF + p.phase) : 1;
      ctx.setTransform(DPR * p.scale * sx, 0, 0, DPR * p.scale, p.x * DPR, p.y * DPR);
      if (p.rot) ctx.rotate(p.rot);
      ctx.drawImage(p.img, -p.img.width / 2, -p.img.height / 2);
    }
    ctx.globalAlpha = 1;
    rafId = requestAnimationFrame(frame);
  }

  function startFx(kinds) {
    stopFx();
    resize(); buildSprites(); populate(kinds);
    running = true; lastT = performance.now();
    canvas.classList.add('on');
    rafId = requestAnimationFrame(frame);
  }
  function stopFx() {
    running = false; cancelAnimationFrame(rafId);
    canvas.classList.remove('on');
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  window.addEventListener('resize', () => { if (!running) return; const oldW = W; resize(); if (Math.abs(oldW - W) > 80) populate(THEMES[current].particles); });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    mouse.vx = e.clientX - mouse.x; mouse.vy = e.clientY - mouse.y;
    mouse.x = e.clientX; mouse.y = e.clientY;
  }, { passive: true });
  document.addEventListener('mouseleave', () => { mouse.x = mouse.y = -999; });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelAnimationFrame(rafId);
    else if (running) { lastT = performance.now(); rafId = requestAnimationFrame(frame); }
  });
  // 主题切换时重建贴图（浅色模式下雪花需要描边才看得见）
  new MutationObserver(() => { if (running) { buildSprites(); parts.forEach(p => { const l = sprites[p.kind]; p.img = l[Math.floor(Math.random() * l.length)]; }); } })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  /* =========================================================
     节日横幅
  ========================================================= */
  const banner = document.createElement('div');
  banner.className = 'season-banner';
  banner.setAttribute('role', 'region');
  banner.innerHTML = `
    <div class="sb-inner">
      <span class="sb-icon" aria-hidden="true"></span>
      <p class="sb-copy"><em class="sb-title"></em><span class="sb-text"></span></p>
      <button class="sb-close" type="button" aria-label="Hide this banner">Take it down <span aria-hidden="true">×</span></button>
    </div>
    <div class="sb-hangers" aria-hidden="true"></div>`;
  const nav = document.querySelector('nav');
  nav.insertAdjacentElement('afterend', banner);
  banner.querySelector('.sb-close').addEventListener('click', () => {
    store('tzh-banner-hidden', current + '-' + new Date().getFullYear());
    window.SFX && SFX.play('paper');
    renderBanner();
  });

  function hangersFor(id) {
    if (id === 'christmas') {                    // 一串彩灯
      let s = '<svg class="sb-lights" preserveAspectRatio="none" viewBox="0 0 1000 30"><path d="M0 4 Q 50 22 100 4 T 200 4 T 300 4 T 400 4 T 500 4 T 600 4 T 700 4 T 800 4 T 900 4 T 1000 4" fill="none" stroke="#3a4a3a" stroke-width="1.6"/></svg><div class="sb-bulbs">';
      const cols = ['#E0533C', '#F6D27A', '#5DBB7A', '#6FA8DC'];
      for (let i = 0; i < 20; i++) s += `<i style="left:${2.5 + i * 5}%;--c:${cols[i % 4]};--d:${(i % 5) * 0.35}s"></i>`;
      return s + '</div>';
    }
    const icon = { cny: 'lantern', raya: 'ketupat', midautumn: 'lantern', deepavali: 'diya' }[id];
    if (!icon) return '';
    const color = { cny: '#D33A2C', raya: '#3E8F5C', midautumn: '#F08A3A', deepavali: '#D9531E' }[id];
    const xs = [6, 18, 82, 94];
    return xs.map((x, i) => `<span class="sb-hang" style="left:${x}%;--len:${[22, 34, 30, 18][i]}px;--d:${i * 0.4}s;color:${color}">${ICONS[icon]}</span>`).join('');
  }

  function renderBanner() {
    const th = THEMES[current];
    const hidden = load('tzh-banner-hidden') === current + '-' + new Date().getFullYear();
    const show = !!(th && th.banner && !hidden && fxOn);
    banner.classList.toggle('show', show);
    document.body.classList.toggle('has-season-banner', show);
    if (!show) return;
    banner.dataset.edition = current;
    banner.setAttribute('aria-label', th.banner.title);
    banner.querySelector('.sb-icon').innerHTML = ICONS[th.icon];
    banner.querySelector('.sb-title').textContent = th.banner.title;
    banner.querySelector('.sb-text').textContent = th.banner.text;
    banner.querySelector('.sb-hangers').innerHTML = hangersFor(current);
  }

  /* =========================================================
     导航栏季节面板（季节 / 节日 / 特效开关 / 音效开关）
  ========================================================= */
  const navRight = document.querySelector('.nav-right');
  const btn = document.createElement('button');
  btn.className = 'season-toggle';
  btn.type = 'button';
  btn.setAttribute('aria-haspopup', 'true');
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-label', 'Season and sound settings');
  navRight.insertBefore(btn, document.getElementById('themeToggle'));

  const panel = document.createElement('div');
  panel.className = 'season-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Season and sound settings');
  const chip = (id) => `<button type="button" class="sp-chip" data-id="${id}" style="--tint:${THEMES[id].tint}"><span class="sp-ic">${ICONS[THEMES[id].icon]}</span><span>${THEMES[id].short || THEMES[id].label}</span></button>`;
  panel.innerHTML = `
    <p class="sp-label"><span class="slash">//</span> weather on this page</p>
    <button type="button" class="sp-auto" data-id="auto"><span class="sp-auto-dot"></span><span class="sp-auto-text"></span></button>
    <p class="sp-sub">Seasons</p>
    <div class="sp-grid">${SEASON_IDS.map(chip).join('')}</div>
    <p class="sp-sub">Festivals</p>
    <div class="sp-grid">${FESTIVAL_IDS.map(chip).join('')}</div>
    <div class="sp-switches">
      <button type="button" class="sp-switch" data-switch="fx"><span class="sp-knob"></span><span class="sp-sw-text">Falling effects</span></button>
      <button type="button" class="sp-switch" data-switch="sound"><span class="sp-knob"></span><span class="sp-sw-text">Sound effects</span></button>
    </div>`;
  nav.appendChild(panel);

  function setPanel(open) {
    panel.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', String(open));
    if (open) window.SFX && SFX.play('tap');
  }
  btn.addEventListener('click', (e) => { e.stopPropagation(); setPanel(!panel.classList.contains('open')); });
  document.addEventListener('click', (e) => { if (!panel.contains(e.target) && e.target !== btn) setPanel(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setPanel(false); });
  panel.addEventListener('click', (e) => {
    const c = e.target.closest('[data-id]');
    if (c) {
      pref = c.dataset.id; store(PREF_KEY, pref);
      if (!fxOn) { fxOn = true; store(FX_KEY, 'on'); }
      window.SFX && SFX.play('pop');
      apply();
      return;
    }
    const s = e.target.closest('[data-switch]');
    if (s && s.dataset.switch === 'fx') { fxOn = !fxOn; store(FX_KEY, fxOn ? 'on' : 'off'); apply(); }
    if (s && s.dataset.switch === 'sound' && window.SFX) { SFX.setEnabled(!SFX.enabled); syncPanel(); }
  });

  function syncPanel() {
    const auto = autoId();
    panel.querySelector('.sp-auto-text').innerHTML = `Auto · <b>${THEMES[auto].label}</b>${THEMES[auto].festival ? ' edition' : ''} today`;
    panel.querySelectorAll('[data-id]').forEach(b => b.classList.toggle('active', fxOn && b.dataset.id === pref));
    panel.querySelector('[data-switch="fx"]').classList.toggle('on', fxOn);
    panel.querySelector('[data-switch="sound"]').classList.toggle('on', !!(window.SFX && SFX.enabled));
    btn.innerHTML = fxOn ? ICONS[THEMES[current].icon] : ICONS.off;
    btn.style.setProperty('--tint', fxOn ? THEMES[current].tint : 'var(--text-mute)');
    btn.title = fxOn ? THEMES[current].label : 'Effects off';
  }

  /* =========================================================
     应用当前季节
  ========================================================= */
  let pref = load(PREF_KEY) || 'auto';
  if (pref !== 'auto' && !THEMES[pref]) pref = 'auto';
  let fxOn = load(FX_KEY) ? load(FX_KEY) === 'on' : !reduceMotion;
  let current = null;

  function apply() {
    const id = pref === 'auto' ? autoId() : pref;
    const changed = id !== current;
    current = id;
    const th = THEMES[id];
    const root = document.documentElement;
    root.setAttribute('data-edition', fxOn ? id : 'none');
    root.setAttribute('data-season', fxOn ? (th.festival ? (id === 'christmas' ? 'winter' : calendarSeason(new Date())) : id) : 'none');
    root.style.setProperty('--strap-color', fxOn ? th.strap[0] : '');
    root.style.setProperty('--strap-ink', fxOn ? th.strap[1] : '');
    if (fxOn) startFx(th.particles); else stopFx();
    renderBanner();
    syncPanel();
    document.dispatchEvent(new CustomEvent('seasonchange', { detail: { id, theme: th, fx: fxOn, changed } }));
  }

  window.Seasons = {
    get current() { return current; },
    get fx() { return fxOn; },
    themes: THEMES, icons: ICONS,
    set(id) { pref = id; store(PREF_KEY, id); apply(); },
  };

  apply();
})();
