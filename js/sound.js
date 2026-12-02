/* =========================================================
   音效 SFX —— 全部用 Web Audio 实时合成，无需音频文件
   默认关闭；访客在季节面板中打开后会记住偏好
   用法：SFX.play('thump' | 'flip' | 'paper' | 'tap' | 'bark' | 'yip' | 'pop' | 'nom' | 'whoosh' | 'chime')
========================================================= */
(function () {
  const KEY = 'tzh-sound';
  let ctx = null;
  let enabled = false;
  try { enabled = localStorage.getItem(KEY) === 'on'; } catch (e) {}

  function ac() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function noiseBuffer(c, dur) {
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function env(c, node, t, peak, attack, decay) {
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    node.connect(g);
    g.connect(c.destination);
    return g;
  }

  function noise(c, t, { dur = 0.2, type = 'bandpass', freq = 1000, q = 1, peak = 0.3, attack = 0.005, sweepTo = null }) {
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c, dur + 0.05);
    const f = c.createBiquadFilter();
    f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    src.connect(f);
    env(c, f, t, peak, attack, dur);
    src.start(t); src.stop(t + dur + 0.05);
  }

  function tone(c, t, { f0 = 440, f1 = null, dur = 0.15, type = 'sine', peak = 0.2, attack = 0.005 }) {
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(c, o, t, peak, attack, dur);
    o.start(t); o.stop(t + attack + dur + 0.05);
  }

  const sounds = {
    tap(c, t)    { tone(c, t, { f0: 1800, f1: 1200, dur: 0.04, type: 'triangle', peak: 0.08 }); },
    pop(c, t)    { tone(c, t, { f0: 520, f1: 980, dur: 0.09, type: 'sine', peak: 0.16 }); },
    flip(c, t)   { noise(c, t, { dur: 0.16, type: 'bandpass', freq: 2400, sweepTo: 900, q: 0.8, peak: 0.18 }); },
    paper(c, t)  { noise(c, t, { dur: 0.28, type: 'highpass', freq: 1800, q: 0.5, peak: 0.08, attack: 0.03 }); },
    whoosh(c, t) { noise(c, t, { dur: 0.35, type: 'bandpass', freq: 400, sweepTo: 2200, q: 1.2, peak: 0.12, attack: 0.08 }); },
    thump(c, t)  {
      tone(c, t, { f0: 160, f1: 55, dur: 0.22, type: 'sine', peak: 0.45 });
      noise(c, t, { dur: 0.08, type: 'lowpass', freq: 900, peak: 0.25 });
    },
    nom(c, t)    { [0, 0.13, 0.26].forEach(d => noise(c, t + d, { dur: 0.06, type: 'bandpass', freq: 700, q: 2, peak: 0.22 })); },
    chime(c, t)  { [880, 1318.5, 1760].forEach((f, i) => tone(c, t + i * 0.07, { f0: f, dur: 0.5, type: 'sine', peak: 0.07 })); },
    // 狗叫：音高快速下滑的锯齿波 + 噪声，带一点共振
    bark(c, t)   {
      [0, 0.2].forEach(d => {
        const o = c.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(520, t + d);
        o.frequency.exponentialRampToValueAtTime(260, t + d + 0.12);
        const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 3;
        o.connect(f); env(c, f, t + d, 0.22, 0.008, 0.13);
        o.start(t + d); o.stop(t + d + 0.2);
        noise(c, t + d, { dur: 0.1, type: 'bandpass', freq: 1500, q: 1, peak: 0.08 });
      });
    },
    yip(c, t)    {
      const o = c.createOscillator(); o.type = 'triangle';
      o.frequency.setValueAtTime(900, t);
      o.frequency.exponentialRampToValueAtTime(1400, t + 0.06);
      o.frequency.exponentialRampToValueAtTime(700, t + 0.16);
      env(c, o, t, 0.12, 0.01, 0.16);
      o.start(t); o.stop(t + 0.25);
    },
  };

  window.SFX = {
    get enabled() { return enabled; },
    setEnabled(on) {
      enabled = !!on;
      try { localStorage.setItem(KEY, enabled ? 'on' : 'off'); } catch (e) {}
      if (enabled) this.play('chime');
      document.dispatchEvent(new CustomEvent('sfxchange', { detail: { enabled } }));
    },
    play(name) {
      if (!enabled || !sounds[name]) return;
      const c = ac();
      if (!c) return;
      try { sounds[name](c, c.currentTime + 0.01); } catch (e) {}
    },
  };
})();
