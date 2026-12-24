// Матч карьеры на плоском поле: мы атакуем вверх. Команды держат строй, прессингуют, отдают пас открытому, теряют и отбирают мяч;
// событие минуты (гол, сейв, мимо) разыгрывается до конца, и только потом меняется счёт. Правил карьеры здесь нет.
// Логика отдельно от рисования: CareerPitch(null, o) работает без экрана (tests/career-pitch.test.js).
// o: { form(), kits: [[цвет, второй] ×2], num(сторона, i), name(сторона, i), idx(id), hold(): 0 играем, 1 стоим, 2 не видно, sp(), push(), tac(сторона): p прессинг, k контроль, c контратака, edge: 0…1 }
'use strict';
const CareerPitch = (cv, o, rnd = Math.random) => {
  const W = 68, H = 105, cl = (v, a, b) => Math.max(a, Math.min(b, v)), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const form = (f) => { const L = [[4, 50]]; f.split('-').map(Number).forEach((n, l) => { for (let i = 0; i < n; i++) { const d = Math.abs(i - (n - 1) / 2); L.push([[25, 47, 69][l] + (l === 0 && d > 1 ? 5 : l === 2 && d < 0.6 ? 3 : 0), 50 + (i - (n - 1) / 2) * (n > 4 ? 19 : n > 3 ? 24 : 29)]); } }); return L; };
  // свои метры: a — от своих ворот вперёд, x — слева направо глазами команды
  const up = (sd, a) => (sd ? H - a : a), side = (sd, x) => (sd ? W - x : x);
  const P = [o.form(), '4-3-3'].map((f, sd) => form(f).map(([a, b], i) => ({ sd, i, a: a * 1.05, b: b / 100 * W, x: side(sd, b / 100 * W), y: up(sd, Math.min(50, a * 0.72)), vx: 0, vy: 0, go: null, rx: 0, ry: 0, rt: 0, st: 0, sb: 4 })));
  const B = { x: W / 2, y: H / 2, z: 0, h: P[0][Math.min(10, 9)], f: null, t0: 0, next: 900, free: 0 }, st = { pass: 0, lost: 0, poss: [0, 0] };
  const tac = (sd) => (o.tac ? o.tac(sd) : ''); let calm0 = 0, was = -1, swT = -1e9, T = 0, seq = [], mode = 'kick', kt = 500, kr = 0, ks = 0, cele = null, net = 0, netT = -1e9, pc = null;
  const prog = (sd, y) => (sd ? H - y : y), after = (ms, fn) => seq.push([T + ms, fn]), foes = (p) => P[1 - p.sd];
  const near = (L, q, skip = () => false) => { let m = null, d = 1e9; L.forEach((p) => { if (skip(p)) return; const k = dist(p, q); if (k < d) { d = k; m = p; } }); return [m, d]; };
  // насколько линия паса закрыта: ближайший соперник к отрезку
  const lane = (a, b, L) => { let m = null, d = 1e9; const dx = b.x - a.x, dy = b.y - a.y, n = dx * dx + dy * dy || 1; L.forEach((p) => { const u = ((p.x - a.x) * dx + (p.y - a.y) * dy) / n; if (u < 0.12 || u > 0.97) return; const k = Math.hypot(a.x + dx * u - p.x, a.y + dy * u - p.y); if (k < d) { d = k; m = p; } }); return [m, d]; };
  const fly = (to, ms, z, end) => { B.f = { x: B.x, y: B.y, z0: B.z, t: T, ms: Math.max(90, ms), z, to, end }; };
  const take = (p, wait = 0) => { B.h = p; B.f = null; B.t0 = T; B.free = 0; B.next = T + wait + 500 + rnd() * 900; };
  const pass = (p, ms, cb) => { const d = dist(B, p); st.pass++; B.to = p; fly(() => [p.x, p.y], ms || 170 + d * 21, d > 26 ? d * 0.07 : 0, () => { take(p); cb && cb(); }); };
  // кому отдать: вперёд, свободному, по открытой линии. Хорошего варианта нет — назад или в сторону
  function choose(p) {
    const F = foes(p), deep = prog(p.sd, p.y) > 80; let best = null, bs = -1e9; const tc = tac(p.sd), br = tc === 'c' && T - swT < 4500; P[p.sd].forEach((q) => { if (q === p || (!q.i && prog(p.sd, p.y) > 34)) return; const d = dist(p, q); if (d < 5 || d > 46) return; const g = prog(p.sd, q.y) - prog(p.sd, p.y), open = near(F, q)[1], ln = lane(p, q, F)[1], v = (deep ? -g : cl(g, -14, br ? 34 : 20)) * (br ? 0.95 : tc === 'k' ? 0.34 : 0.5) - Math.abs(d - (br ? 25 : tc === 'k' ? 12 : 15)) * (tc === 'k' ? 0.5 : 0.32) + Math.min(open, 10) * 1.3 - (ln < 2.4 ? 13 : ln < 4 ? 4 : 0) + rnd() * 7; if (v > bs) { bs = v; best = q; } }); return best;
  }
  function decide(p) {
    const q = choose(p); if (!q) return; const [c, d] = lane(p, q, foes(p)), risk = p.sd ? o.edge : 1 - o.edge; if (c && c.i && d < 2.4 && rnd() < risk * risk * 2.2) { st.lost++; c.go = null; pass(c, 0); st.pass--; return; } pass(q);
  }
  // розыгрыш с центра: мяч возвращают в центр, все бегут на свою половину, свисток только когда обе команды на местах
  const kick = (sd) => { seq = []; cele = null; pc = null; mode = 'kick'; ks = sd; kt = T + 700; kr = 0; P.flat().forEach((p) => { p.go = null; }); B.f = null; B.h = null; B.z = 0; if (Math.hypot(B.x - W / 2, B.y - H / 2) > 1) fly(() => [W / 2, H / 2], 1300, 3, () => {}); };
  const spot = (p) => (p.sd === ks && p.i === 10 ? [W / 2 - 1.5, 51.6] : p.sd === ks && p.i === 9 ? [W / 2 + 6, 50.5] : [W / 2 + (p.b - W / 2) * 0.94, Math.min(p.a * 0.64, p.sd !== ks && Math.abs(p.b - W / 2) < 9 ? 42 : 48)]);
  const cb = (p) => p.i && p.a < 29, df = (p) => p.i && p.a < 40;
  const open = () => { mode = 'play'; cele = null; pc = null; P.flat().forEach((p) => { p.go = null; }); };
  // удар: мяч и вратарь приходят в одну точку при сейве, при голе вратарь не успевает
  function strike(e, p, ms) {
    const g = P[1 - p.sd][0], s = rnd() < 0.5 ? -1 : 1, goal = e.k === 'goal', save = e.k === 'save', gy = up(p.sd, H), d = p.sd ? -1 : 1, tx = W / 2 + s * (goal ? 1.6 + rnd() * 1.5 : save ? 0.6 + rnd() * 2 : 5.4 + rnd() * 3), ty = save ? gy - d * 2.2 : gy + d * (goal ? 1.7 : 2.6);
    g.go = goal ? [W / 2 + (rnd() < 0.45 ? -s : s) * 1.4, gy - d * 1.6, 16] : [save ? tx : W / 2 + s * 3, gy - d * 2, 30]; B.next = 1e12; fly(() => [tx, ty], ms, e.st === 1 ? 2.2 : 0.7, () => {
      if (goal) { net = p.sd ? 2 : 1; netT = T; cele = p; B.h = null; const cx = p.x < W / 2 ? 7 : W - 7, cy = gy - d * 8; p.go = [cx, cy, 17]; P[p.sd].forEach((q, n) => { if (n && q !== p && dist(q, p) < 48) q.go = [cx + (cx < W / 2 ? 1 : -1) * (5 + (n % 3) * 5.4), cy - d * ((n % 4) - 1) * 5.4, 15]; }); }
      else if (save) { take(g, 700); } else { B.h = null; B.free = 1; }
    });
  }
  // событие минуты: мяч у нужной команды, фланг или центр, передача под удар, удар. D — сколько есть до смены счёта
  function play(ev, D) {
    const e = ev[ev.length - 1]; if (!e) return; D *= Math.sqrt(o.sp()); seq = []; open(); const sd = e.side, L = P[sd], id = (v) => { const n = v && !sd ? o.idx(v) : -1; return n > 0 && n < 11 ? L[n] : null; }, far = (q) => H - prog(sd, q.y), pool = L.slice(1).sort((a, b) => far(a) - far(b)), sh = id(e.who) || pool[Math.floor(rnd() * 3)]; let as = id(e.as); if (!as || as === sh) as = pool.filter((q) => q !== sh).slice(0, 5).sort((a, b) => dist(a, B) - dist(b, B))[0];
    const s = as.x < W / 2 ? -1 : 1, gy = (m) => up(sd, H - m), run = (q, x, y, ms) => { q.go = [x, y, cl(Math.hypot(q.x - x, q.y - y) / (ms / 1000) * 1.25, 11, 34)]; }; B.next = 1e12; run(as, W / 2 + s * (13 + rnd() * 9), gy(17 + rnd() * 8), D * 0.44); run(sh, W / 2 - s * (1 + rnd() * 6), gy(10 + rnd() * 6), D * 0.62); pool.filter((q) => q !== as && q !== sh).slice(0, 2).forEach((q, n) => run(q, W / 2 + (n ? 9 : -9), gy(16 + n * 6), D * 0.7));
    if (B.h !== as) pass(as, Math.min(D * 0.22, 220 + dist(B, as) * 20), () => { B.next = 1e12; }); after(D * 0.44, () => { B.f = null; B.h = as; pass(sh, D * 0.17, () => { B.next = 1e12; }); }); after(D * 0.65, () => { B.f = null; B.h = sh; sh.go = null; strike(e, sh, D * 0.16); }); after(D * 0.86 + (e.k === 'goal' ? 1500 : 500) * Math.sqrt(o.sp()), () => (e.k === 'goal' ? kick(1 - sd) : e.k === 'save' ? open() : goalKick(1 - sd)));
  }
  const goalKick = (sd) => { open(); const g = P[sd][0]; B.x = W / 2; B.y = up(sd, 5); B.z = 0; g.x = W / 2; g.y = up(sd, 4); take(g, 300); };
  // решающий момент: игра встаёт, на поле видно, куда можно пойти. q — момент из careermoments.js, цвета вариантов общие с кнопками
  const COL = ['#c6ff3d', '#5ec8ff', '#ffb02e'];
  function scene(q) {
    seq = []; open(); mode = 'piece'; const sd = q.t === 'def' || q.t === 'opn' ? 1 : 0, s = rnd() < 0.5 ? -1 : 1, Y0 = (v) => up(sd, v), U = P[0], F = P[sd], G = P[1 - sd], me = (id) => { const n = id ? o.idx(id) : -1; return n > 0 && n < 11 ? U[n] : null; }, put = (p, x, y, m = 27) => { if (p) p.go = [cl(x, 1.5, W - 1.5), Y0(y), m]; }, marks = [], mark = (n, k, p, a, b, bend = 0) => marks.push({ n, k, p, a: [a[0], Y0(a[1])], b: [cl(b[0], 3, W - 3), Y0(b[1])], bend, c: COL[n] });
    const c = me(q.from) || (sd ? F[9] : U[9]), used = new Set([c]); let bx = W / 2 + s * 8, by = 71, z = 1.22; B.h = null; B.f = null;
    // остальные расходятся по схеме: свои поддерживают, чужие закрывают штрафную
    F.forEach((p) => put(p, p.i ? W / 2 + (p.b - W / 2) * 1.05 : W / 2, p.i ? Math.min(88, p.a * 0.8 + 24) : 14)); G.forEach((p) => { if (!p.i) p.go = [W / 2, Y0(H - 1.8), 27]; else put(p, W / 2 + (p.b - W / 2) * 0.72 + s * 2, H - Math.max(12, p.a * 0.56 + (p.i % 2) * 2)); });
    const at = (n, p, x, y, k, bend) => { if (p && p !== c && !used.has(p)) { used.add(p); put(p, x, y); } mark(n, k, p, [bx, by], k === 'run' ? [x - s * 1, y + 11] : [x, y], bend); };
    if (q.t === 'atk') q.o.forEach((v, n) => { const p = me(v.i); if (v.m === 'run') at(n, p, W / 2 - s * 9, 79, 'run', 5); else if (v.m === 'drib') mark(n, 'drib', p, [bx, by], [bx + s * 9, 88], -4); else if (v.m === 'far') mark(n, 'shot', p, [bx, by], [W / 2 - s * 2, H], 0); else at(n, p, W / 2 - s * 11, 95, 'air', 9); });
    else if (q.t === 'cnr') { bx = s < 0 ? 0.8 : W - 0.8; by = H - 0.8; z = 1.16; [[5, 99.5, 'air', 4], [-9, 98, 'air', 12], [3, 85, 'pass', -5]].forEach(([x, y, k, b], n) => at(n, me(q.o[n].i), W / 2 + s * x, y, k, b * -s)); let e = 0; G.forEach((p) => { if (p.i) { e++; put(p, W / 2 + ((e % 5) - 2) * 6.2, H - 5 - (e % 3) * 5); } }); F.forEach((p, n) => { if (n > 0 && !used.has(p)) put(p, W / 2 + ((n % 4) - 1.5) * 9, n < 5 ? 58 : 84 - (n % 3) * 5); }); }
    else if (q.t === 'fk') { bx = W / 2 + s * (5 + rnd() * 7); by = H - 24; wall(bx, by, G, 0); q.o.forEach((v, n) => { const p = me(v.i); if (v.m === 'fk') { put(p, bx + s * (n ? -4 : 3), by - 4.5); used.add(p); mark(n, 'shot', p, [bx, by], [W / 2 + (n ? 2.6 : -2.6), H], n ? 7 * s : -7 * s); } else at(n, p, W / 2 - s * 12, H - 8, 'air', 8); }); }
    else if (q.t === 'pen' || q.t === 'opn') { bx = W / 2; by = H - 11; z = 1.3; [F, G].forEach((L, g) => L.forEach((p, n) => { if (n) put(p, W / 2 + (n % 2 ? 1 : -1) * (7 + (n * 7 % 5) * 5), H - 21 - ((n + g) % 3) * 6); })); const p = q.t === 'pen' ? me(q.o[0].i) : F[9]; put(p, bx, by - 5); used.add(p); }
    else if (q.t === 'def') { // чужая контратака: координаты считаем от атакующих, наши ворота впереди них
      by = 72; put(c, bx, by - 1.2); put(F[8], W / 2 - s * 13, 77); put(F[10], W / 2 + s * 22, 80); const a = me(q.o[0].i) || U[2], b = me(q.o[2].i) || U[6]; U.forEach((p) => { if (p.i) put(p, W / 2 + (p.b - W / 2) * 0.8, H - Math.max(15, p.a * 0.5 + 4)); }); put(a, bx - s * 1, by + 10); put(b, bx + s * 8, by - 5); mark(0, 'tack', a, [bx - s, by + 9], [bx, by + 1.4]); mark(1, 'back', null, [W / 2 - s * 9, by + 9], [W / 2 - s * 9, H - 11]); mark(2, 'tack', b, [bx + s * 7.4, by - 4.6], [bx + s * 1.2, by - 0.8]); }
    if (q.t !== 'def' && c && q.t !== 'pen' && q.t !== 'opn' && q.t !== 'fk') put(c, bx + (q.t === 'cnr' ? s * 1.2 : 0), by - 1.6);
    const y = Y0(by), gx = W / 2 - bx, gy = Y0(H) - y, n = Math.hypot(gx, gy); if (dist(B, { x: bx, y }) > 2) fly(() => [bx, y], 620, 2, null); else { B.x = bx; B.y = y; } pc = { x: bx, y, ux: gx / n, uy: gy / n, p: c, q, marks, z, sd, t: T };
  }
  const wall = (bx, by, G, sd) => { const gx = W / 2 - bx, gy = H - by, n = Math.hypot(gx, gy), ux = gx / n, uy = gy / n; [2, 3, 6, 7].forEach((i, k) => { G[i].go = [bx + ux * 9.2 - uy * (k - 1.5) * 5, up(sd, by + uy * 9.2 + ux * (k - 1.5) * 5), 28]; }); };
  // удар с места: штрафной и пенальти, чужой тоже
  function shoot(e, D) {
    D *= Math.sqrt(o.sp()); const sd = e.side && e.mt === 'opn' ? 1 : 0, id = sd ? 9 : Math.max(1, o.idx(e.who)), p = P[sd][id]; if (!pc) scene({ t: e.st === 2 ? (sd ? 'opn' : 'pen') : 'fk', o: [{ i: e.who }] }); const Z = pc; Z.marks = []; if (Z.p !== p) Z.p = p; p.go = [Z.x - Z.ux * 5, Z.y - Z.uy * 5, 40]; after(D * 0.3, () => { p.go = [Z.x - Z.ux * 1.2, Z.y - Z.uy * 1.2, 24]; }); after(D * 0.6, () => strike(e, p, D * 0.22)); tailOf(e, D, sd);
  }
  const tailOf = (e, D, sd) => after(D * 0.86 + (e.k === 'goal' ? 1500 : 500) * Math.sqrt(o.sp()), () => (e.k === 'goal' ? kick(1 - sd) : e.k === 'save' ? open() : goalKick(1 - sd)));
  // показать, что вышло из решения тренера
  function run(e, D) {
    if (e.st || !pc || !pc.q) return e.st ? shoot(e, D) : play([e], D); const Z = pc, q = Z.q, M = Z.marks.find((m) => (q.o[m.n] || {}).m === e.m) || { b: [W / 2, H - 14] }, id = (v) => { const n = v ? o.idx(v) : -1; return n > 0 && n < 11 ? P[0][n] : null; }, by = id(e.by); Z.marks = []; const k = Math.sqrt(o.sp()), d = D * k, rest = (t, ev) => after(d * t, () => { play([ev], D * (0.86 - t) / 0.86); });
    if (q.t === 'def') {
      const c = Z.p, L = P[0]; B.h = c; mode = 'play'; B.next = 1e12; pc = null; L.forEach((p) => { p.go = null; });
      if (e.m === 'back') { L.forEach((p) => { if (p.i) p.go = [W / 2 + (p.b - W / 2) * 0.7, Math.max(9, p.a * 0.42), 20]; }); return play([e], D); }
      const a = by || L[2]; a.go = [B.x, B.y, 26]; c.go = [c.x, c.y - 5, 9]; if (e.side) return rest(0.22, e);
      after(d * 0.26, () => { a.go = null; take(a); B.next = 1e12; c.go = null; }); if (e.k === 'goal') return rest(0.34, e); return after(d * 0.7, () => { open(); B.next = T + 400; });
    }
    const c = Z.p, tg = by || c, [tx, ty] = M.b; mode = 'play'; pc = null; B.next = 1e12; B.h = c; const far = e.m === 'far', drib = e.m === 'drib', sx = drib ? tx : cl(tx, W / 2 - 13, W / 2 + 13), foe = near(P[1], { x: tx, y: ty }, (p) => !p.i)[0];
    if (e.k === 'lost' || e.side) { if (!drib && !far) { tg.go = [sx, ty, 24]; after(d * 0.12, () => { foe.go = [sx, ty - 2, 26]; pass(foe, d * 0.2, () => { B.next = 1e12; foe.go = null; }); }); } else { c.go = [tx, ty - 4, 15]; foe.go = [(c.x + tx) / 2, (c.y + ty) / 2, 24]; after(d * 0.3, () => { take(foe); foe.go = null; B.next = 1e12; }); } return e.side ? rest(0.36, e) : after(d * 0.62, () => { open(); B.next = T + 500; }); }
    if (far) { after(d * 0.3, () => strike(e, c, d * 0.34)); } else if (drib) { c.go = [tx, ty, 21]; if (foe) foe.go = [tx - 5, ty - 3, 13]; after(d * 0.56, () => { c.go = null; strike(e, c, d * 0.24); }); } else { tg.go = [sx, ty, 25]; after(d * 0.16, () => pass(tg, d * 0.3, () => { B.next = 1e12; })); after(d * 0.58, () => { B.f = null; B.h = tg; tg.go = null; strike(e, tg, d * 0.22); }); }
    tailOf(e, d, 0);
  }
  // открывание: раз в полсекунды игрок рядом с мячом сравнивает точки вокруг себя и бежит туда, где свободно и видно мяч
  function support(p, x, a, lim) {
    if (T > p.st) {
      p.st = T + 420 + rnd() * 380; const F = foes(p); let bs = -1e9; for (let i = 0; i < 9; i++) { const u = cl(x + ((i % 3) - 1) * 8, 3, W - 3), v = cl(a + (Math.floor(i / 3) - 1) * 7, 10, lim), q = { x: side(p.sd, u), y: up(p.sd, v) }, d = dist(q, B), s = Math.min(9, near(F, q)[1]) * 1.2 + Math.min(6, lane(B, q, F)[1]) * 1.3 + (v - a) * 0.2 - Math.abs(d - 15) * 0.25 - dist(q, p) * 0.12 - (near(P[p.sd], q, (m) => m === p)[1] < 7 ? 6 : 0) + (i === p.sb ? 1.5 : 0); if (s > bs) { bs = s; p.sb = i; } }
    }
    return [x + ((p.sb % 3) - 1) * 8, cl(a + (Math.floor(p.sb / 3) - 1) * 7, 10, lim)];
  }
  function step(dt) {
    const q = Math.sqrt(o.sp()); T += dt * 1000 * q; const due = seq.filter((x) => T >= x[0]); if (due.length) { seq = seq.filter((x) => T < x[0]); due.forEach((x) => x[1]()); }
    const own = B.f && B.to && mode === 'play' && !cele ? B.to.sd : B.h ? B.h.sd : ks; if (mode === 'play') st.poss[own] += dt;
    if (mode === 'kick' && T > kt && !B.f && !(o.hold && o.hold())) {
      if (!kr && (T > kt + 5200 || P.flat().every((p) => { const [x, a] = spot(p); return !p.i || Math.hypot(side(p.sd, x) - p.x, up(p.sd, a) - p.y) < 3; }))) kr = T + 350;
      if (kr && T > kr) { mode = 'play'; was = ks; swT = -1e9; const k1 = P[ks][10], m = P[ks].filter((p) => p.a > 40 && p.a < 60).sort((a, b) => dist(a, k1) - dist(b, k1))[0] || P[ks][6]; B.h = k1; pass(m, 480, () => { B.next = T + 1100; calm0 = T + 1300; }); }
    }
    if (own !== was) { was = own; swT = T; }
    P.forEach((L, sd) => {
      const tc = tac(sd), br = tc === 'c' && own === sd && T - swT < 4500, deep = tc === 'p' ? 8 : tc === 'c' ? -9 : 0, at = own === sd, pr = prog(sd, B.y), bx = side(sd, B.x), push = sd ? 0 : (o.push() || 0) * 0.9, D1 = !at && mode === 'play' && !cele ? L.filter((p) => p.i && (pr < 42 || !df(p))).sort((a, b) => dist(a, B) - dist(b, B)) : [], near3 = at && B.h && B.h.sd === sd ? L.filter((p) => p.i && p !== B.h && !cb(p)).sort((a, b) => dist(a, B) - dist(b, B)).slice(0, 4) : [], last = prog(sd, foes(L[0]).filter((p) => p.i).reduce((m, p) => (prog(sd, p.y) > prog(sd, m) ? p.y : m), up(sd, 0)));
      L.forEach((p) => {
        if (T > p.rt) { p.rt = T + 1100 + rnd() * 1500; const f = p.a > 40; p.rx = (rnd() - 0.5) * (at ? 13 : 5); p.ry = at ? (f ? -4 + rnd() * 15 : -3 + rnd() * 6) : (rnd() - 0.5) * 4; }
        let x, a, mx = 12; if (p.go) { const [gx, gy, m] = p.go; return steer(p, gx, gy, m * q, dt); }
        if (!p.i) { x = W / 2 + (bx - W / 2) * 0.2; a = at ? 6 + pr * 0.12 : 3 + pr * 0.05; mx = 9; }
        else if (mode === 'kick') { [x, a] = spot(p); mx = 23; }
        else if (p === B.h && !B.f) { const [n, d] = near(foes(p), p, (k) => !k.i); a = Math.min(pr + (T < calm0 ? 0.5 : pr > 84 ? -3 : 8), Math.max(cb(p) ? 46 : df(p) ? 72 : 105, pr - 1)); x = bx + (n && d < 6 ? (side(sd, p.x) > side(sd, n.x) ? 5 : -5) : (p.b - bx) * 0.15); mx = d < 4 ? 9 : 11; }
        else if (at) { const lim = Math.min(cb(p) ? 45 : df(p) ? 68 : 105, Math.max(52, Math.min(100, last - 0.5))); a = cl(p.a + (pr - 50) * 0.55 + 5 + push + (br && p.a > 40 ? 17 : 0) + p.ry, 14, lim); x = W / 2 + (p.b - W / 2) * (tc === 'k' ? 1.16 : 1.08) + (bx - W / 2) * 0.14 + p.rx; if (br && p.a > 40) mx = 16.5; if (near3.includes(p)) [x, a] = support(p, x, a, lim); }
        else if (p === D1[0]) { a = Math.max(2, pr - 0.6); x = bx; mx = tc === 'p' ? 16 : 14.5; } else if (tc === 'p' && p === D1[2]) { a = Math.max(4, pr - 4); x = bx + (side(sd, p.x) > bx ? 8 : -8); mx = 14; } else if (p === D1[1]) { a = Math.max(4, pr - 7); x = bx + (W / 2 - bx) * 0.25; mx = 13; }
        else { a = cl(p.a + (pr - 55) * 0.6 - 6 + deep + push * 0.7 + p.ry, 9, 78); if (df(p)) a = Math.max(7, Math.min(a, 38 + deep * 0.8, pr - 3)); /* защитник всегда между мячом и своими воротами */ x = W / 2 + (p.b - W / 2) * (tc === 'c' ? 0.66 : 0.76) + (bx - W / 2) * 0.36 + p.rx; const [m, d] = near(foes(p), p, (k) => !k.i); if (m && d < 9) { x += (side(sd, m.x) - x) * 0.45; a = Math.min(a, prog(sd, m.y) + (df(p) ? -1.5 : 3)); x += (bx - x) * 0.09; /* чуть ближе к мячу: закрываем линию паса */ } }
        steer(p, side(sd, cl(x, 2, W - 2)), up(sd, cl(a, 1.5, H - 2)), mx * q, dt);
      });
    });
    const A = P.flat(); for (let i = 0; i < 22; i++) for (let j = i + 1; j < 22; j++) { const a = A[i], b = A[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, m = a === B.h || b === B.h ? 3.8 : cele ? 5.4 : a.sd === b.sd ? 6.6 : 5.4; if (d < m) { const k = (m - d) / d * Math.min(1, dt * 10) * 0.5; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k; } }
    if (B.f) { const f = B.f, u = Math.min(1, (T - f.t) / f.ms), [x, y] = f.to(), e = u * (1.25 - 0.25 * u); B.x = f.x + (x - f.x) * Math.min(1, e); B.y = f.y + (y - f.y) * Math.min(1, e); B.z = Math.sin(u * Math.PI) * f.z; if (u >= 1) { B.f = null; B.z = 0; f.end && f.end(); } }
    else if (B.h && mode === 'play') {
      const p = B.h, v = Math.hypot(p.vx, p.vy), k = Math.min(1, dt * 16), d0 = p.sd ? -1 : 1; B.x += (p.x + (v > 1 ? p.vx / v : 0) * 2 - B.x) * k; B.y += (p.y + (v > 1 ? p.vy / v : d0) * 2 - B.y) * k;
      if (!seq.length && T > B.t0 + 420) { const [n, d] = near(foes(p), p, (z) => !z.i), risk = p.sd ? o.edge : 1 - o.edge; if (p.i && d < 4.5 && rnd() < dt * q * risk * risk * 3.6) { st.lost++; take(n); } else if (T > B.next || (p.i && d < 4.8 && rnd() < dt * q * 2.6)) { if (prog(p.sd, p.y) > 82 && rnd() < 0.45) { st.lost++; const g = foes(p)[0]; pass(g, 0, () => { B.next = T + 900; }); } else decide(p); if (!B.f) B.next = T + 400; } }
    }
  }
  function steer(p, x, y, mx, dt) { const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy) || 1, s = Math.min(mx, d * 2.6), k = Math.min(1, dt * 5.5); p.vx += (dx / d * s - p.vx) * k; p.vy += (dy / d * s - p.vy) * k; p.x += p.vx * dt; p.y += p.vy * dt; }
  const api = { kick, get ready() { return mode === 'play' && !seq.length; }, play, scene, run, shoot, step, hit: (a, b) => hit(a, b), st, P, B, get T() { return T; }, get mode() { return mode; }, get busy() { return seq.length; }, sync: () => { form(o.form()).forEach(([a, b], i) => { P[0][i].a = a * 1.05; P[0][i].b = b / 100 * W; }); sp = {}; }, stop() { dead = 1; cancelAnimationFrame(raf); } };
  let dead = 0, raf = 0, last = 0, sp = {}, bg = null, w = 0, h = 0, k = 1, z0 = 1; if (!cv) return api;

  // ---------- рисование: поле и фишки заготовлены заранее, в кадре только переставляем картинки ----------
  const x = cv.getContext('2d'), px = 9, py = 17, X = (v) => px + v / W * (w - px * 2), Y = (v) => h - py - v / H * (h - py * 2), dark = (c) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return r * 0.3 + g * 0.59 + b * 0.11 < 150; }, FN = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const layer = (a, b, f) => { const c = document.createElement('canvas'); const q = k * 1.3; c.width = Math.round(a * q); c.height = Math.round(b * q); const g = c.getContext('2d'); g.scale(q, q); f(g); return c; };
  function field() {
    return layer(w, h, (g) => { for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#141b33' : '#18203b'; g.fillRect(0, Y(H * (i + 1) / 12) - (i === 11 ? py : 0), w, (h - py * 2) / 12 + py + 1); } const lt = g.createRadialGradient(w / 2, 0, 10, w / 2, 0, h); lt.addColorStop(0, 'rgba(104,138,232,.3)'); lt.addColorStop(1, 'rgba(8,11,22,.35)'); g.fillStyle = lt; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(207,224,255,.42)'; g.lineWidth = 1.4; const R = (a, b, c, d) => g.strokeRect(X(a), Y(d), X(c) - X(a), Y(b) - Y(d)), m = (w - px * 2) / W; R(0, 0, W, H); g.beginPath(); g.moveTo(X(0), Y(H / 2)); g.lineTo(X(W), Y(H / 2)); g.stroke(); g.beginPath(); g.arc(X(W / 2), Y(H / 2), 9.15 * m, 0, 7); g.stroke(); g.fillStyle = 'rgba(207,224,255,.5)'; [H / 2, 11, H - 11].forEach((v) => { g.beginPath(); g.arc(X(W / 2), Y(v), 2, 0, 7); g.fill(); }); [[0, 16.5, 5.5], [H, H - 16.5, H - 5.5]].forEach(([a, b, c]) => { R(13.8, Math.min(a, b), W - 13.8, Math.max(a, b)); R(24.8, Math.min(a, c), W - 24.8, Math.max(a, c)); }); });
  }
  // камера: в опасной атаке подъезжаем к воротам, потом обратно
  const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches, C = { z: 1, x: 0, y: 0 };
  function cam(dt) { const hot = !calm && (cele || (mode === 'piece' && pc && pc.t !== undefined) || (seq.length && (B.y > 72 || B.y < 33))), z = hot ? (mode === 'piece' && pc.z) || 1.32 : 1, e = 1 - Math.exp(-dt * (hot ? 3.2 : 2.2)); C.z += (z - C.z) * e; const ty = B.y > H / 2 ? 0 : h - h / z, tx = cl(X(cl(B.x, 0, W)) * 0.5 + w * 0.25 - w / z / 2, 0, w - w / z); C.x += (tx - C.x) * e; C.y += (ty - C.y) * e; C.x = cl(C.x, 0, w - w / C.z); C.y = cl(C.y, 0, h - h / C.z); }
  const goalAt = (y0, d, amp) => { const a = X(W / 2 - 5), b = X(W / 2 + 5), y1 = y0 + d * (12 + amp); x.strokeStyle = 'rgba(255,255,255,.24)'; x.lineWidth = 1; x.beginPath(); for (let i = 1; i < 8; i++) { const v = a + (b - a) * i / 8; x.moveTo(v, y0); x.quadraticCurveTo(v, y1 - d * 3, v + (W / 2 > 0 ? 0 : 0), y1); } for (const u of [0.35, 0.7]) { x.moveTo(a, y0 + (y1 - y0) * u); x.lineTo(b, y0 + (y1 - y0) * u); } x.stroke(); x.strokeStyle = '#fff'; x.lineWidth = 2.6; x.beginPath(); x.moveTo(a, y1); x.lineTo(a, y0); x.moveTo(b, y1); x.lineTo(b, y0); x.moveTo(a, y1); x.quadraticCurveTo((a + b) / 2, y1 + d * amp * 1.6, b, y1); x.stroke(); };
  const SH = 'M8.2 3 3 6.1l2.1 5 2-1V21h9.8V10.1l2 1L21 6.1 15.8 3c-.6 1.6-2 2.6-3.8 2.6S8.8 4.6 8.2 3z', feet = (p, c, a) => { x.strokeStyle = c; x.lineWidth = 3; x.beginPath(); x.ellipse(X(p.x), Y(p.y) + 12 * z0, a * z0, a * 0.42 * z0, 0, 0, 7); x.stroke(); };
  function chip(p) {
    // игрок — футболка с номером; вратарь другого цвета
    const n = o.num(p.sd, p.i) || 1, key = `${p.sd}|${p.i ? 1 : 0}|${n}`; if (sp[key]) return sp[key]; const c = p.i ? o.kits[p.sd][0] : p.sd ? '#ff9130' : '#ffd23c';
    return sp[key] = layer(30, 32, (g) => { g.fillStyle = 'rgba(0,3,12,.5)'; g.beginPath(); g.ellipse(15, 28, 8, 2.6, 0, 0, 7); g.fill(); g.save(); g.translate(0, -0.6); g.scale(1.25, 1.25); const t = new Path2D(SH); g.lineJoin = 'round'; g.strokeStyle = 'rgba(6,9,20,.6)'; g.lineWidth = 2; g.stroke(t); g.fillStyle = c; g.fill(t); g.strokeStyle = p.i ? (dark(c) ? 'rgba(255,255,255,.85)' : 'rgba(40,50,80,.55)') : 'rgba(40,30,10,.5)'; g.lineWidth = 0.9; g.stroke(t); g.restore(); g.fillStyle = dark(c) ? '#fff' : '#14191d'; g.font = `800 ${z0 < 0.95 ? 13 : 12}px ${FN}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 15, 16.4, 13.5); });
  }
  // варианты момента: стрелки в цветах кнопок и кружки там, куда пойдёт мяч
  const qp = (m) => { const mx = (m.a[0] + m.b[0]) / 2, my = (m.a[1] + m.b[1]) / 2, dx = m.b[0] - m.a[0], dy = m.b[1] - m.a[1], n = Math.hypot(dx, dy) || 1; return [mx - dy / n * m.bend, my + dx / n * m.bend]; };
  const hit = (px2, py2) => { if (!pc || !pc.marks || mode !== 'piece') return -1; let b = -1, bd = 46; pc.marks.forEach((m) => { const c = qp(m); [[m.b[0], m.b[1]], m.p ? [m.p.x, m.p.y] : m.b, [(m.a[0] + 2 * c[0] + m.b[0]) / 4, (m.a[1] + 2 * c[1] + m.b[1]) / 4]].forEach(([u, v]) => { const d = Math.hypot((X(u) - C.x) * C.z - px2, (Y(v) - C.y) * C.z - py2); if (d < bd) { bd = d; b = m.n; } }); }); return b; };
  function marksOn(now) {
    const f = Math.min(1, (T - pc.t) / 700); if (f < 0.55) return; x.save(); x.globalAlpha = Math.min(1, (f - 0.55) / 0.35); x.lineCap = 'round'; pc.marks.forEach((m) => {
      const [cx, cy] = qp(m), ax = X(m.a[0]), ay = Y(m.a[1]), bx = X(m.b[0]), by = Y(m.b[1]), qx = X(cx), qy = Y(cy), g = Math.atan2(by - qy, bx - qx); if (m.k === 'back') { x.fillStyle = 'rgba(94,200,255,.16)'; const y0 = Math.min(ay, by), y1 = Math.max(ay, by); x.fillRect(X(6), y0, X(W - 6) - X(6), y1 - y0); }
      const path = () => { x.beginPath(); x.moveTo(ax, ay); x.quadraticCurveTo(qx, qy, bx - Math.cos(g) * 7, by - Math.sin(g) * 7); }; x.strokeStyle = 'rgba(4,7,18,.7)'; x.lineWidth = 7; path(); x.stroke(); x.strokeStyle = m.c; x.lineWidth = 4; x.setLineDash(m.k === 'drib' ? [2, 8] : m.k === 'shot' || m.k === 'tack' ? [] : [9, 8]); x.lineDashOffset = -now / 42; path(); x.stroke(); x.setLineDash([]); x.fillStyle = m.c; x.strokeStyle = 'rgba(4,7,18,.7)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(bx + Math.cos(g) * 5, by + Math.sin(g) * 5); x.lineTo(bx - Math.cos(g - 0.5) * 11, by - Math.sin(g - 0.5) * 11); x.lineTo(bx - Math.cos(g + 0.5) * 11, by - Math.sin(g + 0.5) * 11); x.closePath(); x.fill(); x.stroke();
      if (m.p) { const r = 14 + Math.sin(now / 260 + m.n) * 1.6; feet(m.p, m.c, r); }
    }); x.restore();
  }
  let tail = [];
  function draw(now) {
    if (dead || !cv.isConnected) return; raf = requestAnimationFrame(draw); const hold = o.hold(); if (document.hidden || hold === 2) { last = now; return; } const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; const cw = cv.clientWidth, ch = cv.clientHeight; if (!cw || !ch) return;
    if (cw !== w || ch !== h) { w = cw; h = ch; k = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(w * k); cv.height = Math.round(h * k); z0 = cl(h / 380, 0.78, 1); bg = field(); sp = {}; } if (!hold || seq.length || mode !== 'play') step(dt); else P.flat().forEach((p) => steer(p, p.x, p.y, 0, dt));
    x.setTransform(1, 0, 0, 1, 0, 0); cam(dt); const Z = C.z; x.setTransform(k * Z, 0, 0, k * Z, -C.x * k * Z, -C.y * k * Z); x.drawImage(bg, 0, 0, w, h); const wob = (i) => (net === i && T - netT < 700 ? Math.max(0, Math.sin((T - netT) / 90) * (1 - (T - netT) / 700)) * 5 + 2 : 0); goalAt(Y(H), -1, wob(1)); goalAt(Y(0), 1, wob(2));
    if (mode === 'piece' && pc && pc.marks && pc.marks.length) marksOn(now);
    const hp = B.f || (pc && pc.marks && pc.marks.length) ? null : cele || (pc && mode === 'piece' ? pc.p : B.h); if (hp) { feet(hp, hp.sd ? 'rgba(255,255,255,.9)' : '#c6ff3d', 14); }
    P.flat().sort((a, b) => b.y - a.y).forEach((p) => { const c = chip(p), j = cele && p.sd === cele.sd && p.go && Math.hypot(p.vx, p.vy) < 3 ? Math.abs(Math.sin(now / 150 + p.i)) * 6 : 0, sv = Math.hypot(p.vx, p.vy); if (sv > 2.5) { const g = Math.atan2(-p.vy, p.vx); p.g = p.g === undefined ? g : p.g + Math.atan2(Math.sin(g - p.g), Math.cos(g - p.g)) * Math.min(1, dt * 9); } x.drawImage(c, X(p.x) - 15 * z0, Y(p.y) - 15 * z0 - j, 30 * z0, 32 * z0); });
    tail.push([B.x, B.y]); if (tail.length > 9) tail.shift(); if (B.f) { x.lineCap = 'round'; for (let i = 1; i < tail.length; i++) { x.strokeStyle = `rgba(255,255,255,${i / tail.length * 0.5})`; x.lineWidth = i / tail.length * 5; x.beginPath(); x.moveTo(X(tail[i - 1][0]), Y(tail[i - 1][1])); x.lineTo(X(tail[i][0]), Y(tail[i][1])); x.stroke(); } }
    const bx = X(B.x), by = Y(B.y), r = 4.7 + B.z * 0.9; x.fillStyle = 'rgba(0,16,6,.55)'; x.beginPath(); x.ellipse(bx + B.z * 2, by + 3 + B.z * 3, r, r * 0.7, 0, 0, 7); x.fill(); x.fillStyle = '#fff'; x.strokeStyle = '#101614'; x.lineWidth = 1.6; x.beginPath(); x.arc(bx, by - B.z * 2, r, 0, 7); x.fill(); x.stroke();
    const nm = hp && o.name(hp.sd, hp.i); if (nm) { const nx = (X(hp.x) - C.x) * Z, ny = (Y(hp.y) - C.y) * Z, gap = 6 * (Z - 1) * 3; x.setTransform(k, 0, 0, k, 0, 0); x.font = `700 13px ${FN}`; const tw = x.measureText(nm).width + 14, tx = cl(nx - tw / 2, 3, w - tw - 3), dn = hp.sd ? ny - 38 - gap < 3 : ny + 38 + gap < h, ty = dn ? ny + 16 + gap : ny - 37 - gap; /* подпись с другой стороны от мяча */ x.fillStyle = hp.sd ? 'rgba(255,255,255,.9)' : 'rgba(9,20,15,.8)'; x.beginPath(); if (x.roundRect) x.roundRect(tx, ty, tw, 20, 7); else x.rect(tx, ty, tw, 20); x.fill(); x.fillStyle = hp.sd ? '#11181c' : '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(nm, tx + tw / 2, ty + 10.5); }
  }
  raf = requestAnimationFrame((t) => { last = t; draw(t); }); return api;
};
if (typeof module !== 'undefined') module.exports = CareerPitch;
