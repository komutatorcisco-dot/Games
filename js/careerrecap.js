// Карьера: итоги сезона историями. Правила сверху (проверяются в node), экран ниже.
// Лучший матч и лучший гол запоминаются по ходу сезона в s.ry, остальное считается в конце из того, что уже лежит в карьере.
'use strict';
const CareerRecap = ((E) => {
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), min = (e) => (e.ad ? (e.min >= 90 ? 90 : 45) : e.min) | 0;
  // насколько матч запомнится: сильный соперник, счёт, поздняя победа, финал, дерби
  const mSc = (c) => c.d * 0.9 + (c.sc[0] - c.sc[1]) * 1.6 + c.sc[0] * 0.4 + (c.final ? 8 : 0) + (c.db ? 3 : 0) + (c.late ? 3 : 0) + (c.eu ? 2 : 0) + (c.res === 'w' ? 16 : c.res === 'l' ? -9 : 0);
  // насколько красив гол: трудный удар, расстояние, длинная комбинация, решающая минута
  const gSc = (e, c, win) => (1 - (e.xg || 0.35)) * 6 + (e.distance > 17 ? 3 : 0) + (e.distance > 24 ? 1.5 : 0) + Math.min(5, (e.tr || []).length) * 0.35 + (win ? (min(e) >= 85 ? 4 : 1.5) : 0) + (c.final ? 2 : 0) + (c.d > 2 ? 1 : 0);
  // после каждого матча
  function note(s, x) {
    const { m, o, L0, sc, res, my, xg } = x, ev = ((L0 && L0.ev) || []).filter((e) => e.k === 'goal'), nm = (i) => { const p = E.by(s, i); return p ? p.t : ''; };
    if (!s.ry || s.ry.s !== s.season) s.ry = { s: s.season }; const last = ev[ev.length - 1], win = res === 'w' && sc[0] - sc[1] === 1, c = { d: o.r - my, sc, res, final: !!m.final, db: !!o.db, eu: m.k === 'eu', late: win && last && !last.side && min(last) >= 85 };
    const v = Math.round(mSc(c) * 10) / 10; if (!s.ry.m || v > s.ry.m.v) s.ry.m = { v, id: m.id, h: m.home ? 1 : 0, k: m.k, res, sc: sc.slice(), d: Math.round(c.d), ...(xg ? { xg } : {}), ...(c.final ? { f: 1 } : {}), ...(c.db ? { db: 1 } : {}), ...(c.late ? { lt: 1 } : {}), g: ev.filter((e) => !e.side && e.who).slice(0, 6).map((e) => [min(e), nm(e.who)]) };
    ev.forEach((e) => { if (e.side || !e.who || !nm(e.who)) return; const q = Math.round(gSc(e, c, win && e === last) * 10) / 10; if (s.ry.g && q <= s.ry.g.v) return; s.ry.g = { v: q, i: e.who, t: nm(e.who), a: e.as ? nm(e.as) : '', n: min(e), id: m.id, k: m.k, sc: sc.slice(), ...(e.distance ? { d: e.distance } : {}), ...(e.xg ? { xg: Math.round(e.xg * 100) / 100 } : {}), ...(e.tr && e.tr.length > 1 ? { tr: e.tr } : {}) }; });
  }
  // очки, которые в среднем приносит матч с такими моментами
  function xPts([a, b]) { const P = (l) => { const o = [Math.exp(-l)]; for (let k = 1; k < 11; k++) o.push(o[k - 1] * l / k); return o; }, A = P(a), B = P(b); let w = 0, d = 0; A.forEach((x, i) => B.forEach((y, j) => { if (i > j) w += x * y; else if (i === j) d += x * y; })); return w * 3 + d; }
  function luck(s) {
    const L = (s.cal || []).filter((m) => m.k === 'lg' && m.xq).map((m) => ({ ...m, xg: [Math.floor(m.xq / 1000) / 100, m.xq % 1000 / 100] })), n = L.length; if (n < 5) return null; let x = 0, p = 0, up = null, dn = null; const f = [0, 0], g = [0, 0];
    L.forEach((m) => { const q = xPts(m.xg), r = m.res === 'w' ? 3 : m.res === 'd' ? 1 : 0, d = r - q; x += q; p += r; [0, 1].forEach((i) => { f[i] += m.xg[i]; g[i] += m.sc[i]; }); if (d > 0 && (!up || d > up.d)) up = { d, m }; if (d < 0 && (!dn || d < dn.d)) dn = { d, m }; });
    return { n, x: Math.round(x), p, d: p - Math.round(x), f: f.map((v) => Math.round(v * 10) / 10), g, up: up && up.m, dn: dn && dn.m, all: n === (s.cal || []).filter((m) => m.k === 'lg').length };
  }
  const avg = (p) => (p.gm ? p.rs / p.gm : 0);
  function star(s) { const N = Math.max(...s.sq.map((p) => p.gm || 0), 1), L = s.sq.filter((p) => p.gm >= N * 0.4 && p.gm > 4); return L.sort((a, b) => avg(b) + b.g * 0.02 + b.a * 0.012 - avg(a) - a.g * 0.02 - a.a * 0.012)[0] || null; }
  // открытие года: молодой, который сильнее всех прибавил
  function rise(s) { const L = s.sq.filter((p) => !p.ln && p.gm > 3 && p.r > (p.r0 || p.r)), Y = L.filter((p) => E.ageOf(s, p) <= 23), v = (p) => (p.r - p.r0) * 2 + avg(p) + p.g * 0.12 + p.gm * 0.03; return (Y.length ? Y : L).sort((a, b) => v(b) - v(a))[0] || null; }
  // лучшая покупка этого сезона: насколько подорожал и как играет
  function buy(s) {
    const T = E.thOf(s).filter((x) => x[5] === s.season && x[3] === s.club && x[6] === 'b' && x[7]), L = []; T.forEach((x) => { const p = s.sq.find((q) => !q.ln && (q.k ? q.k === x[0] : '~' + q.t === x[0])); if (!p || p.gm < 3 || L.some((q) => q.p === p)) return; const v = E.valM(s, p); L.push({ p, $: x[4], v, c: x[2], z: Math.log((v + 60) / (x[4] + 60)) * 2 + avg(p) + p.g * 0.06 + p.gm * 0.03 }); });
    return L.sort((a, b) => b.z - a.z)[0] || null;
  }
  function build(s) {
    const t = s.tbl[s.club], ry = s.ry && s.ry.s === s.season ? s.ry : {}, m = E.summary(s), A = (s.cal || []).filter((x) => x.k !== 'nt');
    const cups = s.cups.filter((c) => c[1] === s.season && c[2] === s.club).map((c) => c[0]); if (m.champ) cups.unshift('ch'); else if (m.first) cups.unshift('c2');
    return { s: s.season, c: s.club, p: m.p, goal: m.g, ok: m.ok, up: m.up, down: m.down, w: t[1], d: t[2], l: t[3], gf: t[4], ga: t[5], n: A.length, cups: [...new Set(cups)], m: ry.m || null, g: ry.g || null, star: star(s), rise: rise(s), buy: buy(s), x: luck(s) };
  }
  const pages = (q) => ['top', q.m && 'match', q.g && 'goal', q.star && 'star', q.rise && 'rise', q.buy && 'buy', q.x && 'xg', 'end'].filter(Boolean);
  E.recaps(note);
  return { note, xPts, luck, star, rise, buy, build, pages, mSc, gSc };
})(typeof CareerEng !== 'undefined' ? CareerEng : require('./careereng.js'));
if (typeof module !== 'undefined') module.exports = CareerRecap;

const CareerRecapUI = (C) => {
  const E = CareerEng, F = CareerRecap, { S, esc, sur, pl, money, face, ph28, crest, crUrl, btn, I, cupI, cols, toast, comp, go } = C, v2 = (v) => v.toFixed(2).replace('.', ','), sg = (v) => (v > 0 ? `+${v}` : String(v).replace('-', '−'));
  let key = '', Q = null; const data = () => { const s = S(), k = [s.seed, s.season, s.club, (s.cal || []).length, s.sq.length].join('|'); if (k !== key) { key = k; Q = F.build(s); } return Q; };
  const who = (p) => (ph28(p) ? `<img class="ph" src="${ph28(p)}" alt="">` : `<span class="fc">${face(p, 210, '')}</span>`), nums = (L) => `<div class="nm">${L.map(([v, t, c]) => `<span><b class="${c || ''}">${v}</b><small>${t}</small></span>`).join('')}</div>`;
  const head = (k, t) => `<small class="k">${k}</small><h2>${t}</h2>`, plc = (q) => (q.cups.includes('ch') ? 'Чемпионы' : q.up ? 'Повышение' : `${q.p}-е место`);
  const vsR = (q, m) => `<div class="vs">${crest(m.h ? q.c : m.id, 74)}<strong>${m.h ? m.sc.join(':') : m.sc.slice().reverse().join(':')}</strong>${crest(m.h ? m.id : q.c, 74)}</div>`;
  const why = (m) => (m.res !== 'w' ? (m.d > 2 ? 'Устояли против сильных' : 'Запомнится надолго') : m.sc[0] === m.sc[1] ? 'Прошли в серии пенальти' : m.f ? 'Финал выиграли' : m.lt ? 'Вырвали победу в самом конце' : m.db ? 'Дерби осталось за нами' : m.d > 2 ? `Обыграли тех, кто сильнее на ${m.d}` : m.sc[0] - m.sc[1] > 2 ? 'Не оставили шансов' : 'Лучший вечер сезона');
  const one = (m) => `${esc(m.id)} ${m.sc.join(':')}`;
  // гол ещё раз: передачи одна за другой и удар, поле сверху, атакуем вверх
  function field(g) {
    const T = g.tr || [[34, 105 - (g.d || 14)], [34, 105]], y0 = Math.max(0, Math.min(52, ...T.map((x) => x[1] - 9))), H = 105 - y0, X = (v) => (v * 5).toFixed(1), Y = (v) => ((105 - v) * 5 + 22).toFixed(1), L = T.slice(0, -1), n = L.length, step = 0.55;
    const seg = T.slice(1).map((p, i) => { const a = T[i], sh = i === n - 1, len = Math.hypot(p[0] - a[0], p[1] - a[1]) * 5; return `<path class="${sh ? 'sh' : 'ps'}" d="M${X(a[0])} ${Y(a[1])}L${X(p[0])} ${Y(p[1])}" style="--n:${len.toFixed(0)};--d:${(0.5 + i * step).toFixed(2)}s"/>`; }).join('');
    const dots = L.map((p, i) => `<g style="--d:${(0.35 + i * step).toFixed(2)}s"><circle cx="${X(p[0])}" cy="${Y(p[1])}" r="${i === n - 1 ? 12 : 8}"/></g>`).join(''), tot = 0.5 + n * step, path = T.map((p, i) => `${i ? 'L' : 'M'}${X(p[0])} ${Y(p[1])}`).join('');
    return `<svg class="fld" viewBox="-6 0 352 ${H * 5 + 28}" role="img" aria-label="Как забили гол"><rect x="0" y="22" width="340" height="${H * 5}" fill="#1d3a34"/>${Array.from({ length: Math.ceil(H / 10) }, (_, i) => (i % 2 ? '' : `<rect x="0" y="${22 + i * 50}" width="340" height="${Math.min(50, H * 5 - i * 50)}" fill="#21423b"/>`)).join('')}<g fill="none" stroke="#fff" stroke-opacity=".34" stroke-width="2"><path d="M0 ${22 + H * 5}V22H340V${22 + H * 5}"/><path d="M69 22V104.500H271V22M124 22V49.500H216V22M136 104.500A46 46 0 0 0 204 104.500"/></g><path d="M152 22V6H188V22" fill="none" stroke="#fff" stroke-width="3"/>${seg}${dots}<circle class="bl" r="6" fill="#fff"><animateMotion dur="${tot.toFixed(2)}s" begin="indefinite" fill="freeze" path="${path}"/></circle></svg>`;
  }
  const P = {
    top: (q) => `${crest(q.c, 128)}${head(`Сезон ${q.s}`, plc(q))}<p>${q.down ? 'Тяжёлый год. Но мы вернёмся' : q.ok ? 'Цель правления выполнена' : `Правление ждало ${q.goal}-е место`}</p>${nums([[q.w, pl(q.w, 'победа', 'победы', 'побед'), 'g'], [q.d, pl(q.d, 'ничья', 'ничьи', 'ничьих')], [q.l, pl(q.l, 'поражение', 'поражения', 'поражений'), 'r'], [`${q.gf}:${q.ga}`, 'голы']])}${q.cups.length ? `<div class="cu">${q.cups.slice(0, 4).map((c) => cupI(c)).join('')}</div>` : ''}`,
    match: (q) => { const m = q.m; return `${head('Матч сезона', why(m))}${vsR(q, m)}<p>${esc(m.id)} · ${comp(m.k)}</p>${m.g.length ? `<div class="gl">${m.g.map(([n, t]) => `<span><b>${esc(sur(t))}</b><i>${n}′</i></span>`).join('')}</div>` : ''}${m.xg ? `<p class="s">xG ${v2(m.xg[m.h ? 0 : 1])} : ${v2(m.xg[m.h ? 1 : 0])}</p>` : ''}`; },
    goal: (q) => { const g = q.g, T = (g.tr || []).length - 2; return `${head('Гол сезона', esc(sur(g.t)))}<p>${g.n}′ · ${esc(g.id)} ${g.sc.join(':')}${g.a ? ` · пас: ${esc(sur(g.a))}` : ''}</p>${field(g)}${nums([g.d ? [`${g.d} м`, 'до ворот'] : 0, g.xg ? [`${Math.max(1, Math.round(g.xg * 100))}%`, 'шанс забить'] : 0, T > 0 ? [T, pl(T, 'передача', 'передачи', 'передач')] : 0].filter(Boolean))}<button class="rpl" data-a="rcg">${I('play')}Ещё раз</button>`; },
    star: (q) => { const p = q.star; return `${who(p)}<div class="bt">${head('Игрок сезона', esc(sur(p.t)))}${nums([[p.gm, pl(p.gm, 'матч', 'матча', 'матчей')], p.p === 'GK' ? 0 : [p.g, pl(p.g, 'гол', 'гола', 'голов'), 'g'], p.p === 'GK' ? 0 : [p.a, pl(p.a, 'пас', 'паса', 'пасов')], [v2(p.rs / p.gm), 'оценка', 'y']].filter(Boolean))}</div>`; },
    rise: (q) => { const s = S(), p = q.rise, a = E.ageOf(s, p); return `${who(p)}<div class="bt">${head('Открытие года', esc(sur(p.t)))}<div class="up"><i>${p.r0}</i><em>→</em><b>${p.r}</b></div><p>${a} ${pl(a, 'год', 'года', 'лет')}${p.pt > p.r ? `, может вырасти до ${p.pt}` : ''}</p></div>`; },
    buy: (q) => { const b = q.buy, p = b.p, d = b.v - b.$; return `${who(p)}<div class="bt">${head('Покупка года', esc(sur(p.t)))}${nums([[b.$ ? money(b.$) : 'Даром', 'заплатили'], [money(b.v), 'стоит сейчас', d > 0 ? 'g' : '']])}<p>${d > b.$ * 0.1 ? `Подорожал на ${money(d)}` : `${p.gm} ${pl(p.gm, 'матч', 'матча', 'матчей')}, оценка ${v2(p.rs / p.gm)}`}${b.c ? ` · раньше: ${esc(b.c)}` : ''}</p></div>`; },
    xg: (q) => { const x = q.x, mg = Math.round(x.g[0] - x.f[0]), /* очки могли сойтись, а голов не хватить */ gl = Math.abs(x.d) <= 2 && Math.abs(mg) >= 6, M = Math.max(x.p, x.x, 1), bar = (t, v, c) => `<div class="br"><span>${t}</span><i style="--w:${Math.round(v / M * 100)}%" class="${c}"></i><b>${v}</b></div>`; return `${head('Удача и xG', x.d > 2 ? 'Удача была с нами' : x.d < -2 ? 'Нам недодали' : gl ? (mg < 0 ? 'Моментов много, голов мало' : 'Забивали почти всё') : 'Всё по игре')}<div class="big ${(gl ? mg : x.d) > 0 ? 'g' : (gl ? mg : x.d) < 0 ? 'r' : ''}">${sg(gl ? mg : x.d)}</div><p>${gl ? `${pl(Math.abs(mg), 'гол', 'гола', 'голов')}: забили ${mg < 0 ? 'меньше' : 'больше'}, чем наиграли. А вот очков ${x.d ? 'почти столько' : 'ровно столько'}, сколько заслужили` : x.d ? `${pl(Math.abs(x.d), 'очко', 'очка', 'очков')}: ${x.d > 0 ? 'набрали больше' : 'набрали меньше'}, чем наиграли` : 'Набрали ровно столько, сколько наиграли'}${x.all ? '' : ` (${x.n} ${pl(x.n, 'матч', 'матча', 'матчей')} с xG)`}</p><div class="brs">${bar('Набрали', x.p, 'a')}${bar('По моментам', x.x, 'b')}</div><p class="s">Голы ${x.g[0]}, xG ${String(x.f[0]).replace('.', ',')} · пропустили ${x.g[1]}, xG ${String(x.f[1]).replace('.', ',')}</p>${x.up ? `<p class="lk"><i class="g">Повезло</i>${one(x.up)}</p>` : ''}${x.dn ? `<p class="lk"><i class="r">Не повезло</i>${one(x.dn)}</p>` : ''}`; },
    end: (q) => `${crest(q.c, 84)}${head(`Сезон ${q.s}`, plc(q))}<div class="ls">${rows(q).map(([a, b]) => `<span><small>${a}</small><b>${esc(b)}</b></span>`).join('')}</div>${btn('rcs', 'Скинуть в чат', 'go big')}${btn('rci', 'Поделиться картинкой', 'dim')}`,
  };
  const rows = (q) => [['Победы, ничьи, поражения', `${q.w}, ${q.d}, ${q.l}`], q.m ? ['Матч сезона', one(q.m)] : 0, q.g ? ['Гол сезона', `${sur(q.g.t)}, ${q.g.n}′${q.g.d ? `, ${q.g.d} м` : ''}`] : 0, q.star ? ['Игрок сезона', `${sur(q.star.t)}, ${v2(q.star.rs / q.star.gm)}`] : 0, q.rise ? ['Открытие года', `${sur(q.rise.t)}, ${q.rise.r0} → ${q.rise.r}`] : 0, q.buy ? ['Покупка года', `${sur(q.buy.p.t)}, ${q.buy.$ ? money(q.buy.$) : 'даром'}`] : 0, q.x ? ['Удача против xG', `${sg(q.x.d)} ${pl(Math.abs(q.x.d), 'очко', 'очка', 'очков')}`] : 0].filter(Boolean);
  function view(v) {
    const q = data(), L = F.pages(q), n = Math.max(0, Math.min(L.length - 1, +v || 0)), c = cols(q.c), k = L[n];
    return `<div class="rp37 r7-${k} ${['star', 'rise', 'buy'].includes(k) ? "r7-man" : ""}" data-n="${n}" data-z="${L.length}" style="--a:${c[0]};--b:${c[1] || c[0]}"><i class="cr">${crest(k === 'match' ? q.m.id : q.c, 420)}</i><nav aria-hidden="true">${L.map((_, i) => `<i class="${i < n ? 'on' : i === n ? 'now' : ''}"></i>`).join('')}</nav>${n ? `<button class="tp l" data-a="rcp:${n - 1}" aria-label="Назад"></button>` : ''}${n < L.length - 1 ? `<button class="tp r" data-a="rcp:${n + 1}" aria-label="Дальше"></button>` : ''}<div class="bd">${P[k](q)}</div>${n < L.length - 1 ? `<small class="ht">Нажми, чтобы листать</small>` : ''}</div>`;
  }
  const text = (q) => [`${q.c}, сезон ${q.s}: ${plc(q).toLowerCase()}`, ...rows(q).map(([a, b]) => `${a}: ${b}`)].join('\n');
  function play(n) { n.querySelectorAll('animateMotion').forEach((a) => { try { a.beginElement(); } catch (e) { /* без анимации мяч просто стоит */ } }); }
  function mount(n) {
    const w = n.querySelector('.rp37'); n.classList.toggle('rp37w', !!w); if (!w) return; play(w); let x0 = null; w.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    w.addEventListener('touchend', (e) => { if (x0 === null) return; const d = e.changedTouches[0].clientX - x0, i = +w.dataset.n + (d < 0 ? 1 : -1); x0 = null; if (Math.abs(d) > 45 && i >= 0 && i < +w.dataset.z) { e.preventDefault(); go(i); } });
  }
  document.addEventListener('keydown', (e) => { const w = document.querySelector('.ck-shw.on .rp37'), d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!w || !d) return; const i = +w.dataset.n + d; if (i >= 0 && i < +w.dataset.z) go(i); });
  // картинка 1080×1350: только файлы с нашего сайта, чужие браузер не даст сохранить
  const fSrc = (p) => { const d = document.createElement('div'); d.innerHTML = face(p, 210, ''); const i = d.querySelector('img'); return i && i.getAttribute('src'); };
  const pic = (u) => new Promise((ok) => { if (!u || /^(https?:)?\/\//.test(u)) return ok(null); const m = new Image(); m.onload = () => ok(m); m.onerror = () => ok(null); m.src = u; });
  async function draw() {
    const q = data(), c = document.createElement('canvas'), x = c.getContext('2d'), W = 1080, H = 1350, col = cols(q.c); c.width = W; c.height = H; c.lang = 'ru'; c.style.cssText = 'position:fixed;left:-9999px;width:10px'; document.body.appendChild(c); /* в странице холст берёт русские формы букв */ const g = x.createLinearGradient(0, 0, W * 0.5, H); g.addColorStop(0, col[0]); g.addColorStop(0.5, '#141a2c'); g.addColorStop(1, '#0b0f1c'); x.fillStyle = '#0b0f1c'; x.fillRect(0, 0, W, H); x.fillStyle = g; x.fillRect(0, 0, W, H); x.fillStyle = 'rgba(8,11,22,.45)'; x.fillRect(0, 0, W, H);
    const hs = [q.star, q.rise, q.buy && q.buy.p].filter(Boolean).map((p) => ph28(p) || fSrc(p)).find((u) => u && !/^(https?:)?\/\//.test(u)), [cr, ph] = await Promise.all([pic(crUrl(q.c)), pic(hs)]), F1 = "'Sofia C','Inter T',sans-serif", F2 = "'Inter T',sans-serif";
    const fit = (m, X, Y, w, h, b) => { const k = Math.min(w / m.width, h / m.height); x.drawImage(m, X + (w - m.width * k) / 2, b ? Y + h - m.height * k : Y + (h - m.height * k) / 2, m.width * k, m.height * k); };
    if (ph) fit(ph, 560, 40, 500, 500, 1); if (cr) fit(cr, 70, 70, 190, 190); x.fillStyle = '#c9d2ec'; x.font = `600 40px ${F2}`; x.fillText(`${q.c} · сезон ${q.s}`, 70, 340); x.fillStyle = '#fff'; let z = 128; do { x.font = `900 ${z}px ${F1}`; z -= 6; } while (x.measureText(plc(q)).width > 620 && z > 60); x.fillText(plc(q), 66, 465);
    x.fillStyle = 'rgba(13,18,34,.88)'; const R = rows(q), h = 100, y0 = 540; x.beginPath(); if (x.roundRect) x.roundRect(50, y0, W - 100, R.length * h + 24, 34); else x.rect(50, y0, W - 100, R.length * h + 24); x.fill();
    R.forEach(([a, b], i) => { const y = y0 + 12 + i * h; if (i) { x.fillStyle = 'rgba(255,255,255,.09)'; x.fillRect(86, y, W - 172, 2); } x.fillStyle = '#9fabd0'; x.font = `500 35px ${F2}`; x.fillText(a, 86, y + 61); x.fillStyle = '#fff'; let f = 42; do { x.font = `700 ${f}px ${F2}`; f -= 2; } while (x.measureText(b).width > W - 200 - x.measureText('').width - 420 && f > 24); x.textAlign = 'right'; x.fillText(b, W - 86, y + 63); x.textAlign = 'left'; });
    x.fillStyle = '#9fabd0'; x.font = `600 30px ${F2}`; x.textAlign = 'center'; x.fillText('Старики Джексоны · карьера тренера', W / 2, H - 28); c.remove(); return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('blob'))), 'image/jpeg', 0.9));
  }
  function send() {
    const t = text(data()), url = appLink('coach'); try { if (TG && TG.openTelegramLink) return TG.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent('\n' + t)}`); } catch (e) { /* не в Telegram */ }
    if (navigator.share) return navigator.share({ text: t, url }).catch(() => {}); if (navigator.clipboard) navigator.clipboard.writeText(`${t}\n${url}`).then(() => toast('Итоги скопированы'), () => toast('Не вышло скопировать'));
  }
  let blob = null, bKey = ''; const ready = () => { const k = key; if (bKey === k && blob) return Promise.resolve(blob); return draw().then((b) => { blob = b; bKey = k; return b; }); };
  function image() {
    const show = (b) => { const u = URL.createObjectURL(b), w = document.querySelector('.rp37'); if (!w) return; const d = document.createElement('div'); d.className = 'pv'; d.innerHTML = `<img src="${u}" alt="Итоги сезона"><p>Подержи картинку, чтобы сохранить или отправить</p><button class="ck-b go" type="button">Готово</button>`; d.querySelector('button').addEventListener('click', (e) => { e.stopPropagation(); URL.revokeObjectURL(u); d.remove(); }); w.appendChild(d); };
    const share = (b) => { const f = new File([b], `itogi-sezon-${data().s}.jpg`, { type: 'image/jpeg' }); if (navigator.canShare && navigator.canShare({ files: [f] })) return navigator.share({ files: [f] }).catch((e) => { if (e.name !== 'AbortError') show(b); }); show(b); };
    if (blob && bKey === key) return share(blob); return ready().then(share).catch(() => toast('Картинка не получилась. Отправь текстом'));
  }
  // картинку готовим заранее: телефон разрешает отправку только сразу после нажатия
  const warm = (n) => { const q = data(); if (+n >= F.pages(q).length - 2) setTimeout(() => ready().catch(() => {}), 350); };
  return { view, mount, send, image, warm, replay: () => { const w = document.querySelector('.rp37'), f = w && w.querySelector('.fld'); if (!f) return; const c = f.cloneNode(true); f.replaceWith(c); play(c); }, text: () => text(data()), draw };
};
