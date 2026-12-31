// Плавность всей игры. Экраны перерисовываются целиком, поэтому перед перерисовкой запоминаем, что где стояло,
// а после неё доводим до нового: цифры досчитываются, полоски дотягиваются, строки переезжают, окна закрываются, а не исчезают.
// Только transform и opacity, без постоянных анимаций. При «уменьшить движение» в системе всё выключено.
'use strict';

const Move = (() => {
  const OUT = 'cubic-bezier(.22,.9,.3,1)', calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches, on = () => !calm() && !document.hidden && !!Element.prototype.animate;
  const an = (el, f, o) => { if (!el || !on()) return null; try { return el.animate(f, { duration: 260, easing: OUT, ...o }); } catch (e) { return null; } };
  // ---- цифры: «7,5 млн €» → «6,9 млн €» ----
  const U = { 'тыс.': 1e3, 'млн': 1e6, 'млрд': 1e9 }, RE = /^(\D*?)(-?\d[\d\s\u00a0]*(?:,\d+)?)(\s*)(тыс\.|млн|млрд)?(.*)$/;
  const read = (t) => { const m = RE.exec(String(t).trim()); if (!m) return null; const n = m[2].trim(); return { a: m[1], v: parseFloat(n.replace(/[\s\u00a0]/g, '').replace(',', '.')) * (U[m[4]] || 1), d: (n.split(',')[1] || '').length, u: m[4] || '', z: m[5].trim(), s: /\d[\s\u00a0]\d/.test(n) }; };
  function word(v, x, y) { // промежуточное число той же записью
    const big = x.u || y.u, a = Math.abs(v), u = !big ? '' : x.u === y.u ? x.u : a >= 1e9 ? 'млрд' : a >= 1e6 ? 'млн' : a >= 1e3 ? 'тыс.' : '', n = v / (U[u] || 1), d = u === y.u ? y.d : 0;
    return `${y.a}${n.toFixed(d).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, (m, p, i, s) => ((!x.s && !y.s) || (s.includes(',') && i > s.indexOf(',')) ? '' : ' '))}${u ? ' ' + u : ''}${y.z ? ' ' + y.z : ''}`;
  }
  function roll(el, was, o = {}) {
    if (!el || el.childElementCount || !on()) return; const now = el.textContent, x = read(was), y = read(now); if (was === now || !x || !y || x.a !== y.a || x.z !== y.z || x.v === y.v) return;
    const t0 = performance.now() + (o.delay || 0), D = o.dur || 480; let put = word(x.v, x, y); el.textContent = put;
    const step = (t) => { if (!el.isConnected || el.textContent !== put) return; const q = Math.max(0, Math.min(1, (t - t0) / D)), e = 1 - (1 - q) ** 3; put = q >= 1 ? now : word(x.v + (y.v - x.v) * e, x, y); el.textContent = put; if (q < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step); if (o.tint) an(el, [{ color: y.v > x.v ? '#a9ecb4' : '#ff9d9d' }, { color: getComputedStyle(el).color }], { duration: 900, delay: o.delay || 0 });
  }
  // ---- слепок экрана ----
  const NUM = '.ck-hd > em, .nx9 > strong, .fm-top .fm-cur > b', ROW = '.ck-ls > *, .sp31l > *, .sp31f > div, .lf-l > *, .ck-way9 > *, .fm-q', BAR = '[style*="width:"]';
  const key = (el) => { const b = el.querySelector('b'); return `${el.tagName}|${(el.dataset && el.dataset.a) || ''}|${b ? b.textContent : ''}`; };
  function rows(root) {
    const M = new Map(), L = root.querySelectorAll(ROW); if (L.length > 90) return M;
    L.forEach((el) => { const r = el.getBoundingClientRect(); if (r.height && r.bottom > -150 && r.top < innerHeight + 150) { const k = key(el); M.set(k, M.has(k) ? null : { el, r }); } }); return M;
  }
  const bars = (root) => [...root.querySelectorAll(BAR)].filter((e) => /%$/.test(e.style.width)).slice(0, 60);
  const snap = (root) => (root && on() ? { n: [...root.querySelectorAll(NUM)].map((e) => e.textContent), b: bars(root).map((e) => e.style.width), r: rows(root) } : null);
  // same — экран тот же самый, изменилось только содержимое
  function play(root, was, same, o = {}) {
    if (!root || !was || !on()) return; const N = [...root.querySelectorAll(NUM)], B = bars(root); if (N.length === was.n.length) N.forEach((e, i) => roll(e, was.n[i], { delay: o.wait || 0, tint: e.matches('.ck-hd > em') }));
    if (!same) { B.forEach((e) => { if (e.tagName !== 'DIV') an(e, [{ transform: 'scaleX(0)', transformOrigin: '0 50%' }, { transform: 'none', transformOrigin: '0 50%' }], { duration: 560, delay: 90, fill: 'backwards' }); }); return; }
    if (B.length === was.b.length) B.forEach((e, i) => { if (was.b[i] !== e.style.width) an(e, [{ width: was.b[i] }, { width: e.style.width }], { duration: 520 }); });
    const M = rows(root), gone = [...was.r].filter(([k, x]) => x && !M.has(k)), come = [...M].filter(([k, x]) => x && !was.r.has(k)); let i = 0;
    M.forEach((x, k) => { const w = x && was.r.get(k); if (!w) return; const dx = w.r.left - x.r.left, dy = w.r.top - x.r.top; if (Math.abs(dx) + Math.abs(dy) > 2 && Math.abs(dy) < 900) an(x.el, [{ transform: `translate3d(${dx}px,${dy}px,0)` }, { transform: 'none' }], { duration: 340 }); });
    if (M.size && come.length <= 6) come.forEach(([, x]) => an(x.el, [{ opacity: 0, transform: 'translate3d(0,14px,0) scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: 60 + 45 * i++, fill: 'backwards' }));
    if (gone.length <= 2) gone.forEach(([, x]) => { if (x.el.querySelector('canvas')) return; const h = host(root), r = x.r; Object.assign(x.el.style, { position: 'absolute', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, margin: 0 }); h.appendChild(x.el); bye(h, x.el, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translate3d(-46px,0,0)' }], 220); });
  }
  // картинки, которые остались на экране, не создаём заново: иначе лица и гербы мигают при каждой перерисовке
  // Перерисовка без моргания: шапки и картинки, которые не изменились, остаются теми же узлами. Ключ — каким блок был сразу после рисования
  // (потом у него может догрузиться крупное фото). У картинок svg в Safari нет naturalWidth, поэтому смотрим только на complete.
  const KEEP = '.hr28, .ck-hd', src9 = (e) => e._k9 || (e._k9 = e.outerHTML.replace(/\bcm[a-z]\d+/g, 'cm')), all9 = (root) => [...(root.matches(KEEP) ? [root] : []), ...root.querySelectorAll(KEEP), ...root.querySelectorAll('img')];
  const mark = (root) => { if (root) all9(root).forEach(src9); };
  const pics = (...R) => { const M = new Map(); R.forEach((root) => { if (root) all9(root).forEach((e) => { if (e.tagName === 'IMG' && !e.complete) return; const k = src9(e); if (!M.has(k)) M.set(k, []); M.get(k).push(e); }); }); return M; };
  // лицо показывается по событию загрузки, а у готовой картинки оно второй раз не придёт: включаем сами, иначе вместо лица остаётся футболка
  const lit = (root) => root.querySelectorAll('.cm-fc:not(.on) > img').forEach((e) => { if (e.complete && e.naturalWidth > 2) e.parentNode.classList.add('on'); });
  const keep = (M, root) => { if (!root) return; const L = all9(root); L.forEach(src9); if (!M || !M.size) return; const put = (e) => { const A = M.get(src9(e)); let o = A && A.shift(); while (o && o.isConnected) o = A.shift(); if (o) e.replaceWith(o); return !!o; }; L.filter((e) => e.tagName !== 'IMG').forEach((e) => { put(e); }); L.forEach((e) => { if (e.tagName === 'IMG' && root.contains(e)) put(e); }); lit(root); };
  // Картинки, которые уже показывали: экран открыли снова — лица и гербы берём готовыми, а не грузим ещё раз. Держим последние 900
  const POOL = new Map();
  const stash = (M) => { if (!M) return; M.forEach((L, k) => { if (!L.length || L[0].tagName !== 'IMG') return; const S = POOL.get(k) || new Set(); POOL.delete(k); L.forEach((e) => { if (S.size < 4 && !(e.naturalWidth < 2)) S.add(e); }); POOL.set(k, S); }); for (const k of POOL.keys()) { if (POOL.size <= 900) break; POOL.delete(k); } };
  const reuse = (root) => { if (root && POOL.size) root.querySelectorAll('img').forEach((e) => { if (e.complete && e.naturalWidth) return; const S = POOL.get(src9(e)); if (S) for (const o of S) if (!o.isConnected) { S.delete(o); e.replaceWith(o); break; } }); if (root) lit(root); };
  // ---- уходящее: старый узел доигрывает поверх и убирается ----
  function host(root) { const h = document.createElement('div'); h.className = 'ck mv-gh'; h.setAttribute('aria-hidden', 'true'); h.style.cssText = root.id === 'career-app' ? root.style.cssText : ''; document.body.appendChild(h); return h; }
  function bye(h, el, f, dur) { const a = an(el, f, { duration: dur, fill: 'forwards', easing: 'cubic-bezier(.4,0,.6,1)' }), end = () => h.remove(); if (a) a.onfinish = end; setTimeout(end, dur + 120); if (!a) end(); }
  let dragY = 0;
  // окно закрыли (mode 'down') или сменили на другую сцену ('fade')
  function sheetOut(root, node, y, mode) {
    if (!node || !on() || node.querySelector('canvas')) { dragY = 0; return; } const h = host(root), w = document.createElement('div'); w.className = 'ck-shw on still'; h.appendChild(w); node.style.transform = '';
    if (mode === 'down') { const g = document.createElement('div'); g.className = 'bg'; w.appendChild(g); an(g, [{ opacity: 1 - Math.min(0.7, dragY / 500) }, { opacity: 0 }], { duration: 230, fill: 'forwards' }); }
    w.appendChild(node); node.scrollTop = y; const H = node.offsetHeight || 500;
    bye(h, node, mode === 'down' ? [{ transform: `translate3d(0,${dragY}px,0)` }, { transform: `translate3d(0,${H}px,0)` }] : [{ opacity: 1 }, { opacity: 0 }], mode === 'down' ? 240 : 320); dragY = 0;
  }
  // содержимое приезжает с той стороны, куда идём: 1 — справа, −1 — слева, 0 — снизу
  const come = (el, d, o) => an(el, [{ opacity: 0, transform: d ? `translate3d(${d * 30}px,0,0)` : 'translate3d(0,14px,0)' }, { opacity: 1, transform: 'none' }], { duration: 280, ...o });
  // ---- окно тянется вниз пальцем ----
  let D = null; const FULL = '.dl31w, .cer, .ct9, .ps9, .hs9';
  document.addEventListener('touchstart', (e) => {
    D = null; const t = e.target, n = t.closest && t.closest('#career-app .ck-sh'); if (!n || e.touches.length > 1 || n.matches(FULL) || n.scrollTop > 0 || t.closest('input, textarea, select, canvas, .dg')) return; const x = n.querySelector(':scope > .x'); if (!x || !x.offsetWidth) return;
    for (let q = t; q && q !== n; q = q.parentElement) if (q.scrollTop > 0) return; D = { n, x, x0: e.touches[0].clientX, y0: e.touches[0].clientY, t: e.timeStamp, y: 0, go: 0 };
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (!D) return; if (!D.n.isConnected) { D = null; return; } const y = e.touches[0].clientY - D.y0, dx = Math.abs(e.touches[0].clientX - D.x0);
    if (!D.go) { if (Math.abs(y) < 8 && dx < 8) return; if (y < 0 || dx > y) { D = null; return; } D.go = 1; D.y0 += 8; }
    if (e.cancelable) e.preventDefault(); D.v = (y - D.y) / Math.max(1, e.timeStamp - D.t); D.t = e.timeStamp; D.y = Math.max(0, y - 8); D.n.style.transform = `translate3d(0,${D.y}px,0)`; const g = D.n.previousElementSibling; if (g) g.style.opacity = 1 - Math.min(0.7, D.y / 500);
  }, { passive: false });
  const drop = () => { const d = D; D = null; if (!d || !d.go || !d.n.isConnected) return; const g = d.n.previousElementSibling; if (d.y > 120 || (d.v > 0.55 && d.y > 30)) { dragY = d.y; d.x.click(); setTimeout(() => { dragY = 0; }, 0); return; } d.n.style.transform = ''; if (g) g.style.opacity = ''; an(d.n, [{ transform: `translate3d(0,${d.y}px,0)` }, { transform: 'none' }], { duration: 260 }); };
  document.addEventListener('touchend', drop); document.addEventListener('touchcancel', drop);
  return { on, pics, keep, mark, stash, reuse, an, roll, snap, play, sheetOut, come, read, word };
})();
if (typeof module !== 'undefined') module.exports = Move;
