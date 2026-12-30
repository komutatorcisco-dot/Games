// Игра без интернета: отдаёт скачанные файлы приложению с иконки телефона (страницы app/ и ?app=1). Обычную игру и Telegram не трогает.
// Скачивает и обновляет файлы app/load.js: хранилище jg-files (адрес?h=отпечаток), какая версия открыта — jg-meta / active.
'use strict';
const ROOT = new URL('./', self.location).href, FILES = 'jg-files', META = 'jg-meta', FONTS = 'jg-fonts';
let map = null, cache = null; const mine = new Map();
const isApp = (u) => { try { const x = new URL(u); return x.href.startsWith(ROOT + 'app/') || /[?&]app=1(&|$)/.test(x.search); } catch (e) { return false; } };
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('message', (e) => { if (e.data === 'map') { map = null; if (e.ports[0]) e.ports[0].postMessage(1); } });
async function active() {
  if (map) return map;
  try { const r = await (await caches.open(META)).match(ROOT + 'active'), d = r && await r.json(); map = d && d.map ? d : { v: '', map: {} }; } catch (e) { return { v: '', map: {} }; }
  if (!map.v) { const m = map; map = null; return m; } return map;
}
async function saved(path) { const m = await active(), h = m.map[path]; if (!h) return null; if (!cache) cache = await caches.open(FILES); return cache.match(`${ROOT}${path}?h=${h}`); }
async function fromApp(e, u) {
  if (e.request.mode === 'navigate') return isApp(u.href);
  if (!e.clientId) return false; if (mine.has(e.clientId)) return mine.get(e.clientId);
  const c = await self.clients.get(e.clientId); if (!c) return false; const yes = isApp(c.url); if (mine.size > 50) mine.clear(); mine.set(e.clientId, yes); return yes;
}
const soon = (req, ms) => new Promise((ok, no) => { const t = setTimeout(() => no(new Error('slow')), ms); fetch(req).then((r) => { clearTimeout(t); ok(r); }, (x) => { clearTimeout(t); no(x); }); });
async function serve(e, u) {
  if (/^\?h=[0-9a-f]{12}$/.test(u.search) || !(await fromApp(e, u))) return fetch(e.request); // ?h= — скачивает сам app/load.js
  let path = decodeURIComponent(u.href.slice(ROOT.length).split(/[?#]/)[0]);
  if (path === 'app/files.json') return fetch(e.request);
  if (path === 'js/build.js') { const m = await active(); return new Response(`window.BUILD='приложение ${m.v}';`, { headers: { 'content-type': 'text/javascript; charset=utf-8' } }); }
  if (path === '' || path === 'app/') path += 'index.html';
  // страница запуска: сначала свежая с сайта, без сети или на медленной — сохранённая
  if (path === 'app/index.html' || path === 'app/load.js') { const old = await saved(path); if (!old) return fetch(e.request); if (!self.navigator.onLine) return old; try { const r = await soon(e.request, 2500); return r.ok ? r : old; } catch (x) { return old; } }
  const r = await saved(path); if (r) return r;
  if (path === 'index.html') return Response.redirect(ROOT + 'app/', 302); // ещё не скачано
  return fetch(e.request);
}
async function font(e) {
  const c = await caches.open(FONTS), old = await c.match(e.request.url); if (old) return old; return fetch(e.request);
}
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return; const u = new URL(e.request.url);
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) { e.respondWith(font(e)); return; }
  if (u.href.startsWith(ROOT)) e.respondWith(serve(e, u));
});
