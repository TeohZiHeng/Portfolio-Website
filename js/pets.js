/* =========================================================
   吉祥物：Kiki & Mei Mei（根据真实照片绘制的原创 SVG）
   - Kiki：橘色狐狸犬，警觉，见到陌生人就叫
   - Mei Mei：奶白色，怕陌生人，先躲在 Kiki 身后；熟了之后一直跟着你、讨摸、讨吃的
   - 遇到鸟 / 蛇 / 四脚蛇（biawak）时，Mei Mei 反而更勇敢，会把它们赶走
   - 配饰随季节 / 节日变化（圣诞帽、围巾、花、墨镜、枫叶、红领巾）
========================================================= */
(function () {
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const sfx = (n) => window.SFX && SFX.play(n);
  const store = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const load = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const rand = (a, b) => a + Math.random() * (b - a);

  /* —— 头部配饰（两只狗通用坐标） —— */
  const HEAD_ACC = `
    <g class="acc acc-santa">
      <path d="M47 23 C50 8 64 1 79 8 C75 11 73 16 75 22 Z" fill="#C8322B"/>
      <path d="M55 12 C60 8 66 7 71 8" stroke="#E25A4E" stroke-width="2" fill="none" stroke-linecap="round"/>
      <rect x="45" y="19.5" width="33" height="6.5" rx="3.2" fill="#FBF7F0"/>
      <circle cx="80" cy="8.5" r="3.8" fill="#FBF7F0"/>
    </g>
    <g class="acc acc-flower">
      ${[0, 72, 144, 216, 288].map(a => `<ellipse cx="50" cy="19" rx="2.6" ry="4" fill="#F4A9BB" transform="rotate(${a} 50 23)"/>`).join('')}
      <circle cx="50" cy="23" r="2" fill="#F6D27A"/>
    </g>
    <g class="acc acc-leaf" transform="translate(52 6) rotate(-18) scale(.62)">
      <path fill="#C4622D" d="M12 2l1.6 3.6 2.4-1.2-.6 4 3.2-1.4-1 2.6 3.4.8-2.8 2.4 1 1.4-4.6-.2.4 3.2-3-1.6V22h-1v-4.4l-3 1.6.4-3.2-4.6.2 1-1.4L2 12.4l3.4-.8-1-2.6 3.2 1.4-.6-4 2.4 1.2z"/>
    </g>
    <g class="acc acc-shades">
      <rect x="55.5" y="27.5" width="9.5" height="6.5" rx="3" fill="#1d1a18"/>
      <rect x="66.5" y="26.5" width="9.5" height="6.5" rx="3" fill="#1d1a18"/>
      <path d="M65 30 h1.5 M55.5 30 l-7 -2" stroke="#1d1a18" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M57.5 29 l3 -1" stroke="#ffffff66" stroke-width="1.2" stroke-linecap="round"/>
    </g>`;
  /* —— 颈部配饰 —— */
  const NECK_ACC = `
    <g class="acc acc-scarf">
      <path d="M46 52 Q61 65 75 52 L76.5 59 Q61 72 45 58.5 Z" fill="var(--scarf, #3B6EA5)"/>
      <path d="M52 61 L49.5 79 L57 79.5 L58.5 63 Z" fill="var(--scarf, #3B6EA5)"/>
      <path d="M49.5 75.5 L57 76" stroke="#FBF7F0" stroke-width="1.4" stroke-dasharray="1.6 1.6"/>
      <path d="M48 57 Q61 67 74 56" stroke="#FBF7F0" stroke-width="1.2" stroke-dasharray="1.6 1.8" fill="none"/>
    </g>
    <g class="acc acc-bandana">
      <path d="M47 53 Q61 63 74 53 L64 74 Z" fill="#C8322B"/>
      <path d="M50 56 Q61 64 71 56" stroke="#F6D27A" stroke-width="1" fill="none" stroke-dasharray="1.5 1.5"/>
      <circle cx="62.5" cy="64" r="2.4" fill="#F6D27A"/>
    </g>`;

  const KIKI_SVG = `
  <svg class="dog" viewBox="0 0 100 100" aria-hidden="true">
    <g class="tail">
      <path d="M37 77 C20 77 9 63 13 46 C16 33 30 29 36 37 C40 43 35 50 30 52 C30 60 36 67 41 71 Z" fill="var(--fur)"/>
      <path d="M17 46 C19 37 28 34 33 38 C29 40 25 44 24 51 Z" fill="var(--cream)" opacity=".85"/>
    </g>
    <g class="body">
      <path d="M29 97 C25 79 31 60 48 55 C62 51 77 60 78 78 L78 97 Z" fill="var(--fur)"/>
      <ellipse cx="38" cy="85" rx="13.5" ry="11.5" fill="var(--fur-dark)"/>
      <path d="M32 97 C32 91 36 87 43 87 L49 97 Z" fill="var(--cream)"/>
      <path d="M55 57 C67 58 76 69 74 87 C66 83 59 72 54 62 Z" fill="var(--cream)"/>
      <g class="leg leg-a"><rect x="57.5" y="76" width="9" height="21" rx="4.5" fill="var(--fur)"/><ellipse cx="62" cy="96" rx="5.4" ry="2.7" fill="var(--cream)"/></g>
      <g class="leg leg-b"><rect x="67" y="76" width="9" height="21" rx="4.5" fill="var(--fur-dark)"/><ellipse cx="71.5" cy="96" rx="5.4" ry="2.7" fill="var(--cream)"/></g>
    </g>
    <path d="M48 53.5 Q61 62.5 73 54" stroke="#2C3E5C" stroke-width="4.2" fill="none" stroke-linecap="round"/>
    <circle cx="62" cy="62" r="3.4" fill="#C9CED6" stroke="#8D949E" stroke-width=".8"/>
    ${NECK_ACC}
    <g class="head">
      <g class="ear ear-back"><path d="M45 31 L46.5 9 L58 22 Z" fill="var(--fur-dark)"/></g>
      <g class="ear ear-front"><path d="M61 21.5 L71 4 L76.5 24.5 Z" fill="var(--fur)"/><path d="M64 20.5 L70.2 10 L73.4 22.5 Z" fill="#9B4D20"/></g>
      <path d="M41 35 C41 23 52 16 63 17 C74 18 80 26 80 35 C80 45 72 51 61 51 C50 51 41 46 41 35 Z" fill="var(--fur)"/>
      <path d="M41.5 32 C36 39 38 49 47 54 L50 47 C45 45 43 39 41.5 32 Z" fill="var(--fur)"/>
      <path d="M44 44 l-3 3 M46 47 l-2.5 3.5" stroke="var(--fur-dark)" stroke-width="1" stroke-linecap="round"/>
      <path d="M65.5 35 C74 31.5 86 33 89 39 C90 46 81 49.5 72 48.5 C66 47.5 63 41 65.5 35 Z" fill="var(--cream)"/>
      <ellipse cx="88.2" cy="38.6" rx="3.4" ry="2.8" fill="#1d1a18"/>
      <ellipse cx="87.4" cy="37.6" rx="1" ry=".6" fill="#ffffff55"/>
      <g class="mouth">
        <path class="mouth-closed" d="M75 46.5 Q80 49 86 45" stroke="#3a2a22" stroke-width="1.3" fill="none" stroke-linecap="round"/>
        <g class="mouth-open"><path d="M74 45.5 Q80 52.5 87 44.5 Q81 47 74 45.5 Z" fill="#3a2020"/><path d="M77 47.5 Q78 55 82 54 Q85 53 84 47.5 Z" fill="#E06C7F"/></g>
      </g>
      <g class="eyes"><ellipse cx="60" cy="31.5" rx="2.4" ry="2.8" fill="#1d1a18"/><ellipse cx="71.2" cy="30.5" rx="2.4" ry="2.8" fill="#1d1a18"/><circle cx="60.9" cy="30.5" r=".85" fill="#fff"/><circle cx="72.1" cy="29.5" r=".85" fill="#fff"/></g>
      <ellipse cx="58.8" cy="26.6" rx="2.1" ry="1.2" fill="var(--cream)" opacity=".9"/>
      <ellipse cx="70.6" cy="25.6" rx="2.1" ry="1.2" fill="var(--cream)" opacity=".9"/>
      ${HEAD_ACC}
    </g>
  </svg>`;

  const MEIMEI_SVG = `
  <svg class="dog" viewBox="0 0 100 100" aria-hidden="true">
    <g class="tail">
      <path d="M36 77 C22 75 13 61 18 46 C21 38 27 37 28 44 C29 54 34 62 41 68 Z" fill="var(--fur)"/>
      <path d="M20 47 C22 41 26 41 26.5 45 C25 49 23 52 22 55 Z" fill="#FFFDF8"/>
    </g>
    <g class="body">
      <path d="M29 97 C24 80 31 61 48 57 C62 53 76 62 77 80 L77 97 Z" fill="var(--fur)"/>
      <ellipse cx="38.5" cy="86" rx="13.5" ry="11" fill="var(--fur-dark)"/>
      <path d="M32 97 C32 91.5 36 88 43 88 L48.5 97 Z" fill="#FFFDF8"/>
      <path d="M55 58 C67 59 75 69 73 88 C66 84 59 73 54 63 Z" fill="#FFFDF8"/>
      <path d="M57 64 l-2 3 M61 67 l-2 3.4 M66 70 l-1.5 3" stroke="var(--fur-dark)" stroke-width="1" stroke-linecap="round"/>
      <g class="leg leg-a"><rect x="57.5" y="77" width="9" height="20" rx="4.5" fill="var(--fur)"/><ellipse cx="62" cy="96" rx="5.4" ry="2.7" fill="#FFFDF8"/></g>
      <g class="leg leg-b"><rect x="67" y="77" width="9" height="20" rx="4.5" fill="var(--fur-dark)"/><ellipse cx="71.5" cy="96" rx="5.4" ry="2.7" fill="#FFFDF8"/></g>
    </g>
    <path d="M48 55 Q61 64 73 55.5" stroke="#E58BA3" stroke-width="3.6" fill="none" stroke-linecap="round"/>
    <path d="M60.5 61.5 l1.5 4.5 l1.5 -4.5 Z" fill="#2a2626"/><circle cx="62" cy="66.5" r="2.4" fill="#2a2626"/>
    ${NECK_ACC}
    <g class="head">
      <g class="ear ear-back">
        <path d="M45 32 C41 21 45 13 53 15 C58 17 56 25 51 32 Z" fill="var(--fur-dark)"/>
        <path d="M45.4 21 C45.6 15.5 49.5 13.5 53 15 C52.6 18.4 49 20.6 45.4 21 Z" fill="var(--ear-tip)"/>
      </g>
      <path d="M42 37 C42 25 52 19 62 19 C73 19 80 27 80 37 C80 47 72 53 61 53 C50 53 42 48 42 37 Z" fill="var(--fur)"/>
      <path d="M42.5 34 C37.5 41 39.5 50 48 55 L50.5 48 C46 46 44 40 42.5 34 Z" fill="var(--fur)"/>
      <path d="M67 38 C73 35 83 36 85.5 41 C86.5 47 79.5 50.5 72 49.5 C67 48.5 64.5 43 67 38 Z" fill="#FFFDF8"/>
      <ellipse cx="84.6" cy="40.5" rx="3.3" ry="2.7" fill="var(--nose)"/>
      <ellipse cx="83.8" cy="39.6" rx="1" ry=".6" fill="#ffffff66"/>
      <g class="mouth">
        <path class="mouth-closed" d="M73.5 48.5 Q78.5 51 83.5 47.5" stroke="#5a3a32" stroke-width="1.2" fill="none" stroke-linecap="round"/>
        <g class="mouth-open"><path d="M72.5 47.5 Q78.5 54 84.5 47 Q78.5 49.5 72.5 47.5 Z" fill="#4a2a2a"/><path d="M74.5 49 Q75.5 58.5 80 57.5 Q83.5 56.5 81.8 49 Z" fill="var(--tongue)"/><path d="M78 50.5 v4.5" stroke="#c9536b" stroke-width=".8"/></g>
      </g>
      <g class="eyes"><ellipse cx="61" cy="33.5" rx="2.6" ry="3" fill="#3f2616"/><ellipse cx="71.8" cy="32.6" rx="2.6" ry="3" fill="#3f2616"/><circle cx="61.9" cy="32.4" r=".95" fill="#fff"/><circle cx="72.7" cy="31.5" r=".95" fill="#fff"/></g>
      <ellipse cx="57" cy="42" rx="3.2" ry="1.8" fill="#F2A3B3" opacity=".45"/>
      <g class="ear ear-front">
        <path d="M64.5 23 C65 13.5 72.5 11 78 15 C81 18.5 76 25 71.5 29.5 Z" fill="var(--fur-dark)"/>
        <path d="M70 13.8 C73.6 11.4 77.6 12.6 78.6 15.6 C76.6 18.2 73 17.6 70 13.8 Z" fill="var(--ear-tip)"/>
      </g>
      ${HEAD_ACC}
    </g>
  </svg>`;

  const CRITTERS = {
    biawak: { name: 'a biawak', w: 92, svg: `
      <svg viewBox="0 0 100 34" aria-hidden="true">
        <g class="c-legs"><path class="c-leg-a" d="M27 24 l-5 7 M53 24 l-5 7" stroke="#3E3D30" stroke-width="3.2" stroke-linecap="round"/><path class="c-leg-b" d="M32 24 l5 7 M58 24 l5 7" stroke="#3E3D30" stroke-width="3.2" stroke-linecap="round"/></g>
        <path d="M3 19 C7 13.5 15 13.5 21 15.5 L40 15 C52 14 61 17 71 19.5 L98 21 C82 23.5 67 24.5 55 24.5 L40 25.5 C30 26.5 22 25.5 16 23.5 C10 23.5 4.5 23 3 19 Z" fill="#4B4A3A"/>
        ${[[26, 18], [34, 17.5], [42, 18], [50, 19], [58, 20], [66, 21], [30, 22], [46, 22.5]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.4" fill="#D8C873" opacity=".85"/>`).join('')}
        <circle cx="9" cy="17" r="1.2" fill="#E8D16A"/><circle cx="9" cy="17" r=".5" fill="#111"/>
        <path class="c-tongue" d="M3 19.5 l-4 0 l-2 -1.5 M-1 19.5 l-2 1.5" stroke="#C84A5A" stroke-width=".9" fill="none"/>
      </svg>` },
    snake: { name: 'a snake', w: 74, svg: `
      <svg viewBox="0 0 80 30" aria-hidden="true">
        <g class="c-wiggle">
          <path d="M8 18 C16 8 24 28 32 18 S48 8 56 18 S70 26 78 20" stroke="#5C7F3A" stroke-width="6.5" fill="none" stroke-linecap="round"/>
          <path d="M8 18 C16 8 24 28 32 18 S48 8 56 18 S70 26 78 20" stroke="#8FB35A" stroke-width="2" fill="none" stroke-dasharray="2 4" stroke-linecap="round"/>
          <ellipse cx="6" cy="18" rx="6" ry="4.6" fill="#5C7F3A"/>
          <circle cx="4.5" cy="16.5" r="1" fill="#111"/>
          <path class="c-tongue" d="M0 18.5 l-4 0 l-2 -1.5 M-4 18.5 l-2 1.5" stroke="#C84A5A" stroke-width=".9" fill="none"/>
        </g>
      </svg>` },
    bird: { name: 'a bird', w: 38, svg: `
      <svg viewBox="0 0 40 34" aria-hidden="true">
        <path d="M20 31 v-5 M24 31 v-5" stroke="#C99A3E" stroke-width="1.5"/>
        <ellipse cx="22" cy="19" rx="11" ry="8" fill="#5E4A3A"/>
        <path d="M30 17 C36 15 39 18 39 21 L31 21 Z" fill="#3E3028"/>
        <circle cx="12" cy="13" r="6.5" fill="#3E3028"/>
        <path d="M6 13 L1 14.5 L6 15.5 Z" fill="#F2C14E"/>
        <circle cx="10.5" cy="11.8" r="1.6" fill="#F2C14E"/><circle cx="10.5" cy="11.8" r=".6" fill="#111"/>
        <path class="c-wing" d="M18 16 C24 10 31 13 30 19 C26 19 21 19 18 16 Z" fill="#8A6E52"/>
        <path d="M20 22 C24 25 28 24 30 21" stroke="#fff" stroke-opacity=".5" stroke-width="1.2" fill="none"/>
      </svg>` },
  };

  /* —— 搭建 DOM —— */
  const dock = document.createElement('div');
  dock.className = 'pet-dock';
  dock.innerHTML = `
    <div class="pet-prop" aria-hidden="true"></div>
    <div class="pet meimei is-hiding" id="meimei" role="button" tabindex="0" aria-label="Mei Mei, the shy one. Click to give her a pet.">
      <div class="pet-bubble" role="status"></div>
      <div class="pet-flip">${MEIMEI_SVG}</div>
      <div class="pet-bowl" aria-hidden="true"><span class="bone">🦴</span></div>
    </div>
    <div class="pet kiki" id="kiki" role="button" tabindex="0" aria-label="Kiki, the guard dog. Click to say hi.">
      <div class="pet-bubble" role="status"></div>
      <div class="pet-flip">${KIKI_SVG}</div>
    </div>
    <div class="critter" aria-hidden="true"></div>
    <button class="pet-sleep" type="button" aria-label="Hide Kiki and Mei Mei" title="Hide the dogs">
      <svg class="i-hide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>
      <svg class="i-show" viewBox="0 0 24 24" fill="currentColor"><ellipse cx="12" cy="16" rx="4.5" ry="3.6"/><circle cx="6.5" cy="10.5" r="2"/><circle cx="10" cy="7" r="2"/><circle cx="14" cy="7" r="2"/><circle cx="17.5" cy="10.5" r="2"/></svg>
    </button>`;
  document.body.appendChild(dock);

  const kiki = dock.querySelector('#kiki');
  const mei = dock.querySelector('#meimei');
  const critterEl = dock.querySelector('.critter');
  const propEl = dock.querySelector('.pet-prop');
  const sleepBtn = dock.querySelector('.pet-sleep');

  /* —— 对话气泡 —— */
  function say(pet, text, ms = 2600) {
    const b = pet.querySelector('.pet-bubble');
    b.textContent = text;
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
    clearTimeout(b._t);
    b._t = setTimeout(() => b.classList.remove('show'), ms);
  }
  function flash(pet, cls, ms) { pet.classList.add(cls); clearTimeout(pet['_' + cls]); pet['_' + cls] = setTimeout(() => pet.classList.remove(cls), ms); }
  function hearts(pet, n = 3) {
    for (let i = 0; i < n; i++) {
      const h = document.createElement('span');
      h.className = 'pet-heart'; h.textContent = '♥';
      h.style.left = (40 + rand(-22, 22)) + 'px';
      h.style.animationDelay = (i * 0.12) + 's';
      pet.appendChild(h);
      setTimeout(() => h.remove(), 1600);
    }
  }

  /* —— 眨眼 —— */
  function blinkLoop(pet) {
    setTimeout(() => { flash(pet, 'blink', 160); blinkLoop(pet); }, rand(2500, 6000));
  }
  blinkLoop(kiki); blinkLoop(mei);

  /* —— 季节配饰 & 道具 —— */
  const PROPS = {
    cny: '<svg viewBox="0 0 40 24"><circle cx="13" cy="15" r="8" fill="#F28C28"/><circle cx="27" cy="15.5" r="7.5" fill="#F59A2E"/><path d="M13 7 c1-3 4-4 6-3 c-2 1-4 2-6 3z M27 8 c1-3 4-4 6-3 c-2 1-4 2-6 3z" fill="#4E8A3E"/><circle cx="11" cy="12.5" r="1.6" fill="#fff" opacity=".35"/></svg>',
    christmas: '<svg viewBox="0 0 30 28"><rect x="3" y="10" width="24" height="17" rx="1.5" fill="#B3302C"/><rect x="1.5" y="6.5" width="27" height="6" rx="1.5" fill="#C8443A"/><rect x="13" y="6.5" width="4" height="20.5" fill="#F6D27A"/><path d="M15 6.5 C10 0 6 4 10 6.5 M15 6.5 C20 0 24 4 20 6.5" stroke="#F6D27A" stroke-width="2" fill="none"/></svg>',
  };
  function applyAccessories() {
    const S = window.Seasons;
    const id = S && S.fx ? S.current : 'none';
    dock.dataset.edition = id;
    let prop = PROPS[id] || '';
    if (!prop && S && ['raya', 'deepavali', 'midautumn'].includes(id)) {
      const th = S.themes[id];
      prop = `<span style="color:${th.tint};display:block">${S.icons[th.icon]}</span>`;
    }
    propEl.innerHTML = prop;
    propEl.classList.toggle('show', !!prop);
  }
  document.addEventListener('seasonchange', applyAccessories);
  applyAccessories();

  /* =========================================================
     状态 & 行为
  ========================================================= */
  const met = load('tzh-pets-met') === '1';
  let kikiFriendly = met;
  let meiState = 'hiding';          // hiding | follow | chase | return | eating
  let meiX = 66, meiTarget = 104, meiFacing = 1;
  let asking = false, lastPet = 0, lastAsk = performance.now();
  let pointerX = null;
  let critter = null;
  let asleep = load('tzh-pets-asleep') === '1';
  const HOME = () => (window.innerWidth < 600 ? 74 : 104);

  function setAsleep(v) {
    asleep = v;
    dock.classList.toggle('is-asleep', v);
    sleepBtn.setAttribute('aria-label', v ? 'Wake up Kiki and Mei Mei' : 'Hide Kiki and Mei Mei');
    sleepBtn.title = v ? 'Wake the dogs' : 'Hide the dogs';
    store('tzh-pets-asleep', v ? '1' : '0');
  }
  setAsleep(asleep);
  sleepBtn.addEventListener('click', () => {
    setAsleep(!asleep);
    if (!asleep) { sfx('yip'); setTimeout(() => say(kiki, pick(['*yawn* ...woof.', 'Back on duty!'])), 400); }
  });

  // —— 开场：Kiki 对陌生人叫，Mei Mei 躲起来 ——
  function greet() {
    if (asleep) return;
    if (met) {
      flash(kiki, 'wag', 2500);
      say(kiki, pick(['Oh, it\'s you again! *wag*', 'Welcome back, friend.', 'You came back! Woof!']), 2800);
      setTimeout(() => emerge(true), 900);
    } else {
      flash(kiki, 'barking', 1300);
      sfx('bark');
      say(kiki, 'WOOF! WOOF!', 1500);
      mei.classList.add('scared');
      setTimeout(() => say(mei, '...', 2200), 700);
      setTimeout(() => { if (!kikiFriendly) say(kiki, 'Stranger detected. Click me if you come in peace.', 3800); }, 1900);
      // 一段时间没理他，或往下滚动了，他也会放行
      const giveUp = setTimeout(() => befriend('Fine. You can stay.'), 14000);
      window.addEventListener('scroll', function onS() {
        if (window.scrollY > window.innerHeight * 0.9) { window.removeEventListener('scroll', onS); clearTimeout(giveUp); befriend('...ok, you seem nice.'); }
      }, { passive: true });
      kiki._giveUp = giveUp;
    }
  }
  function befriend(line) {
    if (kikiFriendly) return;
    kikiFriendly = true;
    clearTimeout(kiki._giveUp);
    store('tzh-pets-met', '1');
    flash(kiki, 'wag', 2500);
    say(kiki, line, 2600);
    setTimeout(() => emerge(false), 1600);
  }
  function emerge(quick) {
    if (meiState !== 'hiding') return;
    mei.classList.remove('scared');
    say(mei, quick ? pick(['you\'re back!! ♥', 'hi hi hi!']) : '...h-hi?', 2200);
    setTimeout(() => {
      mei.classList.remove('is-hiding');
      meiState = 'follow';
      meiTarget = HOME();
      flash(mei, 'wag', 2000);
      sfx('yip');
      scheduleCritter(true);
    }, quick ? 500 : 1400);
  }

  // —— 点击 Kiki ——
  const KIKI_LINES = [
    'Woof! (that means "hire him")', 'Kiki. Head of security.', 'On guard duty. Very serious.',
    'I bark at strangers. You\'re not one anymore.', '*sniff sniff* ...you smell like a recruiter.', 'Mei Mei is braver than me with lizards. Don\'t tell anyone.',
  ];
  function onKiki() {
    if (asleep) return;
    if (!kikiFriendly) { sfx('yip'); befriend('*sniff* ...ok, you\'re cool.'); return; }
    flash(kiki, 'wag', 1800); flash(kiki, 'barking', 500);
    sfx(Math.random() < 0.5 ? 'bark' : 'yip');
    say(kiki, pick(KIKI_LINES), 3000);
  }

  // —— 点击 Mei Mei：摸摸 / 喂食 ——
  const MEI_LINES = ['♥ more pets pls', 'I\'ll follow you everywhere!', 'you\'re my favourite stranger now', 'pat pat ♥', 'ehehe ♥', 'don\'t stop!!'];
  function onMei() {
    if (asleep) return;
    if (meiState === 'hiding') { say(mei, 'eep!', 1200); flash(mei, 'scared', 800); return; }
    if (asking) { feed(); return; }
    lastPet = performance.now();
    flash(mei, 'wag', 2200); flash(mei, 'happy', 1600);
    hearts(mei, 3);
    sfx('pop');
    say(mei, pick(MEI_LINES), 2200);
  }
  function feed() {
    asking = false;
    meiState = 'eating';
    mei.classList.add('eating');
    sfx('nom');
    say(mei, 'nom nom nom', 1600);
    setTimeout(() => {
      mei.classList.remove('eating');
      hearts(mei, 4);
      say(mei, 'yum!! thank you ♥', 2200);
      flash(mei, 'wag', 2000);
      meiState = 'follow';
      lastAsk = performance.now();
    }, 1700);
  }

  [[kiki, onKiki], [mei, onMei]].forEach(([el, fn]) => {
    el.addEventListener('click', fn);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } });
  });
  mei.addEventListener('mouseenter', () => {
    if (meiState === 'follow' && !asking && performance.now() - lastPet > 15000) say(mei, 'pet me?', 1600);
    mei.classList.add('hovered');
  });
  mei.addEventListener('mouseleave', () => mei.classList.remove('hovered'));
  kiki.addEventListener('mouseenter', () => { if (!kikiFriendly) flash(kiki, 'growl', 900); });

  window.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') pointerX = e.clientX; }, { passive: true });

  /* —— 小动物来访：Mei Mei 负责赶走 —— */
  let critterTimer = 0;
  function scheduleCritter(first) {
    clearTimeout(critterTimer);
    if (reduceMotion) return;
    critterTimer = setTimeout(spawnCritter, first ? rand(30000, 45000) : rand(70000, 120000));
  }
  function spawnCritter() {
    if (asleep || document.hidden || meiState !== 'follow' || critter) { scheduleCritter(false); return; }
    const type = pick(Object.keys(CRITTERS));
    const c = CRITTERS[type];
    critterEl.innerHTML = c.svg;
    critterEl.className = 'critter show c-' + type;
    critterEl.style.width = c.w + 'px';
    const W = window.innerWidth;
    critter = { type, x: W + 10, stopX: Math.min(W - c.w - 70, meiX + 190), phase: 'enter', w: c.w };
    say(kiki, '!!', 900);
    flash(kiki, 'barking', 400);
    setTimeout(() => { kiki.classList.add('nervous'); say(kiki, `uh... ${c.name}. Mei Mei, your turn.`, 2600); }, 900);
    setTimeout(() => {
      if (!critter) return;
      meiState = 'chase';
      say(mei, pick(['I got this!', 'not on my watch!', 'GRRR! go away!']), 1800);
      sfx('yip'); setTimeout(() => sfx('yip'), 260);
    }, 2400);
  }
  function critterFlee() {
    critter.phase = 'flee';
    critterEl.classList.add('fleeing');
    sfx('whoosh');
  }
  function endCritter() {
    critterEl.className = 'critter';
    critterEl.innerHTML = '';
    critter = null;
    kiki.classList.remove('nervous');
    meiState = 'return';
    say(mei, pick(['and stay out!', 'hmph. done ✨', 'easy.']), 1800);
    setTimeout(() => say(kiki, pick(['...good job, Mei Mei.', 'I was totally about to do that.']), 2400), 1300);
    scheduleCritter(false);
  }

  /* —— 主循环：Mei Mei 跟随 / 追赶，Kiki 头部看向光标 —— */
  let lastT = performance.now();
  function tick(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    const W = window.innerWidth;
    const minX = HOME(), maxX = W - (W < 600 ? 120 : 150);

    if (meiState === 'follow') {
      if (coarse || pointerX == null) {
        // 手机：随着滚动进度沿底部走动
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const prog = max > 0 ? window.scrollY / max : 0;
        meiTarget = minX + prog * (maxX - minX);
      } else if (!mei.classList.contains('hovered')) {
        meiTarget = Math.max(minX, Math.min(maxX, pointerX - 44));
      }
      // 偶尔讨吃的
      if (!asking && now - lastAsk > 38000 && now - lastPet > 6000 && !critter) {
        asking = true; lastAsk = now;
        mei.classList.add('asking');
        say(mei, 'food? 🦴 (click me)', 6000);
        setTimeout(() => { if (asking) { asking = false; mei.classList.remove('asking'); say(mei, '*sad puppy eyes*', 1800); } }, 6200);
      }
    } else if (meiState === 'chase' && critter) {
      meiTarget = Math.min(maxX + 40, critter.x - 30);
    } else if (meiState === 'return') {
      meiTarget = minX + 40;
      if (Math.abs(meiX - meiTarget) < 8) meiState = 'follow';
    }
    if (!asking) mei.classList.remove('asking');

    // 移动 Mei Mei
    let moving = false;
    if (meiState !== 'hiding' && meiState !== 'eating') {
      const d = meiTarget - meiX;
      const speed = meiState === 'chase' ? 330 : 150;
      const dead = meiState === 'follow' ? 26 : 4;
      if (Math.abs(d) > dead) {
        meiX += Math.sign(d) * Math.min(Math.abs(d), speed * dt);
        meiFacing = d > 0 ? 1 : -1;
        moving = true;
      }
    }
    if (reduceMotion && meiState !== 'hiding') { meiX = meiTarget; moving = false; }
    mei.style.setProperty('--x', meiX.toFixed(1) + 'px');
    mei.classList.toggle('walking', moving);
    mei.classList.toggle('running', moving && meiState === 'chase');
    mei.classList.toggle('face-left', meiFacing < 0);

    // 小动物
    if (critter) {
      if (critter.phase === 'enter') {
        critter.x -= 55 * dt;
        if (critter.x <= critter.stopX) { critter.x = critter.stopX; critter.phase = 'wait'; }
      }
      if ((critter.phase === 'enter' || critter.phase === 'wait') && meiState === 'chase' && critter.x - (meiX + 84) < 46) critterFlee();
      if (critter.phase === 'flee') {
        critter.x += 300 * dt;
        if (critter.x > W + 40) endCritter();
      }
      if (critter) critterEl.style.setProperty('--x', critter.x.toFixed(1) + 'px');
    }

    // Kiki 的头跟随光标方向轻微转动
    if (pointerX != null && !coarse) {
      const k = kiki.getBoundingClientRect();
      const rot = Math.max(-9, Math.min(9, (pointerX - (k.left + k.width * 0.65)) / 60));
      kiki.style.setProperty('--look', rot.toFixed(2) + 'deg');
    }
    requestAnimationFrame(tick);
  }

  mei.style.setProperty('--x', meiX + 'px');
  requestAnimationFrame(tick);
  setTimeout(greet, 1400);
  window.Pets = { spawnCritter: () => { clearTimeout(critterTimer); spawnCritter(); } };
})();
