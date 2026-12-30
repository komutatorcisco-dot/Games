// Первый день в клубе: пролёт над стадионом, разговор с президентом, команда и первые слова. Правила сверху (проверяются в node), экраны ниже.
'use strict';
const CareerStart = ((E) => {
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), pick = (L, n) => L[n % L.length];
  // что говорит президент: зависит от того, чего ждут от клуба
  const BOSS = {
    top: ['Здесь привыкли побеждать. Второе место у нас вешают в коридоре у туалета.', 'Болельщики уже спрашивают, где пройдёт парад. Не подведи.', 'Состав сильный, бюджет есть. Теперь нужен трофей.'],
    euro: ['Хочу еврокубки. Чемодан я уже купил.', 'Нам пора играть в Европе. Остальное обсудим после матчей.', 'Команда хорошая, но характера не хватает. Добавь.'],
    mid: ['Спокойный сезон меня устроит. Красивый обрадует.', 'Сюрпризов не прошу. Хотя один, против лидера, можно.', 'Мы не гранды, зато стадион уютный. Сделай так, чтобы сюда боялись ездить.'],
    low: ['Скажу честно: денег мало, соперники сильнее. Останемся в лиге, и я сам понесу твои сумки.', 'Прошлого тренера проводили до вокзала. Тебя хочу проводить в отпуск.', 'Нас уже похоронили все газеты. Давай испортим им заголовки.'],
    up: ['Хватит этой лиги. Пора наверх.', 'Два года обещали выход в высшую лигу. Третий раз обещать стыдно.', 'Полные трибуны и повышение. Именно в таком порядке не обязательно.'],
    own: ['Клуб новый, истории пока нет. Пиши.', 'Музей уже построили. Осталось чем-то его заполнить.', 'У нас есть название, форма и ты. Для начала хватит.'],
  };
  const mood = (s) => { if (s.my) return 'own'; const r = E.rank(s.club, s), n = E.own(s.club, s).length; if (E.dvOf(s, s.club) === 2) return r <= n * 0.4 ? 'up' : 'mid'; return r <= 3 ? 'top' : r <= n * 0.4 ? 'euro' : r <= n * 0.75 ? 'mid' : 'low'; };
  const boss = (s) => pick(BOSS[mood(s)], E.hash(`${s.seed}.${s.club}.b`) >>> 3);
  // три лица команды: капитан, надежда, главная угроза
  function faces(s) {
    const L = s.sq.filter((p) => !p.lo), age = (p) => E.ageOf(s, p), out = [], add = (t, A) => { const p = A.find((x) => x && !out.some((y) => y[1] === x)); if (p) out.push([t, p]); }, by = (f) => (a, b) => f(b) - f(a);
    add('Капитан', L.filter((p) => age(p) >= 26).sort(by((p) => p.r + age(p) / 9)).concat(L.slice().sort(by((p) => p.r)))); add('Главная угроза', L.filter((p) => p.p === 'FW').sort(by((p) => p.r)).concat(L.filter((p) => p.p === 'MF').sort(by((p) => p.r)))); add('Надежда', L.filter((p) => age(p) <= 21).sort(by((p) => p.pt)).concat(L.slice().sort(by((p) => p.pt - p.r)))); return out;
  }
  // первые слова команде: немного меняют настроение, на деньги не влияют
  const SAY = {
    all: ['Выигрываем вместе, проигрываю я', 'всей команде чуть веселее', ['Так нам ещё не говорили. Работаем.', 'Нормально сказал. Записал.', 'Тренер, за это и бежать приятно.']],
    young: ['Возраст не смотрю, смотрю на тренировку', 'молодые загорелись, ветераны напряглись', ['Молодые уже на поле. Тренировка завтра, кстати.', 'Мне тридцать, но я тоже молодой. Запомни.', 'Дерзко. Молодёжь вас уже любит.']],
    fair: ['Место в основе нужно заслужить', 'запасные рады, основа напряглась', ['Справедливо. Скамейка вон улыбается.', 'Понял. Приду завтра раньше всех.', 'Основа притихла. Хороший знак.']],
    bold: ['Мы удивим эту лигу', 'командный дух выше', ['Вот это заход. Мы в деле.', 'Громко. Мне нравится.', 'Главное, чтобы лига не удивила нас.']],
  };
  const hp = (p, v) => { p.h = cl(p.h + v, 0, 100); };
  function say(s, k) {
    if (!SAY[k] || s.in9 === `${s.club}.${s.season}`) return null; s.in9 = `${s.club}.${s.season}`; const xi = new Set(s.xi);
    s.sq.forEach((p) => { const a = E.ageOf(s, p); if (k === 'all') hp(p, 3); else if (k === 'young') hp(p, a <= 21 ? 8 : a >= 30 ? -3 : 0); else if (k === 'fair') hp(p, xi.has(p.i) ? -2 : 5); }); if (k === 'bold') s.mor = cl(s.mor + 4, 10, 100);
    return pick(SAY[k][2], E.hash(`${s.seed}.${s.club}.${k}`) >>> 4);
  }
  return { BOSS, SAY, mood, boss, faces, say };
})(typeof CareerEng !== 'undefined' ? CareerEng : require('./careereng.js'));
if (typeof module !== 'undefined') module.exports = CareerStart;

const CareerStartUI = (C) => {
  const E = CareerEng, F = CareerStart, { S, esc, sur, face, shirt, crest, btn, h3, pos, rep, money, scene, meF, goalR, dt, pl } = C, C3 = typeof Career3D !== 'undefined' ? Career3D : null; let H = null, ans = null;
  const OLD = ['c3', 'c7', 'c9', 'c13', 'c16', 'c24', 'c40', 'c43', 'c47', 'c50'], yrs = (n) => pl(n, 'год', 'года', 'лет');
  const dots = (n) => `<div class="dth9">${[0, 1, 2, 3].map((i) => `<i class="${i < n ? 'ok' : i === n ? 'on' : ''}"></i>`).join('')}</div>`;
  const wrap = (n, bg, b, cls = '') => `<div class="hi9 ${cls}"><div class="bg9">${bg}</div>${dots(n)}<section>${b}</section></div>`;
  function hello(v) {
    const s = S(), n = +v || 0, me = s.co && s.co.me, nm = (me && me.t) || 'Тренер'; if (!n) ans = n === 0 && !C.sheet().r9 ? null : ans;
    if (n === 0) return wrap(0, '<div class="tw9"></div>', `<div class="wc9">${meF(me, 132)}${crest(s.club, 84)}</div><h2>${esc(nm)}, это теперь твой клуб</h2><p>${esc(s.club)}, ${C.lgN(s.club)}</p><div class="rp9">${rep(s.club, 22)}</div>${btn('sheet:hello:1', 'Войти в клуб', 'go')}`, 'fly');
    if (n === 1) { E.aims3(s); const N = E.table(s).length, G = s.obj || []; return wrap(1, scene('office', s.club), `<div class="bs9">${face({ fc: OLD[(E.hash(s.club) >>> 3) % OLD.length] }, 112, '')}<div><small>Президент клуба</small><b>${esc(F.boss(s))}</b></div></div><div class="gm9"><b>${s.goal === 1 ? 'Чемпионство' : `${s.goal}-е место`}</b><small>${s.goal === 1 ? 'главная цель сезона' : `или выше, всего в лиге ${N}`}</small></div>${G.length ? `${h3('За это правление доплатит')}<section class="ck-gl">${G.map(goalR).join('')}</section>` : ''}<p class="bd9"><span>На трансферы сейчас</span><b>${money(s.bud)}</b></p>${btn('sheet:hello:2', 'Договорились', 'go')}`); }
    if (n === 2) return wrap(2, scene('locker', s.club), `<h2>Твоя команда</h2><p>${s.sq.length} ${pl(s.sq.length, 'игрок', 'игрока', 'игроков')}, сила ${E.power(s).all}. По силе ${E.rank(s.club, s)}-е место в лиге</p><div class="tmf9">${F.faces(s).map(([t, p]) => `<article>${face(p, 104, shirt(p, 92, s.club))}<small>${t}</small><b>${esc(sur(p.t))}</b><span>${pos(p)}<em>${p.r}</em></span><i>${E.ageOf(s, p)} ${yrs(E.ageOf(s, p))}${p.pt > p.r + 2 ? `, потенциал ${p.pt}` : ''}</i></article>`).join('')}</div>${btn('sheet:hello:3', 'Поговорить с командой', 'go')}`);
    const cap = (F.faces(s)[0] || [])[1], m = E.next(s);
    return wrap(3, scene('locker', s.club), `<div class="bs9">${cap ? face(cap, 112, shirt(cap, 100, s.club)) : ''}<div><small>${cap ? `${esc(sur(cap.t))}, капитан` : ''}</small><b>${esc(ans || 'Тренер, парни собрались. Скажешь пару слов?')}</b></div></div>${ans ? `${m && m.id ? `<div class="fm9">${crest(m.id, 54)}<span><small>Первый матч, ${dt(E.day(s) + E.daysLeft(s) * 864e5)}</small><b>${esc(m.id)}</b><small>${m.home ? 'дома' : 'в гостях'}</small></span></div>` : ''}${btn('close', 'За работу', 'go')}` : `<div class="an9">${Object.entries(F.SAY).map(([k, [t, d]], i) => `<button data-a="hi9:${k}" style="--i:${i}"><span>${t}<small>${d}</small></span><s></s></button>`).join('')}</div>`}`);
  }
  function act(a, vv) { if (a !== 'hi9') return false; const r = F.say(S(), vv[0]); if (r) { ans = r; Sound.play('good'); if (typeof CSnd !== 'undefined') CSnd.fx('camera'); C.haptic('ok'); } return true; }
  // живой городок клуба за первым экраном; без 3D остаётся картинка базы
  function mount(n) {
    const slot = n && n.querySelector('.tw9'), s = S(); if (!slot) { if (H) { const h = H; H = null; if (C3 && h.api && C3.cur === h.api) C3.stop(); } return; }
    if (H && H.key === s.club && !(H.api && H.api.dead)) { slot.replaceWith(H.host); return; } const me = H = { host: slot, key: s.club, api: null }; if (!C3 || !C3.ok()) { slot.innerHTML = scene('campus', s.club); return; }
    C3.town(slot, { up: { ...s.up }, cols: C.hex(s.club), fly: 1, sel: '' }).then((api) => { if (H !== me) return; me.api = api; if (api) slot.classList.add('on'); }).catch(() => { if (H === me) slot.innerHTML = scene('campus', s.club); });
  }
  return { SH: { hello }, act, mount };
};
