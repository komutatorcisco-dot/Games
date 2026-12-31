// «Игрок дня»: один футболист на день, одинаковый у всех. Подсказки открываются по одной,
// фото становится чётче. Одна попытка в день, вторая — за монеты. Результатом можно поделиться.
'use strict';

const Daily = (() => {
  const START = '2026-10-01';           // день №1
  const MAX = 6;                         // ступеней подсказок и попыток
  const RETRY_COST = 50, RETRY_TRIES = 3;
  const REWARD = [0, 80, 60, 45, 35, 25, 15];
  const BLUR = [0, 26, 20, 15, 10, 6, 3];
  const LINE = { ГК: 0, ЦЗ: 1, ЛЗ: 1, ПЗ: 1, ЦОП: 2, ЦП: 2, ЦАП: 2, ЛВ: 3, ПВ: 3, ФРВ: 3 };
  const money = (n) => Math.round(n * (typeof Eco !== 'undefined' && Eco.K ? Eco.K() : 1)).toLocaleString('ru-RU'); // столько и правда придёт или спишется
  const YEAR = new Date().getFullYear();

  // День считаем по Москве: новый игрок появляется в полночь по МСК у всех сразу
  const mskNow = () => new Date(Date.now() + 3 * 3600e3);
  const dayKey = (shift = 0) => new Date(mskNow().getTime() + shift * 864e5).toISOString().slice(0, 10);
  const dayNum = () => Math.floor((Date.parse(dayKey()) - Date.parse(START)) / 864e5) + 1;

  let pool = null, answer = null, picker = null, timer = 0;

  // Узнаваемые игроки, у которых есть своё фото: иначе вместо фото были бы инициалы — это подсказка
  // Закреплённый список (октябрь 2026): порядок не меняется, когда в базу добавляют игроков,
  // иначе вместе с базой менялся бы и сегодняшний Игрок дня. Новых игроков дописывать только в конец.
  const POOL_NAMES = [
    'Килиан Мбаппе', 'Винисиус Жуниор', 'Джуд Беллингем', 'Федерико Вальверде', 'Тибо Куртуа', 'Трент Александер-Арнольд',
    'Антонио Рюдигер', 'Орельен Чуамени', 'Бернарду Силва', 'Ибраима Конате', 'Марк Кукурелья', 'Родриго', 'Педри', 'Родри', 'Рафинья',
    'Френки де Йонг', 'Гави', 'Энтони Гордон', 'Габриэл Жезус', 'Хулиан Альварес', 'Нико Уильямс', 'Вирджил ван Дейк', 'Флориан Вирц',
    'Александер Исак', 'Алиссон', 'Уго Экитике', 'Доминик Собослаи', 'Алексис Мак Аллистер', 'Коди Гакпо', 'Эрлинг Холанд',
    'Энцо Фернандес', 'Фил Фоден', 'Джанлуиджи Доннарумма', 'Райан Шерки', 'Букайо Сака', 'Деклан Райс', 'Мартин Эдегор', 'Вильям Салиба',
    'Виктор Дьёкереш', 'Бруну Гимарайнш', 'Эберечи Эзе', 'Кай Хаверц', 'Коул Палмер', 'Морган Роджерс', 'Мойсес Кайседо', 'Жоау Педро',
    'Бруну Фернандеш', 'Матеус Кунья', 'Брайан Мбемо', 'Беньямин Шешко', 'Сандро Тонали', 'Хави Симонс', 'Эндрю Робертсон', 'Гарри Кейн',
    'Джамал Мусиала', 'Майкл Олисе', 'Йозуа Киммих', 'Мануэль Нойер', 'Луис Диас', 'Усман Дембеле', 'Ашраф Хакими', 'Витинья',
    'Нуну Мендеш', 'Маркиньос', 'Матвей Сафонов', 'Кевин Де Брюйне', 'Скотт Мактоминей', 'Лука Модрич', 'Кристиан Пулишич',
    'Лаутаро Мартинес', 'Маркюс Тюрам', 'Николо Барелла', 'Алессандро Бастони', 'Пауло Дибала', 'Мохамед Салах', 'Виктор Осимхен',
    'Рафаэл Леау', 'Лерой Сане', 'Душан Влахович', 'Криштиану Роналду', 'Садио Мане', 'Карим Бензема', 'Габриэл Мартинелли',
    'Лионель Месси', 'Роберт Левандовски', 'Антуан Гризманн', 'Сон Хын Мин', 'Томас Мюллер', 'Неймар', 'Марк-Андре тер Штеген',
    'Нголо Канте', 'Ромелу Лукаку', 'Каземиро', 'Луис Суарес', 'Анхель Ди Мария', 'Эмилиано Мартинес', 'Кристиан Ромеро', 'Адемола Лукман',
    'Джон Стоунз', 'Хакан Чалханоглу', 'Майк Меньян', 'Леон Горецка', 'Мейсон Маунт', 'Юри Тилеманс', 'Джереми Доку', 'Педро Порро',
    'Джек Грилиш', 'Нико Шлоттербек', 'Ким Мин Джэ', 'Калиду Кулибали', 'Тео Эрнандес', 'Грегор Кобель', 'Диогу Кошта', 'Марко Карнезекки',
    'Гранит Джака', 'Джордан Пикфорд', 'Адриен Рабьо', 'Алехандро Гримальдо', 'Серу Гирасси', 'Рубен Невеш', 'Маркос Льоренте',
    'Унаи Симон', 'Миле Свилар', 'Антуан Семеньо', 'Дениз Ундав', 'Феликс Нмеча', 'Ян Зоммер', 'Оливер Бауманн', 'Владимиро Фальконе',
    'Аймерик Ляпорт', 'Сергей Милинкович-Савич', 'Эзри Конса', 'Алейш Гарсия', 'Вальдемар Антон', 'Джанлука Манчини', 'Микель Ойарсабаль',
    'Хулиан Киньонес', 'Бубакар Камара', 'Тиджани Райндерс', 'Давид де Хеа', 'Иско', 'Константинос Фортунис', 'Иньиго Мартинес',
    'Вилли Орбан', 'Маттиас Гинтер', 'Иван Тони', 'Родриго Де Пауль', 'Кингсли Коман', 'Джаррод Боуэн', 'Иван Проведел',
    'Максимилиан Миттельштедт', 'Мануэль Аканджи', 'Дониэлл Мален', 'Эсекьель Паласиос', 'Морган Гиббс-Уайт', 'Эван Ндика', 'Давид Раум',
    'Жуан Феликс', 'Амир Рахмани', 'Мортен Юльманн', 'Франсиско Тринкан', 'Мейсон Гринвуд', 'Давид Ганцко', 'Роджер Ибаньес',
    'Ангело Штиллер', 'Алекс Баэна', 'Исмаэль Сайбари', 'Петер Гулачи', 'Анте Будимир', 'Кун Кастелс', 'Стефан де Врей', 'Данилу Перейра',
    'Гарри Магуайр', 'Флориан Товен', 'Леандро Троссар', 'Янник Карраско', 'Фабиньо', 'Ясин Бону', 'Эдерсон', 'Пётр Зелиньски',
    'Доменико Берарди', 'Юлиан Брандт', 'Рикарду Орта', 'Хуан Муссо', 'Хосе Мария Хименес', 'Джованни Ди Лоренцо', 'Корентен Толиссо',
    'Маттиа Дзаккальи', 'Ян Беднарек', 'Джеймс Мэддисон', 'Марко Асенсио', 'Андре-Франк Замбо Ангисса', 'Вангелис Павлидис',
    'Жуан Палинья', 'Юлиан Рюэрсон', 'Маркус Рэшфорд', 'Дин Хендерсон', 'Риккардо Орсолини', 'Маттейс де Лигт', 'Маркос Сенеси',
    'Мойзе Кин', 'Даниэль Муньос', 'Лисандро Мартинес', 'Педру Гонсалвеш', 'Мусса Диаби', 'Кристоф Баумгартнер', 'Оркун Кёкчю',
    'Джеймс Гарнер', 'Мохамед Симакан', 'Максанс Лакруа', 'Йонатан Буркардт', 'Оиан Сансет', 'Эдмон Тапсоба', 'Дани Вивиан',
    'Родриго Сасалар', 'Йоэй Вермен', 'Джулиано Симеоне', 'Сенне Ламменс', 'Альберто Молейро',
  ];
  function poolList() {
    if (!pool) {
      const by = new Map(PLAYERS.map((p) => [p.name, p]));
      pool = POOL_NAMES.map((n) => by.get(n)).filter(Boolean);
    }
    return pool;
  }
  function playerOf(n) {
    const list = poolList(), len = list.length;
    const cycle = Math.floor((n - 1) / len);
    const order = shuffle(list, mulberry32(7777 + cycle));
    return order[((n - 1) % len + len) % len];
  }

  const S = () => Store.d.dly;
  function syncDay() {
    const s = S();
    if (s.day === dayKey()) return;
    Object.assign(s, { day: dayKey(), ev: [], level: 1, done: false, won: false, retry: false, tries: MAX, guessed: [] });
    Store.save();
  }
  const used = () => S().ev.filter((e) => e !== 'h').length;  // сколько догадок уже потрачено

  function careerOf(p) {
    const c = CAREERS.find((x) => x.name === p.name);
    if (!c) return [];
    // прошлые клубы, без текущего (он — отдельная подсказка)
    return c.path.map(([club]) => club.replace(/ \(аренда\)$/, '')).filter((club, i, arr) => club !== p.club && arr.indexOf(club) === i);
  }
  function surnameMask(p) {
    const last = p.name.split(' ').slice(-1)[0];
    return `${last[0]}${'•'.repeat(Math.max(0, last.length - 1))} (${last.length} ${plural(last.length, 'буква', 'буквы', 'букв')})`;
  }
  // карьера неизвестна — вместо «всю карьеру в одном клубе» даём рейтинг FC и сильную сторону
  const STAT = ['скорость', 'удар', 'пас', 'дриблинг', 'защита', 'физика'];
  function strength(p) {
    const st = typeof FC_STATS !== 'undefined' && FC_STATS[p.name];
    if (!st) return ['Рост в игре', `${p.tier === 1 ? 'Звезда мирового уровня' : p.tier === 2 ? 'Игрок сборной и основы' : 'Крепкий игрок основы'}`];
    const s = st.slice(1, 7), k = s.indexOf(Math.max(...s));
    return ['Рейтинг и сильная сторона', `${st[0]}, ${STAT[k]} ${s[k]}`];
  }
  // Подсказки от сложных к лёгким: сначала цифры, в конце — клуб и первая буква
  function clues(p) {
    const past = careerOf(p);
    return [
      ['Возраст и номер', `${YEAR - p.born} лет · №${p.num}`],
      ['Позиция и лига', `${esc(p.pos)} · ${esc(p.lg)}`],
      past.length ? ['Где играл раньше', past.map((c) => `<span class="dly-club">${crestImg(c, 'xs')}${esc(c)}</span>`).join('')] : strength(p),
      ['Сборная', `${p.flag} ${esc(p.nat)}`],
      ['Клуб сейчас', `<span class="dly-club">${crestImg(p.club, 'xs')}${esc(p.club)}</span>`],
      ['Фамилия', surnameMask(p)],
    ];
  }

  // ---------- экран ----------
  function start() {
    syncDay();
    answer = playerOf(dayNum());
    Screens.show('dly');
    render(); loadTop(0);
  }

  // Кто угадал сегодня: таблица дня с сервера (та же, что в «Рейтинге»). Пока не сыграл, видно только сколько угадали
  let top9 = null;
  function boardV() {
    if (!top9 || !top9.total) return ''; const me = top9.me, L = top9.rows.slice(0, 5), out = me && !L.some((r) => r.me);
    const row = (n, r) => `<div class="dly-r ${r.me ? 'me' : ''}"><i>${n}</i>${r.profile ? `<button data-profile="${esc(r.profile)}">${esc(r.nick)}</button>` : `<b>${esc(r.nick)}</b>`}<em>${r.score} ${plural(r.score, 'ход', 'хода', 'ходов')}</em></div>`;
    return `<h3>Кто угадал сегодня<small>${top9.total}</small></h3>${L.map((r, i) => row(i + 1, r)).join('')}${out ? row(me.place, { me: 1, nick: Store.d.user.nick || 'Ты', score: me.score }) : ''}<button class="dly-all" data-dly-all>Вся таблица</button>`;
  }
  function loadTop(wait) {
    if (typeof Board === 'undefined' || !Board.ready()) return; const day = dayKey();
    later(() => Board.post('/top', { scope: 'day' }).then((r) => { if (!r || !r.ok || day !== dayKey()) return; top9 = r; const el = $('#dly-board'); if (el) el.innerHTML = boardV(); else if (!S().done) left9(); }).catch(() => { /* без таблицы тоже можно играть */ }), wait);
  }
  const left9 = () => { const s = S(); $('#dly-left').textContent = s.done || s.tries <= used() ? '' : `Догадок осталось: ${s.tries - used()}${top9 && top9.total ? `. Сегодня угадали: ${top9.total}` : ''}`; };

  function render() {
    const s = S(), p = answer;
    const lvl = s.done ? MAX : s.level;
    $('#dly-sub').textContent = s.streak ? `№${dayNum()}, серия ${s.streak}` : `№${dayNum()}`;
    $('#dly-photo').style.setProperty('--b', (s.done ? 0 : BLUR[lvl]) + 'px');
    if ($('#dly-photo').dataset.p !== p.name) { $('#dly-photo').dataset.p = p.name; $('#dly-photo').innerHTML = `<img src="${faceSrc(FACES[p.name])}" alt="">`; } // одно и то же фото: только становится чётче, не моргает
    $('#dly-name').innerHTML = s.done ? `<b>${esc(p.name)}</b><small>${p.flag} ${esc(p.club)}</small>` : '';
    $('#dly').classList.toggle('done', !!s.done);
    $('#dly-clues').innerHTML = clues(p).map(([k, v], i) => (i < lvl
      ? `<div class="dly-clue open" style="--i:${i}"><span>${k}</span><b>${v}</b></div>`
      : `<div class="dly-clue"><span>${k}</span><b>${Ui.get('lock')}</b></div>`)).join('');
    const tr = s.ev.filter((e) => e !== 'h'); // точки — только догадки, подсказки их не тратят
    $('#dly-tries').innerHTML = tr.map((e) => `<i class="ev-${e}"></i>`).join('') + '<i></i>'.repeat(Math.max(0, MAX - tr.length));
    $('#dly-guesses').innerHTML = s.guessed.map((id) => guessRow(PLAYERS[id])).join('');
    const playing = !s.done && s.tries > used();
    $('#dly-play').hidden = !playing;
    $('#dly-hint').disabled = s.level >= MAX;
    $('#dly-hint').textContent = s.level >= MAX ? 'Все подсказки открыты' : 'Открыть подсказку';
    left9();
    $('#dly-result').hidden = playing;
    if (!playing) renderResult();
  }

  function guessRow(g) {
    const a = answer, ok = (b) => (b ? 'hit' : 'miss');
    const ag = YEAR - g.born, aa = YEAR - a.born;
    return `<div class="dly-g"><b>${esc(g.name)}</b>
      <span class="${ok(g.nat === a.nat)}" title="Сборная">${g.flag}</span>
      <span class="${ok(g.lg === a.lg)}" title="Лига">${esc(g.lg)}</span>
      <span class="${g.pos === a.pos ? 'hit' : LINE[g.pos] === LINE[a.pos] ? 'near' : 'miss'}" title="Позиция">${esc(g.pos)}</span>
      <span class="${ag === aa ? 'hit' : 'miss'}" title="Возраст">${ag}${ag === aa ? '' : ag < aa ? '↑' : '↓'}</span></div>`;
  }

  function renderResult() {
    const s = S(), p = answer;
    const box = $('#dly-result');
    if (s.done) {
      box.innerHTML = `
        <p class="dly-verdict">${s.won ? `Угадал с ${s.level}-й подсказки! +${money(REWARD[s.level])} монет` : 'Сегодня не вышло.'}</p>
        <div class="dly-share-row">${shareSquares()}</div>
        <button class="btn gold" data-act="dly-share">Поделиться результатом</button>
        <div id="dly-board">${boardV()}</div>
        <p class="muted dly-next">Новый игрок через <b id="dly-timer"></b></p>`;
      tick();
    } else {
      // попытки кончились, но вторую попытку ещё можно купить
      box.innerHTML = `
        <p class="dly-verdict">Догадки закончились.</p>
        <button class="btn gold" data-act="dly-retry">Ещё ${RETRY_TRIES} догадки за ${money(RETRY_COST)} монет</button>
        <button class="btn ghost" data-act="dly-giveup">Показать ответ</button>`;
    }
  }

  function tick() {
    clearInterval(timer);
    const upd = () => {
      const el = $('#dly-timer');
      if (!el || Screens.current !== 'dly') { clearInterval(timer); return; }
      const m = mskNow(), left = 864e5 - ((m.getUTCHours() * 3600 + m.getUTCMinutes() * 60 + m.getUTCSeconds()) * 1000);
      const h = Math.floor(left / 36e5), mi = Math.floor((left % 36e5) / 6e4), se = Math.floor((left % 6e4) / 1e3);
      el.textContent = `${h}:${String(mi).padStart(2, '0')}:${String(se).padStart(2, '0')}`;
      if (left < 1500) { clearInterval(timer); later(start, 1600); }
    };
    upd();
    timer = setInterval(upd, 1000);
  }

  // ---------- ходы ----------
  function guess(id) {
    const s = S();
    if (s.done || s.tries <= used()) return;
    const g = PLAYERS[id];
    if (s.guessed.includes(id)) return;
    s.guessed.push(id);
    if (g.id === answer.id) {
      s.ev.push('w');
      return finish(true);
    }
    s.ev.push('x');
    if (s.level < MAX) s.level++;
    Store.save();
    Sound.play('bad'); haptic('bad');
    if (s.tries <= used()) {
      if (s.retry) return finish(false);
      Store.save();
    }
    render();
    bump($('#dly-photo'), 'shake');
  }

  function hint() {
    const s = S();
    if (s.done || s.level >= MAX) return;
    s.level++;
    s.ev.push('h');
    Store.save();
    Sound.play('tap'); haptic('tap');
    render();
  }

  function retry() {
    const s = S();
    if (s.done || s.retry || !Coins.spend(RETRY_COST)) return;
    s.retry = true;
    s.tries = used() + RETRY_TRIES;
    Store.save();
    render();
  }

  function finish(won) {
    const s = S();
    s.done = true; s.won = won;
    s.played = (s.played || 0) + 1;
    if (won) {
      s.wins = (s.wins || 0) + 1;
      s.streak = s.lastWin === dayKey(-1) ? s.streak + 1 : 1;
      s.lastWin = dayKey();
      s.best = Math.max(s.best, s.streak);
      Profile.bump('daily', 30 - s.level * 3);
      Sound.play('goal'); haptic('ok'); confetti();
      later(() => Coins.add(REWARD[s.level]), 500);
    } else {
      s.streak = 0;
      Sound.play('lose');
    }
    Store.save();
    Board.submit(); loadTop(4500); // результат дня уходит в таблицу через пару секунд, потом её перечитываем
    safe('rewards', () => Rewards.onEnd(won, 'act:dly'));
    Track.end(won);
    render();
  }

  // ---------- поделиться ----------
  function shareSquares() {
    const s = S();
    const sq = s.ev.map((e) => ({ x: '🟥', h: '🟨', w: '🟩' }[e]));
    while (sq.length < MAX) sq.push('⬜');
    return sq.join('');
  }
  function shareText() {
    const s = S();
    const res = s.won ? `угадал с ${s.level}-й подсказки` : 'не угадал';
    return `⚽ Игрок дня #${dayNum()} — ${res}\n${shareSquares()}${s.streak > 1 ? `\n🔥 Серия: ${s.streak}` : ''}\nСтарики Джексоны · угадаешь быстрее?`;
  }
  function share() {
    const text = shareText() + User.sign(), url = appLink('daily');
    try {
      if (TG && TG.openTelegramLink) { TG.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`); return; }
    } catch (e) { /* не в Telegram */ }
    if (navigator.share) { navigator.share({ text, url }).catch(() => {}); return; }
    const done = () => toast('Результат скопирован, вставь его в комментарии канала');
    if (navigator.clipboard) navigator.clipboard.writeText(text + '\n' + url).then(done, () => toast(text));
    else toast(text);
  }

  function bind() {
    picker = Picker('#dly-field', '#dly-suggest',
      (q, norm) => PLAYERS.filter((p) => !S().guessed.includes(p.id) && (norm(p.name).includes(q) || norm(p.alt).includes(q)))
        .sort((x, y) => (norm(x.name).startsWith(q) ? 0 : 1) - (norm(y.name).startsWith(q) ? 0 : 1))
        .map((p) => ({ key: p.id, label: p.name, sub: `${p.flag} ${p.club}` })),
      (id) => guess(id));
    $('#dly').addEventListener('click', (e) => { if (e.target.closest('[data-dly-all]')) { Sound.play('tap'); Board.open('day'); } });
  }

  // Карточка на главной
  function hubCard() {
    syncDay();
    const s = S();
    $('#dly-card-num').textContent = `№${dayNum()}`;
    $('#dly-card-state').textContent = s.done
      ? (s.won ? `Угадал с ${s.level}-й подсказки ✓` : 'Сегодня не угадал') + ' · новый завтра'
      : s.ev.length ? `Догадок: ${s.ev.filter((e) => e !== 'h').length}, подсказок: ${s.level}` : 'Новый футболист уже ждёт';
    $('#dly-card-streak').innerHTML = s.streak ? `${Ui.get('flame')} ${s.streak}` : '';
    $('#dly-card').classList.toggle('done', s.done);
  }

  // для меню: сыграно ли сегодня и чем кончилось
  const state = () => { syncDay(); const s = S(); return { done: s.done, won: s.won, level: s.level, begun: s.ev.length > 0, streak: s.lastWin === dayKey() || s.lastWin === dayKey(-1) ? s.streak : 0 }; };

  return { start, bind, state, hint, retry, share, hubCard, giveup: () => finish(false), dayKey, get answer() { return answer; } };
})();
