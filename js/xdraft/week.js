// Викенд-лига (30.12): правила без экрана (экран — js/xmodes.js, тест — tests/week.test.js).
// Силы составов уравнены, решает чтение соперника: у каждого есть почерк — правило, по которому он выбирает. Соперники недели у всех одинаковые.
// В моменте 0…2: атака (пас, обводка, удар) или то, чего ждёт защитник. Совпало — защита угадала. В пенальти 0…2 — углы.
'use strict';
(function (root) {
  // f(L, me, x): L — прошлые моменты [{ my, his, g: забил ли соперник свой момент, lost: не вышло ли у соперника }], x — { sc: [я, он], k: сдвиг }
  const ST = {
    parrot: { n: 'Попугай', e: '🦜', d: 'повторяет твой прошлый выбор', p: 'повторяет твой прошлый выбор', f: (L, x) => (L.length ? L[L.length - 1].my : x.k) },
    loop: { n: 'Карусель', e: '🎠', d: 'идёт по кругу: пас, обводка, удар', p: 'идёт по кругу: влево, центр, вправо', f: (L, x) => (L.length ? (L[L.length - 1].his + 1) % 3 : x.k) },
    stub: { n: 'Упрямец', e: '🐂', d: 'повторяет своё, пока выходит. Потом следующее: пас, обводка, удар', p: 'повторяет своё, пока выходит', f: (L, x) => { const z = L[L.length - 1]; return !z ? x.k : z.lost ? (z.his + 1) % 3 : z.his; } },
    math: { n: 'Счетовод', e: '🧮', d: 'берёт то, что ты выбираешь чаще всего', p: 'берёт то, что ты выбираешь чаще всего', f: (L, x) => { if (!L.length) return x.k; const c = [0, 0, 0]; L.forEach((z, i) => { c[z.my] += 1 + i * 0.01; }); return c.indexOf(Math.max(...c)); } },
    anti: { n: 'Хитрюга', e: '🎭', d: 'после твоего паса берёт обводку, после обводки удар, после удара пас', p: 'после «влево» берёт центр, после центра вправо, после «вправо» влево', f: (L, x) => (L.length ? (L[L.length - 1].my + 1) % 3 : x.k) },
    mood: { n: 'Психолог', e: '🎢', d: 'смотрит на счёт: ничья — пас, ведёт — обводка, проигрывает — удар', p: 'смотрит на счёт: ничья — влево, ведёт — центр, проигрывает — вправо', f: (L, x) => (x.sc[0] === x.sc[1] ? 0 : x.sc[1] > x.sc[0] ? 1 : 2) },
  };
  const KEYS = Object.keys(ST), N = 10, OPEN = 4; // у первых OPEN соперников почерк известен
  const rng = (a) => () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  // план выходных: десять соперников. noise — как часто сбивается, two — второй почерк после перерыва
  function plan(key) {
    const r = rng(hash('wl' + key)), mix = (A) => { const a = A.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }, S = mix(KEYS).concat(mix(KEYS)).slice(0, N);
    for (let i = 1; i < N; i++) if (S[i] === S[i - 1]) S[i] = KEYS[(KEYS.indexOf(S[i]) + 1) % KEYS.length];
    return S.map((st, i) => ({ i, st, two: i > 7 ? mix(KEYS.filter((k) => k !== st))[0] : '', alt: mix(KEYS.filter((k) => k !== st))[0], swap: r() < 0.5, noise: [0.04, 0.05, 0.06, 0.08, 0.08, 0.1, 0.1, 0.12, 0.12, 0.12][i], k: Math.floor(r() * 3), seed: Math.floor(r() * 1e9), known: i < OPEN, duel: duels(r) }));
  }
  // десять моментов: поровну, одна сторона не чаще двух раз подряд
  function duels(r) { let o; do { o = [0, 0, 0, 0, 0, 1, 1, 1, 1, 1]; for (let i = 9; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } } while (/000|111/.test(o.join(''))); return o.map((s, i) => [5 + i * 8 + Math.floor(r() * 6), s, 'atk']); }
  // выбор соперника. L — прошлые моменты, half — уже второй тайм
  function choose(p, L, sc, half, rnd) { const S = ST[half && p.two ? p.two : p.st], v = S.f(L, { sc, k: p.k }); return rnd() < p.noise ? (v + 1 + Math.floor(rnd() * 2)) % 3 : v; }
  // прошлые моменты глазами игрока me из событий матча
  const past = (ev, me) => ev.filter((e) => e.a !== undefined).map((e) => ({ my: e.s === me ? e.a : e.d, his: e.s === me ? e.d : e.a, lost: e.s === me ? e.k === 'goal' : e.k !== 'goal' }));
  // удары серии пенальти: чётные бью я, нечётные соперник
  const kicks = (sk) => sk.map((v, i) => { const a = Math.floor(v / 3), d = v % 3; return i % 2 ? { my: d, his: a, lost: a === d } : { my: a, his: d, lost: a !== d }; });
  // уравнять силу: сдвинуть всех игроков одинаково, чтобы рейтинг команды стал T
  function level(xi, T, rate) { let L = xi; for (let i = 0; i < 3; i++) { const d = T - rate(L); if (!d) break; L = L.map((p) => ({ ...p, r: Math.max(45, Math.min(97, p.r + d)), st: p.st.map((v) => Math.max(20, Math.min(98, v + d))) })); } return L; }
  // выходные по Москве: пятница, суббота, воскресенье. key — дата пятницы
  function when(now) { const m = new Date(now + 3 * 3600e3), d = m.getUTCDay(), back = d === 0 ? 2 : d - 5, day = Date.UTC(m.getUTCFullYear(), m.getUTCMonth(), m.getUTCDate()), on = d === 0 || d > 4, fri = day - back * 864e5 + (on ? 0 : 0); return { on, key: new Date(on ? fri : day - (d + 2) * 864e5).toISOString().slice(0, 10), next: fri - 3 * 3600e3, end: fri + 3 * 864e5 - 3 * 3600e3 }; }
  root.XWeek = { ST, KEYS, N, OPEN, plan, choose, past, kicks, level, when };
})(typeof window !== 'undefined' ? window : globalThis);
