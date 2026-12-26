// Первый выход в игру (29.10): короткий путь новичка, один шаг за другим, всё в стиле логотипа канала.
//   1 тренировка (урок «Основы») → 2 испытание «Кто сильнее в FC 27?» → 3 «Моменты» (3 атаки) →
//   4 матч 11 на 11 с 60-й минуты при 0:1 (js/match11.js) → выбор сборной → стартовый пак (4 золотых, 6 серебряных, 8 бронзовых;
//   часть — игроки выбранной сборной) → короткий показ главной: дивизионы, карьера, мини-игры, прокачка, магазин.
// Состояние: Store.d.ob = { step, nat, res: {…}, done }. Только для новых игроков (нет карточек и трофеев);
// старые игроки его не видят. ?ob=1 — пройти заново (проверка). Каждый шаг можно пропустить.
'use strict';

const Onboard = (() => {
  const S = () => Store.d.ob || (Store.d.ob = { step: 0, res: {} });
  const STEPS = ['intro', 'train', 'quiz', 'mom', 'match', 'nation', 'pack', 'tour'];
  const PLAY = { train: 1, quiz: 2, mom: 3, match: 4 }; // номер шага «из 4» на экране
  let el = null, waiting = null;
  const forced = /[?&]ob=1(&|$)/.test(location.search);
  const isNew = () => { const own = (Store.d.cards && Store.d.cards.own) || {}; return !Object.keys(own).some((k) => own[k] > 0) && !((Store.d.rw && Store.d.rw.trophies) > 0); };

  function layer() {
    if (el) return el;
    el = document.createElement('div'); el.className = 'ob'; document.body.appendChild(el);
    el.addEventListener('click', onClick);
    return el;
  }
  function close() { if (el) { el.remove(); el = null; } }
  const save = () => Store.save();
  const go = (step) => { S().step = STEPS.indexOf(step); save(); show(); };
  const next = () => { S().step = Math.min(STEPS.length - 1, S().step + 1); save(); show(); };
  // старый «тренер» (js/coach.js) больше не нужен: новый первый вход его заменяет
  const coachOff = () => { const u = Store.d.ui || (Store.d.ui = {}); u.tut = 99; };
  function finish() { const s = S(); s.done = true; coachOff(); save(); close(); if (typeof FCM !== 'undefined') FCM.render(); }

  // ---------- экраны ----------
  const logo = '<img class="ob-logo" src="img/brand/logo-white.png?v=1" alt="Джексоны">';
  const dots = (n) => `<div class="ob-steps">${[1, 2, 3, 4].map((i) => `<i class="${i < n ? 'done' : i === n ? 'on' : ''}"></i>`).join('')}</div>`;
  // 22.12: шаг — кадр из игры и футболист сверху, снизу панель: что будет, одна кнопка во всю ширину
  const face = (k, cls = '') => `<img class="ob-f ${cls}" src="img/story/${k}.webp" alt="" decoding="sync" draggable="false">`;
  const scene = (img, faces) => `<div class="ob-art">${img ? `<img class="ob-bg" src="${img}" alt="" decoding="sync" draggable="false">` : ''}${faces}</div>`;
  const card = (n, title, text, btn, o = {}) => `${scene(o.img, o.face ? face(o.face) : '')}<div class="ob-panel">${dots(n)}<b>${title}</b><p>${text}</p>${o.extra || ''}<button class="ob-go" data-ob="${o.act || 'run'}">${btn}</button></div>`;
  const PAD = '<div class="ob-pad"><span><i class="joy"></i>Бег</span><span><i class="ps"></i>Пас</span><span><i class="sh"></i>Удар</span></div>';
  // картинки следующих шагов — заранее, чтобы экран не открывался пустым
  const PRE = ['img/fcm/poster-train.webp', 'img/story/jac.webp', 'img/fcm/poster-three.webp', 'img/fcm/poster-mom.webp', 'img/story/ram.webp', 'img/packs/fp5-640.webp?v=f1'];
  let pre = null;
  function show() {
    if (!pre) pre = PRE.map((u) => Object.assign(new Image(), { src: u }));
    const s = S(), step = STEPS[s.step] || 'intro', L = layer(); L.dataset.step = step;
    if (step === 'intro') L.innerHTML = `${scene('img/story/ch4.webp', face('zid', 'l') + face('ron', 'r') + face('mba', 'c'))}<div class="ob-panel">${logo}<p>Собери команду из настоящих футболистов. Четыре коротких шага, и стартовый пак твой.</p><div class="ob-prize"><img src="img/packs/fp5-160.webp?v=f1" alt=""><span><strong>18 карточек</strong>в подарок за старт</span></div><button class="ob-go" data-ob="next">Начать</button></div>`;
    else if (step === 'train') L.innerHTML = card(1, 'Разминка', 'Попробуй бег, пас и удар. Это минута.', 'На тренировку', { img: 'img/fcm/poster-train.webp', face: 'jac', extra: PAD });
    else if (step === 'quiz') { quiz(); return; }
    else if (step === 'mom') L.innerHTML = card(3, 'Три атаки', 'Выход один на один, двое против одного и атака с фланга. Забей хотя бы раз.', 'В атаку', { img: 'img/fcm/poster-mom.webp', face: 'mba' });
    else if (step === 'match') L.innerHTML = card(4, 'Спаси матч', 'Осталось полчаса, мы проигрываем. В опасный момент решаешь ты.', 'На поле', { img: 'img/story/ch4.webp', face: 'ram', extra: `<div class="ob-score"><span>Джексоны</span><em>0 : 1</em><span>Гости</span><i>60'</i></div>` });
    else if (step === 'nation') nation();
    else if (step === 'pack') pack();
    else if (step === 'tour') tour(0);
  }
  // испытание: кто сильнее в FC 27 — три пары карточек, выбрать игрока с бо́льшим рейтингом
  function quiz() {
    const s = S(), q = s.q || (s.q = { i: 0, ok: 0, pairs: null });
    if (!q.pairs) { const G = Cards.all().filter((c) => c.rar === 'gold' && c.r >= 80 && c.face); const pick = () => G[(Math.random() * G.length) | 0];
      q.pairs = []; while (q.pairs.length < 3) { const a = pick(), b = pick(); if (a && b && a.key !== b.key && Math.abs(a.r - b.r) >= 3) q.pairs.push([a.key, b.key]); } save(); }
    if (q.i >= 3) { el.innerHTML = card(2, q.ok >= 2 ? 'Знаток!' : 'Неплохо', `Угадано ${q.ok} из 3. Теперь на поле.`, 'Дальше', { img: 'img/fcm/poster-three.webp', face: q.ok >= 2 ? 'ron' : 'jac', act: 'next' }); return; }
    const [a, b] = q.pairs[q.i].map((k) => Cards.get(k));
    el.innerHTML = `<div class="ob-quiz">${dots(2)}<b>Кто сильнее в FC 27?</b><p>Нажми на игрока с рейтингом выше · ${q.i + 1} из 3</p>
      <div class="ob-pair">${[a, b].map((c) => `<button class="ob-pc" data-ob="pick" data-k="${esc(c.key)}">${Cards.html(c, { w: Math.min(160, Math.floor((innerWidth - 64) / 2)), cls: 'ob-hide' })}</button>`).join('<span class="ob-vs">VS</span>')}</div>
      </div>`;
    if (typeof Photos !== 'undefined' && Photos.hydrate) Photos.hydrate(el);
  }
  function pickQuiz(k, btn) {
    const q = S().q, [a, b] = q.pairs[q.i].map((x) => Cards.get(x)), win = a.r >= b.r ? a : b, ok = k === win.key;
    el.querySelectorAll('.ob-pc').forEach((x) => { x.disabled = true; x.classList.add(x.dataset.k === win.key ? 'win' : 'lose'); x.querySelector('.cc').classList.remove('ob-hide'); });
    btn.classList.add(ok ? 'right' : 'wrong'); Sound.play(ok ? 'coin' : 'tap'); haptic(ok ? 'ok' : 'bad');
    q.i++; if (ok) q.ok++; save(); setTimeout(quiz, 1300);
  }
  // выбор сборной: страны, у которых больше всего карточек
  function nation() {
    const cnt = {}; Cards.all().forEach((c) => { if (c.nat && c.flag && ['gold', 'silver', 'bronze'].includes(c.rar)) cnt[c.nat] = cnt[c.nat] || { n: 0, flag: c.flag }, cnt[c.nat].n++; });
    const top = Object.entries(cnt).sort((x, y) => y[1].n - x[1].n).slice(0, 18);
    el.innerHTML = `<div class="ob-nat"><b>За какую сборную болеешь?</b><p>В стартовом паке будут её игроки.</p>
      <div class="ob-flags">${top.map(([n, v]) => `<button data-ob="nat" data-n="${esc(n)}"><i>${v.flag}</i><span>${esc(n)}</span></button>`).join('')}</div></div>`;
  }
  // стартовый пак: 4 золотых, 6 серебряных, 8 бронзовых — примерно половина из выбранной сборной
  function starterKeys(nat) {
    const A = Cards.all(), out = [], used = new Set();
    const take = (rar, n) => { const pool = A.filter((c) => c.rar === rar && !c.sbcOnly && !used.has(c.name)), mine = pool.filter((c) => c.nat === nat), other = pool.filter((c) => c.nat !== nat);
      const half = Math.ceil(n / 2), shuf = (L) => L.sort(() => Math.random() - 0.5);
      for (const c of [...shuf(mine).slice(0, half), ...shuf(other)]) { if (out.filter((k) => Cards.get(k).rar === rar).length >= n) break; if (!used.has(c.name)) { used.add(c.name); out.push(c.key); } } };
    // вратарь в каждом цвете, чтобы «Лучший состав» собрался сразу
    const gk = (rar) => { const c = A.filter((x) => x.rar === rar && x.pos === 'ВРТ' && !used.has(x.name)).sort((x, y) => (y.nat === nat) - (x.nat === nat))[0]; if (c) { used.add(c.name); out.push(c.key); } };
    gk('silver'); take('gold', 4); take('silver', 6); take('bronze', 8);
    return out.slice(0, 18);
  }
  function pack() {
    const s = S();
    el.innerHTML = `<div class="ob-pack"><b>Стартовый пак</b><i class="ob-rays"></i><img class="ob-pk" src="img/packs/fp5-640.webp?v=f1" alt="">
      <div class="ob-in"><span class="g"><strong>4</strong>золотых</span><span class="s"><strong>6</strong>серебряных</span><span class="z"><strong>8</strong>бронзовых</span></div><button class="ob-go" data-ob="open">Открыть</button></div>`;
    if (s.packGot) { el.querySelector('[data-ob="open"]').textContent = 'Дальше'; el.querySelector('[data-ob="open"]').dataset.ob = 'next'; }
  }
  let ecoTry = false; // запрос стартового пака уже ушёл (не сохраняется)
  function openPack() {
    const s = S(); if (s.packGot) return next();
    // превью: стартовый пак собирает сервер (один раз на аккаунт), иначе — телефон
    if (typeof Eco !== 'undefined' && Eco.on() && !ecoTry) {
      ecoTry = true;
      Eco.starter(s.nat).then((r) => { if (r && r.ok) { Eco.apply(r); s.packGot = true; save(); close(); afterPack(r.keys.map((k) => ({ c: Cards.get(k), isNew: true, coins: 0 })).filter((x) => x.c)); } else { ecoTry = false; toast(r && r.error === 'already' ? 'Стартовый пак уже получен' : 'Сервер не ответил — попробуй ещё раз'); if (r && r.error === 'already') { s.packGot = true; save(); next(); } } });
      return;
    }
    const keys = starterKeys(s.nat); s.packGot = true;
    const res = Cards.add(keys); save(); close();
    afterPack(res);
  }
  function afterPack(res) {
    close(); if (typeof Squad !== 'undefined' && Squad.auto) try { Squad.auto(); } catch (e) { /* состав соберётся позже */ }
    PackOpen.reveal(res, () => { S().step = STEPS.indexOf('tour'); save(); setTimeout(show, 200); }, { pack: 3, name: 'Стартовый пак', art: 5 });
  }
  // показ разделов: подсветка элемента меню и короткая подпись
  const TOUR = [ // 26.12: сначала «Моя команда», потом выбор режима
    ['.hmp', 'Матч', 'Играй своим составом против других игроков и поднимайся в дивизионах.'],
    ['.hnx', 'Что дальше', 'Здесь всегда написано, что сделать сейчас.'],
    ['.fm-nav [data-fm-tab="team"]', 'Состав', 'Здесь ты собираешь свою команду из карточек.'],
    ['.fm-nav [data-fm-tab="store"]', 'Магазин', 'Паки с игроками. Один пак в день бесплатно.'],
    ['.h3-side', 'Задания и события', 'Красная точка значит, что награду можно забрать.'],
    ['.st-c.car', 'Карьера', 'Стань тренером клуба: состав, трансферы, кубки.', 'start'],
    ['.st-c.sto', 'История', 'Путь Джексона от двора до финала.', 'start'],
    ['.st-c.mg', 'Мини-игры', 'Угадайки, викторины, головоломки и дуэли с другом.', 'start'],
  ];
  function tour(i) {
    const L = layer(); if (i >= TOUR.length) return finish();
    const [sel, t, d, at] = TOUR[i]; if (typeof FCM !== 'undefined') FCM.open(at || 'play'); // первые шаги — в «Моей команде», последние — на выборе режима
    const target = document.querySelector('#fcm ' + sel);
    const r = target ? target.getBoundingClientRect() : { left: innerWidth / 2 - 40, top: innerHeight / 2 - 30, width: 80, height: 60 };
    const pad = 6, x = r.left - pad, y = r.top - pad, w = r.width + pad * 2, h = r.height + pad * 2;
    const below = y + h + 130 < innerHeight, tx = Math.max(12, Math.min(innerWidth - 292, x + w / 2 - 140));
    L.innerHTML = `<div class="ob-spot" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"></div>
      <div class="ob-tip" style="left:${tx}px;${below ? `top:${y + h + 12}px` : `bottom:${innerHeight - y + 12}px`}"><small>${i + 1} из ${TOUR.length}</small><b>${t}</b><p>${d}</p>
      <button class="ob-go sm" data-ob="tour" data-i="${i + 1}">${i + 1 < TOUR.length ? 'Дальше' : 'Начать игру'}</button></div>`;
    placeTip(L, { x, y, w, h }); tourAt = i;
  }
  // подсказка целиком на экране: снизу или сверху от подсветки, иначе сбоку; не под кнопками Telegram и вырезом
  let tourAt = -1;
  function placeTip(L, s) {
    const tip = L.querySelector('.ob-tip'); if (!tip) return;
    const B = typeof FX !== 'undefined' && FX.safe ? FX.safe() : { l: 10, t: 6, r: innerWidth - 10, b: innerHeight };
    tip.style.top = tip.style.bottom = ''; tip.style.maxWidth = `${Math.max(200, B.r - B.l - 8)}px`;
    const tw = tip.offsetWidth, th = tip.offsetHeight, g = 12;
    let left = Math.max(B.l + 4, Math.min(B.r - tw - 4, s.x + s.w / 2 - tw / 2)), top;
    if (s.y + s.h + g + th <= B.b - 4) top = s.y + s.h + g;
    else if (s.y - g - th >= B.t + 4) top = s.y - g - th;
    else { top = Math.max(B.t + 4, Math.min(B.b - th - 4, s.y + s.h / 2 - th / 2)); left = s.x + s.w + g + tw <= B.r ? s.x + s.w + g : Math.max(B.l + 4, s.x - g - tw); }
    tip.style.left = `${Math.round(left)}px`; tip.style.top = `${Math.round(top)}px`;
  }
  addEventListener('resize', () => { if (tourAt >= 0 && el && S().step === STEPS.indexOf('tour')) setTimeout(() => tour(tourAt), 200); });

  // ---------- нажатия ----------
  function onClick(e) {
    const b = e.target.closest('[data-ob]'); if (!b) return;
    Sound.play('tap'); const a = b.dataset.ob, step = STEPS[S().step];
    if (a === 'next') return next();
    // пропустить обучение нельзя (29.10): кнопок «Пропустить» больше нет
    if (a === 'pick') return pickQuiz(b.dataset.k, b);
    if (a === 'nat') { S().nat = b.dataset.n; save(); return go('pack'); }
    if (a === 'open') return openPack();
    if (a === 'tour') return tour(+b.dataset.i);
    if (a === 'run') {
      waiting = step; close();
      if (step === 'train') App.openFootball('fk', 'basics');
      else if (step === 'mom') App.openFootball('moments', null, { mode: 'moments', n: '3', ep: '1v1,2v1,flank' });
      else if (step === 'match') rescue();
      else next();
    }
  }
  // «Спаси матч»: 60-я минута, 0:1; одна наша атака и одна чужая
  async function rescue() {
    try { await Squad.loadPos(); } catch (e) { return back(); }
    const R = XD.rng((Math.random() * 1e9) >>> 0), A = XD.botTeam('hard', XDraft.pool(), 'new', R), B = XD.botTeam('easy', XDraft.pool(), 'new', R);
    const ok = Match11.open({ me: 0, T: [{ ...A, sys: 'new', name: 'Джексоны', emo: '⚽' }, { ...B, sys: 'new', name: 'Гости', emo: '🧤' }], seed: (Math.random() * 1e9) >>> 0, level: 'easy', from: { min: 60, sc: [0, 1], duel: [[64, 0, 'atk'], [74, 1, 'atk'], [84, 0, 'atk']] }, leave: back, end: (r) => { result({ jg: 'football-result', mode: 'match', score: r.score }); back(); } });
    if (!ok) back();
  }
  // из футбола: результат шага и возвращение в меню — следующий шаг
  function result(d) { if (!waiting) return; const s = S(); s.res = s.res || {}; s.res[waiting] = d; save(); }
  function back() { if (!waiting) return; waiting = null; setTimeout(next, 300); }

  function start() {
    const s = S(); if (forced && !sessionStorage.getItem('ob-forced')) { sessionStorage.setItem('ob-forced', '1'); Store.d.ob = { step: 0, res: {} }; save(); }
    if (S().done) return;
    if (!forced && !isNew() && !s.step) { s.done = true; coachOff(); save(); return; } // старые игроки — без обучения
    show();
  }
  // ждём экран загрузки, ник и главную (окно ника — первым)
  document.addEventListener('DOMContentLoaded', () => {
    const t = setInterval(() => {
      if (document.getElementById('boot') || (typeof Modal !== 'undefined' && Modal.isOpen) || document.body.dataset.scr !== 'hub' || !(Store.d.user && Store.d.user.nick)) return;
      clearInterval(t); try { start(); } catch (e) { console.error('Onboard', e); }
    }, 400);
  });
  return { result, back, start, show, get state() { return S(); }, get active() { return !!el || (!S().done && (forced || isNew())); } };
})();
