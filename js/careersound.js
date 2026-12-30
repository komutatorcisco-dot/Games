// Звуки карьеры: трибуны, свисток, мяч, камеры, деньги. Всё считается на месте, без файлов.
// Трибуны живут сами: гудят, пока идёт матч, громче у ворот, тише на паузе; закрыли матч — замолкают.
const CSnd = (() => {
  const on = () => !!(typeof Store !== 'undefined' && Store.d && Store.d.sound), open = () => { const r = document.getElementById('career-app'); return !!(r && r.isConnected && r.offsetWidth); };
  let out = null, oc = null, nz = null, cw = null, last = {};
  function ctx() { const c = Sound.ctx = Sound.ctx || new (window.AudioContext || window.webkitAudioContext)(); if (c.state === 'suspended') c.resume().catch(() => {}); if (oc !== c) { oc = c; out = bus(c); nz = cw = null; } return c; }
  // общий выход: сжимаем, чтобы рёв и свисток вместе не хрипели
  function bus(c) { const k = c.createDynamicsCompressor(), g = c.createGain(); k.threshold.value = -16; k.ratio.value = 5; k.attack.value = 0.004; k.release.value = 0.2; g.gain.value = 0.8; k.connect(g).connect(c.destination); return k; }
  const noise = (c) => { if (nz && nz.sampleRate === c.sampleRate) return nz; const n = c.sampleRate * 2, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return nz = b; };
  // толпа: тридцать голосов, каждый тянет своё «а-а-а» чуть мимо ноты. Конец склеен с началом, поэтому петля не слышна
  function crowd(c) {
    if (cw && cw.sampleRate === c.sampleRate) return cw; const sr = c.sampleRate, n = Math.floor(sr * 3), x = Math.floor(sr * 0.4), a = new Float32Array(n + x);
    for (let v = 0; v < 30; v++) { let ph = Math.random(), f = (v % 3 ? 120 : 210) + Math.random() * 110; const w = 0.7 + Math.random() * 1.6, p0 = Math.random() * 6.3, am = 0.3 + Math.random(), p1 = Math.random() * 6.3; for (let i = 0; i < n + x; i++) { const t = i / sr; ph += f * (1 + 0.035 * Math.sin(w * 6.3 * t + p0)) / sr; ph -= ph | 0; a[i] += (ph * 2 - 1) * (0.55 + 0.45 * Math.sin(am * 6.3 * t + p1)) * 0.05; } }
    for (let i = 0; i < n + x; i++) a[i] += (Math.random() * 2 - 1) * 0.12; const b = c.createBuffer(1, n, sr), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = i < x ? a[i] * Math.sqrt(i / x) + a[n + i] * Math.sqrt(1 - i / x) : a[i]; return cw = b;
  }
  // ---------- кирпичики ----------
  const env = (g, t, A) => { g.gain.setValueAtTime(0.0001, t); A.forEach(([dt, v]) => g.gain.linearRampToValueAtTime(Math.max(0.0001, v), t + dt)); };
  function nse(c, o, t, dur, f, q, A, type = 'bandpass', f2 = 0) { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise(c); s.loop = true; b.type = type; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + dur); b.Q.value = q; env(g, t, A); s.connect(b).connect(g).connect(o); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05); }
  function tone(c, o, t, dur, f, A, type = 'sine', f2 = 0) { const s = c.createOscillator(), g = c.createGain(); s.type = type; s.frequency.setValueAtTime(f, t); if (f2) s.frequency.exponentialRampToValueAtTime(f2, t + dur); env(g, t, A); s.connect(g).connect(o); s.start(t); s.stop(t + dur + 0.05); }
  function voice(c, o, t, dur, rate, F, A) { const s = c.createBufferSource(), g = c.createGain(); s.buffer = crowd(c); s.loop = true; s.playbackRate.setValueAtTime(rate[0], t); s.playbackRate.linearRampToValueAtTime(rate[1], t + dur * 0.35); s.playbackRate.linearRampToValueAtTime(rate[2] || rate[0], t + dur); env(g, t, A); F.forEach(([f, q, v]) => { const b = c.createBiquadFilter(), h = c.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; h.gain.value = v; s.connect(b).connect(h).connect(g); }); g.connect(o); s.start(t, Math.random() * 2); s.stop(t + dur + 0.05); }
  const AH = [[780, 1.1, 1], [1250, 1.4, 0.8], [2700, 1.6, 0.35]], OO = [[380, 1.6, 1.2], [820, 2, 0.6]];
  // свисток с горошиной: две близкие ноты и быстрая дрожь
  function peep(c, o, t, dur, v = 1) { const g = c.createGain(), m = c.createGain(), l = c.createOscillator(), a = c.createGain(); env(g, t, [[0.012, 0.11 * v], [Math.max(0.03, dur - 0.05), 0.1 * v], [dur, 0]]); m.gain.value = 0.7; l.type = 'square'; l.frequency.value = 38; a.gain.value = 0.3; l.connect(a).connect(m.gain); [2790, 2985].forEach((f) => { const s = c.createOscillator(); s.type = 'triangle'; s.frequency.setValueAtTime(f * 0.94, t); s.frequency.linearRampToValueAtTime(f, t + 0.04); s.connect(m); s.start(t); s.stop(t + dur + 0.02); }); m.connect(g).connect(o); l.start(t); l.stop(t + dur + 0.02); nse(c, o, t, dur, 3000, 3, [[0.01, 0.05 * v], [dur, 0]]); }
  const clap = (c, o, t, v) => { for (let i = 0; i < 5; i++) nse(c, o, t + Math.random() * 0.035, 0.09, 900 + Math.random() * 900, 1.1, [[0.003, v * (0.4 + Math.random() * 0.6)], [0.09, 0]]); };
  const chord = (c, o, t, F, d, v) => F.forEach((f, i) => { tone(c, o, t + i * 0.012, d, f, [[0.02, v], [d * 0.5, v * 0.55], [d, 0]], 'triangle'); tone(c, o, t + i * 0.012, d, f * 2, [[0.015, v * 0.3], [d * 0.6, 0]]); });
  // ---------- звуки ----------
  const FX = {
    kick: (c, o, t, v) => { tone(c, o, t, 0.08, 330 + Math.random() * 70, [[0.003, 0.2 * v], [0.08, 0]], 'triangle', 130); nse(c, o, t, 0.035, 1300, 0.9, [[0.002, 0.16 * v], [0.035, 0]]); },
    shot: (c, o, t, v) => { tone(c, o, t, 0.15, 360, [[0.003, 0.42 * v], [0.15, 0]], 'triangle', 90); nse(c, o, t, 0.05, 1800, 0.8, [[0.002, 0.34 * v], [0.05, 0]]); },
    net: (c, o, t) => { nse(c, o, t, 0.34, 4200, 0.7, [[0.02, 0.09], [0.12, 0.05], [0.34, 0]], 'bandpass', 1500); },
    save: (c, o, t) => { tone(c, o, t, 0.11, 230, [[0.003, 0.3], [0.11, 0]], 'triangle', 80); nse(c, o, t, 0.06, 700, 0.8, [[0.002, 0.18], [0.06, 0]]); },
    post: (c, o, t) => [523, 1167, 1893, 2730].forEach((f, i) => tone(c, o, t, 0.8 - i * 0.13, f, [[0.002, 0.13 / (i + 1)], [0.12, 0.05 / (i + 1)], [0.8 - i * 0.13, 0]])),
    tackle: (c, o, t) => { nse(c, o, t, 0.16, 900, 0.7, [[0.02, 0.09], [0.16, 0]], 'bandpass', 380); tone(c, o, t + 0.05, 0.07, 120, [[0.003, 0.18], [0.07, 0]], 'sine', 60); },
    whistle: (c, o, t) => peep(c, o, t, 0.38), foul: (c, o, t) => { peep(c, o, t, 0.13); peep(c, o, t + 0.19, 0.3); }, end: (c, o, t) => { peep(c, o, t, 0.2); peep(c, o, t + 0.32, 0.2); peep(c, o, t + 0.64, 0.85); },
    roar: (c, o, t, v) => { voice(c, o, t, 4.6, [1, 1.32, 1.12], AH, [[0.12, 1.1 * v], [0.7, 1.6 * v], [2.4, 1 * v], [4.6, 0]]); nse(c, o, t, 4.2, 1500, 0.5, [[0.15, 0.08 * v], [1.4, 0.06 * v], [4.2, 0]]); for (let i = 0; i < 9; i++) clap(c, o, t + 1.1 + i * 0.3 + Math.random() * 0.08, 0.05 * v); },
    ooh: (c, o, t, v) => { voice(c, o, t, 1.7, [1.12, 1.22, 0.82], OO, [[0.14, 1.5 * v], [0.6, 1.2 * v], [1.7, 0]]); },
    groan: (c, o, t, v) => { voice(c, o, t, 2.4, [1, 0.94, 0.66], OO, [[0.3, 1.2 * v], [1, 1 * v], [2.4, 0]]); },
    boo: (c, o, t, v) => { voice(c, o, t, 2.6, [0.8, 0.84, 0.74], OO, [[0.4, 1.2 * v], [1.7, 1 * v], [2.6, 0]]); nse(c, o, t + 0.3, 1.9, 2900, 4, [[0.5, 0.035 * v], [1.9, 0]]); },
    chant: (c, o, t, v) => { [0, 0.5, 1, 1.25, 1.5, 2, 2.25, 2.5, 2.75, 3.25, 3.5].forEach((d) => { clap(c, o, t + d, 0.09 * v); tone(c, o, t + d, 0.16, 96, [[0.004, 0.16 * v], [0.16, 0]], 'sine', 52); }); },
    applause: (c, o, t, v) => { for (let i = 0; i < 34; i++) clap(c, o, t + Math.random() * 1.9, 0.2 * v * (1 - i / 40)); },
    camera: (c, o, t) => { for (let i = 0, d = 0; i < 6; i++, d += 0.09 + Math.random() * 0.24) { const v = 0.16 + Math.random() * 0.16; nse(c, o, t + d, 0.018, 5200, 1, [[0.001, v], [0.018, 0]]); nse(c, o, t + d + 0.055, 0.026, 3000, 1, [[0.001, v * 0.8], [0.026, 0]]); } },
    pen: (c, o, t) => { [0, 0.16, 0.27, 0.45, 0.55].forEach((d, i) => nse(c, o, t + d, 0.1 + (i % 2) * 0.06, 3300 + i * 260, 2.2, [[0.02, 0.055], [0.07, 0.03], [0.1 + (i % 2) * 0.06, 0]], 'bandpass', 2300)); tone(c, o, t + 0.86, 0.13, 130, [[0.003, 0.32], [0.13, 0]], 'sine', 55); nse(c, o, t + 0.86, 0.05, 900, 0.8, [[0.002, 0.13], [0.05, 0]]); },
    coins: (c, o, t) => [[0, 2093], [0.06, 2637], [0.13, 3136], [0.21, 2794], [0.3, 4186]].forEach(([d, f]) => { tone(c, o, t + d, 0.3, f, [[0.002, 0.045], [0.3, 0]]); tone(c, o, t + d, 0.14, f * 2.41, [[0.002, 0.02], [0.14, 0]]); }),
    page: (c, o, t) => nse(c, o, t, 0.2, 2200, 0.8, [[0.05, 0.07], [0.1, 0.04], [0.2, 0]], 'bandpass', 5200),
    studs: (c, o, t) => { for (let i = 0; i < 16; i++) { const d = i * 0.11 + Math.random() * 0.07, v = 0.24 * (1 - i / 22); nse(c, o, t + d, 0.022, 3600 + Math.random() * 1500, 2, [[0.001, v], [0.022, 0]]); } },
    door: (c, o, t) => { tone(c, o, t, 0.2, 190, [[0.004, 0.34], [0.2, 0]], 'triangle', 70); nse(c, o, t, 0.1, 480, 0.7, [[0.003, 0.34], [0.08, 0]]); },
    msg: (c, o, t) => { tone(c, o, t, 0.12, 880, [[0.004, 0.08], [0.12, 0]]); tone(c, o, t + 0.09, 0.2, 1318, [[0.004, 0.08], [0.2, 0]]); },
    tick: (c, o, t) => { tone(c, o, t, 0.035, 1150, [[0.002, 0.08], [0.035, 0]], 'sine', 760); nse(c, o, t, 0.012, 3200, 1, [[0.001, 0.03], [0.012, 0]]); },
    good: (c, o, t) => { chord(c, o, t, [523, 659], 0.22, 0.05); chord(c, o, t + 0.1, [784, 988], 0.34, 0.05); },
    bad: (c, o, t) => { tone(c, o, t, 0.2, 196, [[0.006, 0.13], [0.2, 0]], 'triangle', 150); tone(c, o, t + 0.13, 0.32, 147, [[0.006, 0.15], [0.32, 0]], 'triangle', 104); },
    win: (c, o, t) => { chord(c, o, t, [392, 523, 659], 0.2, 0.045); chord(c, o, t + 0.15, [440, 587, 740], 0.2, 0.045); chord(c, o, t + 0.3, [523, 659, 784, 1047], 0.9, 0.05); },
  };
  // gap — не чаще, чем раз в столько мс: на быстрой перемотке удары не сливаются в треск
  function fx(k, v = 1, gap = 60) { if (!on() || !FX[k]) return; const n = performance.now(); if (n - (last[k] || -1e9) < gap) return; last[k] = n; try { const c = ctx(); FX[k](c, out, c.currentTime + 0.005, v); } catch (e) { /* звук недоступен */ } }
  // ---------- трибуны ----------
  let bed = null, tm = 0, nx = 0;
  function start() { if (tm) return; nx = performance.now() + 14000; tm = setInterval(beat, 250); beat(); }
  function stop() { clearInterval(tm); tm = 0; if (!bed) return; const b = bed, c = oc; bed = null; try { b.g.gain.cancelScheduledValues(c.currentTime); b.g.gain.setTargetAtTime(0, c.currentTime, 0.25); b.s.stop(c.currentTime + 1.4); } catch (e) { /* уже выключен */ } }
  function beat() {
    const V = typeof CMode !== 'undefined' && CMode.live; if (!V || !open() || !on() || document.hidden) { if (bed || !V) { const w = !!V; stop(); if (w) tm = setInterval(beat, 250); } return; }
    try {
      const c = ctx(); if (!bed) { const s = c.createBufferSource(), f = c.createBiquadFilter(), h = c.createBiquadFilter(), g = c.createGain(); s.buffer = crowd(c); s.loop = true; f.type = 'lowpass'; f.frequency.value = 900; h.type = 'highpass'; h.frequency.value = 170; g.gain.value = 0.0001; s.connect(h).connect(f).connect(g).connect(out); s.start(); bed = { s, f, g }; }
      const room = V.half && V.ht33 !== 1, quiet = V.over || V.q || V.q9 || V.r9 || (CMode.paused && CMode.paused()), B = V.pitch && V.pitch.B, d = B ? Math.max(0, Math.abs(B.y - 52.5) - 14) / 38 : 0, late = V.L.min > 75 && Math.abs(V.L.sc[0] - V.L.sc[1]) < 2 ? 0.25 : 0, u = room ? 0.12 : quiet ? 0.4 : 0.55 + d * 0.65 + late;
      bed.g.gain.setTargetAtTime(0.2 * u, c.currentTime, 0.5); bed.f.frequency.setTargetAtTime(room ? 320 : 620 + 900 * Math.min(1.3, u), c.currentTime, 0.5); // из раздевалки стадион слышно глухо, через стену
      if (!room && !quiet && performance.now() > nx) { nx = performance.now() + 26000 + Math.random() * 30000; fx('chant', 0.8); }
    } catch (e) { stop(); }
  }
  // ---------- мяч: кадр розыгрыша на поле ----------
  function ball(f, sp) { if (sp >= 4) return; const k = f.kind; if (k === 'pass') fx('kick', 0.75, 90); else if (k === 'cross') fx('kick', 1.3, 90); else if (k === 'goal' || k === 'miss' || k === 'save') fx('shot', 1, 200); else if (k === 'tackle' || k === 'block') fx('tackle', 1, 200); else if (k === 'intercept') fx('kick', 0.6, 90); }
  // исход удара. home — играем дома: свои трибуны ревут от нашего гола и стонут от чужого, в гостях наоборот
  function shot(e, home) { const us = !e.side, love = us === !!home; if (e.k === 'goal') { fx('net'); fx(love ? 'roar' : 'groan', love ? 1 : 0.9, 800); if (!love) fx('roar', 0.22, 800); /* гостевой сектор */ } else if (e.post) { fx('post'); fx('ooh', 1, 800); } else { if (e.k === 'save') fx('save'); fx(love ? 'ooh' : 'applause', love ? 0.8 : 0.5, 800); } }
  // старые пищалки внутри карьеры звучат по-новому; остальная игра без изменений
  const MAP = { tap: 'tick', whistle: 'whistle', goal: 'win', good: 'good', bad: 'bad' };
  if (typeof Sound !== 'undefined') { const old = Sound.play; Sound.play = function (k) { return MAP[k] && open() ? fx(MAP[k]) : old.call(this, k); }; }
  return { fx, crowd, FX, ball, shot, start, stop, bus, get bed() { return bed; } };
})();
