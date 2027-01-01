// Матч карьеры на плоском поле: мы атакуем вверх. Команды держат строй, прессингуют, отдают пас открытому, теряют и отбирают мяч;
// событие минуты (гол, сейв, мимо) разыгрывается до конца, и только потом меняется счёт. Правил карьеры здесь нет.
// Логика отдельно от рисования: CareerPitch(null, o) работает без экрана (tests/career-pitch.test.js).
// o: { form(), kits: [[цвет, второй] ×2], num(сторона, i), name(сторона, i), idx(id), hold(): 0 играем, 1 стоим, 2 не видно, sp(), push(), tac(сторона): p прессинг, k контроль, c контратака, edge: 0…1 }
'use strict';
// сколько в жизни длится отрезок записи: пас по длине, проход по пути, удар быстрее
// отрезок = приём мяча + полёт с футбольной скоростью: пас низом около 19 м/с, верхом 23, удар 30, ведение 7,5
const HOLD = { cross: 420, goal: 300, save: 300, miss: 300 }, holdT = (b) => (b.q ? 150 : HOLD[b.kind] || 340); /* q — отдал в одно касание */
const segT = (a, b) => { const d = Math.hypot(b.point.x - a.point.x, b.point.y - a.point.y); if (b.kind === 'carry') return 260 + d * 133; if (b.kind === 'tackle') return 520; if (b.kind === 'block') return 620; if (b.kind === 'hold') return 420; if (HOLD[b.kind] && b.kind !== 'cross') return 300 + Math.max(300, d * 33); return holdT(b) + Math.max(330, d * (b.kind === 'cross' ? 50 : d > 26 ? 43 : 53)); };
const CareerPitch = (cv, o, rnd = Math.random) => {
  const W = 68, H = 105, cl = (v, a, b) => Math.max(a, Math.min(b, v)), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  // высота линий для схем в четыре линии; вингеры второй линии держатся выше десятки
  const LN4 = { '4-2-3-1': [25, 43, 57, 71], '4-1-4-1': [25, 41, 54, 71], '4-3-1-2': [25, 45, 58, 70], '4-2-2-2': [25, 43, 57, 70], '3-4-2-1': [25, 46, 58, 71], '4-1-2-1-2': [25, 39, 49, 60, 71] };
  const form = (f) => { const L = [[4, 50]], N = f.split('-').map(Number), A = LN4[f] || [25, 47, 69], e = N.length - 1; N.forEach((n, l) => { for (let i = 0; i < n; i++) { const d = Math.abs(i - (n - 1) / 2); L.push([A[l] + (l === 0 && d > 1 ? 5 : l === e && e < 3 && d < 0.6 ? 3 : f === '4-2-3-1' && l === 2 && d > 0.6 ? 7 : 0), 50 + (i - (n - 1) / 2) * (n > 4 ? 19 : n > 3 ? 24 : 29)]); } }); return L; };
  // свои метры: a — от своих ворот вперёд, x — слева направо глазами команды
  const up = (sd, a) => (sd ? H - a : a), side = (sd, x) => (sd ? W - x : x);
  const P = [o.form(), (o.foe && o.foe()) || '4-3-3'].map((f, sd) => form(f).map(([a, b], i) => ({ sd, i, a: a * 1.05, b: b / 100 * W, x: side(sd, b / 100 * W), y: up(sd, Math.min(50, a * 0.72)), vx: 0, vy: 0, go: null, rx: 0, ry: 0, rt: 0, st: 0, sb: 4, er: 0 })));
  const B = { x: W / 2, y: H / 2, z: 0, h: P[0][9], f: null, t0: 0, next: 900, free: 0 }, st = { pass: 0, lost: 0, poss: [0, 0], mv: {} };
  // удалённые уходят за бровку и больше не участвуют; номер места (i) у остальных прежний
  const nth = (sd, i) => P[sd].find((p) => p.i === i) || P[sd][P[sd].length - 1], kicker = (sd) => nth(sd, 10), away = [], ace = (sd) => P[sd].reduce((m, p) => (p.i && p.a - Math.abs(p.b - W / 2) * 0.15 > m.a - Math.abs(m.b - W / 2) * 0.15 ? p : m), P[sd][1]); // самый острый нападающий
  const send = () => { if (!o.gone || seq.length || bu || stp || B.f || mode !== 'play') return; [0, 1].forEach((sd) => o.gone(sd).forEach((i) => { const n = P[sd].findIndex((p) => p.i === i); if (n < 1 || P[sd].length < 7) return; const [p] = P[sd].splice(n, 1); if (B.h === p) { B.h = null; B.loose = 1; } if (B.to === p || (B.rc && B.rc.p === p)) { B.rc = null; B.to = P[sd][1]; } if (B.tr === p) B.tr = null; P[sd].forEach((q) => { if (q.fr === p) q.fr = null; }); away.push(p); })); };
  const tac = (sd) => (o.tac ? o.tac(sd) : ''); let calm0 = 0, was = -1, swT = -1e9, T = 0, seq = [], mode = 'kick', kt = 500, kr = 0, ks = 0, cele = null, cor = -1, bu = 0, hitF = null, cnT = 9000, ofT = 6000 + rnd() * 16000, stp = null, msg = null, net = 0, netT = -1e9, pc = null;
  const prog = (sd, y) => (sd ? H - y : y), after = (ms, fn) => seq.push([T + ms, fn]), foes = (p) => P[1 - p.sd];
  const near = (L, q, skip = () => false) => { let m = null, d = 1e9; L.forEach((p) => { if (skip(p)) return; const k = dist(p, q); if (k < d) { d = k; m = p; } }); return [m, d]; };
  // насколько линия паса закрыта: ближайший соперник к отрезку
  const lane = (a, b, L) => { let m = null, d = 1e9; const dx = b.x - a.x, dy = b.y - a.y, n = dx * dx + dy * dy || 1; L.forEach((p) => { const u = ((p.x - a.x) * dx + (p.y - a.y) * dy) / n; if (u < 0.12 || u > 0.97) return; const k = Math.hypot(a.x + dx * u - p.x, a.y + dy * u - p.y); if (k < d) { d = k; m = p; } }); return [m, d]; };
  // запас передачи: успеет ли кто-то из соперников шагнуть на мяч, пока он катится. Меньше нуля — перехватят
  const safe = (a, b, L) => { let m = 9; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1; L.forEach((p) => { const u = cl(((p.x - a.x) * dx + (p.y - a.y) * dy) / d / d, 0, 1); if (u < 0.08) return; const k = Math.hypot(a.x + dx * u - p.x, a.y + dy * u - p.y) - 1.2 - (p.i ? 4.2 : 2) * (0.1 + u * d * 0.047); if (k < m) m = k; }); return m; };
  const fly = (to, ms, z, end, k = z > 1.5 ? 0.12 : 0.36, cv = 0) => { B.rv = null; B.f = { x: B.x, y: B.y, z0: B.z, t: T, ms: Math.max(90, ms), z, k, to, end, cv }; };
  // мяч никто не принял: катится дальше по инерции, верховой ещё подпрыгивает
  const free = (x, y, d, hi) => { const n = Math.hypot(B.f0[0], B.f0[1]) || 1, v = Math.min(9, 3 + d * 0.16); B.h = null; B.loose = 1; B.rv = [B.f0[0] / n * v, B.f0[1] / n * v, hi ? 1.7 : 0, T]; };
  const roll = (d) => 210 + d * 47, air = (d) => 560 + d * 33, zed = (d) => 1.6 + d * 0.085, kickT = (d) => 90 + d * 33; // время в пути по дальности: низом, верхом, удар
  const take = (p, wait = 0) => { B.h = p; B.rv = null; B.cr = 0; B.f = null; B.t0 = T; B.free = 0; B.loose = 0; B.rc = null; B.next = T + wait + (near(foes(p), p, (k) => !k.i)[1] < 6 ? 170 + rnd() * 330 : tac(p.sd) === 'k' ? 280 + rnd() * 560 : 330 + rnd() * 780); };
  // приёмы открытой игры. Рывок живёт, пока мяч у своих и не вышло время
  let runs = []; const mv = (k) => { st.mv[k] = (st.mv[k] || 0) + 1; }, dash = (p, x, a, ms, v = 11.6) => { p.go = [cl(x, 2, W - 2), up(p.sd, cl(a, 3, H - 4)), v]; runs.push({ p, g: p.go, t: T + ms }); }, unrun = (all) => { runs = runs.filter((r) => { if (!all && T < r.t && r.p.go === r.g) return true; if (r.p.go === r.g) r.p.go = null; return false; }); };
  // пас идёт в точку, а не за игроком: туда, где принимающий окажется; он сам выбегает на мяч
  const lead = (p, ms) => { const t = ms / 1000 * 0.85; return [cl(p.x + p.vx * t, 1, W - 1), cl(p.y + p.vy * t, 2, H - 2)]; }, pms = (d) => (d > 29 ? air(d) : roll(d));
  const pass = (p, ms, cb, pt, soft) => { const t = ms || pms(dist(B, p)), [x, y] = pt || lead(p, t), d = Math.hypot(B.x - x, B.y - y); st.pass++;
    if(B.h && B.h.sd===p.sd && mode==='play' && !bu){
      const r=st.routes[p.sd]; r.passes++;
      if(Math.abs(x-W/2)>17)r.wide++; else r.central++;
      if(Math.abs(x-B.h.x)>34)r.switches++;
      if(Math.abs(x-W/2)<16 && prog(p.sd,y)>69 && prog(p.sd,y)<87)r.boxEdge++;
    }
    B.by = B.h; B.to = p; B.loose = 0; B.rc = { p, x, y, t: T + t }; B.f0 = [x - B.x, y - B.y]; fly(() => [x, y], t, d > 29 ? zed(d) : 0, () => { if (soft && dist(p, B) > 2.4) free(x, y, d, d > 29); else take(p); cb && cb(); }, undefined, d > 22 ? (B.x < W / 2 ? 1 : -1) * (p.sd ? -1 : 1) * (d > 29 ? 1.5 : 0.7) : 0); if (soft) B.f.cut = 1; /* обычный пас соперник может перехватить по дороге */ };
  // офсайд: на чужой половине, ближе к воротам, чем мяч и предпоследний соперник
  const line2 = (sd) => { let a = -1, b = -1; P[1 - sd].forEach((p) => { const v = prog(sd, p.y); if (v > a) { b = a; a = v; } else if (v > b) b = v; }); return b; };
  const offs = (q) => { const v = prog(q.sd, q.y); return v > 52.5 && v > prog(q.sd, B.y) + 0.3 && v > line2(q.sd) + 0.4; };
  // остановка: офсайд, аут, фол. Мяч ставят на точку, ближний подбегает и вводит
  const stop = (text, sd, x, y, ln) => { B.out = 0; if (bu) { B.h = null; B.loose = 1; B.x = cl(B.x, 1, W - 1); return; } /* уже идёт момент — не останавливаем */ x = cl(x, 0.4, W - 0.4); y = cl(y, 5, H - 5); const L = P[sd], g = prog(sd, y) < 20 && text !== 'Аут'; stp = { t: T + 700, sd, x, y, p: near(L, { x, y }, (p) => !p.i !== g)[0] }; msg = { text, t: T, ln }; B.h = null; B.loose = 0; B.rc = null; if (dist(B, { x, y }) > 0.5) fly(() => [x, y], 300 + dist(B, { x, y }) * 70, 0, null); };
  // кому отдать: вперёд, свободному, по открытой линии. Хорошего варианта нет — назад или в сторону
  // Route is live: no formation reset or teleport when the coach changes it.
  const plan11 = sd => o.plan ? o.plan(sd) : '';
  const skill11 = (p,k) => o.profile && p ? cl((((o.profile(p.sd,p.i)||{})[k] || 70)-70)/26,-1,1) : 0;
  st.routes = [0,1].map(()=>({passes:0,wide:0,central:0,switches:0,boxEdge:0}));
  function route11(p,q,x,g,d) {
    const k=plan11(p.sd), width=Math.abs(x-W/2), a=prog(p.sd,p.y)+g;
    const touch=skill11(p,'pass')*cl((d-9)/7,0,2)+skill11(q,'run')*cl(g/15,0,1);
    if(!k || !q.i || g < -10) return touch;
    const bias=k==='side' ? cl((width-12)*.48,-4,7)+(Math.abs(x-p.x)>34?2:0)
      : k==='mid' ? cl((16-width)*.48,-5,6)
      : (a>69 && a<87 && width<16 ? 7+skill11(q,'far')*3 : cl(g*.14,-2,2));
    return touch+bias*(a<30?.35:a>89?.25:1);
  }
  function choose(p) {
    const F = foes(p), sd = p.sd, me_ = prog(sd, p.y), deep = me_ > 80, L2 = line2(sd); let best = null, bs = -1e9; const tc = tac(sd), br = tc === 'c' && T - swT < 4500, slip = rnd() < 0.55, low = me_ < 42 && !br, hot = near(F, p, (k) => !k.i)[1] < 5; let bw = -1e9;
    P[sd].forEach((q) => {
      if (q === p || (!q.i && me_ > 30)) return; const of = offs(q); if (of && !slip) return; const d0 = dist(p, q), pt = lead(q, pms(d0)), t = { x: pt[0], y: pt[1] }, d = dist(p, t); if (d < 6 || d > 44) return;
      const g = prog(sd, t.y) - me_, open = near(F, t)[1], ln = lane(p, t, F)[1], sf = d > 29 ? 2 : safe(p, t, F), want = br ? 24 : low ? 15 : tc === 'k' ? 11 : 14, sw = Math.abs(t.x - p.x) > 22 && (t.x - W / 2) * (p.x - W / 2) < 0;
      const v = (deep || of || sf < -1 ? 0 : route11(p,q,t.x,g,d)) + (deep ? -g * 0.6 : cl(g, -14, br ? 34 : low && !hot ? 9 : 18)) * (br ? 0.95 : tc === 'k' ? 0.3 : 0.45) - Math.abs(d - want) * (tc === 'k' ? 0.55 : 0.38) + Math.min(open, 9) * 1.5 - (sf < -1.5 ? 26 : sf < 0 ? 17 : sf < 1.5 ? 6 : 0) * (tc === 'k' ? 1.4 : br ? 0.85 : 1) - (d > 29 ? (br ? 4 : 9) : 0) - (q === p.fr ? (hot ? 3 : 8) : 0) + (of ? 24 : 0) + (low ? Math.min(open, 11) * 0.9 - (g < 0 ? (hot ? 0 : 3) : 0) - (!q.i ? (hot ? 1 : 9) : 0) - (d < 32 && ln < 3 ? 9 : 0) - (!p.i && !hot && d > 24 ? 7 : 0) : 0) + (sw && B.sd9 > 2 ? 11 : 0) + rnd() * (low ? 4 : 6); if (v > bs) { bs = v; best = { q, pt, of }; if (low) bw = Math.min(open, ln * 1.6); }
      // пас на ход во фланг, за спину защитнику: бежит только тот, кто сейчас не в офсайде
      if (!of && q.a > 40 && !deep && me_ > 44 && Math.abs(q.x - W / 2) > 10 && prog(sd, q.y) > L2 - 9) { const a = Math.min(93, Math.max(prog(sd, q.y) + 9, L2 + 4)), z = { x: cl(q.x + (q.x < W / 2 ? -3 : 3), 4, W - 4), y: up(sd, a) }, dz = dist(p, z), mine = dist(q, z), his = near(F, z)[1]; if (dz < 34 && his > mine - 1.5 && lane(p, z, F)[1] > 2.6) { const w = 6 + (his - mine) + rnd() * 7; if (w > bs) { bs = w; best = { q, pt: [z.x, z.y] }; } } }
    });
    if (best && low && hot && bw < 3.4 && me_ < 34) best.long = 1; /* прижали, отдать некому — вынос */ return best;
  }
  // вынос из своей штрафной: верхом к центру, там борьба
  const clear = (p) => { const x = cl(p.x + (rnd() - 0.5) * 34, 5, W - 5), y = up(p.sd, 48 + rnd() * 16), all = P.flat().filter((q) => q.i && q !== p), [q] = near(all, { x, y }); const t9 = air(Math.hypot(B.x - x, B.y - y)); fly(() => [x, y], t9, 6, () => { if (dist(q, B) > 2.4) { B.h = null; B.loose = 1; } else take(q); }); B.to = q; B.rc = { p: q, x, y, t: T + t9 }; };
  // стенка, забегание, обводка, вход в свободное место: true — мяч уже занят делом
  function combo(p) {
    const sd = p.sd, F = foes(p), me_ = prog(sd, p.y), [n, d] = near(F, p, (k) => !k.i), tc = tac(sd), L = P[sd], s = p.x < W / 2 ? -1 : 1, wide = Math.abs(p.x - W / 2), ahead = n && prog(sd, n.y) > me_ - 1, far2 = near(F, p, (k) => !k.i || k === n)[1];
    if (B.one) { const { to, t } = B.one; B.one = null; if (T < t && to !== p && L.includes(to) && !offs(to)) { const q = lead(to, pms(dist(p, to)) * 1.15), z = { x: q[0], y: q[1] }; if (dist(p, z) < 24 && safe(p, z, F) > -0.6) { mv('wall'); pass(to, 0, null, q, 1); return true; } } }
    if (B.ov) { const { q, t } = B.ov; if (T > t || !L.includes(q)) B.ov = null; else if (q !== p) { const z = lead(q, pms(dist(p, q))); if (prog(sd, q.y) > me_ + 1.5 && !offs(q) && safe(p, { x: z[0], y: z[1] }, F) > -0.2) { B.ov = null; mv('over'); pass(q, 0, null, z, 1); return true; } } }
    if (!p.i) return false;
    if (cb(p)) return false;
    // перед игроком пусто — ведёт мяч сам
    if (!B.cr && me_ < 76 && me_ > 24 && near(F, { x: p.x, y: p.y + (sd ? -5 : 5) }, (k) => !k.i)[1] > 9.5 && rnd() < 0.55) { B.cr = 1; B.next = T + 700 + rnd() * 700; B.wt = 1; mv('carry'); return true; }
    // обводка один в один
    if (me_ > 46 && me_ < 88 && (p.a > 60 || wide > 13) && ahead && d < 6.4 && far2 > 6.5 && T > (L.dr || 0) && rnd() < (tc === 'k' ? 0.3 : 0.5)+.19*skill11(p,'drib')) { L.dr = T + 5000; B.next = T + 950; B.wt = 1; const risk = sd ? o.edge : 1 - o.edge, u = (p.x > n.x ? 1 : -1) * (wide > 26 ? -s * (p.x > n.x ? 1 : -1) : 1); if (rnd() < cl(0.88-risk*.6+.13*(skill11(p,'drib')-skill11(n,'tack')),.1,.97)) { mv('drib'); n.stun = T + 850; B.sf = T + 850; dash(p, p.x + u * 6, me_ + 12, 850, 11.9); } else { B.tk = n; B.td = T + 420; dash(p, p.x + u * 4, me_ + 6, 420, 8); } return true; }
    // забегание крайнего защитника: инсайд смещается в центр и ждёт
    if (!B.ov && wide > 11 && p.a > 40 && me_ > 40 && me_ < 82 && T > (L.ot || 0) && d > 3) { const q = L.filter((k) => k.i && df(k) && !cb(k) && (k.x - W / 2) * s > 6 && prog(sd, k.y) > me_ - 32 && prog(sd, k.y) < me_ + 4)[0]; if (q && rnd() < (plan11(sd)==='side'?.94:.75)) { L.ot = T + 7000; B.ov = { q, t: T + 3400 }; dash(q, W / 2 + s * 30.5, Math.min(92, me_ + 15), 3400); dash(p, W / 2 + s * 14, me_ + 3, 1200, 5.6); B.next = T + 800 + rnd() * 350; B.wt = 1; return true; } }
    // стенка: отдал и сразу рванул за спину ближнему
    if (me_ > 38 && me_ < 82 && ahead && d < 10 && T > (L.wl || 0) && rnd() < (tc === 'k' ? 0.7 : tc === 'c' ? 0.35 : 0.5)+.13*skill11(p,'pass')+(plan11(sd)==='mid'?.15:0)) { const q = L.filter((k) => { if (k === p || !k.i || offs(k)) return false; const e = dist(k, p), g = prog(sd, k.y) - me_; return e > 6.5 && e < 20 && g > -7 && near(F, k)[1] > 2.2 && safe(p, k, F) > -0.2; }).sort((a, b) => prog(sd, b.y) - prog(sd, a.y))[0]; if (q) { L.wl = T + 3600; const u = p.x < q.x ? -1 : 1; pass(q, 0, () => { if (B.h !== q) return; B.next = T + 120 + rnd() * 110; B.one = { to: p, t: T + 1500 }; }, null, 1); dash(p, n.x + u * 4.5, Math.max(me_ + 3, Math.min(me_ + 15, line2(sd) - 0.4)), 2300); return true; } }
    return false;
  }
  function decide(p) {
    const F = foes(p), edge = Math.min(p.x, W - p.x), prs = near(F, p, (k) => !k.i)[1];
    // у чужих ворот без момента: навес, защитник первый на мяче
    if (prog(p.sd, p.y) > 78 && T > cnT && rnd() < 0.2) { const sd = p.sd; st.lost++; o.corner && o.corner(sd); B.next = 1e12; cnT = T + 32000; bu = 2; block(p, (s) => corner(sd, s, 4300)); return; }
    if (prog(p.sd, p.y) > 82 && Math.abs(p.x - W / 2) > 11 && rnd() < 0.2) { const x = W / 2 + (rnd() - 0.5) * 12, y = up(p.sd, 95), [n] = near(F, { x, y }, (k) => !k.i); st.lost++; pass(n, air(Math.hypot(p.x - x, p.y - y)), () => clear(n), [x, y]); st.pass--; B.f.z = 3.6; B.f.k = 0.12; return; }
    if (p.i && edge < 11 && prs < 6 && rnd() < 0.07) { const x = p.x < W / 2 ? -0.6 : W + 0.6, y = cl(p.y + (p.sd ? -1 : 1) * (4 + rnd() * 9), 6, H - 6); st.lost++; B.to = p; B.out = 1; fly(() => [x, y], roll(Math.hypot(p.x - x, p.y - y)), 0, () => stop('Аут', 1 - p.sd, x, y)); return; }
    // нападающий срывается за спину раньше паса: через мгновение либо передача в офсайд, либо пас другому
    let c_ = null; if (B.tr) { const q = B.tr; B.tr = null; q.go = null; if (q.sd === p.sd && q !== p && offs(q)) c_ = { q, pt: lead(q, pms(dist(p, q))), of: 1 }; }
    else if (T > ofT && prog(p.sd, p.y) > 42 && prog(p.sd, p.y) < 74) { const L2 = line2(p.sd), q = P[p.sd].filter((k) => k !== p && k.a > 62 && dist(k, p) < 38 && prog(p.sd, k.y) > L2 - 9).sort((a, b) => dist(a, p) - dist(b, p))[0]; if (q && L2 > 51) { ofT = T + 20000 + rnd() * 26000; B.tr = q; q.go = [q.x + (W / 2 - q.x) * 0.1, up(p.sd, L2 + 6), 17]; B.next = T + 800; B.wt = 1; return; } }
    if (!c_ && combo(p)) return; c_ = c_ || choose(p); if (!c_) return; if (c_.long) return clear(p); const { q, pt, of } = c_, sd9 = (q.x - W / 2) * (p.x - W / 2) > 0 ? (B.sd9 | 0) + 1 : 0; B.sd9 = sd9; const [c, d] = lane(p, { x: pt[0], y: pt[1] }, F), risk = p.sd ? o.edge : 1 - o.edge; q.fr = p;
    if (of) { const y = q.y; B.out = 1; pass(q, 0, () => stop('Офсайд', 1 - p.sd, q.x, y, up(p.sd, Math.max(line2(p.sd), 52.5))), pt); return; }
    if (c && c.i && d < 2.6 && rnd() < (1+.25*(skill11(c,"tack")-skill11(p,"pass"))) * risk * risk * risk * (tac(p.sd) === 'k' ? 1.2 : 2.6)) { st.lost++; c.go = null; pass(c, 0); st.pass--; return; } pass(q, 0, null, pt, 1);
  }
  // розыгрыш с центра: мяч возвращают в центр, все бегут на свою половину, свисток только когда обе команды на местах
  const kick = (sd) => { seq = []; cor = -1; bu = 0; B.out = 0; stp = null; B.loose = 0; B.rc = null; cele = null; pc = null; mode = 'kick'; ks = sd; kt = T + 700; kr = 0; P.flat().forEach((p) => { p.go = null; }); B.f = null; B.h = null; B.z = 0; if (T > 50) { kt = T + CUT + 420; cutTo(() => { ball(W / 2, H / 2); P.flat().forEach((p) => { const [x, a] = p.i ? spot(p) : [W / 2, 4]; place(p, side(p.sd, x), up(p.sd, a)); }); }); } };
  const spot = (p) => (p === kicker(p.sd) && p.sd === ks ? [W / 2 - 1.5, 51.6] : p === P[ks].filter((q) => q.i && q !== kicker(ks)).slice(-1)[0] ? [W / 2 + 6, 50.5] : [W / 2 + (p.b - W / 2) * 0.94, Math.min(p.a * 0.64, p.sd !== ks && Math.abs(p.b - W / 2) < 9 ? 42 : 48)]);
  const cb = (p) => p.i && p.a < 29, df = (p) => p.i && p.a < 40;
  const open = () => { mode = 'play'; cor = -1; bu = 0; B.out = 0; cele = null; pc = null; stp = null; B.tr = B.one = B.ov = B.tk = null; B.loose = 0; B.rc = null; runs = []; P.flat().forEach((p) => { p.go = null; }); };
  let cutT = -1e9, cuts = 0; const CUT = 240;
  const place = (p, x, y) => { p.x = cl(x, 1, W - 1); p.y = cl(y, 0.8, H - 0.8); p.vx = p.vy = 0; p.go = null; p.hu = 0; p.g = undefined; };
  const cutTo = (fn) => { cutT = T; after(CUT, () => { cuts++; B.f = null; B.z = 0; B.rc = null; B.loose = 0; fn(); P.forEach((L) => L.forEach((a, i) => { for (let j = i + 1; j < L.length; j++) { const b = L[j], d = dist(a, b); if (d < 2.6) b.x = cl(b.x + (b.x >= a.x ? 3 : -3), 1, W - 1); } })); }); };
  const ball = (x, y) => { B.x = x; B.y = y; B.z = 0; B.f = null; };
  // удар: мяч и вратарь приходят в одну точку при сейве, при голе вратарь не успевает
  function strike(e, p, ms) {
    const g = P[1 - p.sd][0], s = rnd() < 0.5 ? -1 : 1, goal = e.k === 'goal', save = e.k === 'save', gy = up(p.sd, H), d = p.sd ? -1 : 1, tx = W / 2 + s * (goal ? 1.6 + rnd() * 1.5 : save ? 0.6 + rnd() * 2 : 5.4 + rnd() * 3), ty = save ? gy - d * 2.2 : gy + d * (goal ? 1.7 : 2.6);
    g.go = goal ? [W / 2 + (rnd() < 0.45 ? -s : s) * 1.4, gy - d * 1.6, 16] : [save ? tx : W / 2 + s * 3, gy - d * 2, 30]; B.next = 1e12; B.rc = null; B.loose = 0; fly(() => [tx, ty], ms, e.st === 1 ? 2.2 : 0.7, () => {
      if (goal) { net = p.sd ? 2 : 1; netT = T; cele = p; B.h = null; const cx = p.x < W / 2 ? 7 : W - 7, cy = gy - d * 8; p.go = [cx, cy, 17]; P[p.sd].forEach((q, n) => { if (n && q !== p && dist(q, p) < 48) q.go = [cx + (cx < W / 2 ? 1 : -1) * (5 + (n % 3) * 5.4), cy - d * ((n % 4) - 1) * 5.4, 15]; }); }
      else if (save && e.c1 && o.sp() < 5) { B.h = null; B.free = 1; fly(() => [W / 2 + s * 13, gy + d * 1.6], 640, 1.6, () => { B.free = 1; }, 0.2); } else if (save) { take(g, 700); } else { B.h = null; B.free = 1; }
    }, 0.12, e.st === 2 ? 0 : (tx > B.x ? 1 : -1) * d * (Math.abs(gy - B.y) > 15 ? 1.7 : 0.6)); B.f.shot = 1;
  }
  // исход случился на поле: только теперь меняются счёт и лента
  const fire = () => { const f = hitF; hitF = null; f && f(); };
  // мяч у соперника или ничей: ближний догоняет и отбирает; у чужого вратаря — он выбивает, борьба в центре
  function win(sd, cb, n = 0) {
    if (B.f || B.loose) return after(50, () => win(sd, cb, n)); const h = B.h; if (h && h.sd === sd) return cb(); B.next = 1e12; const L = P[sd], calm_ = () => L.forEach((p) => { if (p.hu) { p.go = null; p.hu = 0; } });
    if (h && !h.i) { calm_(); const y = up(h.sd, 44 + rnd() * 8), q = near(L, { x: W / 2 + (rnd() - 0.5) * 30, y }, (p) => !p.i)[0], x = q.x, y1 = cl(q.y, 20, H - 20), t = air(Math.hypot(h.x - x, h.y - y1)); B.to = q; B.rc = { p: q, x, y: y1, t: T + t }; fly(() => [x, y1], t, 6.5, () => { if (dist(q, B) < 3) take(q); else { B.h = null; B.loose = 1; } }); return after(t + 20, () => win(sd, cb, n + 1)); }
    const [q, d] = near(L, B, (p) => !p.i); if (d < 2.6) { calm_(); if (h) h.go = null; st.lost++; take(q, 200); return after(260, () => win(sd, cb, 0)); }
    // не догнали: тот отдаёт партнёру, а наш читает передачу и выходит на неё
    if (h && n > 10 && n % 4 === 0) { let best = null, bs = 1e9; P[h.sd].forEach((m) => { if (m === h || !m.i || dist(m, h) > 32 || dist(m, h) < 7) return; L.forEach((c) => { if (!c.i) return; const dx = m.x - h.x, dy = m.y - h.y, u = ((c.x - h.x) * dx + (c.y - h.y) * dy) / (dx * dx + dy * dy); if (u < 0.25 || u > 1.05) return; const x = h.x + dx * u, y = h.y + dy * u, k = Math.hypot(c.x - x, c.y - y), t = pms(Math.hypot(x - h.x, y - h.y)); if (k / 9.5 * 1000 > t || k >= bs) return; bs = k; best = [c, x, y]; }); }); if (best) { calm_(); h.go = null; st.lost++; const [c, x, y] = best; pass(c, 0, null, [x, y]); st.pass--; return after(60, () => win(sd, cb, 0)); } }
    if (n > 60) { calm_(); if (h) h.go = null; const z = [q.x, q.y]; st.lost++; pass(q, 0, null, z); st.pass--; return after(60, () => win(sd, cb, 0)); }
    L.forEach((p) => { if (p !== q && p.hu) { p.go = null; p.hu = 0; } }); q.hu = 1; q.go = [B.x, B.y, 12]; if (h) h.go = [h.x + (h.x < W / 2 ? 1 : -1) * 2, h.y + (h.sd ? -3 : 3), 4.5]; after(50, () => win(sd, cb, n + 1));
  }
  // довести мяч до точки обычными передачами: только туда, куда правда можно дотянуться, без перелётов через всё поле
  function build(sd, x, a, want, cb, n = 0) {
    if (B.f || B.loose) return after(40, () => build(sd, x, a, want, cb, n)); if (!B.h || B.h.sd !== sd) return win(sd, () => build(sd, x, a, want, cb, n)); B.next = 1e12;
    const h = B.h, t = { x, y: up(sd, a) }, d = dist(h, t), pr = prog(sd, h.y), F = foes(h); h.go = null; if (h.hu) h.hu = 0; if ((d < 13 && (!want || want === h)) || pr > a + 7 || n > 9) return cb(h);
    let best = null, bs = -1e9; P[sd].forEach((q) => { if (q === h || !q.i || offs(q)) return; const pt = lead(q, pms(dist(h, q))), z = { x: pt[0], y: pt[1] }, dz = dist(h, z); if (dz < 7 || dz > (n > 5 ? 34 : 26) || offs({ sd, x: z.x, y: z.y }) && prog(sd, q.y) > line2(sd)) return; const g = d - dist(z, t); if (g < (q === want ? -6 : 3)) return; const v = route11(h,q,z.x,g,dz)*.72 + Math.min(g, 16) * 0.6 - Math.abs(dz - 15) * 0.25 + Math.min(8, near(F, z)[1]) * 0.8 - (dz > 29 ? 3 : ((q9) => (q9 < -1 ? 14 : q9 < 0.5 ? 6 : 0))(safe(h, z, F))) - (q === B.by ? 4 : 0) + (q === want ? 5 + n * 2 : 0) + rnd() * 3; if (v > bs) { bs = v; best = [q, pt]; } });
    if (best) { pass(best[0], 0, null, best[1], 1); if (n > 6) B.f.cut = 0; return after(60, () => { const w = () => (B.f || B.loose ? after(40, w) : (B.next = 1e12, after(170 + rnd() * 260, () => build(sd, x, a, want, cb, n + 1)))); w(); }); }
    const u = Math.min(1, 8 / (d || 1)); h.go = [h.x + (t.x - h.x) * u, h.y + (t.y - h.y) * u, 8.6]; after(420, () => build(sd, x, a, want, cb, n + 1));
  }
  const isCb = (p) => cb(p); // внутри play имя cb занято ответом об исходе
  // событие минуты: отбор, розыгрыш, передача под удар, удар. cb — в миг, когда мяч в сетке, у вратаря или мимо
  function play(ev, D, cb) {
    const e = ev[ev.length - 1]; if (cb) hitF = cb; if (!e) return; seq = []; open(); bu = 1; B.next = 1e12; const sd = e.side, L = P[sd], id = (v) => { const n = v && (!sd || o.both) ? o.idx(v, sd) : -1; return n > 0 && n < 11 ? nth(sd, n) : null; }, far = (q) => H - prog(sd, q.y), pool = L.slice(1).sort((a, b) => far(a) - far(b)), sh = id(e.who) || pool[Math.floor(rnd() * 3)]; let as = id(e.as); if (!as || as === sh) as = pool.filter((q) => q !== sh).slice(0, 4).sort((a, b) => dist(a, B) - dist(b, B))[0];
    if (e.cn) return fromCorner(e, sh, as);
    const s = as.x < W / 2 ? -1 : 1, hold_ = (m) => Math.min(H - m, Math.max(line2(sd) - 1, 53)), go = (q, x, a, m) => { q.go = [cl(x, 3, W - 3), up(sd, a), m]; };
    // пока мяч идёт вперёд, ассистент открывается на фланге, бьющий держится на линии защиты
    const shape = () => { if (!bu) return; if (B.h !== as && !(B.rc && B.rc.p === as)) go(as, W / 2 + s * 17, Math.min(hold_(24), prog(sd, B.y) + 18, 78), 14); if (B.h !== sh && !(B.rc && B.rc.p === sh)) go(sh, W / 2 - s * 5, hold_(14), 15); after(120, shape); }; shape();
    // откуда начали, так и идём: от ворот через середину и смену фланга, у чужой штрафной сразу к делу
    const pr0 = prog(sd, B.y), way = []; if (pr0 < 32) way.push([W / 2 + (rnd() < 0.5 ? -s : s) * (6 + rnd() * 14), 42]); if (pr0 < 52 && rnd() < 0.75) way.push([W / 2 - s * (8 + rnd() * 14), 56]);
    const other = B.h && B.h.sd !== sd, sp9 = o.sp(), cutIn = e.fast || sp9 > 3 || (sp9 > 1 && (other || pr0 < 45));
    const walk = () => { const z = way.shift(); if (z) return build(sd, z[0], z[1], null, walk); build(sd, W / 2 + s * (13 + rnd() * 8), 67 + rnd() * 5, as, last); }, done_ = (p) => { p.go = null; bu = 2; B.f = null; B.h = p; ending(e, p); };
    const last = (h) => {
      bu = 2; B.next = 1e12; h.go = null; if (h === sh) { const c = prog(sd, h.y), a = Math.max(c + 1, 82 + rnd() * 5); h.go = [W / 2 + (h.x - W / 2) * 0.62, up(sd, a), 9]; return reach(h, 2400, () => done_(h)); }
      const roll11=rnd(), key11=plan11(sd), u=!key11 ? roll11 : roll11<.35 ? roll11/.35 : key11==='side' ? (roll11-.35)*.89 : key11==='mid' ? .58+(roll11-.35)*.41 : .86+(roll11-.35)*.21, wide = Math.abs(h.x - W / 2) > 9 ? Math.sign(h.x - W / 2) : s;
      if (u < 0.34) { const y1 = 88 + rnd() * 4; h.go = [W / 2 + wide * 25, up(sd, y1), 10]; go(sh, W / 2 - wide * 6, Math.max(prog(sd, sh.y), 78), 7); return reach(h, 3200, () => feed(h, sh, W / 2 - wide * (rnd() * 4), 96 - rnd() * 3, () => done_(sh), 1)); } // проход и навес
      if (u < 0.58) { h.go = [W / 2 + wide * 15, up(sd, 95), 10]; go(sh, W / 2 - wide * 4, 82, 7); return reach(h, 3400, () => feed(h, sh, W / 2 - wide * (1 + rnd() * 3), 89 + rnd() * 3, () => done_(sh))); } // прострел назад
      if (u < 0.86) { const a = cl(Math.max(prog(sd, sh.y) + 9, 84), 84, 94); go(sh, sh.x, Math.min(prog(sd, sh.y) + 1, hold_(12)), 7); return after(180, () => feed(h, sh, W / 2 - wide * (1 + rnd() * 5), a, () => done_(sh))); } // пас за спину
      return feed(h, sh, W / 2 - wide * (rnd() * 6), 77, () => { sh.go = [sh.x + (W / 2 - sh.x) * 0.3, up(sd, 85), 8.6]; reach(sh, 1300, () => done_(sh)); }); // принял, протащил и пробил
    };
    if (!cutIn) return walk(); way.length = 0; msg = { text: 'Опасный момент', t: T + CUT }; B.h = null; seq = [];
    cutTo(() => { P.forEach((L1) => L1.forEach((p) => { const my = p.sd === sd, x = my ? W / 2 + (p.b - W / 2) * 1.05 : W / 2 + (p.b - W / 2) * 0.72 + s * 4 * (sd ? -1 : 1) * (p.sd ? -1 : 1), a = !p.i ? (my ? 16 : 4) : my ? Math.min(isCb(p) ? 45 : df(p) ? 60 : 80, p.a * 0.84 + 21) : Math.max(13, p.a * 0.62 + 1); place(p, side(p.sd, x) + (rnd() - 0.5) * 3, up(p.sd, a + (rnd() - 0.5) * 3)); }));
      place(as, W / 2 + s * (13 + rnd() * 9), up(sd, 60 + rnd() * 4)); place(sh, W / 2 - s * (2 + rnd() * 6), up(sd, hold_(16))); ball(as.x, as.y + (sd ? -1.7 : 1.7)); take(as); B.next = 1e12; shape(); after(420, () => build(sd, W / 2 + s * (13 + rnd() * 8), 67 + rnd() * 4, as, last)); });
  }
  // игрок добежал (или вышло время) — дальше; мяч при нём
  const reach = (p, ms, cb, t0 = T) => after(40, () => { if (!p.go || Math.hypot(p.go[0] - p.x, p.go[1] - p.y) < 1.6 || T - t0 > ms) { p.go = null; B.next = 1e12; return cb(); } reach(p, ms, cb, t0); });
  // передача под удар: мяч и бегущий встречаются в одной точке. hi — верхом
  const feed = (h, p, x, a, cb, hi) => { let y = up(p.sd, a); const d = Math.hypot(h.x - x, h.y - y), t = hi ? air(d) * 0.92 : pms(d), dp = Math.hypot(p.x - x, p.y - y), wait = cl(dp / 9.6 * 1000 - t, 0, 1500), u = Math.min(1, 10.4 * (wait + t) / 1000 / (dp || 1)); x = p.x + (x - p.x) * u; y = p.y + (y - p.y) * u; p.go = [x, y, 10.4]; B.next = 1e12; after(wait, () => { h.go = null; p.go = null; B.f = null; B.h = h; pass(p, hi ? air(Math.hypot(B.x - x, B.y - y)) * 0.92 : 0, () => { B.next = 1e12; cb(); }, [x, y]); if (hi) { B.f.z = 3.8; B.f.k = 0.1; } }); };
  const ending = (e, p) => { const d = Math.hypot(B.x - W / 2, B.y - up(p.sd, H)), ms = kickT(d + 2); strike(e, p, ms); after(ms + 60, fire); after(ms + (e.k === 'goal' ? 1700 : 900), () => after_(e, p.sd)); };
  // подвести игру к решающему моменту: мяч сам приходит туда, где момент начнётся
  function approach(q) {
    if (mode !== 'play') return; seq = []; open(); bu = 1; const sd = THEM.includes(q.t) ? 1 : 0, n = q.from ? o.idx(q.from) : -1, c = !sd && n > 0 && n < 11 && OPEN9[q.t] ? nth(0, n) : null, s = (c ? c.x : B.x) < W / 2 ? -1 : 1, end = () => { bu = 0; B.next = 1e12; P.flat().forEach((p) => { p.go = null; }); }, foul = (h) => { msg = { text: 'Фол', t: T }; B.h = null; B.free = 1; h.go = [h.x, h.y, 3]; after(700, end); };
    if (q.t === 'cnr' || q.t === 'dcn') return build(sd, W / 2 + s * 24, 80, null, (h) => block(h, () => { bu = 0; B.next = 1e12; })); if (OPEN9[q.t]) return build(sd, W / 2 + s * 8, OPEN9[q.t], c, end); if (q.t === 'def') return build(1, W / 2 + s * 8, 68, ace(1), end);
    const f9 = q.t === 'fk' || q.t === 'dfk'; build(sd, W / 2 + s * (f9 ? 9 : 6), f9 ? 78 : 86, null, foul);
  }
  // навес накрыли: от защитника мяч уходит за линию ворот
  const block = (h, cb) => { const sd = h.sd, s = h.x < W / 2 ? -1 : 1, x = W / 2 + s * (15 + rnd() * 9), m = near(foes(h), h, (p) => !p.i)[0], bx = h.x - s * 2.6, by = h.y + (sd ? -3 : 3); m.go = [bx, by, 15]; h.go = [h.x, h.y, 4]; after(260, () => { B.h = null; B.free = 1; h.go = null; const d = Math.hypot(up(sd, H + 1.3) - B.y, x - B.x), t = roll(d); fly(() => [x, up(sd, H + 1.3)], t, 1.4, () => { B.free = 1; }); after(t + 260, () => cb(s)); }); };
  // атака, которая заканчивается офсайдом: нападающий срывается раньше паса. done(сторона, номер) — после свистка
  function caught(sd, D, done) {
    if (mode !== 'play' || seq.length || stp || bu || line2(sd) > 84 || !B.h || B.f || B.h.sd !== sd || prog(sd, B.y) < 34) return false; open(); B.f = null; D *= Math.sqrt(o.sp()); const L = P[sd], L2 = Math.max(line2(sd), 54), sh = L.filter((p) => p.a > 62).sort((a, b) => prog(sd, b.y) - prog(sd, a.y))[0], as = L.filter((p) => p.i && p !== sh && p.a > 40).map((p) => [dist(p, B) + Math.max(0, 48 - prog(sd, p.y)) * 1.5, p]).sort((a, b) => a[0] - b[0])[0][1]; B.next = 1e12;
    if (B.h !== as || dist(B, as) > 5) pass(as, Math.min(D * 0.3, pms(dist(B, as))), () => { B.next = 1e12; }); as.go = [as.x, up(sd, Math.max(prog(sd, as.y), 48)), 9]; sh.go = [sh.x, up(sd, L2 - 1), 15];
    after(D * 0.36, () => { sh.go = [sh.x + (W / 2 - sh.x) * 0.2, up(sd, Math.min(98, line2(sd) + 9)), 17]; });
    // пасующий ждёт, пока нападающий окажется за линией; не дождался — играет дальше обычным пасом
    const give = (n) => { as.go = null; if (!offs(sh)) { if (n < 6) { sh.go = [sh.x, up(sd, Math.min(98, line2(sd) + 9)), 17]; after(D * 0.06, () => give(n + 1)); return; } sh.go = null; B.next = T + 200; return; } const x = sh.x, y = sh.y, ln = up(sd, line2(sd)); B.f = null; B.h = as; pass(sh, 0, () => { sh.go = null; stop('Офсайд', 1 - sd, x, y, ln); done && done(sd, sh.i); }); }; after(D * 0.62, () => give(0));
    return true;
  }
  // угловой: мяч к флажку, в штрафной разбирают игроков, двое сзади страхуют, подача. s — сторона, e — чем кончится; без e отбивают, ловит вратарь или подбирают на краю штрафной
  function corner(sd, s, D, e, sh, as) {
    seq = []; open(); cor = sd; cnT = T + 32000; B.next = 1e12; B.h = null; bu = 2; msg = { text: 'Угловой', t: T + CUT }; const L = P[sd], G = P[1 - sd], out_ = L.filter((p) => p.i), fx = W / 2 + s * (W / 2 - 0.7), fy = up(sd, H - 0.7);
    sh = sh || out_.filter((p) => p.a > 62 || cb(p))[Math.floor(rnd() * 3)] || out_[out_.length - 1]; if (!as || as === sh) as = out_.filter((p) => p !== sh && !cb(p)).sort((a, b) => Math.abs(b.b - W / 2) - Math.abs(a.b - W / 2))[0];
    const back = out_.filter((p) => p !== sh && p !== as).sort((a, b) => a.a - b.a || Math.abs(b.b - W / 2) - Math.abs(a.b - W / 2)).slice(0, 2), box = out_.filter((p) => p !== sh && p !== as && !back.includes(p)).sort((a, b) => b.a - a.a), hx = W / 2 + s * (rnd() * 8 - 4), ha = H - 6.5 - rnd() * 3.5, at = [[s * 7, 7], [-s * 6, 9], [s * 1, 13], [-s * 11, 15], [s * 8, 21], [-s * 5, 24]];
    // соперник: вратарь на линии, один у ближней штанги, один ждёт контратаку, остальные у своих
    const D1 = G.filter((p) => p.i).sort((a, b) => a.a - b.a), up1 = D1.pop(), post = D1.splice(3, 1)[0], men = [sh, ...box, sh], to = e ? null : ['head', 'head', 'head', 'gk', 'gk', 'edge'][Math.floor(rnd() * 6)], t1 = CUT + 1150;
    cutTo(() => {
      ball(fx, fy); const put = (p, x, a) => p && place(p, x, up(sd, a)); put(as, fx + s * 0.4 - s * 1.2, H - 3.4); put(G[0], W / 2 + s * 0.8, H - 1.4); back.forEach((p, n) => put(p, W / 2 + (n ? 9 : -9), 54)); box.forEach((p, n) => { const q = at[n] || [s * 14, 24]; put(p, W / 2 + q[0], H - q[1] - 2.5); }); put(sh, W / 2 - s * 5, H - 16);
      put(up1, W / 2 + s * 5, 57); put(post, W / 2 + s * 4.4, H - 1.8); D1.forEach((p, n) => { const m = men[n % men.length], k = n >= men.length - 1; put(p, m.x + (W / 2 - m.x) * 0.12 + (k ? 3 : 0), prog(sd, m.y) + 2.4 + (k ? 2 : 0)); });
      // толкутся и ищут место, пока подающий разбегается
      box.forEach((p, n) => { const q = at[n] || [s * 14, 24]; p.go = [W / 2 + q[0] + (rnd() - 0.5) * 5, up(sd, H - q[1]), 4]; }); as.go = [fx - s * 1.6, up(sd, H - 1.6), 5];
    });
    const send = (p, x, a, end) => { const y = up(sd, a), t = air(Math.hypot(fx - x, fy - y)); B.next = 1e12; as.go = [fx - s * 4, up(sd, H - 7), 6]; box.slice(0, 3).forEach((q, n) => { if (q !== p) q.go = [W / 2 + s * [5, -5, 0][n], up(sd, H - [5, 5.5, 9][n]), 8]; }); D1.forEach((q, n) => { if (q !== p && n < 4) { const m = men[n]; q.go = [m === p ? x + s : m.x + (W / 2 - m.x) * 0.1, m === p ? up(sd, a + 1.8) : m.y + (sd ? -1.6 : 1.6), 8]; } }); const u = Math.min(1, 9.5 * t / 1000 / (Math.hypot(p.x - x, p.y - y) || 1)); if (u < 1) { x = p.x + (x - p.x) * u; a = prog(sd, p.y + (y - p.y) * u); } pass(p, t, end, [x, up(sd, a)]); st.pass--; B.f.z = 5; B.f.k = 0.1; };
    after(t1, () => { B.h = as; ball(fx, fy); if (e) return send(sh, hx, ha, () => { B.next = 1e12; sh.go = null; D1.forEach((p) => { p.go = null; }); ending(e, sh); });
      if (to === 'gk') return send(G[0], W / 2 + s * 1.5, H - 4, () => { open(); B.next = T + 1100; }); if (to === 'edge') { const p = box[4] || box[box.length - 1]; return send(p, p.x, prog(sd, p.y), () => { open(); B.next = T + 500; }); }
      const p = D1.slice().sort((a, b) => dist(a, { x: hx, y: up(sd, ha) }) - dist(b, { x: hx, y: up(sd, ha) }))[0]; send(p, hx, ha + 1, () => { open(); clear(p); }); });
  }
  // момент с углового: навес с фланга накрывают, мяч уходит за линию, подача, удар головой
  function fromCorner(e, sh, as) { const sd = e.side, s = B.x < W / 2 ? -1 : 1; build(sd, W / 2 + s * 24, 80, null, (h) => block(h, (s1) => corner(sd, s1, 4700, e, sh, as))); }
  const goalKick = (sd) => { open(); bu = 1; B.h = null; msg = null; cutTo(() => { bu = 0; P.forEach((L) => L.forEach((p) => { const my = p.sd === sd, w = p.b - W / 2, c = cb(p), d = df(p); const [x, a] = !p.i ? [W / 2, my ? 4 : 8] : my ? (c ? [W / 2 + (Math.sign(w) || (p.i % 2 ? 1 : -1)) * 14, 13] : d ? [W / 2 + Math.sign(w) * 28, 27] : p.a < 62 ? [W / 2 + w * 0.9, 38 + (p.i % 2) * 5] : [W / 2 + w, 56]) : [W / 2 + w * 0.86, p.a < 40 ? 40 : p.a < 62 ? 54 : 70]; place(p, side(p.sd, x), up(p.sd, a)); })); ball(W / 2, up(sd, 5.5)); take(P[sd][0], 650); }); };
  // решающий момент: игра встаёт, на поле видно, куда можно пойти. q — момент из careermoments.js, цвета вариантов общие с кнопками
  const COL = ['#bce163', '#5ec8ff', '#ffb02e'], THEM = ['def', 'opn', 'dfk', 'dcn'], OPEN9 = { atk: 70, cnt: 55, one: 74, reb: 80 }, WAY = o.way || {}, way = (m) => WAY[m] || m;
  function scene(q) {
    seq = []; open(); mode = 'piece'; const sd = THEM.includes(q.t) ? 1 : 0, s = Math.abs(B.x - W / 2) > 1 ? (B.x < W / 2 ? -1 : 1) : rnd() < 0.5 ? -1 : 1, Y0 = (v) => up(sd, v), U = P[0], F = P[sd], G = P[1 - sd], me = (id) => { const n = id ? o.idx(id) : -1; return n > 0 && n < 11 ? nth(0, n) : null; }, put = (p, x, y, m = 27) => { if (p) p.go = [cl(x, 1.5, W - 1.5), Y0(y), m]; }, marks = [], mark = (n, k, p, a, b, bend = 0) => marks.push({ n, k, p, a: [a[0], Y0(a[1])], b: [cl(b[0], 3, W - 3), Y0(b[1])], bend, c: COL[n] });
    const c = me(q.from) || ace(sd), used = new Set([c]); let bx = W / 2 + s * 8, by = 71; const p0 = sd ? 1 : 0; const flow = (q.t === 'atk' || q.t === 'def') && prog(p0, B.y) > 58 && prog(p0, B.y) < 84; if (flow) { bx = B.x; by = prog(p0, B.y); } let z = 1.22; B.h = null; B.f = null;
    // остальные расходятся по схеме: свои поддерживают, чужие закрывают штрафную
    F.forEach((p) => put(p, p.i ? W / 2 + (p.b - W / 2) * 1.05 : W / 2, p.i ? Math.min(88, p.a * 0.8 + 24) : 14)); G.forEach((p) => { if (!p.i) p.go = [W / 2, Y0(H - 1.8), 27]; else put(p, W / 2 + (p.b - W / 2) * 0.72 + s * 2, H - Math.max(12, p.a * 0.56 + (p.i % 2) * 2)); });
    const at = (n, p, x, y, k, bend) => { if (p && p !== c && !used.has(p)) { used.add(p); put(p, x, q.t === 'cnr' || q.t === 'reb' ? y : q.t === 'cnt' ? Math.min(y, by + 8) : Math.min(y, H - 16)); } mark(n, k, p, [bx, by], k === 'run' ? [x - s * 1, y + 11] : [x, y], bend); };
    if (OPEN9[q.t]) { if (q.t !== 'atk') { bx = W / 2 + s * (q.t === 'cnt' ? 7 : q.t === 'one' ? 5 : 6); by = q.t === 'cnt' ? 60 : q.t === 'one' ? 84 : 90; }
      if (q.t === 'cnt') G.forEach((p) => { if (p.i) put(p, W / 2 + (p.b - W / 2) * 0.7, cb(p) ? 79 : df(p) ? 72 : 58 - (p.i % 3) * 3); }); if (q.t === 'one') G.forEach((p) => { if (p.i) put(p, W / 2 + (p.b - W / 2) * 0.8 - s * 3, cb(p) ? 80 : df(p) ? 77 : 66 - (p.i % 3) * 3); });
      q.o.forEach((v, n) => { const p = me(v.i), w = way(v.m); if (v.m === 'chip') mark(n, 'shot', p, [bx, by], [W / 2 + s * 2, H], 7); else if (w === 'far' && p === c) mark(n, 'shot', p, [bx, by], [W / 2 - s * 2.6, H], 0); else if (w === 'drib') mark(n, 'drib', p, [bx, by], q.t === 'one' ? [bx - s * 8, 97] : q.t === 'reb' ? [bx + s * 6, 95] : [bx + s * 9, Math.max(88, by + 14)], -4);
        else if (w === 'run') at(n, p, v.m === 'one2' ? W / 2 + s * 14 : W / 2 - s * 9, q.t === 'cnt' ? 74 : v.m === 'one2' ? 82 : 79, 'run', v.m === 'one2' ? -4 : 5); else if (v.m === 'swi') at(n, p, W / 2 - s * 23, q.t === 'cnt' ? 74 : 84, 'air', 8); else if (v.m === 'cut') at(n, p, W / 2 - s * 3, 97, 'pass', -3); else if (w === 'pass' || w === 'far') at(n, p, W / 2 - s * 9, q.t === 'one' ? 90 : 84, 'pass', 3); else at(n, p, W / 2 - s * 10, 96, 'air', 9); }); }
    else if (q.t === 'cnr') { bx = s < 0 ? 0.8 : W - 0.8; by = H - 0.8; z = 1.16; const AT = { near: [5, 99.5, 'air', 4], deep: [-9, 98, 'air', 12], six: [1, 101, 'air', 8], edge: [3, 85, 'pass', -5], short: [24, 94, 'pass', 2] }; q.o.forEach((v, n) => { const [x, y, k, b] = AT[v.m] || AT.deep; at(n, me(v.i), W / 2 + s * x, y, k, b * -s); }); let e = 0; G.forEach((p) => { if (p.i) { e++; put(p, W / 2 + ((e % 5) - 2) * 6.2, H - 5 - (e % 3) * 5); } }); F.forEach((p, n) => { if (n > 0 && !used.has(p)) put(p, W / 2 + ((n % 4) - 1.5) * 9, n < 5 ? 58 : 84 - (n % 3) * 5); }); }
    else if (q.t === 'fk') { bx = W / 2 + s * (5 + rnd() * 7); by = H - 24; wall(bx, by, G, 0); q.o.forEach((v, n) => { const p = me(v.i); if (['fk', 'curl', 'low'].includes(v.m)) { if (!used.has(p) || p === c) put(p, bx + s * (v.m === 'curl' ? -4 : 3), by - 4.5); used.add(p); mark(n, 'shot', p, [bx, by], [W / 2 + (v.m === 'curl' ? 2.6 : v.m === 'low' ? 0 : -2.6), H], v.m === 'low' ? 0 : v.m === 'curl' ? 7 * s : -7 * s); } else if (v.m === 'roll') at(n, p, W / 2 - s * 4, H - 22, 'pass', 0); else at(n, p, W / 2 - s * 12, H - 8, 'air', 8); }); }
    else if (q.t === 'pen' || q.t === 'opn') { bx = W / 2; by = H - 11; z = 1.3; [F, G].forEach((L, g) => L.forEach((p, n) => { if (n) put(p, W / 2 + (n % 2 ? 1 : -1) * (7 + (n * 7 % 5) * 5), H - 21 - ((n + g) % 3) * 6); })); const p = q.t === 'pen' ? me(q.o[0].i) : ace(sd); put(p, bx, by - 5); used.add(p); }
    else if (q.t === 'def') { // чужая контратака: координаты считаем от атакующих, наши ворота впереди них
      if (!flow) by = 72; put(c, bx, by - 1.2); put(nth(sd, 8), W / 2 - s * 13, 77); put(nth(sd, 10), W / 2 + s * 22, 80); const of = (...k) => { const v = q.o.find((x) => k.includes(x.m)); return v && me(v.i); }, a = of('tack', 'trap') || nth(0, 2), b0 = of('foul', 'two') || nth(0, 6), b = b0 === a ? nth(0, 7) : b0; U.forEach((p) => { if (p.i) put(p, W / 2 + (p.b - W / 2) * 0.8, H - Math.max(15, p.a * 0.5 + 4)); }); put(a, bx - s * 1, by + 10); put(b, bx + s * 8, by - 5); q.o.forEach((v, n) => { if (v.m === 'tack') mark(n, 'tack', a, [bx - s, by + 9], [bx, by + 1.4]); else if (v.m === 'back') mark(n, 'back', null, [W / 2 - s * 9, by + 9], [W / 2 - s * 9, H - 11]); else if (v.m === 'trap') mark(n, 'back', a, [W / 2 - s * 14, by + 16], [W / 2 - s * 14, by + 4]); else if (v.m === 'out') mark(n, 'tack', U[0], [W / 2, H - 3], [bx - s * 2, by + 13]); else mark(n, 'tack', b, [bx + s * 7.4, by - 4.6], [bx + s * 1.2, by - 0.8]); }); }
    else if (q.t === 'dfk') { bx = W / 2 + s * (5 + rnd() * 7); by = H - 24; wall(bx, by, U, 1); put(c, bx + s * 3, by - 4.5); used.add(c); q.o.forEach((v, n) => { const p = me(v.i); if (v.m === 'wall') mark(n, 'back', null, [bx + 6, by + 10], [bx - 6, by + 10]); else if (v.m === 'man') { put(p, W / 2 - s * 11, H - 9); mark(n, 'tack', p, [W / 2 - s * 11, H - 9], [W / 2 - s * 7, H - 14]); } else { put(p, bx - s * 11, by + 6); mark(n, 'tack', p, [bx - s * 10, by + 5], [bx - s * 2, by + 0.6]); } }); }
    else if (q.t === 'dcn') { bx = s < 0 ? 0.8 : W - 0.8; by = H - 0.8; z = 1.16; let e = 0; U.forEach((p) => { if (p.i) { e++; put(p, W / 2 + ((e % 5) - 2) * 6.2, H - 5 - (e % 3) * 5); } }); F.forEach((p, n) => { if (n > 0 && p !== c) put(p, W / 2 + ((n % 4) - 1.5) * 9, n < 4 ? 58 : H - 9 - (n % 3) * 5); }); q.o.forEach((v, n) => { const p = me(v.i); if (v.m === 'near') { put(p, W / 2 + s * 6, H - 5); mark(n, 'back', p, [W / 2 + s * 14, H - 9], [W / 2 + s * 6, H - 4]); } else if (v.m === 'man') { put(p, W / 2 - s * 3, H - 10); mark(n, 'tack', p, [W / 2 - s * 3, H - 10], [W / 2 - s * 7, H - 14]); } else { put(p, W / 2 - s * 6, 62); mark(n, 'run', p, [W / 2 - s * 6, 62], [W / 2 - s * 6, 44], 0); } }); }
    if (!['def', 'pen', 'opn', 'fk', 'dfk'].includes(q.t) && c) put(c, bx + (q.t === 'cnr' || q.t === 'dcn' ? s * 1.2 : 0), by - 1.6);
    const y = Y0(by), gx = W / 2 - bx, gy = Y0(H) - y, n = Math.hypot(gx, gy); pc = { x: bx, y, ux: gx / n, uy: gy / n, p: c, q, marks, z, sd, t: T };
    if (!flow) { pc.t = T + CUT; cutTo(() => { ball(bx, y); P.flat().forEach((p) => { if (p.go) { const g = p.go, w = p === c || !p.i ? 0 : 1.6; place(p, g[0] + (rnd() - 0.5) * w, g[1] - (p.sd ? -1 : 1) * w); p.go = [g[0], g[1], 5]; } }); }); return; }
    P.flat().forEach((p) => { if (p.go) p.go[2] = Math.min(p.go[2], cl(Math.hypot(p.go[0] - p.x, p.go[1] - p.y) / 1.2, 7, 18)); });
    ball(bx, y);
  }
  const wall = (bx, by, G, sd) => { const gx = W / 2 - bx, gy = H - by, n = Math.hypot(gx, gy), ux = gx / n, uy = gy / n; [2, 3, 6, 7].forEach((i, k) => { G[Math.min(i, G.length - 1)].go = [bx + ux * 9.2 - uy * (k - 1.5) * 5, up(sd, by + uy * 9.2 + ux * (k - 1.5) * 5), 28]; }); };
  // удар с места: штрафной и пенальти, чужой тоже
  function shoot(e, D, cb) {
    if (cb) hitF = cb; D *= Math.sqrt(o.sp()); const sd = e.side && THEM.includes(e.mt) ? 1 : 0, p = sd ? ace(1) : nth(0, Math.max(1, o.idx(e.who))); if (!pc) scene({ t: e.st === 2 ? (sd ? 'opn' : 'pen') : 'fk', o: [{ i: e.who }] }); const Z = pc; Z.marks = []; if (Z.p !== p) Z.p = p; p.go = [Z.x - Z.ux * 5, Z.y - Z.uy * 5, 16]; after(D * 0.3, () => { p.go = [Z.x - Z.ux * 1.2, Z.y - Z.uy * 1.2, 15]; }); after(D * 0.6, () => strike(e, p, D * 0.22)); tailOf(e, D, sd);
  }
  const after_ = (e, sd) => (e.k === 'goal' ? kick(1 - sd) : e.c1 && o.sp() < 5 ? corner(sd, B.x < W / 2 ? -1 : 1, 4300) : e.k === 'save' ? open() : goalKick(1 - sd)), tailOf = (e, D, sd) => { after(D * 0.86, fire); after(D * 0.86 + (e.k === 'goal' ? 1500 : 500) * Math.sqrt(o.sp()), () => after_(e, sd)); };
  // показать, что вышло из решения тренера
  function run(e, D, cb) {
    if (cb) hitF = cb; if (e.st || !pc || !pc.q) return e.st ? shoot(e, D) : play([e], D); const Z = pc, q = Z.q, M = Z.marks.find((m) => (q.o[m.n] || {}).m === e.m) || { b: [W / 2, H - 14] }, id = (v) => { const n = v ? o.idx(v) : -1; return n > 0 && n < 11 ? nth(0, n) : null; }, by = id(e.by); Z.marks = []; if (q.t === 'dcn') { mode = 'play'; pc = null; P.flat().forEach((p) => { p.go = null; }); return e.side ? corner(1, Z.x < W / 2 ? -1 : 1, D, e) : play([e], D); } const d = 3200, rest = (t, ev) => after(d * t, () => play([ev.side && Z.y > 80 ? { ...ev, fast: 1 } : ev], D)); // потеряли у чужих ворот — дальше монтаж, а не бег через всё поле
    if (q.t === 'def') {
      const c = Z.p, L = P[0]; B.h = c; mode = 'play'; B.next = 1e12; pc = null; L.forEach((p) => { p.go = null; });
      if (e.m === 'back') { L.forEach((p) => { if (p.i) p.go = [W / 2 + (p.b - W / 2) * 0.7, Math.max(9, p.a * 0.42), 14]; }); return play([e], D); }
      const a = by || nth(0, 2); a.go = [B.x, B.y, 13]; c.go = [c.x, c.y - 4, 5]; if (e.side) return rest(0.22, e);
      after(d * 0.26, () => { a.go = null; take(a); B.next = 1e12; c.go = null; }); if (e.k === 'goal') return rest(0.34, e); return after(d * 0.7, () => { fire(); open(); B.next = T + 400; });
    }
    const c = Z.p, tg = by || c, [tx, ty] = M.b; mode = 'play'; pc = null; B.next = 1e12; B.h = c; const far = way(e.m) === 'far' && by === c, drib = way(e.m) === 'drib' && by === c, sx = drib ? tx : cl(tx, W / 2 - 13, W / 2 + 13), foe = near(P[1], { x: tx, y: ty }, (p) => !p.i)[0];
    if (e.k === 'lost' || e.side) { if (!drib && !far) { go9(tg, [sx, ty]); const z9 = [(c.x + sx) / 2 + (foe.x - (c.x + sx) / 2) * 0.35, (B.y + ty) / 2 + (foe.y - (B.y + ty) / 2) * 0.35]; after(180, () => { foe.go = null; pass(foe, 0, () => { B.next = 1e12; tg.go = null; }, z9); }); } else { c.go = [tx, ty - 4, 8.6]; hunt9(foe, 0); } return e.side ? rest(0.5, e) : after(d * 0.62, () => { fire(); open(); B.next = T + 1000; }); }
    if (far) return after(420, () => { c.go = null; ending(e, c); }); if (drib) { c.go = [tx, ty, 9]; if (foe) foe.go = [tx - 5, ty - 3, 9]; return reach(c, 2600, () => { if (foe) foe.go = null; ending(e, c); }); }
    after(160, () => feed(c, tg, sx, prog(0, ty), () => { tg.go = null; B.f = null; B.h = tg; ending(e, tg); }, M.k === 'air'));
  }
  const go9 = (p, z) => { p.go = [z[0], z[1], 10]; }, hunt9 = (p, n) => { if (dist(p, B) < 2.6 || n > 26) { p.go = null; if (dist(p, B) < 4.5) take(p); B.next = 1e12; return; } p.go = [B.x, B.y, 12.5]; after(50, () => hunt9(p, n + 1)); };
  // открывание: раз в полсекунды игрок рядом с мячом сравнивает точки вокруг себя и бежит туда, где свободно и видно мяч
  function support(p, x, a, lim) {
    if (T > p.st) {
      p.st = T + 420 + rnd() * 380; const F = foes(p); let bs = -1e9; for (let i = 0; i < 9; i++) { const u = cl(x + ((i % 3) - 1) * 8, 3, W - 3), v = cl(a + (Math.floor(i / 3) - 1) * 7, 10, lim), q = { x: side(p.sd, u), y: up(p.sd, v) }, d = dist(q, B), s = Math.min(9, near(F, q)[1]) * 1.2 + Math.min(6, lane(B, q, F)[1]) * 1.3 + (v - a) * 0.2 - Math.abs(d - 15) * 0.25 - dist(q, p) * 0.12 - (near(P[p.sd], q, (m) => m === p)[1] < 7 ? 6 : 0) + (i === p.sb ? 1.5 : 0); if (s > bs) { bs = s; p.sb = i; } }
    }
    return [x + ((p.sb % 3) - 1) * 8, cl(a + (Math.floor(p.sb / 3) - 1) * 7, 10, lim)];
  }
  const active11=[], draw11=[];
  function step(dt) {
    const q = Math.sqrt(o.sp()); T += dt * 1000 * q; send(); away.forEach((p) => steer(p, p.x < W / 2 ? -7 : W + 7, p.y, 6 * q, dt)); const due = seq.filter((x) => T >= x[0]); if (due.length) { seq = seq.filter((x) => T < x[0]); due.forEach((x) => x[1]()); }
    const own = cor >= 0 ? cor : stp ? stp.sd : (B.f || B.loose) && B.to && mode === 'play' && !cele ? B.to.sd : B.h ? B.h.sd : ks; if (mode === 'play') st.poss[own] += dt;
    if (mode === 'kick' && T > kt && !B.f && !(o.hold && o.hold())) {
      if (!kr && (T > kt + 5200 || P.flat().every((p) => { const [x, a] = spot(p); return !p.i || Math.hypot(side(p.sd, x) - p.x, up(p.sd, a) - p.y) < 3; }))) kr = T + 350;
      if (kr && T > kr) { mode = 'play'; was = ks; swT = -1e9; const k1 = kicker(ks), m = P[ks].filter((p) => p.a > 40 && p.a < 60).sort((a, b) => dist(a, k1) - dist(b, k1))[0] || P[ks][6]; B.h = k1; pass(m, 0, () => { B.next = T + 900; calm0 = T + 1300; }); }
    }
    unrun(own !== was); if (own !== was) { was = own; swT = T; B.one = B.ov = B.tk = null; if (B.tr) { B.tr.go = null; B.tr = null; } }
    if (stp && T > stp.t && (dist(stp.p, stp) < 2.2 || T > stp.t + 2500)) { const { p } = stp; stp = null; take(p); const [q] = near(P[p.sd], p, (k) => !k.i || k === p || dist(k, p) < 7 || near(foes(p), k)[1] < 5); pass(q || near(P[p.sd], p, (k) => k === p)[0], 0, null, null, 1); }
    if (B.loose && mode === 'play') { B.lt = B.lt || T; const [n, d] = near(P.flat(), B); if (d < 2 + Math.max(0, T - B.lt - 250) / 300) { /* борются — рано или поздно кто-то дотянется */ if (n.sd !== B.to.sd) st.lost++; take(n); } }
    if (!B.loose) B.lt = 0; else if (B.rv && !B.f) { const r = B.rv, e = Math.exp(-dt * q * 1.9), u = (T - r[3]) / 420; B.x = cl(B.x + r[0] * dt * q, 1, W - 1); B.y = cl(B.y + r[1] * dt * q, 2, H - 2); r[0] *= e; r[1] *= e; B.z = r[2] ? Math.abs(Math.sin(u * Math.PI)) * r[2] * Math.exp(-u * 0.9) : 0; }
    if (B.tr && B.tr.go) B.tr.go[1] = up(B.tr.sd, line2(B.tr.sd) + 6);
    P.forEach((L, sd) => {
      const tc = tac(sd), br = tc === 'c' && own === sd && T - swT < 4500, deep = tc === 'p' ? 10 : tc === 'c' ? -9 : 0, at = own === sd, pr = prog(sd, B.y), bx = side(sd, B.x), push = sd ? 0 : (o.push() || 0) * 0.9, D1 = !at && mode === 'play' && !cele ? L.filter((p) => p.i && (pr < 42 || !df(p))).sort((a, b) => dist(a, B) * (a === L.p1 ? 0.75 : 1) - dist(b, B) * (b === L.p1 ? 0.75 : 1)) : [], near3 = at && B.h && B.h.sd === sd ? L.filter((p) => p.i && p !== B.h && !cb(p)).sort((a, b) => dist(a, B) - dist(b, B)).slice(0, 4) : [], last = prog(sd, foes(L[0]).filter((p) => p.i).reduce((m, p) => (prog(sd, p.y) > prog(sd, m) ? p.y : m), up(sd, 0)));
      L.p1 = D1[0]; if (at) L.pv = L.filter((p) => p.i && !df(p)).sort((a, b) => a.a + Math.abs(a.b - W / 2) * 0.3 - b.a - Math.abs(b.b - W / 2) * 0.3)[0]; L.forEach((p) => {
        if (T > p.rt) { p.rt = T + 1900 + rnd() * 2600; const f = p.a > 40; p.rx = (rnd() - 0.5) * (at ? 9 : 4); p.er = p.a > 62 && rnd() < 0.4 ? 3.2 : 0; /* рванул раньше паса */ p.ry = at ? (f ? -4 + rnd() * 15 : -3 + rnd() * 6) : (rnd() - 0.5) * 4; }
        let x, a, mx = 8.8; const pa = 47 + (p.a - 47) * 0.84; if (stp && p === stp.p) return steer(p, stp.x, stp.y, 15 * q, dt, 5);
        if (B.rc && B.rc.p === p && (B.f || B.loose)) { const r = B.rc, dd = Math.hypot(r.x - p.x, r.y - p.y), t = Math.max(0.12, (r.t - T) / 1000); return steer(p, r.x, r.y, cl(dd / t * 1.12, 4, 11.5) * q, dt, 7); }
        if (B.loose && p.i && near(L, B, (k) => !k.i)[0] === p) return steer(p, B.x, B.y, 13 * q, dt, 5);
        if (p.go) { const [gx, gy, m] = p.go; return steer(p, gx, gy, (p.i ? Math.min(m, 12) : m) * q, dt, 5.5); }
        if (!p.i) { x = W / 2 + (bx - W / 2) * 0.2; a = at ? 6 + pr * 0.12 : 3 + pr * 0.05; mx = 8; }
        else if (mode === 'kick') { [x, a] = spot(p); mx = 17; }
        else if (p === B.h && !B.f) { const [n, d] = near(foes(p), p, (k) => !k.i); a = Math.min(pr + (T < calm0 ? 0.5 : pr > 84 ? -3 : 8), Math.max(cb(p) ? 46 : df(p) ? 72 : 105, pr - 1)); x = bx + (n && d < 6 ? (side(sd, p.x) > side(sd, n.x) ? 5 : -5) : (p.b - bx) * 0.15); mx = d < 4 ? 6.5 : 8.6; }
        else if (at) { const lim = Math.min(cb(p) ? 45 : df(p) ? 68 : 105, Math.max(52, pr, Math.min(100, last - 0.6 + p.er))); a = cl(pa + (pr - 50) * 0.55 + 5 + push + (br && p.a > 40 ? 17 : 0) + p.ry, 14, lim); x = W / 2 + (p.b - W / 2) * (tc === 'k' ? 1.16 : 1.08) + (bx - W / 2) * 0.14 + p.rx; if (br && p.a > 40) mx = 13.5; else if (p.a > 40) mx = 10.5; if (bu) mx = Math.max(mx, 12.5); if (pr < 42 && !br && !bu) { // розыгрыш от ворот: центральные расходятся, крайние поднимаются к бровке, опорный открывается между линиями
            if (cb(p)) { x = W / 2 + (Math.abs(p.b - W / 2) < 4 ? 0 : Math.sign(p.b - W / 2) * (tc === 'k' ? 19 : 15)) + (bx - W / 2) * 0.1; a = cl(pr - 1, 10, 26); } else if (df(p)) { x = W / 2 + Math.sign(p.b - W / 2) * 29; a = cl(pr + (tc === 'k' ? 21 : tc === 'c' ? 8 : 13), 22, 50); }
            else if (p === L.pv) { x = W / 2 + (bx - W / 2) * 0.25; a = tc === 'k' && pr < 30 ? cl(pr + 3, 13, 32) : cl(pr + 14, 23, 48); } else if (p.a < 62) { x = W / 2 + Math.sign(p.b - W / 2 || 1) * 13; a = cl(pr + 25, 36, 56); } else a = Math.max(a, Math.min(lim, tc === 'c' ? 66 : 58)); mx = Math.max(mx, 10); }
          if (near3.includes(p)) [x, a] = support(p, x, a, lim);
          if(mode==='play' && !bu && !cb(p)){
            const k=plan11(sd), wing=Math.abs(p.b-34)>15;
            if(k==='side' && wing){
              const nearWing=(p.b-34)*(bx-34)>0;
              x+=(34+Math.sign(p.b-34)*(nearWing?29:pr>69?11:24)-x)*.58;
              if(df(p) && nearWing) a=Math.min(lim,a+6);
            } else if(k==='mid' && !df(p)){
              x+=(34-x)*.29;
              if(p===L.pv && pr<62)a=cl(pr+8,15,lim);
            } else if(k==='far' && !df(p) && p.a<68 && pr>63 && p!==L.pv){
              a=Math.min(lim,79+skill11(p,'far')*3); x+=(34-x)*.33;
            }
          } }
        else if (p === D1[0] && pr > 70 && tc !== 'p' && !bu) { a = pr - (pr > 84 ? 15 : 9); x = bx + (W / 2 - bx) * 0.2; mx = 9; } else if (p === D1[0]) { a = Math.max(2, pr - 0.6); x = bx; mx = tc === 'p' ? 14.2 : 11; } else if (tc === 'p' && p === D1[2]) { a = Math.max(4, pr - 3); x = bx + (side(sd, p.x) > bx ? 7 : -7); mx = 13; } else if (p === D1[1]) { a = Math.max(4, pr - 7); x = bx + (W / 2 - bx) * 0.25; mx = 10.5; }
        else { a = cl(pa + (pr - 55) * 0.6 - 6 + deep + push * 0.7 + (df(p) ? p.ry * 0.3 : p.ry), 9, 78); if (df(p)) a = Math.max(7, Math.min(a, 38 + deep * 0.8, pr - 3)); /* защитник всегда между мячом и своими воротами */ x = W / 2 + (p.b - W / 2) * (tc === 'c' ? 0.66 : 0.76) + (bx - W / 2) * 0.36 + p.rx; const [m, d] = near(foes(p), p, (k) => !k.i); if (m && d < 9) { x += (side(sd, m.x) - x) * 0.45; a = df(p) ? Math.max(Math.min(a, prog(sd, m.y) - 1.5), a - (pr < 30 ? 9 : 2)) : Math.min(a, prog(sd, m.y) + 3); /* линия держится вместе и ловит в офсайд, у своих ворот — каждый со своим */ x += (bx - x) * 0.09; /* чуть ближе к мячу: закрываем линию паса */ } if (pr > 66 && !bu) { const lm = tc === 'p' ? 80 : 66; if (a > lm) a = lm; if (prog(sd, p.y) > lm + 8) mx = 13; } /* соперник начинает от своих ворот: отходим и встречаем у центра */ }
        if (stp && sd !== stp.sd && p.i) { const r = msg && msg.text === 'Аут' ? 4 : 10.5, u = side(sd, stp.x), v = prog(sd, stp.y), e = Math.hypot(x - u, a - v) || 1; if (e < r) { x = u + (x - u) / e * r; a = Math.min(v - 1, v + (a - v) / e * r); } } /* соперник отходит на положенное расстояние */
        if(sd && !at && p.i && mode==='play' && !bu && o.read && p!==D1[0] && p!==D1[1]){
          if(o.read==='side') x+=(x-34)*.14;
          if(o.read==='mid') x+=(34-x)*.16;
          if(o.read==='far' && !df(p) && pr<40) a+=(25-a)*.32;
        }
        if (cb(p) && mode === 'play' && prog(sd, p.y) > a + 12) mx = 15; /* после углового центральные бегом назад */
        steer(p, side(sd, cl(x, 2, W - 2)), up(sd, cl(a, 1.5, H - 2)), mx * q * (mode==='play' && !bu ? 1+.067*skill11(p,'run') : 1), dt, mode === 'kick' ? 5.5 : 3.4);
      });
    });
    const A = active11; A.length=0; A.push(...P[0],...P[1]); for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const a = A[i], b = A[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, m = a === B.h || b === B.h ? 3.8 : cele ? 5.4 : cor >= 0 ? 3.7 : a.sd === b.sd ? 6.6 : 5.4; if (d < m) { const k = (m - d) / d * Math.min(1, dt * 10) * 0.5; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k; } }
    if (B.f) { const f = B.f, u = Math.min(1, (T - f.t) / f.ms), [x, y] = f.to(), e = u * (1 + f.k - f.k * u); B.x = f.x + (x - f.x) * Math.min(1, e); B.y = f.y + (y - f.y) * Math.min(1, e); if (f.cv) { const dx = x - f.x, dy = y - f.y, n = Math.hypot(dx, dy) || 1, c = Math.sin(u * Math.PI) * f.cv; B.x -= dy / n * c; B.y += dx / n * c; } B.z = Math.sin(u * Math.PI) * f.z; if (u >= 1) { B.f = null; B.z = 0; f.end && f.end(); } else if (f.cut && B.z < 1.5 && u > 0.12 && u < 0.94 && B.to) { const [n, d] = near(P[1 - B.to.sd], B, (p) => !p.i || p === f.sk); if (d < 1.35) { if (rnd() < 0.72) { st.lost++; take(n, 250); } else f.sk = n; } } } else if (stp) { B.x = stp.x; B.y = stp.y; }
    else if (B.h && mode === 'play') {
      const p = B.h, v = Math.hypot(p.vx, p.vy), k = Math.min(1, dt * 9 * q), d0 = p.sd ? -1 : 1, tch = 1.75 + (v > 4 * q ? Math.abs(Math.sin(T / 260)) * 1.1 : 0); /* ведение касаниями */ const ex = p.x + (v > 1 ? p.vx / v : 0) * tch - B.x, ey = p.y + (v > 1 ? p.vy / v : d0) * tch - B.y, kk = Math.min(k, (v + 7 * q) * dt / (Math.hypot(ex, ey) || 1)); B.x += ex * kk; B.y += ey * kk;
      if (!seq.length && !bu && T > B.t0 + 420) { const [n, d] = near(foes(p), p, (z) => !z.i), risk = p.sd ? o.edge : 1 - o.edge; if (B.tk && T > B.td) { const k = B.tk; B.tk = null; if (dist(k, p) < 5) { st.lost++; mv('tkl'); take(k, 200); } } else if (p.i && d < 3.9 && T > (B.sf || 0) && rnd() < dt * q * risk * risk * risk * (tac(p.sd) === 'k' ? 3.4 : 5) * (tac(1 - p.sd) === 'p' ? 1.3 : 1)) { if (rnd() < 0.12) stop('Фол', p.sd, p.x, p.y); else { st.lost++; take(n, 200); } } else if (T > B.next || (p.i && !B.tr && d < 4.6 && rnd() < dt * q * 3.2)) { decide(p); if (!B.f && !stp && !B.wt) B.next = T + 350; B.wt = 0; } }
    }
  }
  /* разгон ограничен: никто не срывается с места мгновенно */ function steer(p, x, y, mx, dt, ac = 5.5) { if (p.stun > T) mx = Math.min(mx, 2.6);  if (p.i) mx = Math.min(mx, 12 * Math.sqrt(o.sp())); const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy) || 1, s = Math.min(mx, d * (ac < 5 ? 1.9 : 2.6)), k = Math.min(1, dt * ac); let ax = (dx / d * s - p.vx) * k, ay = (dy / d * s - p.vy) * k; const am = 46 * o.sp() * dt, av = Math.hypot(ax, ay); if (av > am) { ax *= am / av; ay *= am / av; } p.vx += ax; p.vy += ay; p.x += p.vx * dt; p.y += p.vy * dt; }
  let tape=null, tip=null, ballFlight=false;
  // запись минуты играется по касаниям: сколько летит мяч, столько и длится отрезок; игроки догоняют свои места плавно, без рывков
  let off9 = 0, lead9 = 0, seen = 0, own9 = null, from9 = null, wasFly = false;
  const at9 = (i) => P[i >= 11 ? 1 : 0].find((p) => p.i === i % 11);
  const replay=(frames,ms,callback)=>{
    if(!frames || frames.length<2){if(callback)callback();return}
    const W9=frames.slice(1).map((f,i)=>segT(frames[i],f)),sum=W9.reduce((a,b)=>a+b,0)||1;let t0=0;
    tape={frames,ms,callback,elapsed:0,hs:W9.map((v,i)=>cl(holdT(frames[i+1])/v,.1,.6)),at:[0,...W9.map(v=>t0+=v/sum*ms)],fast:ms<150};
    mode='play'; B.f=null; B.rc=null; B.loose=0; B.out=0;
    seq=[];bu=0;stp=null;cele=null;pc=null;if(msg&&(msg.text==='Сейв'||msg.text==='Мимо'))msg=null;
    for(const p of P.flat())p.go=null;
    // угловой, розыгрыш с центра, второй тайм: игроки далеко от своих мест — короткая склейка, как в трансляции
    let far=0,n=0;for(const p of P.flat()){const u=frames[0].p[p.sd*11+p.i];if(!u)continue;far+=Math.hypot(u[0]-p.x,u[1]-p.y);n++}
    far/=n||1;lead9=0;
    if(!seen||tape.fast&&far>9)place9(frames[0]);
    else if(!tape.fast&&far>8){lead9=(CUT+300)/Math.sqrt(o.sp());cutT=T;tape.cut=T+CUT}
    else if(!tape.fast){const q=at9(frames[0].ball);if(q&&Math.hypot(B.x-q.x,B.y-q.y)>7){lead9=420/Math.sqrt(o.sp());B.fade=T}}
    seen=1;own9=null;off9=0;
  };
  const place9=(f)=>{for(const p of P.flat()){const u=f.p[p.sd*11+p.i];if(!u)continue;p.x=u[0];p.y=u[1];p.vx=p.vy=0}B.x=f.point.x;B.y=f.point.y;B.z=0};
  // плавная погоня за местом: скорость нарастает и гаснет сама
  function follow(p,tx,ty,w,dt){const n=Math.max(1,Math.ceil(dt/.017)),h=dt/n;for(let i=0;i<n;i++){p.vx+=(w*w*(tx-p.x)-2*w*p.vx)*h;p.vy+=(w*w*(ty-p.y)-2*w*p.vy)*h;p.x+=p.vx*h;p.y+=p.vy*h}}
  function playback(dt){
    T+=dt*1000;const t=tape,sq=Math.sqrt(o.sp());
    if(t&&t.cut&&T>=t.cut){place9(t.frames[0]);t.cut=0}
    if(t){if(lead9>0)lead9-=dt*1000;else t.elapsed+=dt*1000}
    let a=t&&t.frames[0],b=a,f=0,hs9=.24;
    if(t){let j=0;while(j<t.frames.length-2&&t.elapsed>=t.at[j+1])j++;a=t.frames[j];b=t.frames[j+1];hs9=t.hs[j];f=cl((t.elapsed-t.at[j])/Math.max(1,t.at[j+1]-t.at[j]),0,1);last9=b}
    else a=b=last9;
    if(!a)return;
    if(!t&&off9){ // свисток на перерыв: обе команды идут к выходу у центральной линии
      for(const p of P.flat()){if(p.hidden)continue;const tx=69+p.i%3*1.4,ty=H/2+(p.sd?1:-1)*(2+p.i*.45),d=Math.hypot(tx-p.x,ty-p.y)||1,v=Math.min(9+p.i%4,2+d*2),k=1-Math.exp(-dt*4);p.vx+=((tx-p.x)/d*v-p.vx)*k;p.vy+=((ty-p.y)/d*v-p.vy)*k;p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.x>68.4)p.hidden=true}
      B.h=null;B.z=0;return;
    }
    const shot=['goal','miss','save'].includes(b.kind),moves=a.ball!==b.ball||shot;
    const fly=!t||!moves?(t?0:1):cl((f-hs9)/(1-hs9),0,1);
    for(const team of P)for(const p of team){
      const i=p.sd*11+p.i,u=a.p[i],v=b.p[i];p.hidden=!u||!v;if(p.hidden)continue;
      const key=i===a.ball||i===b.ball,s=i*1.7+T*.0013,m=key||!p.i?0:.55;
      const w=t&&t.fast?13:(key?7.5:shot&&!p.i?9:p===near9?6:4.1)*sq;
      follow(p,u[0]+(v[0]-u[0])*f+Math.sin(s)*m,u[1]+(v[1]-u[1])*f+Math.cos(s*.8)*m,w,dt);
    }
    // мяч идёт от ноги к ноге по тем фишкам, что видно на экране
    const p0=at9(a.ball),p1=at9(b.ball);tip=fly<.52?a.ball:b.ball;
    ballFlight=!!t&&moves&&fly>0&&fly<1;near9=p1;
    if(ballFlight){
      if(!wasFly){from9=[B.x,B.y];if(o.snd&&!t.fast)o.snd(b,o.sp())}
      const r=1-Math.pow(1-fly,shot?1.15:1.25),ex=shot?b.point.x:p1.x,ey=shot?b.point.y:p1.y,len=Math.hypot(ex-from9[0],ey-from9[1]);
      B.x=from9[0]+(ex-from9[0])*r;B.y=from9[1]+(ey-from9[1])*r;B.h=null;
      B.z=Math.sin(fly*Math.PI)*(shot?1.6:b.kind==='cross'?4.6:len>26?3.4:.25);
    }else if(shot&&fly>=1){B.x+=(b.point.x-B.x)*Math.min(1,dt*14);B.y+=(b.point.y-B.y)*Math.min(1,dt*14);B.z=0;B.h=null}
    else{const h=fly>=1?p1:p0;if(h&&!h.hidden){const k=1-Math.exp(-dt*(t&&t.fast?40:16));B.x+=(h.x-B.x)*k;B.y+=(h.y-B.y)*k;B.z=0;B.h=h}}
    wasFly=ballFlight;
    if(t&&t.elapsed>=t.ms){
      tape=null;ballFlight=wasFly=false;
      if(b.kind==='goal'){net=b.point.y>50?1:2;netT=T}
      else if(!t.fast&&(b.kind==='save'||b.kind==='miss'))msg={text:b.kind==='save'?'Сейв':'Мимо',t:T};
      if(t.callback)t.callback();
    }
  }
  let last9=null,near9=null;
  const api = { replay, leave: () => { off9 = 1; tape = null; ballFlight = wasFly = false; }, pick: (px2, py2) => { let b = -1, bd = 40; (o.opts ? o.opts() : []).forEach((i) => { const p = P[0].find((q) => q.i === i); if (!p) return; const d = Math.hypot((PX(p) - C.x) * C.z - px2, (PY(p) - C.y) * C.z - py2); if (d < bd) { bd = d; b = i; } }); return b; }, kick, away, note: (text, c) => { msg = { text, t: T, c }; }, get ready() { if(o.sim && mode!=='piece')return !tape; return mode === 'play' && !seq.length && !stp && !bu && !B.out; }, play, approach, caught, scene, run, shoot, step, hit: (a, b) => hit(a, b), st, P, B, get T() { return T; }, get mode() { return mode; }, get msg() { return msg; }, offs, corner, get cor() { return cor; }, get busy() { return seq.length + bu; }, get cuts() { return cuts; }, sync: () => { form(o.form()).forEach(([a, b], i) => { const q = P[0].find((z) => z.i === i); if (q) { q.a = a * 1.05; q.b = b / 100 * W; } }); sp = {}; }, stop() { dead = 1; cancelAnimationFrame(raf); } };
  let dead = 0, raf = 0, last = 0, sp = {}, bg = null, w = 0, h = 0, k = 1, z0 = 1; if (!cv) return api;

  // ---------- рисование: поле и фишки заготовлены заранее, в кадре только переставляем картинки ----------
  let px = 9, py = 17, pt = 17, ms = 1; const x = cv.getContext('2d'), X = (v) => px + v / W * (w - px * 2), Y = (v) => h - py - v / H * (h - py - pt), dark = (c) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return r * 0.3 + g * 0.59 + b * 0.11 < 150; }, FN = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const layer = (a, b, f) => { const c = document.createElement('canvas'); const q = k * 1.3; c.width = Math.round(a * q); c.height = Math.round(b * q); const g = c.getContext('2d'); g.scale(q, q); f(g); return c; };
  // вид карьеры: стадион сверху, картинка 110 x 170 метров из prototypes/stadium/stadium.py; центр поля в её центре
  let stad = null; if (o.photo) { const q = new Image(); q.onload = () => { stad = q; if (w && !dead) bg = field(); }; q.src = 'img/career/stadium.webp?v=4'; }
  // поле без искажений: место сверху под табло, по бокам под составы
  // o.top — где кончается табло: на телефоне над ним ещё шапка Telegram, поэтому место меряем, а не задаём числом. Ворота всегда ниже табло.
  let tp = 0, tpT = -1e9, frT = 0, frN = 0; const topNow = () => typeof o.top === 'function' ? o.top() : o.top || 0;
  function fit() { const top = tp; ms = Math.max(w / 128, Math.min((w - 108) / W, (h - top - 34) / H)); px = (w - ms * W) / 2; const free = h - top - ms * H; pt = top + free / 2; py = free / 2; }
  function lawn(g) {
    g.fillStyle = '#22361f'; g.fillRect(0, 0, w, h); const cx = X(W / 2), cy = Y(H / 2); if (!stad) { for (let i = 0; i < 18; i++) { g.fillStyle = i % 2 ? '#49962f' : '#57ad39'; g.fillRect(X(0) - 4 * ms, Y(H * (i + 1) / 18), (W + 8) * ms, ms * H / 18 + 0.6); } return; }
    g.imageSmoothingQuality = 'high'; { const a = 110 * ms, b = 170 * ms, x0 = cx - a / 2, y0 = cy - b / 2; /* за краем картинки — её же отражение, чтобы под шапкой телефона не было пустоты */ for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { const l = x0 + i * a, u = y0 + j * b; if (l >= w || u >= h || l + a <= 0 || u + b <= 0) continue; g.save(); g.translate(i ? l + a : l, j ? u + b : u); g.scale(i ? -1 : 1, j ? -1 : 1); g.drawImage(stad, 0, 0, a + 0.5, b + 0.5); g.restore(); } }
    // трибуны в цветах клубов: сверху их болельщики, снизу наши
    g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.5; const e = 8.4 * ms; g.fillStyle = o.kits[1][0]; g.fillRect(cx - 31 * ms, 0, 62 * ms, Math.max(0, Y(H) - e)); g.fillStyle = o.kits[0][0]; g.fillRect(cx - 31 * ms, Y(0) + e, 62 * ms, h); g.restore();
    const v = g.createRadialGradient(cx, cy, w * 0.45, cx, cy, h * 0.66); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(6,14,20,.10)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
  }
  function field() {
    return layer(w, h, (g) => { if (o.photo) { lawn(g); if (stad) return; } else { for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#126344' : '#18734c'; g.fillRect(0, Y(H * (i + 1) / 12) - (i === 11 ? py : 0), w, (h - py * 2) / 12 + py + 1); } const lt = g.createRadialGradient(w / 2, 0, 10, w / 2, 0, h); lt.addColorStop(0, 'rgba(126,232,174,.19)'); lt.addColorStop(1, 'rgba(2,20,19,.32)'); g.fillStyle = lt; g.fillRect(0, 0, w, h); const shade=g.createRadialGradient(w/2,h*.45,w*.22,w/2,h*.5,h*.68);
    shade.addColorStop(0,'rgba(3,27,22,0)');shade.addColorStop(1,'rgba(1,19,19,.38)');
    g.fillStyle=shade;g.fillRect(0,0,w,h); }
    g.strokeStyle = 'rgba(234,255,245,.67)'; g.lineWidth = 1.4; const R = (a, b, c, d) => g.strokeRect(X(a), Y(d), X(c) - X(a), Y(b) - Y(d)), m = (w - px * 2) / W; R(0, 0, W, H); g.beginPath(); g.moveTo(X(0), Y(H / 2)); g.lineTo(X(W), Y(H / 2)); g.stroke(); g.beginPath(); g.arc(X(W / 2), Y(H / 2), 9.15 * m, 0, 7); g.stroke();
    for(const d of [1,-1]){
      const cy=Y(d===1?94:11),a=d===1?Math.PI/2:-Math.PI/2;
      g.beginPath();g.ellipse(X(34),cy,m*9.15,(h-2*py)*9.15/H,0,a-.92,a+.92);g.stroke();
    } g.fillStyle = 'rgba(207,224,255,.5)'; [H / 2, 11, H - 11].forEach((v) => { g.beginPath(); g.arc(X(W / 2), Y(v), 2, 0, 7); g.fill(); }); [[0, 16.5, 5.5], [H, H - 16.5, H - 5.5]].forEach(([a, b, c]) => { R(13.8, Math.min(a, b), W - 13.8, Math.max(a, b)); R(24.8, Math.min(a, c), W - 24.8, Math.max(a, c)); }); });
  }
  // камера: в опасной атаке подъезжаем к воротам, потом обратно
  const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches, C = { z: 1, x: 0, y: 0 };
  function cam(dt) { const sn = C.snap; C.snap = 0; const hot = !calm && ((tape && (B.y<24||B.y>81)) || cele || (mode === 'piece' && pc && pc.t !== undefined) || ((seq.length || bu) && (B.y > 74 || B.y < 31))), z = hot ? (mode === 'piece' && pc.z) || (tape?1.14:1.32) : 1, e = sn ? 1 : 1 - Math.exp(-dt * (hot ? 2.2 : 1.7)); C.z += (z - C.z) * e; const ty = B.y > H / 2 ? 0 : h - h / z, tx = cl(X(cl(B.x, 0, W)) * 0.5 + w * 0.25 - w / z / 2, 0, w - w / z); C.x += (tx - C.x) * e; C.y += (ty - C.y) * e; C.x = cl(C.x, 0, w - w / C.z); C.y = cl(C.y, 0, h - h / C.z); }
  const goalAt = (y0, d, amp) => { const a = X(W / 2 - 5), b = X(W / 2 + 5), y1 = y0 + d * (12 + amp); x.strokeStyle = 'rgba(255,255,255,.24)'; x.lineWidth = 1; x.beginPath(); for (let i = 1; i < 8; i++) { const v = a + (b - a) * i / 8; x.moveTo(v, y0); x.quadraticCurveTo(v, y1 - d * 3, v + (W / 2 > 0 ? 0 : 0), y1); } for (const u of [0.35, 0.7]) { x.moveTo(a, y0 + (y1 - y0) * u); x.lineTo(b, y0 + (y1 - y0) * u); } x.stroke(); x.strokeStyle = '#fff'; x.lineWidth = 2.6; x.beginPath(); x.moveTo(a, y1); x.lineTo(a, y0); x.moveTo(b, y1); x.lineTo(b, y0); x.moveTo(a, y1); x.quadraticCurveTo((a + b) / 2, y1 + d * amp * 1.6, b, y1); x.stroke(); };
  // лицо игрока в кольце цвета команды; пока фото не пришло, на фишке номер
  // границы самого лица: у портретов разные пустые поля
  const bbox = (q) => { const a = q.naturalWidth, e = q.naturalHeight; try { const c = document.createElement('canvas'); c.width = c.height = 48; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(q, 0, 0, 48, 48); const D = g.getImageData(0, 0, 48, 48).data; let l = 48, r = -1, u = 48, d = -1; for (let i = 0; i < 2304; i++) if (D[i * 4 + 3] > 110) { const X9 = i % 48, Y9 = i / 48 | 0; l = Math.min(l, X9); r = Math.max(r, X9); u = Math.min(u, Y9); d = Math.max(d, Y9); } if (r - l > 8 && d - u > 8) return [l * a / 48, u * e / 48, (r - l + 1) * a / 48, (d - u + 1) * e / 48]; } catch (z) { /* останется вся картинка */ } return [0, 0, a, e]; };
  const pics = new Map(), pic = (u) => { if (!u) return null; let q = pics.get(u); if (!q) { q = new Image(); q.onload = () => { q.ok = q.naturalWidth > 2; if (q.ok && o.photo) q.bb = bbox(q); sp = {}; }; q.src = u; pics.set(u, q); } return q.ok ? q : null; };
  const tone = (c, f) => `rgb(${[1, 3, 5].map((i) => Math.min(255, Math.round((parseInt(c.slice(i, i + 2), 16) + (f > 1 ? 14 : 0)) * f))).join()})`;
  const vivid = (c) => { const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), m = v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11; return '#' + v.map((q) => Math.round(cl((m + (q - m) * 1.22) * 1.05, 0, 255)).toString(16).padStart(2, '0')).join(''); };
  function token(p) {
    const n = o.num(p.sd, p.i) || 1, u = o.photo(p.sd, p.i), q = pic(u), key = `${p.sd}|${p.i}|${n}|${u}|${q ? 1 : 0}`; if (sp[key]) return sp[key]; const c = p.i ? vivid(o.kits[p.sd][0].slice(0, 7)) : p.sd ? '#ff9a3d' : '#ffd23c', d = dark(c);
    // объёмная фишка: тень от солнца стадиона (падает влево), тёмный борт, эмалевое кольцо с фаской, лицо под стеклом
    return sp[key] = layer(52, 52, (g) => { const R = 15.4, O = 26, disc = (r, f) => { g.beginPath(); g.arc(O, O, r, 0, 7); g.fillStyle = f; g.fill(); }, lin = (x0, y0, x1, y1, ...s) => { const q = g.createLinearGradient(x0, y0, x1, y1); s.forEach((v, i) => q.addColorStop(i / (s.length - 1), v)); return q; };
      g.save(); g.shadowColor = 'rgba(0,8,4,.62)'; g.shadowBlur = 5 * k; g.shadowOffsetX = -5 * k; g.shadowOffsetY = 3.6 * k; disc(R - 1, '#0b1118'); g.restore(); g.save(); g.shadowColor = 'rgba(0,4,2,.7)'; g.shadowBlur = 2.4 * k; g.shadowOffsetY = 1.2 * k; disc(R, '#0b1118'); g.restore();
      disc(R, lin(O + 10, O - 12, O - 10, O + 12, tone(c, 1.5), tone(c, 1), tone(c, 0.55))); disc(R - 1.1, lin(O + 10, O - 12, O - 10, O + 12, tone(c, 1.16), tone(c, 0.96), tone(c, 0.78)));
      disc(R - 3, lin(O + 9, O - 10, O - 9, O + 10, tone(c, 0.42), tone(c, 1.35))); const bg9 = g.createRadialGradient(O + 3, O - 5, 1, O, O, R - 3.6); bg9.addColorStop(0, d ? tone(c, 1.45) : '#ffffff'); bg9.addColorStop(1, tone(c, d ? 0.62 : 0.66)); disc(R - 3.6, bg9);
      if (q) { g.save(); g.beginPath(); g.arc(O, O, R - 3.6, 0, 7); g.clip(); const [fx, fy, fw, fh] = q.bb, s = Math.max(18.5 / fw, 22.6 / fh), a = q.naturalWidth * s, e = q.naturalHeight * s; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 2 * k; g.shadowOffsetX = -k; g.drawImage(q, O - (fx + fw / 2) * s, O - 10.4 - fy * s, a, e); g.shadowColor = 'transparent'; const v = g.createRadialGradient(O, O - 2, 6, O, O, R - 3.4); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,6,14,.12)'); g.fillStyle = v; g.fillRect(0, 0, 52, 52); g.restore(); } else { g.fillStyle = d ? '#fff' : '#14191d'; g.font = `900 14px ${FN}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), O, O + 0.8, 22); }
      g.lineCap = 'round'; g.lineWidth = 1.1; g.strokeStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.arc(O, O, R - 1.7, -1.35, -0.1); g.stroke(); g.lineWidth = 0.7; g.strokeStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.arc(O, O, R - 0.35, 0, 7); g.stroke(); });
  }
  // фишки не слипаются: на экране расходятся на пару точек, сами игроки не двигаются
  const PX = (p) => X(p.x) + (p.ox || 0), PY = (p) => Y(p.y) + (p.oy || 0);
  function apart(L, dt) {
    const m = 27 * z0, n = L.length; for (const p of L) { p.tx = X(p.x); p.ty = Y(p.y); }
    for (let q = 0; q < 3; q++) for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const a = L[i], b = L[j]; if (a.hidden || b.hidden) continue; let u = b.tx - a.tx, v = b.ty - a.ty; const d2 = u * u + v * v; if (d2 >= m * m) continue; let d = Math.sqrt(d2); if (d < 0.5) { u = a.i < b.i ? 1 : -1; v = 0.4; d = 1; } const s = (m - d) / 2 / d; a.tx -= u * s; a.ty -= v * s; b.tx += u * s; b.ty += v * s; }
    const e = C.snap ? 1 : 1 - Math.exp(-dt * 9), lim = 15 * z0; for (const p of L) { const a = cl(p.tx - X(p.x), -lim, lim), b = cl(p.ty - Y(p.y), -lim, lim); p.ox = (p.ox || 0) + (a - (p.ox || 0)) * e; p.oy = (p.oy || 0) + (b - (p.oy || 0)) * e; }
  }
  function chip(p) {
    const n = o.num(p.sd, p.i) || 1, key = `${p.sd}|${p.i ? 1 : 0}|${n}`; if (sp[key]) return sp[key]; const c = p.i ? o.kits[p.sd][0] : p.sd ? '#df9758' : '#e1c462', r = 9.6; return sp[key] = layer(30, 32, (g) => { g.fillStyle = 'rgba(0,3,12,.45)'; g.beginPath(); g.ellipse(15, 18.5, r, r * 0.95, 0, 0, 7); g.fill(); g.fillStyle = c; g.strokeStyle = p.i ? (dark(c) ? '#ffffff' : o.kits[p.sd][1]) : '#20262b'; g.lineWidth = 2; g.beginPath();
      g.arc(15,15,r,0,Math.PI*2);g.lineWidth=1.7;g.fill(); const light=g.createLinearGradient(10,4,19,26); light.addColorStop(0,'rgba(255,255,255,.30)'); light.addColorStop(.46,'rgba(255,255,255,0)'); light.addColorStop(1,'rgba(0,0,0,.26)'); g.fillStyle=light; g.fill(); g.stroke(); g.fillStyle = dark(c) ? '#fff' : '#14191d'; g.font = `900 ${z0 < 0.95 ? 11.6 : 11}px ${FN}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 15, 15.5, 15); });
  }
  // варианты момента: стрелки в цветах кнопок и кружки там, куда пойдёт мяч
  const qp = (m) => { const mx = (m.a[0] + m.b[0]) / 2, my = (m.a[1] + m.b[1]) / 2, dx = m.b[0] - m.a[0], dy = m.b[1] - m.a[1], n = Math.hypot(dx, dy) || 1; return [mx - dy / n * m.bend, my + dx / n * m.bend]; };
  const hit = (px2, py2) => { if (!pc || !pc.marks || mode !== 'piece') return -1; let b = -1, bd = 46; pc.marks.forEach((m) => { const c = qp(m); [[m.b[0], m.b[1]], m.p ? [m.p.x, m.p.y] : m.b, [(m.a[0] + 2 * c[0] + m.b[0]) / 4, (m.a[1] + 2 * c[1] + m.b[1]) / 4]].forEach(([u, v]) => { const d = Math.hypot((X(u) - C.x) * C.z - px2, (Y(v) - C.y) * C.z - py2); if (d < bd) { bd = d; b = m.n; } }); }); return b; };
  function marksOn(now) {
    const f = Math.min(1, (T - pc.t) / 700); if (f < 0.55) return; x.save(); x.globalAlpha = Math.min(1, (f - 0.55) / 0.35); x.lineCap = 'round'; pc.marks.forEach((m) => {
      const [cx, cy] = qp(m), ax = X(m.a[0]), ay = Y(m.a[1]), bx = X(m.b[0]), by = Y(m.b[1]), qx = X(cx), qy = Y(cy), g = Math.atan2(by - qy, bx - qx); if (m.k === 'back') { x.fillStyle = 'rgba(94,200,255,.16)'; const y0 = Math.min(ay, by), y1 = Math.max(ay, by); x.fillRect(X(6), y0, X(W - 6) - X(6), y1 - y0); }

      if (m.p) { const r = 14 + Math.sin(now / 260 + m.n) * 1.6; x.strokeStyle = m.c; x.lineWidth = 3; x.beginPath(); x.arc(X(m.p.x), Y(m.p.y), r * z0, 0, 7); x.stroke(); }
    }); x.restore();
  }
  let tail = [], BP = [0, 0]; const BO = [0, 0], g9 = 1.618, n9 = Math.hypot(1, g9), PT = []; [-1, 1].forEach((i) => [-g9, g9].forEach((j) => PT.push([0, i / n9, j / n9], [i / n9, j / n9, 0], [j / n9, 0, i / n9]))); // двенадцать чёрных пятен мяча
  // поворот на угол a вокруг оси поперёк движения
  // объёмный мяч: настоящий рисунок из 12 чёрных и 20 белых панелей со швами, свет с той же стороны, что и солнце стадиона
  const TR = []; for (let a = 0; a < 12; a++) for (let b = a + 1; b < 12; b++) for (let c = b + 1; c < 12; c++) { const d9 = (i, j) => PT[i][0] * PT[j][0] + PT[i][1] * PT[j][1] + PT[i][2] * PT[j][2]; if (d9(a, b) > 0.4 && d9(b, c) > 0.4 && d9(a, c) > 0.4) TR.push([a, b, c]); }
  const BN = 44; let bcv = null, bcx, bim, bpx; const FC = new Float32Array(96);
  function ball3d() {
    if (!bcv) { bcv = document.createElement('canvas'); bcv.width = bcv.height = BN; bcx = bcv.getContext('2d'); bim = bcx.createImageData(BN, BN); bpx = []; const c = BN / 2, R = c - 1; for (let j = 0; j < BN; j++) for (let i = 0; i < BN; i++) { const u = (i + 0.5 - c) / R, v = (j + 0.5 - c) / R, q = Math.hypot(u, v), al = cl((1 - q) * R + 0.5, 0, 1); if (!al) continue; const z = Math.sqrt(Math.max(0, 1 - q * q)), L = Math.max(0, u * 0.42 - v * 0.5 + z * 0.757), sp9 = Math.pow(L, 26); bpx.push([(j * BN + i) * 4, u, v, z, (0.36 + 0.7 * L) * (0.72 + 0.28 * Math.min(1, z * 2.4)), sp9 * 95, al * 255]); } }
    PT.forEach((p, i) => { FC[i * 3] = p[0]; FC[i * 3 + 1] = p[1]; FC[i * 3 + 2] = p[2]; }); TR.forEach((q, i) => { for (let m = 0; m < 3; m++) FC[36 + i * 3 + m] = (PT[q[0]][m] + PT[q[1]][m] + PT[q[2]][m]) / 2.3839; });
    const D = bim.data; for (const [o9, u, v, z, li, gl, al] of bpx) { let a = -2, b = -2, w9 = 0; for (let i = 0; i < 32; i++) { const d = u * FC[i * 3] + v * FC[i * 3 + 1] + z * FC[i * 3 + 2] + (i < 12 ? -0.012 : 0); if (d > a) { b = a; a = d; w9 = i; } else if (d > b) b = d; } const e = cl((a - b) / 0.05, 0, 1), dk = w9 < 12, s = dk ? 30 + (1 - e) * 60 : 150 + e * 102; D[o9] = s * li + gl; D[o9 + 1] = (s + (dk ? 4 : 0)) * li + gl; D[o9 + 2] = (s + (dk ? 14 : 3)) * li + gl; D[o9 + 3] = al; }
    bcx.putImageData(bim, 0, 0); return bcv;
  }
  const spin = (ux, uy, a) => { const c = Math.cos(a), k9 = Math.sin(a); PT.forEach((v) => { const f = v[0] * ux + v[1] * uy, z = v[2], f1 = f * c + z * k9; v[2] = z * c - f * k9; v[0] += ux * (f1 - f); v[1] += uy * (f1 - f); }); };
  // фамилии тех, кто рядом с мячом; если подписи мешают друг другу, остаётся ближняя
  // подпись рисуется один раз и дальше кладётся картинкой: обводка текста в каждом кадре тормозила матч
  // имя под фишкой: свой шрифт игры, ровно по пикселям экрана и без пересжатия, иначе буквы плывут
  const FT9 = '"Inter Tight", "Inter T", ' + FN; let ft9 = 0; if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('700 12px "Inter Tight"', 'Имя'), document.fonts.load('700 12px "Inter T"', 'Имя')]).then(() => { ft9 = 1; Object.keys(sp).forEach((q) => { if (q.startsWith('n|')) delete sp[q]; }); }).catch(() => {});
  const tag9 = (n) => { const key = 'n|' + n; if (sp[key]) return sp[key]; const fs = Math.max(11.5, 10.5 * z0), F9 = `700 ${fs}px ${FT9}`; x.font = F9; const l = x.measureText(n).width / 2 + 3, W9 = Math.ceil((l * 2 + 6) * k), H9 = Math.ceil((fs + 8) * k), c = document.createElement('canvas'); c.width = W9; c.height = H9; const g = c.getContext('2d'); g.font = `700 ${fs * k}px ${FT9}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; const tx = Math.round(3 * k + 3 * k), ty = Math.round(H9 / 2 + fs * k * 0.35); g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 2.5 * k; g.shadowOffsetY = Math.round(k * 0.6); g.fillStyle = '#fff'; g.fillText(n, tx, ty); g.fillText(n, tx, ty); g.shadowColor = 'transparent'; g.fillText(n, tx, ty); return sp[key] = { l, a: W9 / k, e: H9 / k, c }; };
  const labels = []; function names(hp) {
    labels.length = 0; const op = o.sim ? (o.opts && o.opts()) || [] : null, L = draw11.filter((p) => !p.hidden && p !== hp && (op ? p === near9 || (!p.sd && op.includes(p.i)) : Math.hypot(p.x - B.x, p.y - B.y) < 24)).sort((a, b) => dist(a, B) - dist(b, B));
    for (const p of L) { const n = o.name(p.sd, p.i); if (!n) continue; const a = PX(p), b = PY(p) + 21.5 * z0, q9 = tag9(n), l = q9.l; if (labels.some(([u, v, s]) => Math.abs(u - a) < s + l && Math.abs(v - b) < 12) || draw11.some((q) => q !== p && !q.hidden && Math.abs(PX(q) - a) < l + 11 && Math.abs(PY(q) - b) < 17)) continue; labels.push([a, b, l]); x.drawImage(q9.c, Math.round((a - q9.a / 2) * k) / k, Math.round((b - q9.e / 2) * k) / k, q9.a, q9.e); }
  }
  function draw(now) {
    if (dead || !cv.isConnected) return; raf = requestAnimationFrame(draw); const hold = o.hold(); if (document.hidden || hold === 2) { last = now; return; } const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; const cw = cv.clientWidth, ch = cv.clientHeight; if (!cw || !ch) return;
    if (o.photo && now - tpT > 400) { tpT = now; const v = topNow(); if (Math.abs(v - tp) > 1) { tp = v; w = 0; } }
    if (cw !== w || ch !== h) { w = cw; h = ch; k = Math.min(navigator.hardwareConcurrency && navigator.hardwareConcurrency<=4?1.5:o.photo?2.5:2, devicePixelRatio || 1); cv.width = Math.round(w * k); cv.height = Math.round(h * k); z0 = cl(h / 380, 0.78, 1); if (o.photo) { fit(); z0 = cl(ms / 4.9, 0.72, 0.98); } bg = field(); sp = {}; } if(o.sim && mode!=='piece' && !seq.length && !bu && !pc){if(!hold)playback(dt);else if(!tape)T+=dt*1000}
    else if (!hold || seq.length || mode !== 'play') step(B.f && B.f.shot && o.sp() < 3 && !calm ? dt * 0.5 : dt); /* удар по воротам — чуть замедленно */ else P.flat().forEach((p) => steer(p, p.x, p.y, 0, dt));
    x.setTransform(1, 0, 0, 1, 0, 0); cam(dt); const Z = C.z; x.setTransform(k * Z, 0, 0, k * Z, -C.x * k * Z, -C.y * k * Z); x.drawImage(bg, 0, 0, w, h); const wob = (i) => (net === i && T - netT < 700 ? Math.max(0, Math.sin((T - netT) / 90) * (1 - (T - netT) / 700)) * 5 + 2 : 0); if (!stad || wob(1)) goalAt(Y(H), -1, wob(1)); if (!stad || wob(2)) goalAt(Y(0), 1, wob(2));
    if (o.photo && o.rest && o.rest()) return; // перерыв: команды в раздевалке
    if (mode === 'piece' && pc && pc.marks && pc.marks.length) marksOn(now);
    draw11.length=0; draw11.push(...P[0],...P[1]); for(const p of away)if(p.x>-5 && p.x<W+5)draw11.push(p); if (o.photo) apart(draw11, dt);
    const hp = ballFlight || B.f || (pc && pc.marks && pc.marks.length) ? null : cele || (pc && mode === 'piece' ? pc.p : B.h); const op9 = o.opts ? o.opts() : null; if (op9 && op9.length && hp) for (const i of op9) { const q = P[0].find((z) => z.i === i); if (!q || q.hidden) continue; const ax = PX(hp), ay = PY(hp), bx9 = PX(q), by9 = PY(q), n = Math.hypot(bx9 - ax, by9 - ay) || 1, e = 22 * z0; x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 2; x.setLineDash([6, 6]); x.lineDashOffset = -now / 45; x.beginPath(); x.moveTo(ax + (bx9 - ax) / n * e, ay + (by9 - ay) / n * e); x.lineTo(bx9 - (bx9 - ax) / n * e, by9 - (by9 - ay) / n * e); x.stroke(); x.setLineDash([]); x.lineWidth = 2.5; x.strokeStyle = '#fff'; x.beginPath(); x.arc(bx9, by9, (19.5 + Math.sin(now / 220) * 1.4) * z0, 0, 7); x.stroke(); }
    if (hp) { x.strokeStyle = hp.sd ? 'rgba(255,255,255,.9)' : '#bce163'; x.lineWidth = 3; x.beginPath(); if (o.photo) { x.lineWidth = 2; x.arc(PX(hp), PY(hp), 18.4 * z0, 0, 7); x.stroke(); x.globalAlpha = 0.22; x.lineWidth = 6; x.stroke(); x.globalAlpha = 1; } else { x.arc(X(hp.x), Y(hp.y), 14.6 * z0, 0, 7); x.stroke(); } }
    draw11.sort((a, b) => b.y - a.y).forEach((p) => { if(p.hidden)return; const c = o.photo ? token(p) : chip(p), j = cele && p.sd === cele.sd && p.go && Math.hypot(p.vx, p.vy) < 3 ? Math.abs(Math.sin(now / 150 + p.i)) * 6 : 0, sv = Math.hypot(p.vx, p.vy); if (sv > 2.5) { const g = Math.atan2(-p.vy, p.vx); p.g = p.g === undefined ? g : p.g + Math.atan2(Math.sin(g - p.g), Math.cos(g - p.g)) * Math.min(1, dt * 9); } if (o.photo) x.drawImage(c, PX(p) - 26 * z0, PY(p) - 26 * z0 - j, 52 * z0, 52 * z0); else x.drawImage(c, X(p.x) - 15 * z0, Y(p.y) - 15 * z0 - j, 30 * z0, 32 * z0); }); if (o.photo) names(hp);
    // мяч лежит рядом с кружком игрока, а не под номером; катится — крутится, летит — растёт, тень уходит в сторону
    { let ox = 0, oy = 0; const H9 = !ballFlight && !B.f && B.h; if (H9) { const v9 = o.sim && Math.hypot(H9.vx, H9.vy) > 2.5, dx = o.sim ? (v9 ? H9.vx : (H9.x>34?-1:1)*.86) : X(B.x) - X(H9.x), dy = o.sim ? (v9 ? -H9.vy : (H9.sd?1:-1)) : Y(B.y) - Y(H9.y) || (H9.sd?1:-1), d = Math.hypot(dx, dy) || 1, need = (o.photo ? 21 : 17) * z0; if (o.sim) { ox = dx / d * need; oy = dy / d * need; } else if (d < need) { ox = dx / d * (need - d); oy = dy / d * (need - d); } } const q9 = C.snap ? 1 : Math.min(1, dt * 11); BO[0] += (ox - BO[0]) * q9; BO[1] += (oy - BO[1]) * q9; }
    const h9 = o.photo && !ballFlight && !B.f && B.h, bx = X(B.x) + BO[0] + (h9 ? h9.ox || 0 : 0), by = Y(B.y) + BO[1] + (h9 ? h9.oy || 0 : 0), r = 6.4 * z0 + 0.6 + Math.min(5, B.z * 0.7), up9 = by - B.z * 2.2; { const dx = bx - BP[0], dy = by - BP[1], d = Math.hypot(dx, dy); if (d > 0.01 && d < 60) spin(dx / d, dy / d, d / (r * 1.5)); BP = [bx, by]; }

    if (o.photo) {
      const r9 = r * 1.12, sx = bx - 2.6 - B.z * 2.2, sy = by + 2.4 + B.z * 1.2, sr = r9 * (1.25 + B.z * 0.05), g = x.createRadialGradient(sx, sy, r9 * 0.3, sx, sy, sr); g.addColorStop(0, `rgba(0,8,4,${0.62 - Math.min(0.34, B.z * 0.06)})`); g.addColorStop(1, 'rgba(0,8,4,0)'); x.fillStyle = g; x.beginPath(); x.arc(sx, sy, sr, 0, 7); x.fill(); x.imageSmoothingQuality = 'high'; x.drawImage(ball3d(), bx - r9, up9 - r9, r9 * 2, r9 * 2);
    } else {
    x.fillStyle = `rgba(0,6,20,${0.5 - Math.min(0.28, B.z * 0.05)})`; x.beginPath(); x.ellipse(bx + 1 + B.z * 1.6, by + 2.5 + B.z * 1.4, r * 0.95, r * 0.72, 0, 0, 7); x.fill();
    x.save(); x.beginPath(); x.arc(bx, up9, r, 0, 7); x.fillStyle = '#fff'; x.fill(); x.clip(); x.fillStyle = '#161d30'; PT.forEach((v) => { if (v[2] < 0.05) return; x.beginPath(); x.ellipse(bx + v[0] * r, up9 + v[1] * r, r * 0.36, r * 0.36 * Math.max(0.25, v[2]), Math.atan2(v[1], v[0]) + Math.PI / 2, 0, 7); x.fill(); }); x.restore(); x.strokeStyle = '#0c1224'; x.lineWidth = 1.2; x.beginPath(); x.arc(bx, up9, r, 0, 7); x.stroke();
    }
    { const u = T - cutT, al = u < 0 || u > CUT + 300 ? 0 : u < CUT ? u / CUT : 1 - (u - CUT) / 300; /* время стоит (свисток, пауза): игроки не застывают полупрозрачными */ const n9 = performance.now(); if (T !== frT) { frT = T; frN = n9; } const hold = Math.max(0, 1 - Math.max(0, n9 - frN - 60) / 200); if (al * hold > 0) { x.globalAlpha = Math.min(1, al * hold * 1.1); x.drawImage(bg, 0, 0, w, h); x.globalAlpha = 1; if (u >= CUT) { tail.length = 0; if (!C.cut) { C.cut = 1; C.snap = 1; } } } else C.cut = 0; }
    if (msg && T >= msg.t && T - msg.t < 1500) { const u = T - msg.t, al = Math.min(1, u / 120, (1500 - u) / 250); x.globalAlpha = al; if (msg.ln !== undefined) { x.strokeStyle = '#e1c462'; x.lineWidth = 2.5; x.setLineDash([7, 6]); x.lineDashOffset = 0; x.beginPath(); x.moveTo(X(0), Y(msg.ln)); x.lineTo(X(W), Y(msg.ln)); x.stroke(); x.setLineDash([]); } x.setTransform(k, 0, 0, k, 0, 0); x.font = `800 16px ${FN}`; const mt = o.sim ? h * 0.5 - 15 : tp + 12, tw = x.measureText(msg.text).width + 26; x.fillStyle = msg.c || (msg.ln !== undefined ? '#e1c462' : 'rgba(255,255,255,.94)'); x.beginPath(); if (x.roundRect) x.roundRect(w / 2 - tw / 2, mt, tw, 30, 10); else x.rect(w / 2 - tw / 2, mt, tw, 30); x.fill(); x.fillStyle = msg.c === '#cb5a64' ? '#fff' : '#10162a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(msg.text, w / 2, mt + 15.5); x.globalAlpha = 1; x.setTransform(k * Z, 0, 0, k * Z, -C.x * k * Z, -C.y * k * Z); }
    const nm = hp && !ballFlight && !(T - cutT >= 0 && T - cutT < CUT + 300) && o.name(hp.sd, hp.i); if (nm) { const nx = (PX(hp) - C.x) * Z, ny = (PY(hp) - C.y) * Z, gap = 6 * (Z - 1) * 3; x.setTransform(k, 0, 0, k, 0, 0); x.font = `700 13px ${FN}`; const tw=x.measureText(nm).width+14,center=cl(nx-tw/2,3,w-tw-3),down=ny+(o.photo?21:17)+gap,above=ny-(o.photo?42:38)-gap;
      const options=[[center,hp.sd?above:down],[nx-tw-(o.photo?23:19),ny-10],[nx+(o.photo?23:19),ny-10],[center,hp.sd?down:above]];
      const pos=options.find(([l,t])=>{
        if(l<1||l+tw>w-1||t<0||t+20>h)return false;
        const overlaps=(u,v)=>u>l-12&&u<l+tw+12&&v>t-12&&v<t+32;
        return !overlaps((bx-C.x)*Z,(up9-C.y)*Z)&&!draw11.some(a=>a!==hp&&!a.hidden&&overlaps((X(a.x)-C.x)*Z,(Y(a.y)-C.y)*Z));
      });
      if(!pos)return;
      const [tx,ty]=pos; /* подпись с другой стороны от мяча */ x.fillStyle = hp.sd ? 'rgba(255,255,255,.9)' : 'rgba(9,20,15,.8)'; x.beginPath(); if (x.roundRect) x.roundRect(tx, ty, tw, 20, 7); else x.rect(tx, ty, tw, 20); x.fill(); x.fillStyle = hp.sd ? '#11181c' : '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(nm, tx + tw / 2, ty + 10.5); }
  }
  raf = requestAnimationFrame((t) => { last = t; draw(t); }); return api;
};
CareerPitch.fly = (a, b) => segT(a, b) - holdT(b);
// темп минуты на ×1: возня в центре идёт вдвое быстрее, атака у ворот почти в живую
CareerPitch.pace = (frames, live) => (live || frames.some((f, i) => i && (f.ball > 10 ? 105 - f.point.y : f.point.y) > 74 && !['hold', 'intercept', 'tackle'].includes(f.kind)) ? 1.35 : 2.4);
CareerPitch.time = (frames) => frames.slice(1).reduce((s, f, i) => s + segT(frames[i], f), 0);
if (typeof module !== 'undefined') module.exports = CareerPitch;
