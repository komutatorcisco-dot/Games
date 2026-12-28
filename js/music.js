// Музыка игры: библиотека треков и плеер. Песни лежат в js/audio (список в js/audio/tracks.js), встроенные треки синтезируются в браузере.
'use strict';

const Music = (() => {
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
  // библиотека: сначала песни из папки js/audio, потом встроенные треки
  const SYN = typeof TRACKS_SYN !== 'undefined' ? TRACKS_SYN : [], MP3 = typeof TRACKS_MP3 !== 'undefined' ? TRACKS_MP3.map((t) => ({ ...t, id: 'f:' + t.f })) : [];
  let NET = [], LIST = MP3.length ? MP3 : SYN; /* встроенные треки звучат, пока в библиотеке нет настоящих песен */ const cur = () => LIST.find((t) => t.id === Store.d.mtr) || LIST.find((t) => !t.my) || LIST[0], LONG = 150; // встроенный трек звучит две с половиной минуты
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
  const HUSH = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQIAAACAgA==', api = () => (typeof CONFIG !== 'undefined' && (CONFIG.stage || CONFIG.eco) ? CONFIG.api : ''), blobs = new Map(); let wait = '', asked = 0;
  const bytes = (b) => { const x = atob(b), u = new Uint8Array(x.length); for (let i = 0; i < x.length; i++) u[i] = x.charCodeAt(i); return u; };
  async function pull(t) { if (blobs.has(t.id)) return blobs.get(t.id); const P = []; if (t.my) { const d = await db('d', 'readonly', (o) => o.get(t.my)); if (!d) throw new Error('part'); P.push(d); } else for (let i = 0; i < t.parts; i += 3) P.push(...await Promise.all(Array.from({ length: Math.min(3, t.parts - i) }, async (_, k) => { const r = await fetch(`${api()}/music/part?id=${t.net}&i=${i + k}`); if (!r.ok) throw new Error('part'); return bytes(await r.text()); }))); const u = URL.createObjectURL(new Blob(P, { type: t.mime })); blobs.set(t.id, u); if (blobs.size > 4) { const [k, old] = [...blobs].find(([q]) => q !== t.id); blobs.delete(k); if (el && el.dataset.u !== k) URL.revokeObjectURL(old); } return u; }
  const COL = ['#ff7a3d', '#5b8cff', '#3ecf6a', '#a66bff', '#ffb52e', '#ff5d8f', '#2fc4c9'];
  async function load(force) {
    if (!api() || (asked && !force)) return; asked = 1;
    try { const r = await (await fetch(`${api()}/music/list`)).json(); if (!r.ok) return; const was = cur(), on = playing; NET = r.list.map((x) => ({ id: 'n:' + x.id, net: x.id, n: x.n, a: x.a, parts: x.parts, mime: x.mime, c: COL[x.id % COL.length] })); join(); if (on && cur() !== was && cur().id !== was.id) { stop(); start(); } else draw(); } catch (e) { asked = 0; }
  }
  // ---------- свои треки: лежат только в памяти этого телефона, на сервер не уходят и другим не видны ----------
  // база jg-music: m — названия, d — сами файлы, чтобы список открывался без загрузки всей музыки
  let MY = [], base = null; const MAX = 40, BIG = 40;
  const join = () => { const G = NET.concat(MP3); LIST = MY.concat(G.length ? G : SYN); };
  const dbOpen = () => base || (base = new Promise((ok, no) => { const q = indexedDB.open('jg-music', 1); q.onupgradeneeded = () => { q.result.createObjectStore('m', { keyPath: 'id' }); q.result.createObjectStore('d'); }; q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }).catch((e) => { base = null; throw e; }));
  const db = async (store, mode, f) => { const b = await dbOpen(); return new Promise((ok, no) => { const x = b.transaction(store, mode), r = f(x.objectStore(Array.isArray(store) ? store[0] : store), x); x.oncomplete = () => ok(r && r.result); x.onerror = x.onabort = () => no(x.error || new Error('db')); }); };
  async function mine() { try { const L = await db('m', 'readonly', (o) => o.getAll()); MY = (L || []).sort((a, b) => b.id - a.id).map((x) => ({ id: `m:${x.id}`, my: x.id, n: x.n, a: x.a || 'Мой трек', mime: x.mime, c: COL[x.id % COL.length] })); join(); } catch (e) { MY = []; join(); } }
  const title = (f) => { const nm = f.name.replace(/\.[^.]+$/, '').replace(/_/g, ' ').trim().split(/\s+[-–—]\s+/); return { n: (nm[1] || nm[0] || 'Без названия').slice(0, 60), a: nm[1] ? nm[0].slice(0, 60) : '' }; };
  // телефон сам проверяет, умеет ли он играть такой файл
  const plays = (f) => new Promise((ok) => { const a = new Audio(), u = URL.createObjectURL(f), end = (v) => { clearTimeout(h); a.onloadedmetadata = a.onerror = null; a.removeAttribute('src'); URL.revokeObjectURL(u); ok(v); }, h = setTimeout(() => end(true), 5000); a.preload = 'metadata'; a.onloadedmetadata = () => end(true); a.onerror = () => end(false); a.src = u; });
  async function addMy(files) {
    let n = 0, bad = ''; busy = 1; draw();
    for (const f of files) {
      if (MY.length + n >= MAX) { bad = `Своих треков может быть до ${MAX}`; break; } if (f.size > BIG * 1048576) { bad = `«${title(f).n}» больше ${BIG} МБ`; continue; } if (!(await plays(f))) { bad = `«${title(f).n}» не открывается: нужен mp3 или m4a`; continue; }
      try { const d = await f.arrayBuffer(), id = Date.now() + n; await db(['m', 'd'], 'readwrite', (o, x) => { o.put({ id, ...title(f), mime: f.type || 'audio/mpeg' }); x.objectStore('d').put(d, id); }); n++; } catch (e) { bad = e && e.name === 'QuotaExceededError' ? 'На телефоне не хватает места' : 'Не удалось сохранить трек'; break; }
    }
    busy = 0; if (n) { try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* не везде есть */ } await mine(); } draw(); toast(bad || (n > 1 ? `Добавлено треков: ${n}` : 'Трек добавлен'));
  }
  async function dropMy(id) {
    if (del !== `m${id}`) { del = `m${id}`; return draw(); } del = 0; const now = cur().my === id, on = playing; if (now) stop();
    try { await db(['m', 'd'], 'readwrite', (o, x) => { o.delete(id); x.objectStore('d').delete(id); }); } catch (e) { toast('Не получилось убрать'); } const u = blobs.get(`m:${id}`); if (u) { blobs.delete(`m:${id}`); URL.revokeObjectURL(u); } await mine(); if (now && el) el.dataset.u = ''; if (now && on) start(); draw();
  }
  const myV = () => `<label class="add my ${busy ? 'w' : ''}">${busy ? 'Добавляю…' : 'Добавить свой трек'}<input type="file" data-my accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg" multiple hidden ${busy ? 'disabled' : ''}></label><p class="nt">Свои треки слышишь только ты. Они хранятся на этом телефоне</p>`;
  // ---------- только админ: добавить и убрать песню (сервер проверяет права сам) ----------
  const boss = () => !!(api() && Store.d.admin && typeof Eco !== 'undefined'), ERR = { size: 'Файл больше 12 МБ', type: 'Нужен файл mp3 или m4a', full: 'Библиотека заполнена, убери старую песню', forbidden: 'Добавлять может только админ' };
  let file = null, up = null, del = 0, busy = 0;
  function choose(f) { if (!f) return; if (f.size > 12 * 1048576) return toast(ERR.size); file = { f, ...title(f) }; draw(); }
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
  const adminV = () => (!boss() ? '' : file ? `<div class="ad"><label>Название<input data-in="n" maxlength="60" value="${safe(file.n)}"></label><label>Исполнитель<input data-in="a" maxlength="60" value="${safe(file.a)}"></label>${up === null ? '<div><button data-mu="no">Отмена</button><button class="ok" data-mu="send">Загрузить</button></div>' : '<div class="pr up"><u></u></div>'}</div>` : '<label class="add adm">Добавить песню для всех<input type="file" accept="audio/mpeg,audio/mp4,audio/x-m4a,.mp3,.m4a" hidden></label>');

  function start() {
    if (playing || !LIST.length) return;
    try {
      const t = cur(); playing = true; audioMode('playback');
      if (t.f || t.net || t.my) {
        if (!el) { el = new Audio(); el.preload = 'none'; el.volume = 0.6; el.onended = () => (el.dataset.u === 'пусто' ? 0 : Store.d.mrep ? (el.currentTime = 0, el.play().catch(() => {})) : go(1)); el.ontimeupdate = bar9; el.onplaying = () => { fails = 0; }; el.onerror = () => { if (playing && el.dataset.u !== 'пусто' && !cur().ch && ++fails < LIST.length) go(1); }; }
        const say = (e) => { if (e.name === 'NotAllowedError') { playing = false; audioMode('ambient'); draw(); } }, run = (u) => { if (el.dataset.u !== t.id) { el.src = u; el.dataset.u = t.id; } const pr = el.play(); if (pr) pr.catch(say); };
        if (t.f) run(`js/audio/${encodeURIComponent(t.f)}`);
        else if (el.dataset.u === t.id) run(); else { el.dataset.u = 'пусто'; el.src = HUSH; const pr = el.play(); if (pr) pr.catch(say); /* айфон разрешает звук только сразу после касания */ wait = t.id; pull(t).then((u) => { if (wait === t.id) wait = ''; if (playing && cur() === t) run(u); else if (cur() === t) el.dataset.u = ''; }).catch(() => { if (wait === t.id) wait = ''; if (playing && cur() === t) { if (++fails < LIST.length) go(1); else { playing = false; draw(); } } }); }
      } else {
        setup(); if (ctx.state === 'suspended') ctx.resume(); T = t; STEP = 30 / t.bpm; step = 0; t0 = ctx.currentTime; filter.frequency.value = t.lp; nextTime = ctx.currentTime + 0.1;
        master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setValueAtTime(master.gain.value, ctx.currentTime); master.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 1.2); timer = setInterval(tick, 60);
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
  function go(n) { const i = LIST.indexOf(cur()); pick(LIST[(i + n + LIST.length) % LIST.length].id); }

  // ---------- плеер ----------
  let box = null;
  const G = { prev: 'M6 5h2.5v14H6zM19 5v14L9.5 12z', next: 'M15.5 5H18v14h-2.5zM5 5v14l9.5-7z', play: 'M7 4v16l13-8z', pause: 'M6 4h4.5v16H6zM13.5 4H18v16h-4.5z', rep: 'M7 6h10v3l4-4-4-4v3H5v7h2zM17 18H7v-3l-4 4 4 4v-3h12v-7h-2z', x: 'M6 4.6 12 10.6 18 4.6 19.4 6 13.4 12 19.4 18 18 19.4 12 13.4 6 19.4 4.6 18 10.6 12 4.6 6z' }, ic = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${G[k]}"/></svg>`, safe = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const wave = '<span class="wv"><i></i><i></i><i></i><i></i></span>', who = (t) => safe(t.a || (t.net ? 'Старики Джексоны' : 'Музыка игры'));
  function bar9() { if (!box || box.hidden) return; const u = box.querySelector('.pr u'), t = cur(); if (!u) return; const v = !t.ch ? (el && el.duration ? el.currentTime / el.duration : 0) : ctx && playing ? Math.min(1, (ctx.currentTime - t0) / LONG) : 0; u.style.transform = `scaleX(${v.toFixed(3)})`; }
  function draw() {
    if (!box || box.hidden) return; const ins = box.querySelector('[data-in="n"]'); if (ins && file && up === null) { file.n = ins.value; file.a = box.querySelector('[data-in="a"]').value; } const t = cur(), y = (box.querySelector('.ls') || {}).scrollTop || 0;
    box.innerHTML = `<div class="bg" data-mu="close"></div><section role="dialog" aria-modal="true" aria-label="Музыка" style="--c:${t.c || '#5b8cff'}"><button class="x" data-mu="close" aria-label="Закрыть">${ic('x')}</button><div class="now ${playing ? 'on' : ''}"><div class="cv">${wave}</div><b>${safe(t.n)}</b><small>${who(t)}</small><div class="pr"><u></u></div><div class="ct"><button data-mu="rep" class="${Store.d.mrep ? 'on' : ''}" aria-pressed="${!!Store.d.mrep}" aria-label="Повторять трек">${ic('rep')}</button><button data-mu="prev" aria-label="Предыдущий">${ic('prev')}</button><button class="go" data-mu="play" aria-label="${playing ? 'Пауза' : 'Играть'}">${ic(playing ? 'pause' : 'play')}</button><button data-mu="next" aria-label="Следующий">${ic('next')}</button><span></span></div></div><button class="au ${Store.d.mauto ? 'on' : ''}" data-mu="auto" role="switch" aria-checked="${!!Store.d.mauto}"><span>Включать при входе в игру</span><i></i></button><div class="ls">${myV()}${adminV()}${LIST.map((q, i) => `${MY.length && (!i || i === MY.length) ? `<h4>${i ? 'Музыка игры' : 'Мои треки'}</h4>` : ''}<div class="rw"><button data-mu="t" data-id="${safe(q.id)}" class="${q === t ? 'on' : ''}" style="--c:${q.c || '#5b8cff'}"><i>${q === t && playing ? wave : ic('play')}</i><span><b>${safe(q.n)}</b><small>${who(q)}</small></span></button>${q.net && boss() ? `<button class="rm ${del === q.net ? 'q' : ''}" data-mu="del" data-id="${q.net}" aria-label="Убрать песню ${safe(q.n)}">${del === q.net ? 'Убрать?' : ic('x')}</button>` : q.my ? `<button class="rm ${del === `m${q.my}` ? 'q' : ''}" data-mu="dmy" data-id="${q.my}" aria-label="Убрать трек ${safe(q.n)}">${del === `m${q.my}` ? 'Убрать?' : ic('x')}</button>` : ''}</div>`).join('')}</div></section>`;
    box.querySelector('.ls').scrollTop = y; bar9();
  }
  function open() {
    if (!box) { box = document.createElement('div'); box.id = 'mus'; document.body.appendChild(box); box.addEventListener('click', (e) => { e.stopPropagation(); const b = e.target.closest('[data-mu]'); if (!b) return; const a = b.dataset.mu; if (a === 'close') { box.hidden = true; box.innerHTML = ''; } else if (a === 'play') { if (playing) { Store.d.music = false; save(); stop(); } else { Store.d.music = true; save(); start(); } } else if (a === 'rep') { Store.d.mrep = Store.d.mrep ? 0 : 1; Store.save(); draw(); } else if (a === 'auto') { Store.d.mauto = Store.d.mauto ? 0 : 1; Store.save(); draw(); } else if (a === 'no') { file = null; draw(); } else if (a === 'send') send(); else if (a === 'del') remove(+b.dataset.id); else if (a === 'dmy') dropMy(+b.dataset.id); else if (a === 't') { if (b.dataset.id === cur().id && playing) return; pick(b.dataset.id); } else go(a === 'next' ? 1 : -1); }); box.addEventListener('change', (e) => { if (e.target.type !== 'file') return; const F = [...e.target.files]; e.target.value = ''; if (e.target.dataset.my !== undefined) { if (F.length) addMy(F); } else choose(F[0]); }); document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && box && !box.hidden) { box.hidden = true; box.innerHTML = ''; } }); }
    del = 0; box.hidden = false; draw(); mine().then(() => { draw(); load(true); });
  }

  // Браузер разрешает звук только после касания экрана: стартуем на первом тапе.
  function arm() {
    // сама музыка не начинается: человек может слушать своё. Начнёт при входе, только если это включили в плеере
    if (!Store.d.mauto) Store.d.music = false;
    mine().then(() => load());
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
    arm, btn, open, pick, go, load, pull, list: () => LIST, now: () => ({ t: cur(), playing }),
    analyser: () => analyser,
    toggle() { Store.d.music = !Store.d.music; save(); if (Store.d.music) start(); else stop(); return Store.d.music; },
  };
})();
