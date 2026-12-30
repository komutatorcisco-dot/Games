// Скачивание игры в телефон и обновления. Работает и на странице запуска (app/), и в самой игре (догружает фото).
// Каждый файл сверяется с отпечатком из app/files.json: обрыв, старая копия или страница-заглушка в хранилище не попадут.
'use strict';
const JGLoad = (() => {
  const ROOT = new URL('../', document.currentScript.src).href, FILES = 'jg-files', META = 'jg-meta', FONTS = 'jg-fonts', KEY = (p, h) => `${ROOT}${p}?h=${h}`;
  const TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', woff2: 'font/woff2', webmanifest: 'application/manifest+json', mp3: 'audio/mpeg', wasm: 'application/wasm' };
  const ok = () => 'serviceWorker' in navigator && 'caches' in window && !!(window.crypto && crypto.subtle), hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
  const meta = async (k) => { const r = await (await caches.open(META)).match(ROOT + k); return r ? r.json() : null; }, put = async (k, v) => (await caches.open(META)).put(ROOT + k, new Response(JSON.stringify(v), { headers: { 'content-type': 'application/json' } }));
  let busy = null, S = { got: 0, all: 0, core: false, done: false, err: '' }; const subs = new Set(), say = () => subs.forEach((f) => { try { f(S); } catch (e) { /* экран закрыт */ } });
  async function register() { const r = await navigator.serviceWorker.register(`${ROOT}sw.js`, { scope: ROOT, updateViaCache: 'none' }); await navigator.serviceWorker.ready; return r; }
  const tell = () => new Promise((yes) => { const w = navigator.serviceWorker.controller; if (!w) return yes(); const c = new MessageChannel(); c.port1.onmessage = () => yes(); w.postMessage('map', [c.port2]); setTimeout(yes, 800); });
  async function one(cache, p, [h, size]) {
    const url = ROOT + p.replace(/(^|\/)index\.html$/, '$1'); // у папок адрес без index.html: иначе сайт отвечает переадресацией
    const r = await fetch(`${url}?h=${h}`, { cache: 'no-store', credentials: 'same-origin' }); if (!r.ok) throw new Error('http ' + r.status);
    const b = await r.arrayBuffer(); if (hex(await crypto.subtle.digest('SHA-256', b)).slice(0, 12) !== h) throw new Error(p === 'index.html' && STAGE ? 'gate' : 'hash');
    await cache.put(KEY(p, h), new Response(b, { headers: { 'content-type': TYPE[p.split('.').pop()] || 'application/octet-stream', 'content-length': String(b.byteLength) } })); return size;
  }
  async function pull(cache, list, n) {
    let i = 0, bad = 0, gate = 0, full = 0; const fail = [];
    const go = async () => { while (i < list.length && !full && !gate) { const f = list[i++]; try { const n9 = await one(cache, f[0], f[1]); S.got += n9; say(); } catch (e) { if (e.message === 'gate') gate = 1; else if (e.name === 'QuotaExceededError') full = 1; else { fail.push(f); if (++bad > 25 && bad > list.length / 20) return; } } } };
    await Promise.all(Array.from({ length: n }, go)); if (gate) throw new Error('gate'); if (full) throw new Error('full'); return fail.concat(list.slice(i));
  }
  const retry = async (cache, list, n) => { let left = list; for (let k = 0; k < 3 && left.length; k++) { if (k) await new Promise((r) => setTimeout(r, 900 * k)); left = await pull(cache, left, n); } if (left.length) throw new Error('net'); };
  // ---------- вход: код из Telegram меняется на длинный ключ этого телефона ----------
  const STAGE = /(^|\.)jackson-games-preview\.pages\.dev$/.test(location.hostname) || /[?&]stage=1(&|$)/.test(location.search), API = STAGE ? 'https://jackson-games-staging.komutatorcisco.workers.dev/app' : 'https://jackson-games.komutatorcisco.workers.dev/app', ACC = 'jg.app.acc';
  const acc = () => { try { return JSON.parse(localStorage.getItem(ACC)) || null; } catch (e) { return null; } }, setAcc = (a) => { try { if (a) localStorage.setItem(ACC, JSON.stringify(a)); else localStorage.removeItem(ACC); } catch (e) { /* без памяти */ } };
  const ask = (b) => fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }).then((r) => r.json());
  // тестовый сайт закрыт: странице игры нужен пропуск, его даёт сервер вместе с входом
  const enter = async (pass) => (pass ? (await fetch(`${ROOT}beta-in`, { method: 'POST', credentials: 'same-origin', body: pass })).ok : true);
  async function login(code) { let r; try { r = await ask({ act: 'login', code }); if (r.ok) await enter(r.pass); } catch (e) { return { ok: false, error: 'net' }; } if (r.ok) setAcc({ tok: r.tok, nick: r.nick }); return r; }
  async function renew() { const a = acc(); if (!a) return false; try { const r = await ask({ act: 'pass', tok: a.tok }); return !!(r.ok && r.pass && await enter(r.pass)); } catch (e) { return false; } }

  // буквы, которых нет у нас в папке fonts: те же, что подключает index.html
  async function fonts(html) {
    try {
      const c = await caches.open(FONTS), css = [...html.matchAll(/<link[^>]+href="(https:\/\/fonts\.googleapis\.com\/css2[^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&'));
      for (const u of css) { if (await c.match(u)) continue; const t = await (await fetch(u)).text(), L = [...t.matchAll(/\/\* (cyrillic|latin) \*\/[^}]*?url\((https:[^)]+)\)/g)].map((m) => m[2]);
        await Promise.all([...new Set(L)].map(async (f) => { if (!(await c.match(f))) { const r = await fetch(f); if (r.ok) await c.put(f, r); } })); await c.put(u, new Response(t, { headers: { 'content-type': 'text/css; charset=utf-8', 'access-control-allow-origin': '*' } })); }
    } catch (e) { /* останутся системные буквы */ }
  }
  // открыть скачанную версию и выбросить файлы прежней. Только на странице запуска: игра не должна поменяться на ходу
  async function promote() {
    const n = await meta('next'); if (!n) return !!(await meta('active')); await put('active', n); await (await caches.open(META)).delete(ROOT + 'next'); await tell();
    const c = await caches.open(FILES), keep = new Set(Object.entries(n.map).map(([p, h]) => KEY(p, h))); for (const r of await c.keys()) if (!keep.has(r.url)) await c.delete(r); return true;
  }
  // скачать недостающее. first — первая установка: как только хватает для запуска, версию сразу открываем
  function run({ first = false } = {}) {
    if (busy) return busy; S.err = '';
    busy = (async () => {
      let L; const r = await fetch(`${ROOT}app/files.json?t=${Date.now()}`, { cache: 'no-store' }); if (!r.ok) throw new Error('net'); L = await r.json(); if (!L.core || !L.more) throw new Error('net');
      const act = await meta('active'), c = await caches.open(FILES), have = new Set((await c.keys()).map((x) => x.url)), miss = (o) => Object.entries(o).filter(([p, f]) => !have.has(KEY(p, f[0]))), sum = (l) => l.reduce((a, [, f]) => a + f[1], 0);
      const core = miss(L.core), more = miss(L.more); S.all = sum(Object.entries(L.core)) + sum(Object.entries(L.more)); S.got = S.all - sum(core) - sum(more); S.core = !!act; S.done = !!act && act.v === L.v && !more.length && !core.length; S.fresh = !!act && act.v !== L.v; say(); if (S.done) return S;
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      const grab = async () => { core.sort((a, b) => (a[0] === 'index.html' ? -1 : b[0] === 'index.html' ? 1 : 0)); await retry(c, core.slice(0, 1), 1); await retry(c, core.slice(1), 10); };
      if (core.length) { try { await grab(); } catch (e) { if (e.message !== 'gate' || !(await renew())) throw e; S.got = S.all - sum(core) - sum(more); await grab(); } }
      const map = {}; Object.entries({ ...L.core, ...L.more }).forEach(([p, f]) => { map[p] = f[0]; }); if (!act || act.v !== L.v) { await put('next', { v: L.v, map }); if (first || !act) await promote(); } S.core = true; say();
      const ix = await c.match(KEY('index.html', L.core['index.html'][0])); if (ix) await fonts(await ix.text());
      await retry(c, more, 24); S.done = true; say(); return S;
    })().catch((e) => { S.err = ['gate', 'full'].includes(e.message) ? e.message : 'net'; say(); return S; }).finally(() => { busy = null; });
    return busy;
  }
  return { STAGE, ask, acc, setAcc, login, ok, register, promote, run, ready: async () => !!(await meta('active')), on: (f) => { subs.add(f); return () => subs.delete(f); }, get state() { return S; }, get busy() { return !!busy; }, ROOT };
})();
