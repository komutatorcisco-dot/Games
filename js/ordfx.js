// Искры, волны и вспышки в матче по приказам. Один холст поверх поля; рисует, только пока есть что показать.
'use strict';
const OrdFx = (() => {
  const COL = [['#ff4d5a', '#ffb347', '#fff1c9'], ['#35e07f', '#b9ffcf', '#ffffff'], ['#4b93ff', '#a8ccff', '#ffffff']];
  let cv = null, g = null, W = 0, H = 0, P = [], raf = 0, t0 = 0;
  const R = (a, b) => a + Math.random() * (b - a), any = (L) => L[Math.floor(Math.random() * L.length)], calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden;
  function on(box) {
    if (!box || calm()) return false; if (!cv || cv.parentNode !== box) { stop(); cv = document.createElement('canvas'); cv.className = 'od-fx'; box.appendChild(cv); g = cv.getContext('2d'); W = 0; }
    const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return false; if (w !== W || h !== H) { const d = Math.min(2, window.devicePixelRatio || 1); W = w; H = h; cv.width = w * d; cv.height = h * d; g.setTransform(d, 0, 0, d, 0, 0); } return true;
  }
  function go() { if (P.length > 260) P.splice(0, P.length - 260); if (!raf) { t0 = performance.now(); raf = requestAnimationFrame(step); } }
  function stop() { cancelAnimationFrame(raf); raf = 0; P = []; if (cv) cv.remove(); cv = g = null; }
  function step(t) {
    raf = 0; if (!cv || !cv.isConnected) return stop(); const d = Math.min(0.04, (t - t0) / 1000); t0 = t; g.clearRect(0, 0, W, H); g.lineCap = 'round'; g.globalCompositeOperation = 'lighter';
    P = P.filter((p) => { if ((p.w = (p.w || 0) - d) > 0) return true; if ((p.l -= d) <= 0) return false; const k = p.l / p.m; g.globalAlpha = Math.min(1, k * (p.a || 1.6));
      if (p.k === 'ring') { const e = 1 - k * k; g.strokeStyle = p.c; g.lineWidth = p.s * k + 0.5; g.beginPath(); g.ellipse(p.x, p.y, p.r * e, p.r * e * (p.f || 1), 0, 0, 7); g.stroke(); return true; }
      if (p.k === 'band') { const y = p.y0 + (p.y1 - p.y0) * (1 - k), q = g.createLinearGradient(0, y - 80, 0, y + 80); q.addColorStop(0, p.c + '00'); q.addColorStop(0.5, p.c + '8c'); q.addColorStop(1, p.c + '00'); g.fillStyle = q; g.fillRect(0, y - 80, W, 160); return true; }
      p.vx *= 1 - p.dr * d; p.vy = p.vy * (1 - p.dr * d) + (p.gr || 0) * d; p.x += p.vx * d; p.y += p.vy * d;
      if (p.k === 'line') { const n = Math.hypot(p.vx, p.vy) || 1, L = Math.min(p.n, n * 0.09); g.strokeStyle = p.c; g.lineWidth = p.s; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx / n * L, p.y - p.vy / n * L); g.stroke(); } else { g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.s * k, 0, 7); g.fill(); } return true; });
    g.globalAlpha = 1; if (P.length) raf = requestAnimationFrame(step);
  }
  const add = (p) => { p.m = p.l; P.push(p); };
  // приказ отдан: давление — огонь вперёд, скорость — полосы ветра, контроль — круги по полю. me — наш, летит вверх
  function order(box, c, me) {
    if (!on(box)) return; const C = COL[c], u = me ? -1 : 1, y0 = me ? H : 0; add({ k: 'band', l: 0.8, c: C[0], y0, y1: me ? H * 0.1 : H * 0.9 });
    if (c === 0) for (let i = 0; i < 46; i++) add({ k: 'dot', w: R(0, 0.4), l: R(0.5, 1.1), c: any(C), x: R(0, W), y: y0 + u * R(0, 60), vx: R(-40, 40), vy: u * R(190, 520), s: R(2, 6), dr: 0.9 });
    else if (c === 1) for (let i = 0; i < 34; i++) add({ k: 'line', w: R(0, 0.35), l: R(0.4, 0.7), c: any(C), x: R(0, W), y: y0, vx: u * R(20, 90), vy: u * R(700, 1300), s: R(1.5, 3.5), n: 110, dr: 0.2 });
    else for (let i = 0; i < 4; i++) add({ k: 'ring', w: i * 0.16, l: 0.95, c: C[i % 2], x: W / 2, y: me ? H * 0.72 : H * 0.28, r: W * 0.62, f: 0.62, s: 7 });
    go();
  }
  // карточки столкнулись: вспышка, кольцо и искры цветом победившей
  function hit(box, c, x, y) {
    if (!on(box)) return; const C = COL[c]; for (const [r, w] of [[150, 0], [230, 0.07]]) add({ k: 'ring', w, l: 0.5, c: w ? C[0] : '#ffffff', x, y, r, s: 10 }); for (let i = 0; i < 52; i++) { const a = R(0, 6.28), v = R(160, 760); add({ k: i % 3 ? 'line' : 'dot', l: R(0.35, 0.85), c: any(C), x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: i % 3 ? R(1.5, 3.5) : R(2, 5), n: 46, dr: 2.4, gr: 520 }); } go();
  }
  // голевой момент: полосы сходятся к воротам
  function rush(box, me) {
    if (!on(box)) return; const C = me ? ['#c6ff3d', '#ffffff'] : ['#ff5364', '#ffd0d4'], x = W / 2, y = me ? H * 0.12 : H * 0.9; for (let i = 0; i < 44; i++) { const a = R(0, 6.28), r = R(0.6, 1) * H * 0.7, v = R(700, 1100); add({ k: 'line', w: R(0, 0.45), l: R(0.3, 0.55), c: any(C), x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, vx: -Math.cos(a) * v, vy: -Math.sin(a) * v, s: R(1.5, 3), n: 90, dr: 0 }); } go();
  }
  // гол: салют из-за ворот и бумажки
  function goal(box, me) { if (!on(box)) return; const C = me ? ['#c6ff3d', '#ffe04a', '#ffffff'] : ['#ff5364', '#ff9aa4']; for (let n = 0; n < (me ? 3 : 1); n++) { const x = W * [0.5, 0.2, 0.8][n], y = H * (me ? 0.3 : 0.7); add({ k: 'ring', w: n * 0.22, l: 0.6, c: C[0], x, y, r: 120, s: 8 }); for (let i = 0; i < 44; i++) { const a = R(0, 6.28), v = R(120, 480); add({ k: i % 2 ? 'dot' : 'line', w: n * 0.22, l: R(0.7, 1.4), c: any(C), x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: R(2, 4.5), n: 26, dr: 1.3, gr: 260 }); } } go(); }
  return { order, hit, rush, goal, stop, n: () => P.length };
})();
