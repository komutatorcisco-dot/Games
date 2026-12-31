// Жизнь клуба в карьере: штаб, план на матч, сборы, типы роста, перехваты, наставники, обещания, пресса, личный соперник, стиль тренера,
// отношения со спонсорами. Только правила, без экрана (tests/career-life.test.js). Всё лежит в s.lf и подключается к движку через E.life.
'use strict';
const CareerLife = ((E, D) => {
  const R = Math.random, cl = (v, a, b) => Math.max(a, Math.min(b, v)), any = (L, r = R) => L[Math.floor(r() * L.length)];
  let X = null; // внутренности движка: say, note, nice, inc, wid …
  const lf = (s) => (s.lf = s.lf || { st: {}, n: 0 }), by = (s, i) => s.sq.find((p) => p.i === i), avg = (L) => L.reduce((a, b) => a + b, 0) / Math.max(1, L.length), sn = (p) => X.sn(p.t);
  const hp = (p, v) => { if (p) p.h = cl(p.h + v, 0, 100); }, mo = (s, v) => { s.mor = cl(s.mor + v, 10, 100); }, tru = (s, v) => { s.tru = cl(s.tru + v, 1, 100); };

  // ---------- штаб: шесть должностей, у каждого звёзды, зарплата и характер ----------
  const ROLE = {
    an: ['Аналитик', 'Разбирает соперника', (n) => `видит ${Math.min(3, Math.ceil(n * 0.7))} из 3 слабых мест`],
    ps: ['Психолог', 'Держит настроение', (n) => `настрой после поражений +${dec(n * 0.6)}`],
    fz: ['Физиотерапевт', 'Свежесть и травмы', (n) => `восстановление +${Math.round(n * 1.2 / 0.44)}%`],
    gr: ['Тренер по развитию', 'Растит игроков', (n) => `рост +${Math.round(n * 3)}%`],
    md: ['Медиаменеджер', 'Спонсоры и пресса', (n) => `спонсоры платят +${Math.round(n * 2)}%`],
    sd: ['Спортивный директор', 'Помогает на рынке', (n) => `уговорить игрока +${Math.round(n * 1.5)}%`],
  }, dec = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
  const QUIRK = { work: ['Трудоголик', 'работает на ползвезды лучше'], cheap: ['Скромный', 'просит на четверть меньше'], calm: ['Спокойный', 'настрой команды +1 после каждого матча'], name: ['Известный', 'спонсоры любят его'] };
  const SFC = Array.from({ length: 54 }, (_, i) => 'c' + i);
  const SPAY = [0, 0.0025, 0.004, 0.0065, 0.01, 0.015]; // доля дохода клуба за сезон
  const stf = (s, k) => (s.lf && s.lf.st[k]) || null, bon = (s, k) => { const x = s && !s.nat && stf(s, k); return x ? x.n + (x.q === 'work' ? 0.5 : 0) : 0; };
  const stTop = (s) => E.spLv(s); // к большому клубу идут лучшие
  const stPay = (s, n, q) => Math.max(1, X.nice(X.inc(s) * SPAY[n] * (q === 'cheap' ? 0.75 : 1)));
  const stBill = (s) => (s.nat || !s.lf ? 0 : Object.values(s.lf.st).reduce((a, x) => a + x.$, 0));
  function stCand(s, k) {
    const top = stTop(s), h = (x) => E.hash(`${s.seed}.${s.season}.${s.club}.${k}.${x}`) / 4294967296, used = Object.values(lf(s).st).map((x) => x.f).concat((s.co && s.co.me && s.co.me.f) || []), busy = ['Дубина', ...Object.entries(lf(s).st).filter(([q]) => q !== k).map(([, x]) => x.t.split(' ').slice(1).join(' '))], N = D.NAMES[X.lgOf(s)] || D.YOUTH;
    return [0, 1, 2].map((i) => { const n = cl([top - 1, top, top + (h('n' + i) < 0.35 ? 1 : 0)][i], 1, 5), q = h('q' + i) < 0.75 ? Object.keys(QUIRK)[Math.floor(h('w' + i) * 4)] : ''; let f = Math.floor(h('f') * SFC.length) + i * 5; while (used.includes(SFC[f % SFC.length])) f++; let z = Math.floor(h('b' + i) * N[1].length); while (busy.includes(N[1][z % N[1].length]) && z < 999) z++; const sn9 = N[1][z % N[1].length]; busy.push(sn9); const t = `${N[0][Math.floor(h('a' + i) * N[0].length)]} ${sn9}`, $ = Math.round(stPay(s, n, q) * (i === 2 && n > top ? 1.3 : 1)); return { t, f: SFC[f % SFC.length], n, q, $, fee: Math.max(1, X.nice($ * 0.5)), y: s.season }; });
  }
  function stHire(s, k, i) { const x = stCand(s, k)[i], o = stf(s, k); if (s.nat || !ROLE[k] || !x || (o && o.t === x.t) || s.bud < x.fee) return null; s.bud -= x.fee; lf(s).st[k] = { t: x.t, f: x.f, n: x.n, q: x.q, $: x.$, y: s.season }; X.say(s, 'board', `${ROLE[k][0]} ${x.t} теперь в штабе.`); return x; }
  function stFire(s, k) { if (!stf(s, k)) return false; delete s.lf.st[k]; return true; }

  // ---------- план на матч: где соперник слабее нас ----------
  const PLAN = { side: ['Через фланги', 'Наши края против их крайних защитников'], mid: ['Через центр', 'Наша полузащита против их'], far: ['Дальние удары', 'Наш удар против их вратаря'] };
  function planV(s, o) {
    const his = E.foeXI(s, o.id, o.r), hc = E.FM9[E.fmOf(s, o.id)].split(' '), my = s.xi.map((i) => by(s, i)), mc = E.codes(s), av = (L, d) => (L.length ? avg(L) : d), h9 = (f) => his.filter((x, i) => f(x[2], hc[i])).map((x) => x[5]), m9 = (f) => my.filter((p, i) => p && f(p.p, mc[i])).map((p) => E.eff(p));
    const wing = (c) => /^[ЛП]/.test(c), V = { side: [av(m9((l, c) => l !== 'GK' && wing(c)), o.r), av(h9((l, c) => l === 'DF' && wing(c)), o.r)], mid: [av(m9((l) => l === 'MF'), o.r), av(h9((l) => l === 'MF'), o.r)], far: [av(m9((l) => l === 'FW' || l === 'MF').sort((a, b) => b - a).slice(0, 4), o.r), av(h9((l) => l === 'GK'), o.r) + 1] };
    const d = Object.keys(PLAN).map((k) => [k, V[k][0] - V[k][1]]).sort((a, b) => b[1] - a[1]), rank = Object.fromEntries(d.map(([k], i) => [k, i])), see = lf(s).an1 === s.season * 100 + s.step ? 3 : Math.min(3, Math.ceil(bon(s, 'an') * 0.7)), ord = Object.keys(PLAN).sort((a, b) => E.hash(a + s.seed + s.step + o.id) - E.hash(b + s.seed + s.step + o.id));
    return Object.keys(PLAN).map((k) => ({ k, me: Math.round(V[k][0]), he: Math.round(V[k][1]), rank: rank[k], see: ord.indexOf(k) < see, tip: see > 2 && !rank[k] }));
  }
  const PK = [1.08, 1.01, 0.96];
  // насколько направление атаки подходит к этому сопернику: 0 лучшее, 2 худшее. Считаем один раз за матч
  const planR = (s, o) => { const k = E.way(s); if (!k) return -1; o.pr = o.pr || Object.fromEntries(planV(s, o).map((x) => [x.k, x.rank])); return o.pr[k]; };

  // ---------- сборы: дважды за сезон, перед стартом и зимой ----------
  const CAMP = { sea: ['Море', 'Все отдохнут', 'свежесть 100%, настрой +8', 0.012], hill: ['Горы', 'Работа на силу', 'восстановление выше 8 матчей', 0.009], ball: ['Своя база', 'Сыгранность', 'атака +3% на 8 матчей', 0.005] };
  const cmKey = (s) => (s.nat || !s.d ? '' : !s.step ? `${s.season}a` : s.step >= E.mid(s) && s.step < E.mid(s) + 2 && E.daysLeft(s) > 3 ? `${s.season}b` : ''), cmOn = (s) => { const k = cmKey(s); return !!k && lf(s).cmu !== k; }, cmCost = (s, k) => Math.max(1, X.nice(X.inc(s) * CAMP[k][3]));
  function camp(s, k) { const $ = CAMP[k] && cmCost(s, k); if (!$ || !cmOn(s) || s.bud < $) return false; s.bud -= $; const L = lf(s); L.cmu = cmKey(s); if (k === 'sea') { s.sq.forEach((p) => { p.f = 100; }); mo(s, 8); } else L.ct = { k, n: 8 }; X.say(s, 'team', `Команда уехала на сборы: ${CAMP[k][0].toLowerCase()}.`); return true; }

  // ---------- типы роста: видно только у своих ----------
  const TYPE = { early: ['Ранний талант', 'быстро растёт до 21'], late: ['Поздно раскроется', 'главный рост после 23'], long: ['Долгожитель', 'держит форму после 30'], norm: ['', ''] };
  const typeOf = (p) => { const h = E.hash('рост' + (p.k || p.t)) % 100; return h < 20 ? 'early' : h < 40 ? 'late' : h < 53 ? 'long' : 'norm'; };
  const pace = (p, a) => { const t = typeOf(p); return t === 'early' ? (a <= 21 ? 1.22 : a >= 24 ? 0.7 : 1) : t === 'late' ? (a <= 21 ? 0.8 : a >= 23 && a <= 29 ? 1.6 : 1) : 1; };

  // ---------- наставники: ветеран ведёт молодого пятнадцать матчей ----------
  const MNN = 15, mnOld = (s) => s.sq.filter((p) => E.ageOf(s, p) >= 29 && !p.lo && !p.ln && !(lf(s).mn || []).some((m) => m[0] === p.i)).sort((a, b) => b.r - a.r), mnYng = (s) => s.sq.filter((p) => E.ageOf(s, p) <= 21 && !p.lo && !p.ln && !(lf(s).mn || []).some((m) => m[1] === p.i)).sort((a, b) => b.pt - a.pt);
  function mentor(s, o, y) { const L = lf(s), a = by(s, o), b = by(s, y); L.mn = L.mn || []; if (!a || !b || L.mn.length > 1 || !mnOld(s).includes(a) || !mnYng(s).includes(b)) return false; L.mn.push([o, y, 0]); hp(a, 4); hp(b, 6); return true; }
  const unMen = (s, y) => { const L = lf(s); L.mn = (L.mn || []).filter((m) => m[1] !== y); };
  const menOf = (s, i) => (s.lf && (s.lf.mn || []).find((m) => m[0] === i || m[1] === i)) || null, menK = (s, p) => { const m = s.lf && (s.lf.mn || []).find((x) => x[1] === p.i), a = m && by(s, m[0]); return a && !a.lo ? (a.p === p.p ? 1.3 : 1.18) : 1; };

  // ---------- стиль тренера: на 3-м уровне один, на 8-м второй ----------
  const STYLE = { kid: ['Учитель', 'Игроки до 21 растут на 15% быстрее'], wall: ['Железная оборона', 'Пропускаем на 5% меньше'], fire: ['Реванш', 'После поражения атака на 8% сильнее'], face: ['Лицо обложек', 'Спонсоры платят на 6% больше'], word: ['Человек слова', 'Уговорить игрока легче на 6%'] };
  const styN = (s) => (s.co.l >= 8 ? 2 : s.co.l >= 3 ? 1 : 0), has = (s, k) => !!(s.lf && (s.lf.sty || []).includes(k)), styFree = (s) => (s.nat ? 0 : Math.max(0, styN(s) - ((s.lf && s.lf.sty) || []).length));
  function style(s, k) { if (!STYLE[k] || !styFree(s) || has(s, k)) return false; const L = lf(s); L.sty = [...(L.sty || []), k]; return true; }

  // ---------- спонсоры: отношения, посол бренда, продление ----------
  // rl 0–100: растёт от заданий, побед и голов посла. От неё зависит, сколько платят; дошло до нуля — разрывают договор
  const rel = (s, k) => { const x = (s.spo || {})[k]; return x ? (x.rl === undefined ? 50 : x.rl) : 0; }, relAdd = (s, k, v) => { const x = (s.spo || {})[k]; if (x) x.rl = cl(rel(s, k) + v, 0, 100); }, relAll = (s, v) => Object.keys(s.spo || {}).forEach((k) => relAdd(s, k, v));
  const relK = (s, k) => 1 + (rel(s, k) - 50) / 250 + bon(s, 'md') * 0.02 + (has(s, 'face') ? 0.06 : 0);
  function amb(s, k, i) { const x = (s.spo || {})[k], p = by(s, i); if (!x || !p || p.ln || p.lo || x.am === i || Object.values(s.spo).some((y) => y.am === i)) return false; x.am = i; hp(p, 6); relAdd(s, k, 4); return true; }
  const rnOf = (s, k) => ((s.lf && s.lf.rn) || []).find((x) => x.k === k) || null;
  function renew(s, k) { const x = rnOf(s, k); if (!x || (s.spo || {})[k]) return false; s.spo = s.spo || {}; s.spo[k] = { b: x.b, c: x.c, $: x.$, y: s.season + 1, m: x.now, rl: x.rl }; E.fin(s, 'sp', x.now); s.lf.rn = s.lf.rn.filter((q) => q !== x); E.tzFill(s); return true; }

  // ---------- личный соперник: тренер из нашей лиги ----------
  function rival(s) {
    const L = lf(s), cs = E.clubs(s).filter((c) => c !== s.club); if (L.rv && L.rv.my === s.club && cs.includes(L.rv.c)) { L.rv.t = E.coachOf(s, L.rv.c); return L.rv; }
    const me = E.strength(s, s.club), c = cs.slice().sort((a, b) => Math.abs(E.strength(s, a) - me) - (E.derby(s.club, a) ? 6 : 0) - Math.abs(E.strength(s, b) - me) + (E.derby(s.club, b) ? 6 : 0) || (a < b ? -1 : 1))[0]; L.rv = c ? { my: s.club, c, t: E.coachOf(s, c), w: [0, 0, 0], h: 1 } : null; return L.rv;
  }

  // ---------- обещания: сдержал — верят, нарушил — обижается вся раздевалка ----------
  const LN = { GK: 'вратаря', DF: 'защитника', MF: 'полузащитника', FW: 'нападающего' };
  const prText = (x) => (x.k === 'buy' ? `Купить ${LN[x.l]}` : x.k === 'xi' ? 'Дать место в основе' : `Финишировать не ниже ${x.n}-го места`);
  function prEnd(s, x, ok) { const p = by(s, x.i), L = lf(s); L.pm = (L.pm || []).filter((q) => q !== x); const trait=p ? E.hash('voice11'+(p.k||p.t))%3 : -1;
    hp(p, ok ? (trait===1?23:18) : (trait===0?-28:trait===1?-15:-22));
    mo(s, ok ? 5 : trait===2?-9:-7);
    if(p && !ok) {
      L.fallout11={id:p.i,n:3,trait};
      X.say(s,'team',sn(p)+[' требует личной встречи. «Как мне верить тренеру?»',' просит шанс в ближайших трёх матчах.',' поднял вопрос о доверии к тренеру на собрании команды.'][trait],p.i);
    } s.cnt[ok ? 'pmo' : 'pmn'] = (s.cnt[ok ? 'pmo' : 'pmn'] || 0) + 1; X.say(s, 'mood', ok ? `Обещание выполнено: ${prText(x).toLowerCase()}. ${p ? sn(p) : 'Команда'} тебе верит.` : `Обещание нарушено: ${prText(x).toLowerCase()}. Раздевалка недовольна.`, p ? p.i : 0); return [ok ? 1 : 0, prText(x)]; }
  function prCheck(s, end) {
    const out = []; ((s.lf && s.lf.pm) || []).slice().forEach((x) => { const p = by(s, x.i);
      if (!p) { s.lf.pm = s.lf.pm.filter((q) => q !== x); return; } if (x.k === 'buy') { if (s.sq.concat((s.tg || []).map((t) => t.p).filter(Boolean)).some((q) => q.p === x.l && !x.o.includes(q.i))) out.push(prEnd(s, x, 1)); else if (!E.open(s) && s.step > x.s) out.push(prEnd(s, x, 0)); }
      else if (x.k === 'xi') { if (x.g >= 3) out.push(prEnd(s, x, 1)); else if (x.m <= 0) out.push(prEnd(s, x, 0)); } else if (end) out.push(prEnd(s, x, E.place(s) <= x.n ? 1 : 0)); }); return out;
  }

  // ---------- вопросы дня: q = { k вид, … }. Один на перерыв; не ответил до завтра — решилось само ----------
  // эффекты: m настрой, f свежесть, x молодым рост, b деньги (доля дохода за тур), t доверие, l спонсоры, h настроение того, о ком речь
  const CHAT = [
    ['an', 'Нашёл дыру у следующего соперника, но нужен ещё вечер работы. Оплатишь ребятам смену?', ['Давай', { b: -0.06, plan: 1 }, 'Готово. Подсказка лежит в выборе тактики.'], ['Обойдёмся', {}, 'Понял, играем по-своему.']],
    ['an', 'Собрал нарезку наших ошибок. Показать всей команде или только защите?', ['Всем', { m: -2, x: 1 }, 'Было неловко, но полезно.'], ['Только защите', { x: 0.4 }, 'Сели впятером, разобрали каждую.']],
    ['ps', '{n} плохо спит после критики в сети. Поговоришь с ним сам?', ['Поговорю', { h: 12 }, 'Он вышел улыбаясь. Спасибо.'], ['Займись ты', { h: 5 }, 'Хорошо, взял на себя.']],
    ['ps', 'Команда напряжена. Предлагаю вечер без телефонов: ужин и настолки.', ['Отличная идея', { m: 6, b: -0.03 }, 'Проиграли все, кроме повара.'], ['Лучше тренировка', { f: -2, x: 0.8 }, 'Поработали. Но смеха было бы больше.']],
    ['fz', '{n} жалуется на бедро. Дать ему пару дней покоя?', ['Пусть отдохнёт', { pf: 12, h: 3 }, 'Правильно. К матчу будет свежим.'], ['Пусть терпит', { h: -6 }, 'Как скажешь. Но я предупреждал.']],
    ['fz', 'Привезли ледяную ванну. Загнать туда всех?', ['Всех', { f: 5, m: -1 }, 'Крики слышала вся улица. Зато ноги как новые.'], ['По желанию', { f: 2 }, 'Желающих двое. Оба защитники.']],
    ['gr', '{y} просит остаться после тренировки. Задержусь с ним?', ['Задержись', { yx: 3 }, 'Сделали сто ударов. Парень горит.'], ['Пусть отдыхает', { yh: 4 }, 'Отправил домой, он рад.']],
    ['gr', 'Старшие смеются, что молодые слабые. Устроим матч поколений?', ['Устроим', { x: 1.2, f: -2 }, 'Молодые проиграли 4:5 и требуют реванш.'], ['Не время', {}, 'Ладно, перенесём.']],
    ['md', 'Рекламщики хотят снять троих наших. Это полдня, но платят хорошо.', ['Снимаем', { b: 0.14, f: -3, l: 5 }, 'Ролик вышел смешной. Спонсоры довольны.'], ['Не сейчас', { l: -3 }, 'Передам, что готовимся к матчу.']],
    ['md', 'Блогер просит день в раздевалке. Пустить?', ['Пустить', { l: 6, m: -2 }, 'Два миллиона просмотров. И один скандал с носками.'], ['Нет', { m: 1 }, 'Раздевалка вздохнула спокойно.']],
    ['md', 'Болельщики просят автограф-сессию после тренировки.', ['Конечно', { t: 2, l: 3, f: -1 }, 'Очередь стояла до трассы.'], ['В другой раз', { t: -1 }, 'Расстроились, но поняли.']],
    ['sd', 'Агент намекает, что {n} смотрит на сторону. Поднять ему настроение премией?', ['Дать премию', { b: -0.1, h: 14 }, 'Агент сразу стал вежливее.'], ['Пусть играет', { h: -4 }, 'Передал дословно. Почти.']],
    ['sd', 'Есть шанс дёшево свозить скаутов на турнир.', ['Поехали', { b: -0.08, eye: 1 }, 'Вернулись с блокнотом. Отчёты на рынке.'], ['Сэкономим', {}, 'Хорошо, смотрим по видео.']],
    // вторая добавка: только в конец, номера лежат в сохранениях
    ['an', 'Посчитал: после семидесятой минуты мы бегаем меньше всех в лиге. Показать команде цифры?', ['Показать', { m: -1, x: 1 }, 'Помолчали, потом сами попросили кросс.'], ['Скажу мягче сам', { m: 2 }, 'Цифры оставил у вас на столе.']],
    ['an', 'Их вратарь всегда прыгает вправо. Почти всегда. Сделать бьющим карточки?', ['Делай', { x: 0.6, b: -0.03 }, 'Раздал. Двое уже потеряли.'], ['Пусть бьют сердцем', { m: 2 }, 'Сердцем тоже можно. Записал.']],
    ['an', 'Нашёл старую запись: вы сами играете. Включить команде?', ['Включай', { m: 6 }, 'Смеялись до слёз. Но финт оценили.'], ['Удали немедленно', { m: 1 }, 'Удалил. Почти со всех компьютеров.']],
    ['ps', '{n} боится бить пенальти, хотя никому не говорит. Поработать с ним?', ['Поработай', { h: 7 }, 'Забил мне десять из десяти. Я не вратарь, но всё же.'], ['Поговорю сам', { h: 4 }, 'Он ждал именно этого.']],
    ['ps', 'Предлагаю игру: каждый скажет соседу одно хорошее слово.', ['Начнём с меня', { m: 7 }, 'Капитан получил одиннадцать хороших слов и покраснел.'], ['Они взрослые люди', { m: -1 }, 'Взрослым это нужнее. Но хорошо.']],
    ['ps', 'После последнего матча в раздевалке очень тихо. Зайдёте или оставить их одних?', ['Зайду', { m: 4, f: -1 }, 'Говорили не о футболе. Стало легче.'], ['Пусть побудут одни', { m: 2, f: 2 }, 'Разошлись по домам вместе. Уже хорошо.']],
    ['fz', '{n} ест конфеты после отбоя. Нашёл фантики.', ['Заменить на яблоки', { pf: 5, h: -2 }, 'Яблоки исчезают с той же скоростью.'], ['Одна конфета не беда', { h: 5 }, 'Их было девять. Но ладно.']],
    ['fz', 'Можно завтра вместо бега дать плавание. Ногам легче.', ['Плаваем', { f: 6 }, 'Вратари обогнали всех. Никто не понял как.'], ['Бегаем', { f: -3, x: 0.8 }, 'Пробежали. Пожаловались. Стали сильнее.']],
    ['fz', 'Новые матрасы для отеля на выезде. Возим с собой или спим на чужих?', ['Возим', { b: -0.05, f: 5 }, 'Автобус похож на мебельный магазин. Зато спали.'], ['На чужих', { f: -1 }, 'Кто-то провалился. Все целы.']],
    ['gr', '{y} левша, но скрывает. Попробовать на другом фланге?', ['Пробуй', { yx: 4 }, 'Другой человек! Где он прятал эту ногу?'], ['Не ломай, что работает', { yh: 1 }, 'Хорошо. Но я запомнил.']],
    ['gr', '{y} просит показать его родителям базу.', ['Конечно', { yh: 7 }, 'Папа сфотографировал даже душ.'], ['После матча', { yh: 1 }, 'Ждут. Мама уже испекла пирог.']],
    ['gr', 'Молодые хотят сами провести тренировку для старших.', ['Пусть проведут', { x: 1.2, m: 4, f: -3 }, 'Старшие просят пощады. Молодые записывают.'], ['Пока рано', { m: 1 }, 'Приняли. Но план у них уже есть.']],
    ['md', 'Дети прислали клубу тысячу рисунков. Сделать выставку на стадионе?', ['Сделать', { t: 1, l: 3, m: 3 }, 'Вас нарисовали с усами. Все.'], ['Отвезти команде', { m: 4 }, 'Каждый забрал домой по рисунку.']],
    ['md', 'Предлагают снять день вашими глазами. Камера на лбу.', ['Надеваю', { l: 7, m: 1 }, 'Самое популярное место: как вы ищете очки.'], ['Лоб нужен для мыслей', { m: 2 }, 'Эту фразу и опубликуем.']],
    ['md', 'Болельщики спорят о новом гимне. Нужен ваш голос.', ['Старый лучше', { t: 1, m: 2 }, 'Деды прослезились.'], ['Берём новый', { l: 4, t: 1 }, 'Припев уже поёт вся маршрутка.']],
    ['sd', 'Знакомый агент обещает «нового гения». Говорит так каждый год.', ['Посмотреть', { b: -0.05, eye: 1 }, 'Гения не нашли, но двоих записали.'], ['Поздравь его с праздником', {}, 'Он прислал открытку и ещё трёх гениев.']],
    ['sd', '{n} спрашивает у меня, ценят ли его здесь. Что ответить?', ['Скажи: очень', { h: 9 }, 'Заулыбался и ушёл насвистывая.'], ['Пусть спросит меня', { h: 3 }, 'Набирается смелости.']],
  ];
  const PRESS = {
    derby: ['Завтра дерби. Кто сильнее?', ['Скажет поле', 'calm'], ['Мы готовы лучше', 'bold'], ['Они уже боятся', 'fire']],
    big: ['Главный матч месяца. Не давит?', ['Обычная игра', 'calm'], ['Давление нам к лицу', 'bold'], ['Кубок уже подписан', 'fire']],
    bad: ['Что случилось с командой?', ['Виноват я', 'calm'], ['Скоро всё вернём', 'bold'], ['Спросите у судей', 'fire']],
    rival: ['{r} сказал, что вас легко разгадать. Ответите?', ['Уважаю его работу', 'calm'], ['Пусть попробует', 'bold'], ['Он нас просто копирует', 'fire']],
  }, PRE = { // другие вопросы на тот же повод; порядок ответов тот же: спокойно, уверенно, дерзко
    derby: [['Билеты на дерби раскупили за час. Что покажете людям?', 'Свою игру', 'Характер и победу', 'Кто хозяин в городе'], ['В дерби форма не важна. Согласны?', 'Важна голова', 'У нас важно всё', 'Важно, что это мы'], ['Их капитан обещал забить. Слышали?', 'Пусть попробует', 'Мы забьём раньше', 'Ворота он хоть найдёт?'], ['Болельщики просят только одного. Обещаете?', 'Обещаю борьбу', 'Обещаю победу', 'Обещаю праздник до утра']],
    big: [['Такие матчи помнят годами. Как спите?', 'Как обычно', 'Крепко, мы готовы', 'Пусть они не спят'], ['Соперник тоже мечтает об этой победе. Что решит?', 'Мелочи', 'Наша жадность до победы', 'Уже всё решено'], ['Вы повторили состав три раза. Нервничаете?', 'Немного. Это нормально', 'Нет, наслаждаюсь', 'Это чтобы они записали'], ['Что скажете команде за минуту до выхода?', '«Играйте просто»', '«Это ваш вечер»', '«Не оставьте им ничего»']],
    bad: [['Болельщики ждут объяснений. Что им сказать?', 'Простите. Работаем', 'Потерпите неделю', 'Хлопайте громче'], ['Команда потеряла себя?', 'Немного заблудилась', 'Нет, она рядом', 'Это вы её потеряли'], ['Не пора ли что-то менять?', 'Меняем понемногу', 'Менять будем счёт', 'Пора менять вопросы'], ['Как вы держитесь после таких недель?', 'На чае и на команде', 'На злости. Хорошей', 'Лучше, чем ваш заголовок']],
    rival: [['{r} назвал вашу команду «удобной». Приятно?', 'Каждому своё мнение', 'Посмотрим, как им будет удобно', 'Диван тоже удобный. Пусть ложится'], ['{r} говорит, что вы ему завидуете. Правда?', 'Желаю ему здоровья', 'Нет, я смотрю вперёд', 'Чему? Его причёске?'], ['Прошлый раз {r} не подал вам руку. А вы подадите?', 'Конечно подам', 'Подам. После победы', 'У меня руки заняты кубками'], ['{r} уже объявил свой состав. Не боится. А вы?', 'Наш увидите завтра', 'И мы не боимся', 'Мог не стараться, мы и так знали']],
  }, SAID = { calm: ['Журналисты зевают, команда спокойна', 'Скучный заголовок, зато тихая раздевалка', 'Игроки кивнули и пошли спать', 'Никто не спорит, никто не злится'], bold: ['Команда выпрямила спины', 'Капитан повесил цитату у двери', 'В раздевалке одобрительно загудели', 'Теперь придётся отвечать за слова'], fire: ['Завтра это будет на всех обложках', 'Соперник уже вырезал цитату и повесил у себя', 'Телефон пресс-службы не умолкает', 'Болельщики в восторге, соперник в ярости'] }, TONE = { calm: ['Спокойно', 'поражение ударит слабее'], bold: ['Уверенно', 'настрой +4, но придётся побеждать'], fire: ['Дерзко', 'настрой +7, соперник злее'] };
  const pend = (s) => (s.lf && s.lf.q && !s.nat ? s.lf.q : null), prQ = (q) => { const B = PRESS[q.w], A = q.v && PRE[q.w] && PRE[q.w][q.v - 1]; return A ? [A[0], ...B.slice(1).map((x, i) => [A[i + 1], x[1]])] : B; };
  function chatText(s, q, t) { const p = by(s, q.n), y = by(s, q.y); return t.replace('{n}', p ? sn(p) : 'Капитан').replace('{y}', y ? sn(y) : 'Молодой').replace('{r}', (s.lf.rv || { t: 'Их тренер' }).t); }
  // что происходит с сегодняшним днём; возвращает 'lf', если нужен ответ
  function onDay(s, t, r = R, late = 0) {
    if (s.nat) return []; const L = lf(s), out = []; if (!late) { const Z = L.q; if (Z) { if (Z.k === 'hj' && !Z.r) hijack(s, 1, r); L.q = null; } } if (t >= E.now(s)) return out;
    // перехват: договорились, но до медосмотра влез другой клуб
    const tg = !late && (s.tg || []).find((x) => x.p && !x.hold && !x.md && !x.hj && !x.p.ln && x.$ > 0 && x.p.k && t < x.d - 864e5 + 1);
    if (tg) { tg.hj = 1; if (r() < 0.16) { const C = E.W.A.filter((c) => c !== s.club && c !== tg.from && !E.noGo(s, tg.p, tg.from, c) && Math.abs(E.W.C.get(c).s0 - tg.p.r) < 6 && E.purse(s, c) > tg.$ * 1.1); const rv = L.rv && C.includes(L.rv.c) && r() < 0.5 ? L.rv.c : C.length ? any(C, r) : ''; if (rv) { if(L.war11 && L.war11.c===rv) X.say(s,'team',rv+' снова мешает переговорам. На этот раз цель — '+tg.p.t+'.');
      L.q = { k: 'hj', i: tg.p.i, c: rv, $: Math.max(1, X.nice(tg.$ * (0.08 + r() * 0.08))) }; return ['lf']; } } }
    if (!late || !s.d || L.q) return out; if (s.sc || (s.ev !== null && s.ev !== undefined) || s.pv) return out; const m = E.next(s), dl = E.daysLeft(s);
    if (dl === 1 && m && L.ps0 !== s.step) { const f = s.form.slice(-3), k = E.derby(s.club, m.id) ? 'derby' : L.rv && L.rv.c === m.id ? 'rival' : m.final || (m.k !== 'lg' && m.gr === undefined && m.e > 1) ? 'big' : f.length > 2 && f.every((x) => x === 'l') ? 'bad' : ''; if (k && r() < 0.8) { L.ps0 = s.step; const z = L.pv9 || [], F9 = [0, 1, 2, 3, 4].filter((v) => !z.includes(k + v)), v = any(F9.length ? F9 : [0, 1, 2, 3, 4], r); L.pv9 = [k + v, ...z].slice(0, 12); L.q = { k: 'press', w: k, v }; return ['lf']; } }
    if (dl > 1 && L.cg !== s.step && r() < 0.22) { const K = CHAT.map((c, i) => i).filter((i) => stf(s, CHAT[i][0]) && !(L.cl || []).includes(i)); if (K.length) { const c = any(K, r), F = s.sq.filter((p) => !E.out(p) && !p.lo), lo = F.slice().sort((a, b) => (CHAT[c][0] === 'fz' ? a.f - b.f : a.h - b.h)).slice(0, 4), Y = F.filter((p) => E.ageOf(s, p) < 23 && p.r < p.pt); if (!CHAT[c][1].includes('{y}') || Y.length) { L.cg = s.step; L.cl = [...(L.cl || []), c].slice(-6); L.q = { k: 'chat', c, n: (any(lo, r) || F[0]).i, y: Y.length ? any(Y, r).i : 0 }; return ['lf']; } } }
    if (dl > 1 && (L.pm || []).length < 2 && L.pg !== `${s.season}.${Math.floor(s.step / 6)}` && s.step < E.tours(s) - 6 && r() < 0.06) { const op = E.open(s) && E.wleft(s) > 1, F = s.sq.filter((p) => !p.lo && !p.ln && !E.out(p)), w = op && r() < 0.6 ? 'buy' : r() < 0.6 ? 'xi' : 'top', A = w === 'xi' ? F.filter((p) => !s.xi.includes(p.i) && p.r >= E.power(s).all - 4 && p.p !== 'GK' && !p.pr) : F.filter((p) => s.xi.includes(p.i)).sort((a, b) => b.r - a.r).slice(0, 5); if (A.length) { const l = ['DF', 'MF', 'FW'].map((q) => [q, avg(F.filter((p) => p.p === q && s.xi.includes(p.i)).map((p) => p.r))]).sort((a, b) => a[1] - b[1])[0][0]; L.pg = `${s.season}.${Math.floor(s.step / 6)}`; L.q = { k: 'prom', w, i: any(A, r).i, l, g: Math.max(1, s.goal) }; return ['lf']; } }
    return out;
  }
  function eff9(s, x, q) {
    const p = by(s, q.n), y = by(s, q.y), b = x.b ? E.evMoney(s, x.b) : 0; s.bud += b; if (x.m) mo(s, x.m); if (x.t) tru(s, x.t); if (x.l) relAll(s, x.l); if (x.h) hp(p, x.h); if (x.pf && p) p.f = cl(p.f + x.pf, 0, 100); if (x.f) s.sq.forEach((z) => { z.f = cl(z.f + x.f, 35, 100); }); if (x.x) s.sq.forEach((z) => { if (E.ageOf(s, z) < 24 && z.r < z.pt) { z.x += x.x; X.grow(z); } }); if (x.yx && y && y.r < y.pt) { y.x += x.yx; X.grow(y); } if (x.yh) hp(y, x.yh);
    if (x.plan) { const m = E.next(s); if (m) lf(s).an1 = s.season * 100 + s.step; } if (x.eye) E.shortlist(s, any(['DF', 'MF', 'FW'])).slice(0, 2).forEach((z) => E.spy(s, z.p.k));
  }
  function reply(s, i, r = R) {
    const q = pend(s); if (!q || q.r) return null; if (q.k === 'hj') return hijack(s, i, r);
    if (q.k === 'chat') { const o = CHAT[q.c][2 + i]; if (!o) return null; if (o[1].b < 0 && s.bud + E.evMoney(s, o[1].b) < 0) return false; eff9(s, o[1], q); q.r = { i, t: o[2] }; }
    else if (q.k === 'press') { const a = PRESS[q.w][1 + i]; if (!a) return null; mo(s, { calm: 1, bold: 4, fire: 7 }[a[1]]); lf(s).ps = a[1]; if (q.w === 'rival' && s.lf.rv && a[1] === 'fire') s.lf.rv.h = Math.min(3, s.lf.rv.h + 1); q.r = { i, t: any(SAID[a[1]], r) }; }
    else if (q.k === 'prom') { const p = by(s, q.i); if (!p) { s.lf.q = null; return null; } if (i === 0) { const x = { k: q.w, i: q.i, s: s.step }; if (q.w === 'buy') { x.l = q.l; x.o = s.sq.concat((s.tg || []).map((t) => t.p).filter(Boolean)).map((z) => z.i); } else if (q.w === 'xi') { x.g = 0; x.m = 6; } else x.n = q.g; s.lf.pm = [...(s.lf.pm || []), x]; hp(p, 10); q.r = { i, t: 'Он пожал тебе руку' }; } else { hp(p, -4); q.r = { i, t: 'Он кивнул. Честно, но невесело' }; } }
    return q.r;
  }
  // 0 доплатить, 1 уговорить, 2 отпустить
  const hjK = (s, q) => { const t = (s.tg || []).find((x) => x.p && x.p.i === q.i); return t ? cl(0.5 - (s.lf.war11 && s.lf.war11.c===q.c ? .025*s.lf.war11.n : 0) + bon(s, 'sd') * 0.06 + (has(s, 'word') ? 0.06 : 0) + (E.repS(s, s.club) - E.repS(s, q.c)) * 0.06, 0.15, 0.92) : 0; };
  function hijack(s, i, r = R) {
    const q = s.lf.q, t = (s.tg || []).find((x) => x.p && x.p.i === q.i); if (!t) { s.lf.q = null; return null; } if(i===0 && s.bud<q.$)return false;
    const prev=s.lf.war11;
    const chance11=hjK(s,q);
    s.lf.war11={c:q.c,n:prev && prev.c===q.c ? Math.min(3,prev.n+1) : 1};
    if (i === 0) { s.bud -= q.$; t.$ += q.$; q.r = { i, ok: 1, t: 'Доплатили. Он едет к нам' }; }
    else if (i === 1 && r() < chance11) q.r = { i, ok: 1, t: 'Он выбрал нас' }; else { t.md = 2; E.medic(s, q.i, false); s.mv[t.p.k] = q.c; X.note(s, s.d || E.now(s), 'market', `${q.c} перехватил игрока: ${t.p.t}. Деньги вернулись.`, 0, [t.p.k]); if (s.lf.rv && s.lf.rv.c === q.c) s.lf.rv.h = 3; q.r = { i, ok: 0, t: i === 2 ? 'Отпустили. Деньги вернулись' : `Он выбрал ${q.c}. Деньги вернулись`, p: { t: t.p.t, p: t.p.p, k: t.p.k, fc: t.p.fc } }; } return q.r;
  }

  // ---------- точки подключения к движку ----------
  const rate = (s, o) => {
    if (s.nat) return [1, 1]; const L = lf(s); let a = 1, d = 1; const w = E.way(s); if (w) {
      a *= PK[planR(s, o)];
      if(o.read11) a *= o.read11===w ? .94 : 1.025;
    } if (L.ct && L.ct.k === 'ball') a *= 1.03; if (has(s, 'wall')) d *= 0.95; if (has(s, 'fire') && s.form[s.form.length - 1] === 'l') a *= 1.08; if (L.ps === 'fire') d *= 1.03; if (L.rv && L.rv.c === o.id && L.rv.h > 2) d *= 1.02; return [a, d];
  };
  const heal = (s) => (s.nat || !s.lf ? 0 : bon(s, 'fz') * 0.012 + (s.lf.ct && s.lf.ct.k === 'hill' ? 0.05 : 0));
  const grow = (s, p) => (s.nat ? 1 : pace(p, E.ageOf(s, p)) * (1 + bon(s, 'gr') * 0.03) * (has(s, 'kid') && E.ageOf(s, p) < 22 ? 1.15 : 1) * menK(s, p));
  const talk = (s) => (s.nat ? 0 : bon(s, 'sd') * 0.015 + (has(s, 'word') ? 0.06 : 0));
  function after(s, c) { // c: { m, o, res, sc, played, goals, tz }
    const L = lf(s), out = {};
    if(L.fallout11 && !s.nat){
      const f=L.fallout11,p=by(s,f.id);
      if(!p) delete L.fallout11;
      else if(c.played.has(p.i)){
        hp(p,5); mo(s,1); X.say(s,'mood',sn(p)+' снова играет. Напряжение в раздевалке спало.',p.i);
        delete L.fallout11;
      } else if(!E.out(p) && --f.n<=0){
        hp(p,-4); X.say(s,'mood',sn(p)+' три матча ждал шанса и недоволен своей ролью.',p.i);
        delete L.fallout11;
      }
    }
    delete L.pl; const w = s.book11 && s.book11.games.slice(-1)[0]; if (PLAN[w]) { const r = (c.o.pr || Object.fromEntries(planV(s, c.o).map((x) => [x.k, x.rank])))[w]; if (r !== 1) out.pl = [w, r]; } if (L.ct && --L.ct.n < 1) delete L.ct;
    if (L.ps) { const ok = c.res === 'w', v = { calm: [1, 0, 3], bold: [3, -1, -5], fire: [5, -2, -8] }[L.ps][ok ? 0 : c.res === 'd' ? 1 : 2]; mo(s, v); if (L.ps === 'fire' && ok) relAll(s, 4); out.ps = [L.ps, c.res]; delete L.ps; }
    if (c.res === 'l') mo(s, bon(s, 'ps') * 0.6); if (Object.values(L.st).some((x) => x.q === 'calm')) mo(s, 1); if (stf(s, 'ps')) s.sq.forEach((p) => { if (p.h < 45) hp(p, Math.round(bon(s, 'ps') * 0.7)); });
    if (stf(s, 'fz')) s.sq.forEach((p) => { if (p.inj > 1 && !(L.ij || []).includes(p.i) && R() < bon(s, 'fz') * 0.14) p.inj--; }); L.ij = s.sq.filter((p) => p.inj > 0).map((p) => p.i);
    // спонсоры
    Object.entries(s.spo || {}).forEach(([k, x]) => { let v = c.res === 'w' ? 1 : c.res === 'l' ? -1.5 : -0.2; if (x.am) { if (!by(s, x.am)) { v -= 12; delete x.am; X.say(s, 'board', `${E.brand(x.b)[1]}: посол бренда ушёл из клуба. Спонсор недоволен.`); } else v += c.goals.filter((i) => i === x.am).length * 3; } if (Object.values(L.st).some((q) => q.q === 'name')) v += 0.4; relAdd(s, k, v); });
    (c.tz || []).forEach((z) => { const k = Object.keys(s.spo || {}).find((q) => s.spo[q].b === z.b); if (k) relAdd(s, k, z.ok ? 10 : -5); });
    Object.keys(s.spo || {}).forEach((k) => { if (rel(s, k) <= 0) { X.say(s, 'board', `${E.brand(s.spo[k].b)[1]} разорвал договор: слишком много обещаний впустую.`); delete s.spo[k]; } });
    // наставники
    (L.mn || []).slice().forEach((m) => { const a = by(s, m[0]), b = by(s, m[1]); if (!a || !b || a.lo || b.lo) { L.mn = L.mn.filter((q) => q !== m); return; } if (++m[2] >= MNN) { L.mn = L.mn.filter((q) => q !== m); if (b.pt < 92) b.pt += 1; hp(a, 8); hp(b, 10); s.cnt.mn = (s.cnt.mn || 0) + 1; X.say(s, 'kid', `${sn(a)} многому научил молодого: ${sn(b)} теперь может вырасти до ${b.pt}.`, b.i); out.mn = b.i; } });
    // обещания
    (L.pm || []).forEach((x) => { if (x.k === 'xi') { x.m--; if (c.played.has(x.i)) x.g++; } }); const P = prCheck(s); if (P.length) out.pm = P;
    // личный соперник
    const V = rival(s); if (V && V.c === c.o.id) { V.w[c.res === 'w' ? 0 : c.res === 'd' ? 1 : 2]++; mo(s, c.res === 'w' ? 3 + V.h : c.res === 'l' ? -2 - V.h : 0); if (c.res === 'w') X.coachXp(s, 3 + V.h); V.h = c.res === 'w' ? Math.max(1, V.h - 1) : Math.min(3, V.h + 1); out.rv = c.res; X.say(s, 'news', c.res === 'w' ? `${V.t} после матча: «Повезло им». Ты ведёшь себя скромнее.` : c.res === 'd' ? `${V.t}: «Ещё встретимся».` : `${V.t} не сдержался: «Я же говорил, всё просто».`); }
    return out;
  }
  // лето: сотрудники растут, обещания по месту, продления со спонсорами. before — до смены сезона
  function year(s, step) {
    if (s.nat || !s.lf) return; const L = s.lf; if (step === 'before') { prCheck(s, 1); L.rn = Object.entries(s.spo || {}).filter(([k, x]) => x.y <= s.season && rel(s, k) >= 60).map(([k, x]) => ({ k, b: x.b, c: x.c, $: Math.max(1, X.nice(x.$ * (1.05 + (rel(s, k) - 60) / 250))), now: 0, rl: rel(s, k) })); L.win9 = E.place(s) <= s.goal ? 1 : 0; return; }
    if (step === 'job') { s.lf = { st: {}, n: 0, sty: L.sty }; rival(s); return; }
    L.rn = (L.rn || []).filter((x) => !(s.spo || {})[x.k]); L.rn.forEach((x) => { if (x.c === 'up') x.now = x.$; }); Object.entries(L.st).forEach(([k, x]) => { if (x.n < 5 && x.n < stTop(s) + 1 && R() < (L.win9 ? 0.35 : 0.12)) { x.n++; X.say(s, 'board', `${ROLE[k][0]} ${x.t} теперь сильнее: звёзд ${x.n} из 5.`); } x.$ = stPay(s, x.n, x.q); }); delete L.win9; delete L.pl; delete L.q; delete L.ct; delete L.ps0; delete L.cg; rival(s);
  }
  const old = (s, p, a) => typeOf(p) === 'long' && a > 30; // долгожителю возраст отнимает меньше
  E.life((x) => { X = x; return { rate, heal, grow, talk, after, year, old, day: onDay, bill: stBill, relK, }; });
  return { prQ, ROLE, QUIRK, stf, bon, stTop, stCand, stHire, stFire, stBill, PLAN, planV, CAMP, cmOn, cmCost, camp, TYPE, typeOf, MNN, mnOld, mnYng, mentor, unMen, menOf, STYLE, styN, styFree, has, style, rel, relK, amb, rnOf, renew, rival, prText, CHAT, PRESS, TONE, pend, chatText, reply, hjK, onDay, LN };
})(typeof CareerEng !== 'undefined' ? CareerEng : require('./careereng.js'), typeof CAREER !== 'undefined' ? CAREER : require('./careerdata.js'));
if (typeof module !== 'undefined') module.exports = CareerLife;
