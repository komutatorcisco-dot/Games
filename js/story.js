// Вкладка «История» (22.12): главы, дорога уровней, «Продолжить». Сюжет и уровни — js/storydata.js, сам режим —
// prototypes/hero во фрейме футбола (App.openStory). Прогресс режим пишет в localStorage 'hero.proto.v2'; здесь он
// сливается с сохранением игрока (Store.d.story), чтобы не пропал при смене телефона.
'use strict';
const Story = (() => {
  const KEY = 'hero.proto.v2', L = STORY.LEVELS, CH = STORY.CHAPTERS;
  let sel = 0;
  function sync() {
    let a = {}; try { a = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { a = {}; }
    const b = Store.d.story && typeof Store.d.story === 'object' ? Store.d.story : {}, out = {};
    ['stars', 'paid', 'seen'].forEach((k) => { out[k] = Object.assign({}, b[k]); Object.entries(a[k] || {}).forEach(([i, v]) => { out[k][i] = Math.max(out[k][i] || 0, +v || 0); }); });
    const s = JSON.stringify(out); if (s !== JSON.stringify(b)) { Store.d.story = out; Store.save(); }
    try { localStorage.setItem(KEY, s); } catch (e) { /* приватный режим */ }
    return out;
  }
  const stars = (i) => ((Store.d.story || {}).stars || {})[i] || 0;
  const open = (i) => i === 0 || stars(i - 1) > 0;
  // текущий уровень: первый непройденный; всё пройдено — первый без трёх звёзд, иначе последний
  function cur() { for (let i = 0; i < L.length; i++) if (!stars(i)) return i; const k = L.findIndex((_, i) => stars(i) < 3); return k < 0 ? L.length - 1 : k; }
  const done = () => L.every((_, i) => stars(i) > 0);
  const chOf = (i) => CH[L[i].ch - 1];
  const num = (i) => i - chOf(i).from + 1;
  const chStars = (c) => c.levels.reduce((s, _, k) => s + stars(c.from + k), 0);
  const chOpen = (c) => c.levels.length && open(c.from);
  const st3 = (n) => `<span class="sty-st">${[1, 2, 3].map((k) => `<i class="${k <= n ? 'on' : ''}">★</i>`).join('')}</span>`;
  // чьё лицо на карточке: первый говорящий уровня
  const who = (i) => (L[i].pre && L[i].pre[0] && L[i].pre[0][0]) || 'kap';

  function view() {
    sync(); const c0 = cur(); if (!sel) sel = L[c0].ch;
    const c = CH[sel - 1], lock = !chOpen(c), names = [...new Set(c.levels.flatMap((l) => (l.pre || []).concat(l.post || []).map((x) => x[0])))].slice(0, 5);
    const X = [0, 26, 34, 14, -14, -34, -26]; // дорога змейкой: сдвиг узла, % от половины ширины
    const road = c.levels.map((l, k) => { const i = c.from + k, op = open(i), n = stars(i), now = i === c0 && !n;
      return `<button class="sty-nd ${op ? '' : 'lock'} ${n ? 'done' : ''} ${now ? 'now' : ''} ${l.prize ? 'big' : ''}" style="--x:${X[k % X.length]}" data-st-lv="${i}" ${op ? '' : 'disabled'}>
        <span class="sty-c">${now ? `<span class="sty-f">${STORY.face(who(i))}</span>` : op ? k + 1 : '<svg viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M7 10V7a5 5 0 0 1 10 0v3h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zm2 0h6V7a3 3 0 0 0-6 0z"/></svg>'}</span>
        <b>${esc(l.t)}</b>${n ? st3(n) : l.prize && op ? '<em>Приз</em>' : ''}</button>`; }).join('');
    return `<div class="sty">
      <div class="sty-chs">${CH.map((x) => `<button class="${x.id === sel ? 'on' : ''} ${chOpen(x) ? '' : 'lock'}" data-st-ch="${x.id}"><small>Глава ${x.id}</small><b>${esc(x.t)}</b></button>`).join('')}</div>
      <section class="sty-hd"><span class="sty-cast">${names.map((n) => `<i style="--c:${STORY.CAST[n].c}">${STORY.face(n)}</i>`).join('')}</span>
        <b>${esc(c.t)}</b><p>${esc(c.about)}</p>${c.levels.length ? `<em>★ ${chStars(c)} / ${c.levels.length * 3}</em>` : ''}</section>
      ${c.levels.length ? `<div class="sty-road">${road}</div>` : '<div class="sty-soon"><b>Глава пишется</b><span>Пройди предыдущие на три звезды, пока ждёшь</span></div>'}
      ${lock && c.levels.length ? `<div class="sty-go"><span>Сначала пройди главу «${esc(CH[sel - 2].t)}»</span></div>` : c.levels.length ? `<div class="sty-go"><button class="fm-btn gold" data-st-lv="${L[c0].ch === c.id ? c0 : c.from}">${L[c0].ch === c.id && !stars(c0) ? `Играть: ${num(c0)}. ${esc(L[c0].t)}` : 'Переиграть уровень'}</button></div>` : ''}
    </div>`;
  }
  // карточка «Продолжить историю» на главной
  function homeCard() {
    sync(); const i = cur(), l = L[i], c = chOf(i), n = c.levels.filter((_, k) => stars(c.from + k)).length, line = (l.pre && l.pre[0]) || null;
    return `<button class="hs" data-st-lv="${i}"><span class="hs-f">${STORY.face(who(i))}</span>
      <span class="hs-t"><small>История · глава ${c.id} «${esc(c.t)}»</small><b>${done() ? 'Собери все звёзды' : `${num(i)}. ${esc(l.t)}`}</b>${line ? `<q>${esc(line[1])}</q>` : ''}<span class="hm-bar"><i style="width:${Math.round(100 * n / c.levels.length)}%"></i></span></span>
      <span class="hs-go"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg></span></button>`;
  }
  function click(e, render) {
    const c = e.target.closest('[data-st-ch]'); if (c) { Sound.play('tap'); sel = +c.dataset.stCh; render(); return true; }
    const l = e.target.closest('[data-st-lv]'); if (l && !l.disabled) { Sound.play('tap'); sel = 0; sync(); App.openStory(+l.dataset.stLv); return true; }
    return false;
  }
  // вход на вкладку: текущий уровень — в середине экрана
  function mounted(root) { const n = root.querySelector('.sty-nd.now'), m = root.querySelector('.fm-main'); if (n && m && Story.cur() > 0) { const r = n.getBoundingClientRect(), q = m.getBoundingClientRect(); m.scrollTop += r.top + r.height / 2 - (q.top + q.height * 0.42); } }
  return { view, homeCard, click, sync, cur, mounted, stars, get total() { return L.reduce((s, _, i) => s + stars(i), 0); } };
})();
