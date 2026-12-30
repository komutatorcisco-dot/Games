// Раздевалка перед матчем: одна фраза команде и одно слово игроку. Правила сверху (проверяются в node), экран ниже.
// Удачная фраза чуть помогает первые двадцать минут, неудачная чуть мешает. Денег и наград здесь нет.
'use strict';
const CareerDress = ((E) => {
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), LOST = (c) => c.f[0] === 'l', WON2 = (c) => c.f[0] === 'w' && c.f[1] === 'w';
  // фраза: [текст, оценка (1 — в точку, 0 — нормально, -1 — мимо), когда её вообще можно сказать]. d — соперник сильнее на столько
  const SAY = {
    paper: ['На бумаге они сильнее. Порвём бумагу', (c) => (c.d > 2 ? 1 : 0), (c) => c.d > 0], fear: ['Они нас уже боятся. Не разочаруйте их', (c) => (c.d < -3 ? 1 : c.d > 1 ? -1 : 0)], own: ['Играем в свою игру, без паники', (c) => (Math.abs(c.d) <= 3 ? 1 : 0)], pulse: ['Доктор, пульс у всех есть? Тогда пошли', () => 0],
    home: ['Это наш дом. Чай гостям не предлагаем', (c) => (c.d < 4 ? 1 : 0), (c) => c.home], away: ['Пусть их трибуны уйдут пораньше', (c) => (c.d <= 2 ? 1 : 0), (c) => !c.home && !c.neu], fast: ['Первые минуты бегаем за двоих', (c) => (c.fit > 84 ? 1 : c.fit < 70 ? -1 : 0)],
    tea: ['Быстро выигрываем, пока чай не остыл', (c) => (c.d < -2 ? 1 : c.d > 3 ? -1 : 0)], team: ['Посмотрите на соседа. С ним не страшно', (c) => (c.d > 1 || LOST(c) ? 1 : 0)], mum: ['Дома вас смотрят мамы. Без грубостей', () => 0], stairs: ['Кто не добежит, тот завтра моет лестницу', (c) => (c.fit > 84 ? 0 : -1)],
    kidz: ['На трибуне дети. Не дайте им заскучать', (c) => (c.d <= 1 ? 1 : 0), (c) => c.home], bus: ['Не зря же мы сюда ехали', (c) => (c.d <= 3 ? 1 : 0), (c) => !c.home && !c.neu], easy: ['Соперник слабый, можно не потеть', () => -1, (c) => c.d < 0], mirror: ['Самый трудный соперник сегодня в зеркале', (c) => (c.d < -3 ? 1 : 0)],
    stone: ['Сначала не пропустить, потом посмотрим', (c) => (c.d > 4 ? 1 : c.d < -4 ? -1 : 0)], smile: ['Улыбнитесь. Это всё-таки игра', (c) => (LOST(c) || c.fin ? 1 : 0)], bank: ['Подумайте о премиальных', () => -1, (c) => !c.my], quiet: ['Скажу одно слово: вместе', () => 0], again: ['Прошлый раз было красиво. Давайте ещё', () => 1, WON2],
    walk: ['Этих мы и пешком обыграем', (c) => (c.d < -12 ? 0 : -1)], yell: ['Проиграете, домой пойдёте пешком', (c) => (LOST(c) && c.d < 0 ? 0 : -1)], me: ['Меня могут уволить, так что постарайтесь', (c) => (c.d > 6 ? 0 : -1), (c) => !c.my],
    forget: ['Прошлый матч забыли. Я уже забыл', () => 1, LOST], run: ['Серию не обрываем, она мне нравится', () => 1, WON2], derby: ['Дерби не играют, дерби выигрывают', () => 1, (c) => c.db], gold: ['Серебро нам не к лицу', () => 1, (c) => c.fin],
  };
  const BACK = { 1: ['Вот это заход! Пошли, пока не остыли', 'Тренер, можно я первый выбегу?', 'Слышали? Всё, хватит шнуроваться'], 0: ['Понял, тренер. Работаем', 'Нормально. Бывало и хуже', 'Записал. Напомните в перерыве'], '-1': ['Э-э, тренер. А можно без этого?', 'Может, просто выйдем и сыграем?', 'Парни, он пошутил. Он же пошутил?'] };
  const ctx = (s, m, o) => ({ d: o.r - E.power(s).all, fit: E.power(s).fit, home: m.home === true || m.home === 1, neu: !!m.final || m.home === 2, fin: !!m.final && (m.k !== 'nt' || (m.gr === undefined && m.e === 2)), db: !!o.db, my: !!(s.my || s.nat), f: s.form.slice().reverse() });
  const key = (s, m) => `${s.season}.${s.step}.${m.k}.${m.id}`, cur = (s, m) => (s.dr9 && s.dr9.at === key(s, m) ? s.dr9 : null), open = (s, m) => cur(s, m) || (s.dr9 = { at: key(s, m) });
  const grade = (s, m, o, k) => SAY[k][1](ctx(s, m, o));
  // три фразы: удачная, обычная и мимо. На один матч всегда одни и те же
  function lines(s, m, o) {
    const c = ctx(s, m, o), r = (k) => E.hash(`${s.seed}.${key(s, m)}.${k}`) >>> 0, A = Object.keys(SAY).filter((k) => !SAY[k][2] || SAY[k][2](c)).sort((a, b) => r(a) - r(b)), out = []; for (const g of [1, 0, -1]) { const k = A.find((x) => SAY[x][1](c) === g && !out.includes(x)); if (k) out.push(k); } for (const k of A) if (out.length < 3 && !out.includes(k)) out.push(k); return out.sort((a, b) => r(a + '2') - r(b + '2')).map((k) => [k, SAY[k][0]]);
  }
  const mood = (p, v) => { p.h = cl(p.h + v, 0, 100); };
  function say(s, m, o, k) { const x = open(s, m); if (x.k || !lines(s, m, o).some((q) => q[0] === k)) return null; const g = grade(s, m, o, k); x.k = k; x.g = g; s.xi.forEach((i) => { const p = E.by(s, i); if (p) mood(p, g); }); return { g, t: reply(s, m) }; }
  const reply = (s, m) => { const x = cur(s, m); if (!x || !x.k) return ''; const L = BACK[x.g]; return L[(E.hash(x.at + x.k) >>> 3) % L.length]; };
  // слово игроку: грустному поддержка, расслабленному встряска
  const need = (p) => (p.h < 55 ? 'up' : p.h > 78 ? 'wake' : ''), state = (p) => (p.h < 35 ? 'совсем поник' : p.h < 55 ? 'не уверен в себе' : p.h > 78 ? 'расслабился' : 'в порядке');
  const ANS = { up1: 'Спасибо, тренер. Сделаю', up0: 'Да я и так готов', 'up-1': 'Да всё легко, тренер. Можно я прилягу?', wake1: 'Понял. Сейчас покажу', wake0: 'Ладно, ладно. Проснулся', 'wake-1': 'И так тяжело, а вы ещё сверху' };
  function word(s, m, id, w) { const x = open(s, m), p = E.by(s, id); if (x.w || !p || !['up', 'wake'].includes(w) || !s.xi.includes(p.i)) return null; const n = need(p), g = n ? (n === w ? 1 : -1) : 0; mood(p, g > 0 ? 5 : g < 0 ? -4 : 1); x.w = [p.i, g, w]; return { g, t: ANS[w + g] }; }
  const heard = (s, m) => { const x = cur(s, m); return x && x.w ? { i: x.w[0], g: x.w[1], t: ANS[x.w[2] + x.w[1]] } : null; };
  // перед свистком: слова действуют первые двадцать минут, вдвое слабее разговора в перерыве
  function apply(s, m, L) { const x = cur(s, m); if (!x || !x.k || L.min) return false; L.bk = [-0.03, 0.02, 0.06][x.g + 1]; L.bo = 20; return true; }
  return { SAY, BACK, lines, say, reply, need, state, word, heard, apply, cur, ctx };
})(typeof CareerEng !== 'undefined' ? CareerEng : require('./careereng.js'));
if (typeof module !== 'undefined') module.exports = CareerDress;

const CareerDressUI = (C) => {
  const E = CareerEng, F = CareerDress, { S, esc, sur, fitN, face, shirt, crest, btn, pos, tkI, scene, I, tier, kit } = C, C3 = typeof Career3D !== 'undefined' ? Career3D : null; let H = null, sel = '';
  const EFF = { 1: 'Первые 20 минут играем смелее', 0: 'Команда собралась', '-1': 'Начало матча будет скованным' }, now = () => { const s = S(), m = E.next(s); return m ? { s, m, o: E.opp(s, m) } : null; }, men = (s) => s.xi.map((i) => E.by(s, i)).filter(Boolean);
  const bub = (p, s, small, t) => `<div class="bs9">${face(p, 96, shirt(p, 84, s.club))}<div><small>${small}</small><b>${esc(t)}</b></div></div>`;
  function panel({ s, m, o }) {
    const x = F.cur(s, m), go = (t, dim) => btn('dr9go', t, dim ? 'dim' : 'go');
    if (sel === 'board') return `<header><h2>Тактика</h2><button class="bk9" data-a="dr9:x">Готово</button></header><div class="tk9">${Object.entries(E.TK).map(([k, [t]]) => `<button class="${E.tkOf(s) === k ? 'on' : ''}" data-a="dr9:tk:${k}" aria-pressed="${E.tkOf(s) === k}">${tkI(k)}<b>${t}</b></button>`).join('')}</div>`;
    const p = sel && men(s)[+sel.slice(1)]; if (p) { const h = F.heard(s, m), mine = h && h.i === p.i; return `<header class="drp">${face(p, 66, shirt(p, 58, s.club))}<span><b>${esc(sur(p.t))}</b><small>${pos(p)} <em class="${tier(p.r)}">${p.r}</em> силы ${Math.round(p.f)}%</small><small class="drs ${F.need(p)}">${F.state(p)}</small></span><button class="bk9" data-a="dr9:x">Готово</button></header>${mine ? `<p class="qt9 g${h.g}">«${esc(h.t)}»</p>` : h ? '<p class="qt9">Одному игроку ты уже сказал. Второй раз не подействует</p>' : `<div class="tw9b">${btn(`dr9:w:${p.i}:up`, 'Поддержать', 'dim')}${btn(`dr9:w:${p.i}:wake`, 'Встряхнуть', 'dim')}</div>`}`; }
    if (x && x.k) { const c = E.by(s, s.cap) && s.xi.includes(s.cap) ? E.by(s, s.cap) : men(s).slice().sort((a, b) => b.r - a.r)[0]; return `${bub(c, s, esc(sur(c.t)), F.reply(s, m))}<p class="ef9 g${x.g}">${EFF[x.g]}</p>${go('На поле')}`; }
    return `<h2>Что скажешь команде?</h2><div class="an9">${F.lines(s, m, o).map(([k, t]) => `<button data-a="dr9:say:${k}"><span>${t}</span><s></s></button>`).join('')}</div>${go('Молча на поле', 1)}`;
  }
  function dress() { const q = now(); if (!q) return ''; const { s, m, o } = q; return `<div class="dr9 ${sel ? 'zm' : ''}"><div class="lr9">${scene('locker', s.club)}</div><div class="vs9">${crest(s.club, 38)}<i>:</i>${crest(o.t, 38)}</div><section class="${sel ? 'sel' : ''}">${panel(q)}</section></div>`; }
  function look() { if (H && H.api && !H.api.dead) H.api.look(sel); }
  function act(a, vv) {
    if (a !== 'dr9') return false; const q = now(), [w, x, y] = vv; if (!q) return true; const { s, m, o } = q;
    if (w === 'p') { sel = sel === x ? '' : x; look(); } else if (w === 'x') { sel = ''; look(); }
    else if (w === 'say') { const r = F.say(s, m, o, x); if (r) { sel = ''; look(); Sound.play(r.g < 0 ? 'tap' : 'goal'); C.haptic(r.g < 0 ? 'bad' : 'ok'); } }
    else if (w === 'w') { const r = F.word(s, m, +x, y); if (r) { Sound.play(r.g > 0 ? 'good' : 'tap'); C.haptic(r.g < 0 ? 'bad' : 'ok'); } }
    else if (w === 'tk') { if (E.setTk(s, x)) { C.haptic('ok'); if (H && H.api && !H.api.dead) H.api.plan(s.fm, E.TK[x][3]); } }
    return true;
  }
  // узел с холстом переживает перерисовку; без 3D остаётся картинка раздевалки и те же разговоры
  function mount(n) {
    const slot = n && n.querySelector('.lr9'); if (!slot) { H = null; return; } const { s } = now(), key = `${s.club}.${s.xi.join()}.${s.step}`; if (H && H.key === key && !(H.api && H.api.dead)) { slot.replaceWith(H.host); const on = n.querySelector('.tk9 .on'); if (on) on.parentNode.scrollLeft = on.offsetLeft - 130; return tone(s); }
    const L = men(s), me = H = { key, host: slot, api: null }; if (!C3 || !C3.ok() || typeof CareerLocker3D === 'undefined') { slot.classList.add('off'); return; }
    slot.insertAdjacentHTML('beforeend', `<div class="tg">${L.map((p, i) => `<button data-a="dr9:p:p${i}" data-k="p${i}">${face(p, 52, shirt(p, 44, s.club))}<b>${esc(fitN(sur(p.t)))}</b></button>`).join('')}<button class="ic" data-a="dr9:p:board" data-k="board">${I('squad')}<b>Тактика</b></button><button class="ic" data-a="dr9go" data-k="door"><b>На поле</b></button></div>`); const T = {}; slot.querySelectorAll('.tg button').forEach((b) => { T[b.dataset.k] = b; }); tone(s);
    const k = kit(s.club), g = kit(s.club, 1); CareerLocker3D.open(slot, { cols: [k.k1, k.k2], ink: k.ink, gk: [g.k1, g.ink], men: L.map((p) => ({ n: fitN(sur(p.t)), no: p.n || '' })), fm: s.fm, way: E.TK[E.tkOf(s)][3], crest: C.crUrl(s.club), tap: (q) => { Sound.play('tap'); T[q].click(); }, free: () => { const b = slot.closest('.dr9').querySelector('.bk9'); if (b) b.click(); }, tags: (A) => A.forEach(([q, x, y, on]) => { const e = T[q].style; e.visibility = on ? '' : 'hidden'; if (on) e.transform = `translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-100%)`; }) }).then((api) => { if (H !== me) return; me.api = api; if (api) { slot.classList.add('on'); if (sel) api.look(sel); } else slot.classList.add('off'); }).catch(() => { if (H === me) slot.classList.add('off'); });
  }
  function tone(s) { men(s).forEach((p, i) => { const b = H.host.querySelector(`[data-k="p${i}"]`); if (b) b.className = F.need(p); }); }
  return { SH: { dress }, act, mount, start: () => { sel = ''; H = null; } };
};
