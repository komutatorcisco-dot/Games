// Сделка как история: письмо клубу, поездка к ним, стол переговоров, приезд игрока на базу и подпись.
// Деньги и правила считает careereng.js, здесь только сцены. C — помощники из careermode.js.
'use strict';
const CareerTripUI = (C) => {
  const E = CareerEng, { S, esc, sur, face, shirt, crest, btn, I, money, scene, sheet, cells, more, haptic, lgOf } = C;
  // первое письмо: [тон, как пишем]; {p} — игрок
  const ASK = [['p', 'Добрый день! Нам очень нравится {p}. Подскажите, сколько он стоит?'], ['s', 'Привет! {p} нужен нам в команду. Назовите цену'], ['j', 'Привет! {p} уже снится нашим болельщикам. За сколько отдадите?']];
  const TONE = { proud: 'p', calm: 'p', jolly: 'j', rush: 's', greedy: 's' };
  // ответ: первая строка, если письмо пришлось по душе, вторая, если нет; {x} — цена
  const ANS = {
    proud: ['Спасибо за уважение к клубу. Думаем о сумме {x}', 'Здравствуйте. Он нам дорог. {x}'], calm: ['Приятно, что по делу и вежливо. Наша цена {x}', 'Здравствуйте. Мы оцениваем его в {x}'],
    jolly: ['Ха, пусть теперь снится нашим! {x}, и он ваш', 'Привет. {x}. Вы всегда такие серьёзные?'], rush: ['Люблю, когда коротко. {x}', 'Давайте быстрее. {x}'], greedy: ['Сразу к деньгам? Уважаю. {x}', 'Все его хотят. {x}'],
  };
  const FA = ['Привет! Ищешь клуб? Приезжай к нам на базу, поговорим', 'Привет! Нам нужен такой игрок. Заглянешь на базу?', 'Привет! Есть место в команде и форма твоего размера. Приедешь?'], FAA = ['Привет! С удовольствием. Когда приезжать?', 'Здравствуйте, тренер! Уже собираю сумку', 'Давайте. Послушаю, что предложите'];
  const HI = ['Проходи, садись. {x}, как и писал', 'Кофе будешь? Цена та же, {x}', 'Рад видеть. Хотим за него {x}', 'Как добрался? Сразу скажу, {x}', 'Стадион уже видел? Ладно, к делу. {x}'];
  const PL = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M60 32c0-2.600-3.400-4-7-4H41L25 6h-6l8 22H14l-6-8H3l4 12-4 12h5l6-8h13l-8 22h6l16-22h12c3.600 0 7-1.400 7-4z" fill="#fff"/></svg>', CAR = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M6 40v-8c0-3 2-5 5-5.500l7-1L25 17c1.200-1.300 2.600-2 4.500-2H42c2 0 3.600.8 4.700 2.400L52 25l5 1.500c2.500.7 4 2.500 4 5V40c0 1.700-1 3-3 3h-3a7.500 7.500 0 0 1-15 0H24a7.500 7.500 0 0 1-15 0c-2 0-3-1.300-3-3zM27 19.500L22.500 26H34v-7h-5.500c-.6 0-1.100.1-1.500.5zM38 19v7h9l-3.500-5.500c-.7-1-1.500-1.500-2.700-1.500z" fill="#fff"/><circle cx="16.500" cy="43" r="4.500" fill="#fff"/><circle cx="47.500" cy="43" r="4.500" fill="#fff"/></svg>';
  const boss = (s, c) => ({ fc: 'c' + (E.hash('дир' + c) >>> 4) % C.old }), any = (A, k) => A[(E.hash(k) >>> 3) % A.length], ask1 = (n, p) => ASK[n][1].replace('{p}', esc(sur(p.t)));
  const st = (s, k, fa) => { const d = E.deal(s, k) || {}; return fa ? (d.s9 >= 3 ? 'sign' : 'free') : d.$ ? (d.s9 >= 3 ? 'sign' : 'yes') : d.s9 >= 2 || d.c < 3 || (d.mv || []).length ? 'desk' : 'mail'; };
  const back = (p) => `<button class="dl31b" data-a="plt:" aria-label="Назад к игроку">${I('play')}<span>${esc(sur(p.t))}</span></button>`;
  const pat = (n) => `<span class="ht9" aria-label="Терпение ${n} из 3"><small>Терпение</small>${[0, 1, 2].map((i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
  // сцена с собеседником: фон, лицо, его слова и наша последняя фраза
  const stage = (bg, who, h, sub, say, me, n, pop) => `<header class="dl31s">${bg}${who}<div class="by"><small><b>${h}</b>${sub}</small>${me ? `<p class="me ${pop ? 'pop' : ''}">${me}</p>` : ''}${pop ? `<div class="dl31w2">${DOT}<p class="pop an2">${say}</p></div>` : `<p>${say}</p>`}</div>${pat(n)}</header>`;
  const card = (s, p, c) => `<div class="dl31c">${face(p, 92, shirt(p, 82, c || s.club))}<span><b>${esc(p.t)}</b><small>${C.pos(p)}${E.ageOf(s, p)} ${C.yrs(E.ageOf(s, p))}</small></span><i><small>${c ? 'на рынке' : 'без клуба, просит'}</small><b>${c ? money(E.ask(s, p.k)) : C.wm(E.wantW(s, p))}</b></i></div>`;
  const opt = (a, t, sub, c, no) => `<button data-a="${a}" class="${c || ''}" ${no ? 'disabled' : ''}><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</button>`;

  // собеседник сначала печатает, потом отвечает
  const DOT = '<span class="dl31t" aria-hidden="true"><i></i><i></i><i></i></span>', two = (h, pop) => (pop ? `<div class="dl31w2">${DOT}<p class="pop an2">${h}</p></div>` : `<p>${h}</p>`);
  function mail(s, k, p, c, fa) {
    const d = E.deal(s, k) || {}, me = d.a9 !== undefined, q = fa ? 0 : E.clubAsk(s, k), b = fa ? '' : E.bossOf(s, c), pop = sheet().pop9 ? 'pop' : '', left = E.rcOf(s, k), rno = left && E.rcNo(s, k);
    const log = fa ? `<p class="me ${pop}">${any(FA, k)}</p>${two(any(FAA, k + 'о'), pop)}` : me ? `<p class="me ${pop}">${ask1(d.a9, p)}</p>${two(ANS[b][d.a9g ? 0 : 1].replace('{x}', `<b>${money(q)}</b>`), pop)}` : '';
    const foot = fa ? opt(`trd9:base:${esc(k)}`, 'Ждём на базе', 'обсудим контракт', 'go') : me ? opt(`trd9:fly:${esc(k)}`, 'Неплохо. Приеду, договоримся о цене', 'поторгуемся за столом', 'go') + opt(`cta:${esc(k)}`, `Берём за ${money(q)}`, s.bud < q ? `в бюджете только ${money(s.bud)}` : 'без торга', '', s.bud < q) + (left ? opt(`rcp:${esc(k)}`, `Внесём отступные ${money(left)}`, rno || 'клуб не сможет отказать', '', rno) : '') + opt('plt:', 'Дорого, вернусь позже') : `<h6>Что напишешь?</h6>` + ASK.map((x, i) => opt(`trd9:ask:${i}:${esc(k)}`, ask1(i, p))).join('');
    return `<div class="dl31 ml ${fa ? 'fr' : ''}">${back(p)}${fa ? '' : `<header class="dl31h">${crest(c, 60)}<span><b>${esc(c)}</b><small>Директор ${C.boss(b)}</small></span></header>`}${card(s, p, c)}<div class="dl31l">${log || `<p class="hint">Узнай цену. Если угадаешь, как с ним говорить, он немного уступит</p>`}</div><footer class="dl31f ${pop}">${foot}</footer></div>`;
  }
  const ride = (s, k, p, c) => { const near = lgOf(c) === lgOf(s.club); return `<div class="dl31 rd" data-a="trd9:go:${esc(k)}"><div class="sky"><i></i><i></i><i></i><i></i></div><h2>${near ? 'Едем на переговоры' : 'Летим на переговоры'}</h2><div class="way">${crest(s.club, 84)}<svg viewBox="0 0 200 90" aria-hidden="true"><path d="M6 78Q100 -30 194 78" fill="none" stroke="rgba(255,255,255,.4)" stroke-width="2.500" stroke-dasharray="1 9" stroke-linecap="round"/></svg><b class="${near ? 'car' : ''}">${near ? CAR : PL}</b>${crest(c, 84)}</div><p>${esc(c)}</p></div>`; };
  const come = (s, k, p) => `<div class="dl31 cm" data-a="trd9:go:${esc(k)}">${scene('campus', s.club)}<div class="in">${face(p, 190, shirt(p, 170, s.club))}<h2>${esc(sur(p.t))} на нашей базе</h2><p>${any(['Осмотрелся, идёт к тебе в кабинет', 'Поздоровался со всеми, ждёт тебя', 'Уже спросил, где тут поле'], k)}</p></div></div>`;
  const yes = (s, k, p, c, d) => `<div class="dl31 cm ys">${back(p)}${scene('office', c)}<div class="in"><div class="vs">${crest(s.club, 78)}<i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></i>${crest(c, 78)}</div><h2>Клубы договорились</h2><strong>${money(d.$ + ((d.pk && d.pk.l) || 0))}</strong><p>${d.pk && d.pk.l ? `Сейчас ${money(d.$)}, остальное в следующее окно` : 'Теперь слово за игроком'}</p>${btn(`trd9:base:${esc(k)}`, 'Позвать на базу', 'go big')}</div></div>`;
  function desk(s, k, p, c, d) {
    const q = E.clubAsk(s, k), m = E.ask(s, k), wx = E.wish(s, p), want = E.wAsk(s, k, wx === '$' ? 'up' : wx, { w: 0, sb: 0, y: E.ageOf(s, p) >= 32 ? 1 : 3 }), left = 3 - (d.mv || []).length, L = (sheet().chat || []).slice(-2), said = L.filter((x) => !x[0]).pop(), me = L.filter((x) => x[0]).pop(), D0 = sheet().d = sheet().d || { hf: d.pq && d.pq.l ? 1 : 0, so: (d.pq && d.pq.so) || 0, n: C.rnd(d.fin ? q : d.pq ? d.pq.n + (d.pq.l || 0) : q * 0.75) }, w1 = C.wantT(s, k, D0), T = C.pack('b', { ref: m, n0: 0, them: w1 });
    return `<div class="dl31">${back(p)}${stage(scene('office', c), face(boss(s, c), 138, ''), esc(c), C.boss(E.bossOf(s, c)), said ? esc(said[1]) : any(HI, c + k).replace('{x}', money(w1)), me && esc(me[1]), d.c === undefined ? 3 : d.c, sheet().pop)}<div class="bd">${T}${cells([['Наш бюджет', money(s.bud), s.bud < w1 * (D0.hf ? 0.5 : 1)], ['Игрок попросит', `${C.wm(want)} в неделю`, want > E.wbud(s)]])}${more('Как сбить цену', left > 0 ? `${left} ${C.pl(left, 'попытка', 'попытки', 'попыток')}` : 'всё испробовано', C.sws('b', D0, 1) + C.tricks(s, k, p, d))}<div class="ft30 two" data-lv="f">${btn(`cta:${esc(k)}`, `Дать ${money(w1)}`, 'dim', s.bud < w1 * (D0.hf ? 0.5 : 1))}${btn(`ctk:${esc(k)}`, 'Предложить', 'go')}</div></div></div>`;
  }
  const sign = (s, k, p, d, fee) => `<div class="dl31 sg">${back(p)}${stage(scene('sign', s.club), face(p, 150, shirt(p, 130, s.club)), esc(sur(p.t)), 'приехал подписать контракт', sheet().say ? sheet().say[1] : E.WISH[E.wish(s, p)][1], '', E.deal(s, k) ? d.t : 3, sheet().say && sheet().say !== sheet().say9)}<div class="bd">${C.offer(s, k, p, fee)}</div></div>`;
  function view(s, k, p, c, fa, fee) { const d = E.deal(s, k) || {}, w = st(s, k, fa), r = sheet().rd9; if (r === 'fly') return ride(s, k, p, c); if (r === 'base') return come(s, k, p); return w === 'mail' || w === 'free' ? mail(s, k, p, c, fa) : w === 'desk' ? desk(s, k, p, c, d) : w === 'yes' ? yes(s, k, p, c, d) : sign(s, k, p, d, fee); }
  let tm = 0; const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function act(v, vv) {
    const s = S(), sh = sheet(), w = vv[0], k = vv.slice(w === 'ask' ? 2 : 1).join(':'), p = E.W.P.get(k); if (!p) return; clearTimeout(tm);
    if (w === 'go') { sh.rd9 = ''; sh.fresh = 1; return C.draw(); }
    const d = E.dealOf(s, k); sh.pop9 = 0; sh.d = null; sh.chat = null; sh.say = null;
    if (w === 'ask') { d.a9 = +vv[1]; const c = E.clubOf(s, k); if (TONE[E.bossOf(s, c)] === ASK[d.a9][0]) { d.a9g = 1; d.lk = (d.lk || 1) * 0.98; } sh.pop9 = 1; Sound.play('tap'); return C.keep(); }
    if (w === 'fly' || w === 'base') { d.s9 = w === 'fly' ? 2 : 3; if (!calm()) { const me = sh; sh.rd9 = w; tm = setTimeout(() => { if (sheet() === me && me.rd9 === w && me.v === k) { me.rd9 = ''; me.fresh = 1; C.draw(); } }, w === 'fly' ? 2300 : 2500); } sh.fresh = 1; Sound.play('good'); haptic('ok'); C.keep(); }
  }
  // контракт на столе: ручка расписывается, герб клуба встаёт печатью
  const SG = ['M6 40C20 8 30 6 28 30S14 58 30 40 48 18 52 30s-6 20 6 8 14-14 18-4 8 8 18-2 20-6 40-10', 'M8 22c16-14 34-10 24 8S6 52 20 48s34-34 40-34-12 34 0 26 16-20 24-12 4 14 20 4 18-8 30-6', 'M10 46C14 20 26 4 30 14S18 54 34 36 56 12 54 34s12-6 20-8 2 18 14 8 26-12 46-16'];
  function paper(s, p, o) {
    if (calm() || typeof Move === 'undefined' || !Move.on()) return; const h = document.createElement('div'); h.className = 'ck mv-gh dl31k'; h.setAttribute('aria-hidden', 'true'); const y = o.y || 1;
    h.innerHTML = `<div class="pp"><header>${crest(s.club, 46)}<span><b>Контракт</b><small>${esc(s.club)}</small></span></header><p><span>Игрок</span><b>${esc(p.t)}</b></p><p><span>Зарплата</span><b>${C.wm(o.w)} в неделю</b></p><p><span>Срок</span><b>${y} ${C.pl(y, 'сезон', 'сезона', 'сезонов')}</b></p><footer><svg viewBox="0 0 150 62"><path pathLength="1" d="${SG[(E.hash(p.t) >>> 2) % SG.length]}"/></svg><i>${crest(s.club, 62)}</i></footer></div>`;
    document.body.appendChild(h); setTimeout(() => { Sound.play('tap'); haptic('ok'); }, 1150); setTimeout(() => { h.classList.add('out'); setTimeout(() => h.remove(), 340); }, 1900);
  }
  return { view, act, st, paper };
};
