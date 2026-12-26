// Музыка игры: библиотека треков и плеер. Песни лежат в js/audio (список в js/audio/tracks.js), встроенные треки синтезируются в браузере.
'use strict';

const Music = (() => {
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
  // библиотека: сначала песни из папки js/audio, потом встроенные треки
  const SYN = typeof TRACKS_SYN !== 'undefined' ? TRACKS_SYN : [], MP3 = typeof TRACKS_MP3 !== 'undefined' ? TRACKS_MP3.map((t) => ({ ...t, id: 'f:' + t.f })) : [];
  let NET = [], LIST = MP3.length ? MP3 : SYN; /* встроенные треки звучат, пока в библиотеке нет настоящих песен */ const cur = () => LIST.find((t) => t.id === Store.d.mtr) || LIST[0], LONG = 150; // встроенный трек звучит две с половиной минуты
  let T = null, STEP = 0.375, t0 = 0, el = null, fails = 0;

  let ctx = null, master = null, filter = null, noise = null, analyser = null, shown = false;
  let playing = false, timer = null, step = 0, nextTime = 0;

  function setup() {
    ctx = ctx || (Sound.ctx = Sound.ctx || new (window.AudioContext || window.webkitAudioContext)());
    if (master) return;
    master = ctx.createGain();
    master.gain.value = 0;
    filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 2200;
    analyser = ctx.createAnalyser(); analyser.fftSize = 512; analyser.smoothingTimeConstant = 0.78; // для эквалайзера плашки «сейчас играет»
    master.connect(filter).connect(analyser).connect(ctx.destination);
    // белый шум для хай-хэта и «винилового» шороха
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  function tone(freq, t, dur, type, vol, attack = 0.01) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function kick(t) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.18);
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + 0.3);
  }

  function hat(t, vol) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise;
    f.type = 'highpass'; f.frequency.value = 7000;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    s.connect(f).connect(g).connect(master);
    s.start(t); s.stop(t + 0.06);
  }

  function snare(t) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise;
    f.type = 'bandpass'; f.frequency.value = 1800;
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    s.connect(f).connect(g).connect(master);
    s.start(t); s.stop(t + 0.2);
  }

  function schedule(s, t) {
    const pos = s % 8, [bass, pad, arp] = T.ch[Math.floor(s / 8) % T.ch.length], barLen = STEP * 8, k = T.w === 'square' ? 0.35 : 1;
    if (pos === 0) { pad.forEach((n) => tone(midi(n), t, barLen * 1.05, 'triangle', 0.035, 0.6)); tone(midi(bass), t, STEP * 3, 'sine', 0.22, 0.02); }
    if (pos === 4) tone(midi(bass + 7), t, STEP * 2.5, 'sine', 0.16, 0.02);
    const swing = pos % 2 ? STEP * T.sw : 0; // перебор, слегка «раскачанный»
    if (Math.random() > 0.18) tone(midi(arp[T.ar[pos]]), t + swing, STEP * 1.8, T.w, 0.05 * k, 0.005);
    if (T.k.includes(pos)) kick(t); if (T.s.includes(pos)) snare(t); if (T.h) hat(t + swing, pos % 2 ? T.h * 0.6 : T.h);
  }

  function tick() {
    while (nextTime < ctx.currentTime + 0.25) {
      schedule(step, nextTime);
      step++;
      nextTime += STEP;
    }
    if (ctx.currentTime - t0 > LONG && !Store.d.mrep) go(1); else bar9();
  }

  // песни с сервера: список общий для всех, файл собирается из кусков и остаётся в памяти до конца игры
  const HUSH = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQIAAACAgA==', api = () => (typeof CONFIG !== 'undefined' && CONFIG.stage ? CONFIG.api : ''), blobs = new Map(); let wait = '', asked = 0;
  const bytes = (b) => { const x = atob(b), u = new Uint8Array(x.length); for (let i = 0; i < x.length; i++) u[i] = x.charCodeAt(i); return u; };
  async function pull(t) { if (blobs.has(t.id)) return blobs.get(t.id); const P = []; for (let i = 0; i < t.parts; i += 3) P.push(...await Promise.all(Array.from({ length: Math.min(3, t.parts - i) }, async (_, k) => { const r = await fetch(`${api()}/music/part?id=${t.net}&i=${i + k}`); if (!r.ok) throw new Error('part'); return bytes(await r.text()); }))); const u = URL.createObjectURL(new Blob(P, { type: t.mime })); blobs.set(t.id, u); if (blobs.size > 4) { const [k, old] = [...blobs].find(([q]) => q !== t.id); blobs.delete(k); if (el && el.dataset.u !== k) URL.revokeObjectURL(old); } return u; }
  const COL = ['#ff7a3d', '#5b8cff', '#3ecf6a', '#a66bff', '#ffb52e', '#ff5d8f', '#2fc4c9'];
  async function load(force) {
    if (!api() || (asked && !force)) return; asked = 1;
    try { const r = await (await fetch(`${api()}/music/list`)).json(); if (!r.ok) return; const was = cur(), on = playing; NET = r.list.map((x) => ({ id: 'n:' + x.id, net: x.id, n: x.n, a: x.a, parts: x.parts, mime: x.mime, c: COL[x.id % COL.length] })); LIST = NET.concat(MP3); if (!LIST.length) LIST = SYN; if (on && cur() !== was && cur().id !== was.id) { stop(); start(); } else draw(); } catch (e) { asked = 0; }
  }
  // ---------- только админ: добавить и убрать песню (сервер проверяет права сам) ----------
  const boss = () => !!(api() && Store.d.admin && typeof Eco !== 'undefined'), ERR = { size: 'Файл больше 12 МБ', type: 'Нужен файл mp3 или m4a', full: 'Библиотека заполнена, убери старую песню', forbidden: 'Добавлять может только админ' };
  let file = null, up = null, del = 0;
  function choose(f) { if (!f) return; if (f.size > 12 * 1048576) return toast(ERR.size); const nm = f.name.replace(/\.[^.]+$/, '').replace(/_/g, ' ').split(/\s+[-–—]\s+/); file = { f, n: (nm[1] || nm[0]).slice(0, 60), a: nm[1] ? nm[0].slice(0, 60) : '' }; draw(); }
  async function send() {
    const q = file, V = (k) => box.querySelector(`[data-in="${k}"]`).value; q.n = V('n'); q.a = V('a'); up = 0; draw();
    try {
      const u = new Uint8Array(await q.f.arrayBuffer()), mime = String.fromCharCode(...u.slice(4, 8)) === 'ftyp' ? 'audio/mp4' : 'audio/mpeg', N = await Eco.post('mus_new', { n: q.n, a: q.a, size: u.length, mime }); if (!N.ok) throw new Error(N.error); const n = Math.ceil(u.length / N.part);
      for (let i = 0; i < n; i++) { const c = u.subarray(i * N.part, (i + 1) * N.part); let t = ''; for (let k = 0; k < c.length; k += 8192) t += String.fromCharCode.apply(null, c.subarray(k, k + 8192)); const d = btoa(t); let r = await Eco.post('mus_put', { id: N.id, i, d }); if (!r.ok && r.error === 'network') r = await Eco.post('mus_put', { id: N.id, i, d }); if (!r.ok) throw new Error(r.error); up = (i + 1) / n; const b = box.querySelector('.up u'); if (b) b.style.transform = `scaleX(${up})`; }
      const r = await Eco.post('mus_done', { id: N.id }); if (!r.ok) throw new Error(r.error); file = null; toast('Песня в библиотеке, её слышат все');
    } catch (e) { toast(ERR[e.message] || 'Не загрузилось, попробуй ещё раз'); }
    up = null; await load(true); draw();
  }
  async function remove(id) { if (del !== id) { del = id; return draw(); } del = 0; const r = await Eco.post('mus_del', { id }); toast(r.ok ? 'Песня убрана' : ERR[r.error] || 'Не получилось'); await load(true); draw(); }
  const adminV = () => (!boss() ? '' : file ? `<div class="ad"><label>Название<input data-in="n" maxlength="60" value="${safe(file.n)}"></label><label>Исполнитель<input data-in="a" maxlength="60" value="${safe(file.a)}"></label>${up === null ? '<div><button data-mu="no">Отмена</button><button class="ok" data-mu="send">Загрузить</button></div>' : '<div class="pr up"><u></u></div>'}</div>` : '<label class="add">Добавить песню<input type="file" accept="audio/mpeg,audio/mp4,audio/x-m4a,.mp3,.m4a" hidden></label>');

  // ---------- громкость ----------
  // айфон не даёт менять громкость самого плеера: там звук идёт через усилитель Web Audio. Включаем его, только когда человек тронул ползунок
  const FIX = (() => { try { const a = new Audio(); a.volume = 0.3; return Math.abs(a.volume - 0.3) > 0.01; } catch (e) { return false; } })(), vol = () => (typeof Store.d.mvol === 'number' ? Math.max(0, Math.min(100, Store.d.mvol)) : FIX ? 100 : 60) / 100;
  let amp = null, before = 60;
  const wake = () => { if (amp && playing && ctx.state !== 'running') ctx.resume().catch(() => {}); };
  function loud() {
    const v = vol();
    if (el && !FIX) el.volume = v;
    if (el && FIX && !amp && typeof Store.d.mvol === 'number') { try { ctx = ctx || (Sound.ctx = Sound.ctx || new (window.AudioContext || window.webkitAudioContext)()); const g = ctx.createGain(); ctx.createMediaElementSource(el).connect(g); g.connect(ctx.destination); amp = g; document.addEventListener('pointerdown', wake); } catch (e) { amp = null; } }
    if (amp) { amp.gain.value = v; wake(); }
    if (master && playing && cur().ch) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(v * 0.8, ctx.currentTime, 0.04); }
  }
  function setVol(n, keep) { Store.d.mvol = Math.round(Math.max(0, Math.min(100, n))); loud(); if (keep) Store.save(); }

  // ---------- вперемешку ----------
  // колода: каждая песня звучит один раз, потом тасуем заново; «назад» возвращает к тому, что уже играло
  let deck = [], at = 0;
  const mix = (A) => { for (let i = A.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [A[i], A[j]] = [A[j], A[i]]; } return A; };
  function deal() { // держим колоду в ногу с библиотекой и с тем, что играет сейчас
    const ids = LIST.map((t) => t.id), c = cur().id, old = deck.slice(0, at + 1).filter((x) => ids.includes(x)); if (old[old.length - 1] !== c) old.push(c);
    const next = deck.slice(at + 1).filter((x) => ids.includes(x) && x !== c), add = ids.filter((x) => !deck.includes(x) && x !== c); add.forEach((x) => next.splice(Math.floor(Math.random() * (next.length + 1)), 0, x)); deck = old.concat(next); at = old.length - 1;
  }
  function step9(n) {
    const c = cur().id; if (!Store.d.mshf || LIST.length < 2) { const i = LIST.indexOf(cur()); return LIST[(i + n + LIST.length) % LIST.length].id; }
    deal(); if (n < 0) return at ? deck[--at] : c;
    if (at + 1 >= deck.length) { deck = [c].concat(mix(LIST.map((t) => t.id).filter((x) => x !== c))); at = 0; }
    return deck[++at];
  }

  function start() {
    if (playing || !LIST.length) return;
    try {
      const t = cur(); playing = true; audioMode('playback');
      if (t.f || t.net) {
        if (!el) { el = new Audio(); el.preload = 'none'; el.onended = () => (el.dataset.u === 'пусто' ? 0 : Store.d.mrep ? (el.currentTime = 0, el.play().catch(() => {})) : go(1)); el.ontimeupdate = bar9; el.onplaying = () => { fails = 0; }; el.onerror = () => { if (playing && el.dataset.u !== 'пусто' && !cur().ch && ++fails < LIST.length) go(1); }; }
        loud(); const say = (e) => { if (e.name === 'NotAllowedError') { playing = false; audioMode('ambient'); draw(); } }, run = (u) => { if (el.dataset.u !== t.id) { el.src = u; el.dataset.u = t.id; } const pr = el.play(); if (pr) pr.catch(say); };
        if (t.f) run(`js/audio/${encodeURIComponent(t.f)}`);
        else if (el.dataset.u === t.id) run(); else { el.dataset.u = 'пусто'; el.src = HUSH; const pr = el.play(); if (pr) pr.catch(say); /* айфон разрешает звук только сразу после касания */ wait = t.id; pull(t).then((u) => { if (wait === t.id) wait = ''; if (playing && cur() === t) run(u); else if (cur() === t) el.dataset.u = ''; }).catch(() => { if (wait === t.id) wait = ''; if (playing && cur() === t) { if (++fails < LIST.length) go(1); else { playing = false; draw(); } } }); }
      } else {
        setup(); if (ctx.state === 'suspended') ctx.resume(); T = t; STEP = 30 / t.bpm; step = 0; t0 = ctx.currentTime; filter.frequency.value = t.lp; nextTime = ctx.currentTime + 0.1;
        master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setValueAtTime(master.gain.value, ctx.currentTime); master.gain.linearRampToValueAtTime(vol() * 0.8, ctx.currentTime + 1.2); timer = setInterval(tick, 60);
      }
    } catch (e) { playing = false; audioMode('ambient'); }
    draw();
  }

  function stop() {
    if (!playing) return; playing = false; clearInterval(timer); if (el) el.pause(); audioMode('ambient');
    try { if (master) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setValueAtTime(master.gain.value, ctx.currentTime); master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.3); } } catch (e) { /* ничего */ }
    draw();
  }
  const save = () => { Store.save(); document.querySelectorAll('.fm-mus').forEach((b) => { b.outerHTML = btn(); }); };
  // включить трек; go — следующий или предыдущий по списку
  function pick(id) { stop(); if (el && id !== Store.d.mtr) el.dataset.u = ''; Store.d.mtr = id; Store.d.music = true; save(); start(); }
  function go(n) { const was = cur().id, id = step9(n); if (id === was && el && el.dataset.u === id) { try { el.currentTime = 0; } catch (e) { /* ещё не загрузилась */ } } pick(id); }

  // ---------- плеер ----------
  let box = null;
  const G = { shf: 'M10.590 9.170 5.410 4 4 5.410l5.170 5.170zM14.500 4l2.040 2.040L4 18.590 5.410 20 17.960 7.460 20 9.500V4zm.330 9.410-1.410 1.410 3.130 3.130L14.500 20H20v-5.500l-2.040 2.040z', v0: 'M4 9v6h4l5 4.500v-15L8 9zm12.200.6-1.400 1.400 1.900 1.900-1.900 1.900 1.400 1.400 1.900-1.900 1.900 1.900 1.400-1.400-1.900-1.900 1.900-1.900L20 9.600l-1.900 1.900z', v1: 'M4 9v6h4l5 4.500v-15L8 9zm11 -.8v7.600c1.500-.7 2.500-2.100 2.500-3.800S16.500 8.900 15 8.200z', v2: 'M4 9v6h4l5 4.500v-15L8 9zm11-.8v7.600c1.500-.7 2.500-2.100 2.500-3.800S16.500 8.900 15 8.200zm0-4.500v2.200c2.700.8 4.500 3.200 4.500 6.100s-1.800 5.300-4.500 6.100v2.200c3.800-.9 6.600-4.300 6.600-8.300S18.800 4.600 15 3.700z', prev: 'M6 5h2.5v14H6zM19 5v14L9.5 12z', next: 'M15.5 5H18v14h-2.5zM5 5v14l9.5-7z', play: 'M7 4v16l13-8z', pause: 'M6 4h4.5v16H6zM13.5 4H18v16h-4.5z', rep: 'M7 6h10v3l4-4-4-4v3H5v7h2zM17 18H7v-3l-4 4 4 4v-3h12v-7h-2z', x: 'M6 4.6 12 10.6 18 4.6 19.4 6 13.4 12 19.4 18 18 19.4 12 13.4 6 19.4 4.6 18 10.6 12 4.6 6z' }, ic = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${G[k]}"/></svg>`, safe = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const wave = '<span class="wv"><i></i><i></i><i></i><i></i></span>', who = (t) => safe(t.a || (t.net ? 'Старики Джексоны' : 'Музыка игры'));
  function bar9() { if (!box || box.hidden) return; const u = box.querySelector('.pr u'), t = cur(); if (!u) return; const v = !t.ch ? (el && el.duration ? el.currentTime / el.duration : 0) : ctx && playing ? Math.min(1, (ctx.currentTime - t0) / LONG) : 0; u.style.transform = `scaleX(${v.toFixed(3)})`; }
  const vIc = () => ic(vol() === 0 ? 'v0' : vol() < 0.5 ? 'v1' : 'v2'), volV = () => { const v = Math.round(vol() * 100); return `<div class="vl"><button data-mu="mute" aria-label="${v ? 'Выключить звук' : 'Включить звук'}">${vIc()}</button><input type="range" min="0" max="100" value="${v}" data-vol style="--mvol:${v}%" aria-label="Громкость музыки"><output>${v}</output></div>`; };
  const volSync = () => { const v = Math.round(vol() * 100), d = box.querySelector('.vl'); if (!d) return; const r = d.querySelector('input'); r.value = v; r.style.setProperty('--mvol', v + '%'); d.querySelector('output').textContent = v; d.querySelector('button').innerHTML = vIc(); };
  function draw() {
    if (!box || box.hidden) return; const ins = box.querySelector('[data-in="n"]'); if (ins && file && up === null) { file.n = ins.value; file.a = box.querySelector('[data-in="a"]').value; } const t = cur(), y = (box.querySelector('.ls') || {}).scrollTop || 0;
    box.innerHTML = `<div class="bg" data-mu="close"></div><section role="dialog" aria-modal="true" aria-label="Музыка" style="--c:${t.c || '#5b8cff'}"><button class="x" data-mu="close" aria-label="Закрыть">${ic('x')}</button><div class="now ${playing ? 'on' : ''}"><div class="cv">${wave}</div><b>${safe(t.n)}</b><small>${who(t)}</small><div class="pr"><u></u></div><div class="ct"><button data-mu="rep" class="${Store.d.mrep ? 'on' : ''}" aria-pressed="${!!Store.d.mrep}" aria-label="Повторять трек">${ic('rep')}</button><button data-mu="prev" aria-label="Предыдущий">${ic('prev')}</button><button class="go" data-mu="play" aria-label="${playing ? 'Пауза' : 'Играть'}">${ic(playing ? 'pause' : 'play')}</button><button data-mu="next" aria-label="Следующий">${ic('next')}</button><button data-mu="shf" class="${Store.d.mshf ? 'on' : ''}" aria-pressed="${!!Store.d.mshf}" aria-label="Вперемешку">${ic('shf')}</button></div>${volV()}</div><button class="au ${Store.d.mauto ? 'on' : ''}" data-mu="auto" role="switch" aria-checked="${!!Store.d.mauto}"><span>Включать при входе в игру</span><i></i></button>${adminV()}<div class="ls">${LIST.map((q) => `<div class="rw"><button data-mu="t" data-id="${safe(q.id)}" class="${q === t ? 'on' : ''}" style="--c:${q.c || '#5b8cff'}"><i>${q === t && playing ? wave : ic('play')}</i><span><b>${safe(q.n)}</b><small>${who(q)}</small></span></button>${q.net && boss() ? `<button class="rm ${del === q.net ? 'q' : ''}" data-mu="del" data-id="${q.net}" aria-label="Убрать песню ${safe(q.n)}">${del === q.net ? 'Убрать?' : ic('x')}</button>` : ''}</div>`).join('')}</div></section>`;
    box.querySelector('.ls').scrollTop = y; bar9();
  }
  function open() {
    if (!box) { box = document.createElement('div'); box.id = 'mus'; document.body.appendChild(box); box.addEventListener('click', (e) => { e.stopPropagation(); const b = e.target.closest('[data-mu]'); if (!b) return; const a = b.dataset.mu; if (a === 'close') { box.hidden = true; box.innerHTML = ''; } else if (a === 'play') { if (playing) { Store.d.music = false; save(); stop(); } else { Store.d.music = true; save(); start(); } } else if (a === 'rep') { Store.d.mrep = Store.d.mrep ? 0 : 1; Store.save(); draw(); } else if (a === 'shf') { Store.d.mshf = Store.d.mshf ? 0 : 1; deck = [cur().id]; at = 0; if (Store.d.mshf) { deck = deck.concat(mix(LIST.map((t) => t.id).filter((x) => x !== deck[0]))); } Store.save(); draw(); } else if (a === 'mute') { const v = Math.round(vol() * 100); if (v) before = v; setVol(v ? 0 : before, 1); volSync(); } else if (a === 'auto') { Store.d.mauto = Store.d.mauto ? 0 : 1; Store.save(); draw(); } else if (a === 'no') { file = null; draw(); } else if (a === 'send') send(); else if (a === 'del') remove(+b.dataset.id); else if (a === 't') { if (b.dataset.id === cur().id && playing) return; pick(b.dataset.id); } else go(a === 'next' ? 1 : -1); }); box.addEventListener('input', (e) => { if (e.target.dataset.vol !== undefined) { setVol(+e.target.value); volSync(); } }); box.addEventListener('change', (e) => { if (e.target.dataset.vol !== undefined) return setVol(+e.target.value, 1); if (e.target.type === 'file') choose(e.target.files[0]); }); document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && box && !box.hidden) { box.hidden = true; box.innerHTML = ''; } }); }
    box.hidden = false; draw(); load(true);
  }

  // Браузер разрешает звук только после касания экрана: стартуем на первом тапе.
  function arm() {
    // сама музыка не начинается: человек может слушать своё. Начнёт при входе, только если это включили в плеере
    if (!Store.d.mauto) Store.d.music = false;
    load();
    const go = () => {
      if (Store.d.music) start();
      document.removeEventListener('pointerdown', go);
      document.removeEventListener('keydown', go);
    };
    document.addEventListener('pointerdown', go);
    document.addEventListener('keydown', go);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { stop(); if (!Store.d.mauto) Store.d.music = false; } // свернул игру и включил своё — не перебиваем
      else if (Store.d.music && (ctx || el)) start();
    });
  }

  // кнопка на главной: нота, у выключенной — зачёркнута
  const btn = () => { const on = !!Store.d.music; return `<button class="fm-mus ${on ? '' : 'off'}" data-act="music" aria-label="Музыка: ${on ? 'включена' : 'выключена'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l11-2v12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><circle cx="6.5" cy="18" r="2.8" fill="currentColor"/><circle cx="17.5" cy="16" r="2.8" fill="currentColor"/>${on ? '' : '<path d="M3 3l18 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'}</svg></button>`; };

  return {
    arm, btn, open, pick, go, load, pull, vol, setVol, list: () => LIST, now: () => ({ t: cur(), playing }),
    analyser: () => analyser,
    toggle() { Store.d.music = !Store.d.music; save(); if (Store.d.music) start(); else stop(); return Store.d.music; },
  };
})();
