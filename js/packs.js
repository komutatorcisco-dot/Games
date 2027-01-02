// Открытие паков: объёмный пак (та же модель, что в ИПК) на CSS 3D — без WebGL, плавно и на слабых телефонах.
// Нажатия «прокачивают» пак до итоговой редкости, потом он рвётся, лучшая карточка выходит крупно (как walkout в FUT),
// затем все карточки раскладываются сеткой. Карточки записываются в коллекцию в момент вскрытия — закрыть раньше нельзя потерять.
'use strict';

const PackOpen = (() => {
  const LV = [
    { k: 'common', name: 'ОБЫЧНЫЙ', short: 'Обычный', css: '#7fe0a0', w: 62, prize: [5, 15] },
    { k: 'super', name: 'СВЕРХРЕДКИЙ', short: 'Сверхредкий', css: '#56d4ff', w: 25, prize: [15, 30] },
    { k: 'epic', name: 'ЭПИЧЕСКИЙ', short: 'Эпический', css: '#b98bff', w: 10, prize: [30, 60] },
    { k: 'legend', name: 'ЛЕГЕНДАРНЫЙ', short: 'Легендарный', css: '#f2cb5c', w: 2.5, prize: [60, 120] },
    { k: 'jackson', name: 'ДЖЕКСОН!!', short: 'Джексон!!', css: '#ff4f66', w: 0.5, prize: [200, 300] },
  ];
  const ORDER = ['bronze', 'silver', 'gold', 'legend', 'jack', 'future', 'forgotten', 'jg', 'ps', 'psp', 'ny'];
  const RCOL = { bronze: '#e0a070', silver: '#dfe5ee', gold: '#ffcf3a', legend: '#d6a6ff', jack: '#ff4f66', future: '#68f5ef', forgotten: '#c77dff', jg: '#c6ff3d', ps: '#7fd8ff', psp: '#ffd23c', ny: '#9fe2ff' };
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const anim = (el, k, o) => (el && el.animate && !reduce ? el.animate(k, o) : null);
  const wait = (ms) => new Promise((r) => setTimeout(r, reduce ? Math.min(ms, 60) : ms));
  const PCOL = (lv) => (typeof PackFoil !== 'undefined' ? PackFoil.COL[lv] : LV[lv].css); // цвет обложки пака
  const rollLevel = () => { let x = Math.random() * LV.reduce((s, l) => s + l.w, 0), i = 0; while ((x -= LV[i].w) > 0 && i < LV.length - 1) i++; return i; };

  // модель пака: лицо с голограммой и обжимом, торец, задник; cap — верхняя полоска, которую срывают
  // рисунок пака по редкости (img/packs/pk*.webp); объём нарисован на самой картинке
  const PIMG = ['pk-silver', 'pk-blue', 'pk-purple', 'pk-gold', 'pk-black'];
  // паки-мячи (4.11): 3D-рендер, tools/art/packforms.html (renderBall), node tools/art/render.js balls
  // 22.12: пак — фольгированный пакет с футболистом (tools/art/foil.html); мяч остался только у злого мяча
  const pimg = (lv, sz, ball) => (ball ? `img/packs/pk${lv}-${sz === 'xxl' || sz === 'xl' ? 360 : 160}.webp?v=b5` : `img/packs/fp${lv}-${sz === 'xxl' ? 640 : sz === 'xl' ? 360 : 160}.webp?v=f1`);
  const art = (lv, sz = '', cap = false, ball = false) => `<span class="fpk p${lv} ${sz} pimg ${ball ? 'ball' : 'foil'}"><span class="fpk-b">
      <i class="fpk-f" style="-webkit-mask-image:url(${pimg(lv, sz, ball)});mask-image:url(${pimg(lv, sz, ball)})"><img class="fpk-img" src="${pimg(lv, sz, ball)}" alt="" decoding="async" draggable="false"><i class="fpk-sh"></i><em>${(LV[lv] || LV[0]).short}</em>${cap ? '<i class="po-cap"></i>' : ''}</i>
      <i class="fpk-s"></i><i class="fpk-k"></i></span></span>`;

  const best = (res) => res.slice().sort((a, b) => ORDER.indexOf(b.c.rar) - ORDER.indexOf(a.c.rar) || b.c.r - a.c.r);

  // ---------- общий слой ----------
  function layer(cls = '') {
    const el = document.createElement('div');
    el.className = 'po ' + cls;
    // 3.11: за паком — огромное название контуром и световая черта (как в макете 5), логотип канала; сверху — шкала редкости (макет 4)
    el.innerHTML = `<div class="po-bg"><i class="po-rays"></i></div><b class="po-ghost" aria-hidden="true"></b><i class="po-streak"></i><img class="po-logo" src="img/brand/logo-white.png" alt=""><div class="po-flash"></div>
      <header class="po-top"><small class="po-k"></small><b class="po-name"></b><span class="po-steps"></span></header>
      <main class="po-stage"></main>
      <footer class="po-foot"><p class="po-hint"></p><div class="po-sum"></div><button class="btn gold po-take" hidden>Забрать</button></footer>
      <button class="po-x" aria-label="Закрыть">✕</button>`;
    document.body.appendChild(el); Cover.on();
    requestAnimationFrame(() => el.classList.add('in'));
    return el;
  }
  const flash = (el, strong) => { const f = $('.po-flash', el); f.classList.remove('go', 'go2'); void f.offsetWidth; f.classList.add(strong ? 'go2' : 'go'); };
  const setCol = (el, col) => el.style.setProperty('--rc', col);

  // ---------- карточки: крупный выход лучшей, потом сетка ----------
  async function showCards(el, res, { onDone, take = 'Забрать', coins = 0 } = {}) {
    const list = best(res);
    if (!list.length) { onDone && onDone(); return; }
    const stage = $('.po-stage', el), top = list[0];
    const F3 = typeof PackFoil !== 'undefined' ? (el._f3 || await foil(el, null, RCOL[top.c.rar])) : null;   // 02.01: сцена вскрытия (js/packfoil.js)
    if (F3) F3.tear();
    // 1) лучшая карточка выходит крупно
    el.dataset.phase = 'walk';
    setCol(el, RCOL[top.c.rar]);
    $('.po-k', el).textContent = top.isNew ? 'Новая карточка' : 'Повтор';
    const nm = $('.po-name', el); nm.textContent = Cards.RAR[top.c.rar].n; nm.classList.toggle('long', nm.textContent.length > 13); slam(nm);
    $('.po-steps', el).innerHTML = '';
    const big = innerHeight > innerWidth ? Math.min(270, Math.floor(innerWidth * 0.68)) : Math.min(240, Math.floor(innerWidth * 0.4), Math.floor((innerHeight - 70) / 1.55)); // 19.12: стоя — крупно // лёжа карточка влезает по высоте
    stage.innerHTML = `<div class="po-walk"><div class="po-flip" style="--w:${big}px"><div class="po-back ${top.c.rar}"><b>ДЖ</b></div><div class="po-front">${Cards.html(top.c, { w: big })}</div></div>
      <div class="po-tag ${top.isNew ? 'new' : ''}">${top.isNew ? 'Новая' : `+${top.coins} <i class="coin"></i>`}</div></div>`;
    if (F3) { const w3 = Math.round(Math.min(innerWidth * 0.74, innerHeight * 0.36)); el.style.setProperty('--w3', w3 + 'px'); $('.po-walk', stage).innerHTML = `<div class="po-c3" style="opacity:0">${Cards.html(top.c, { w: w3 })}</div>${$('.po-tag', stage).outerHTML}`; }
    if (typeof Photos !== 'undefined' && Photos.hydrate) Photos.hydrate(stage);
    const face = $('.cc-face', stage);
    if (face) {
      face.loading = 'eager'; face.decoding = 'async';
      if (face.decode) await Promise.race([face.decode().catch(() => {}), wait(250)]);
    }
    const special = top.c.rar === 'legend' || top.c.rar === 'jack' || top.c.rar === 'future' || top.c.rar === 'forgotten';
    if (F3) {
      const hero = ORDER.indexOf(top.c.rar) >= ORDER.indexOf('gold'), c3 = $('.po-c3', stage), sk = () => F3.skip(); el.addEventListener('pointerdown', sk);
      await F3.reveal({ flag: top.c.flag, nat: top.c.nat, pos: top.c.pos, r: top.c.r, club: top.c.club || top.c.series || '', crest: Cards.crestOf ? Cards.crestOf(top.c) : '' }, { intro: hero, color: el._f3 ? '' : RCOL[top.c.rar],
        card: () => { c3.style.opacity = 1; anim(c3, [{ transform: 'perspective(900px) translateY(70px) rotateY(89deg) rotateZ(-6deg) scale(.68)', opacity: 0.2 }, { transform: 'perspective(900px) translateY(0) rotateY(-8deg) scale(1.06)', opacity: 1, offset: 0.72 }, { transform: 'perspective(900px) none', opacity: 1 }], { duration: 820, easing: 'cubic-bezier(.25,.75,.3,1)' }); } });
      el.removeEventListener('pointerdown', sk);
    } else {
    const flip = $('.po-flip', stage);
    // выход как в FC: золото и выше — сначала страна, позиция, клуб, потом карточка
    if (ORDER.indexOf(top.c.rar) >= ORDER.indexOf('gold') || ['jg', 'ps', 'psp', 'ny'].includes(top.c.rar)) { await walkIntro(el, top.c, special); } // 20.12: 3D-игрок из выхода убран по решению пользователя — простое лицо модели выглядело странно
    // подъём и прозрачность — у обёртки, поворот — у самой карточки: так 3D не сплющивается
    const dur = special ? 1500 : 1000;
    anim($('.po-walk', stage), [{ transform: 'translateY(60vh) scale(.4)', opacity: 0 }, { transform: 'translateY(-4vh) scale(1.08)', opacity: 1, offset: 0.75 }, { transform: 'none', opacity: 1 }], { duration: dur, easing: 'cubic-bezier(.2,.8,.2,1)' });
    anim(flip, [{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(360deg)', offset: 0.75 }, { transform: 'rotateY(540deg)' }], { duration: dur, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' });
    if (reduce) flip.style.transform = 'rotateY(180deg)';
    Sound.play('kick');
    await wait(special ? 1250 : 800);
    flash(el, special); haptic(special ? 'ok' : 'pop');
    Sound.play(special ? 'goal' : top.c.rar === 'gold' ? 'coin' : 'token');
    // Вспышка и звук отмечают редкость без десятков дополнительных частиц.
    }
    $('.po-tag', stage).classList.add('on');
    const hint = $('.po-hint', el); hint.textContent = list.length > 1 ? `Нажми, чтобы увидеть все ${list.length}` : 'Нажми, чтобы продолжить';
    await tapOnce(el);
    hint.textContent = '';
    if (list.length === 1) return finish(el, list, { onDone, take, coins });
    // 2) все карточки: 9 на странице, дальше стрелки или свайп; нажатие на карточку — крупно (02.01)
    const from = ($('.po-c3', stage) || $('.po-front', stage) || stage).getBoundingClientRect();
    if (F3) F3.calm();
    el.dataset.phase = 'grid'; setCol(el, el._f3 ? el.style.getPropertyValue('--rc') : RCOL[top.c.rar]);
    const n = list.length, PER = 9, pages = Math.ceil(n / PER), nNew = list.filter((x) => x.isNew).length, dup = list.reduce((a, x) => a + (x.isNew ? 0 : x.coins), 0);
    const head = document.createElement('div'); head.className = 'po-gh';
    head.innerHTML = `<small>${n} ${plural(n, 'карточка', 'карточки', 'карточек')}</small><b>${nNew ? `Новых: ${nNew}` : 'Новых нет'}</b>${dup || coins ? `<em>${[dup ? `За повторы +${dup}` : '', coins ? `${dup ? 'в' : 'В'} паке +${coins}` : ''].filter(Boolean).join(', ')} <i class="coin"></i></em>` : ''}`;
    $('.po-top', el).after(head);
    const pgr = document.createElement('div'); pgr.className = 'po-pgr'; if (pages > 1) { pgr.innerHTML = '<button aria-label="Назад">‹</button><span></span><button aria-label="Вперёд">›</button>'; $('.po-foot', el).prepend(pgr); }
    let pg = 0, busy = false, done = () => {}, lock = 0;
    async function page(k, dir) {
      if (busy || k < 0 || k >= pages) return; busy = true; pg = k;
      const part = list.slice(k * PER, k * PER + PER), m = part.length, land = innerWidth > innerHeight, cols = land ? (m <= 5 ? m : Math.ceil(m / 2)) : m <= 2 ? m : m === 4 ? 2 : 3, rows = Math.ceil(m / cols);
      const W = Math.min(innerWidth, land ? 1000 : 520) * 0.95 - 12, free = innerHeight - head.offsetHeight - (pages > 1 ? 142 : 100) - 8 * (rows - 1);
      const w = Math.floor(Math.min((W - 7 * (cols - 1)) / cols, (free / rows - 22) / 1.46, 190));
      if (pages > 1) { const [a, b] = pgr.querySelectorAll('button'); $('span', pgr).textContent = `${k + 1} / ${pages}`; a.disabled = !k; b.disabled = k === pages - 1; }
      stage.innerHTML = `<div class="po-grid po-pg9" style="--cw:${w}px"><div style="display:flex;flex-wrap:wrap;justify-content:center;gap:8px 7px;width:${w * cols + 7 * (cols - 1) + 1}px">${part.map((x, i) => `<button class="po-cell ${x.c.rar}" data-i="${k * PER + i}" aria-label="${esc(x.c.name)}">${Cards.html(x.c, { w })}${x.isNew ? '<em>Новая</em>' : `<em class="dup"><i class="coin"></i> +${x.coins}</em>`}</button>`).join('')}</div></div>`;
      if (typeof Photos !== 'undefined' && Photos.hydrate) Photos.hydrate(stage);
      const cells = [...stage.querySelectorAll('.po-cell')], step = dir ? 35 : 80;
      const an = cells.map((c, j) => {
        if (!j && !dir) { const r = c.firstElementChild.getBoundingClientRect(), s0 = from.width / r.width; c.style.zIndex = 2; return anim(c, [{ transform: `translate(${from.left + from.width / 2 - r.left - r.width / 2}px, ${from.top + from.height / 2 - r.top - r.height / 2}px) scale(${s0})` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,.8,.25,1)' }); }
        return anim(c, [{ transform: `perspective(600px) translate(${dir * innerWidth * 0.3}px, ${dir ? 0 : 48}px) rotateY(70deg) scale(.74)`, opacity: 0 }, { transform: 'perspective(600px) none', opacity: 1 }], { duration: 430, delay: (dir ? 0 : 120) + j * step, easing: 'cubic-bezier(.2,.8,.25,1.02)', fill: 'backwards' }); }).filter(Boolean);
      if (!reduce) cells.forEach((c, j) => setTimeout(() => { if (an.length && an[j] && an[j].playState !== 'finished') (typeof PackFoil !== 'undefined' ? PackFoil.play('deal') : 0); }, (dir ? 60 : 200) + j * step));
      const skip = () => { lock = performance.now() + 360; an.forEach((a) => a.finish()); }; stage.addEventListener('pointerdown', skip, { once: true });
      if (an.length) await Promise.all(an.map((a) => a.finished.catch(() => {})));
      stage.removeEventListener('pointerdown', skip); busy = false; done();
    }
    let x0 = 0, y0 = 0;
    stage.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; });
    stage.addEventListener('pointerup', (e) => { const d = x0 - e.clientX; if (Math.abs(d) > 45 && Math.abs(d) > Math.abs(y0 - e.clientY)) { lock = performance.now() + 360; page(pg + Math.sign(d), Math.sign(d)); } });
    stage.addEventListener('click', (e) => {
      const c = e.target.closest('.po-cell'); if (!c || busy || performance.now() < lock) return; const x = list[+c.dataset.i], z = document.createElement('div'); z.className = 'po-zoom';
      z.innerHTML = `${Cards.html(x.c, { w: Math.round(Math.min(innerWidth * 0.78, innerHeight * 0.42)) })}<b>${esc(x.c.name)}</b>`; el.appendChild(z); if (typeof Photos !== 'undefined' && Photos.hydrate) Photos.hydrate(z);
      anim(z, [{ opacity: 0 }, { opacity: 1 }], { duration: 160 }); z.onclick = () => z.remove();
    });
    pgr.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && !b.disabled) page(pg + (b === pgr.lastElementChild ? 1 : -1), b === pgr.lastElementChild ? 1 : -1); });
    await page(0, 0);
    return finish(el, list, { onDone, take, coins });
  }
  // сцена вскрытия на слое: cover — номер обложки; пока грузится, плоский пак не показываем, не вышло — он вернётся
  async function foil(el, cover, color) {
    if (typeof PackFoil === 'undefined' || reduce || !PackFoil.can()) return null;
    if (cover !== null) el.classList.add('s3w');
    const f = await PackFoil.mount(el, { cover: cover === null ? null : pimg(cover, 'xxl'), color, wait: cover === null ? 900 : 2200 }).catch(() => null);
    el.classList.remove('s3w'); if (f) el.classList.add('s3'); return f;
  }
  // три удара перед карточкой: флаг, позиция, эмблема клуба (нажатие пропускает)
  async function walkIntro(el, c, special) {
    if (reduce) return;
    const box = document.createElement('div'); box.className = 'po-wi'; el.appendChild(box);
    let skip = false; const sk = () => { skip = true; }; el.addEventListener('pointerdown', sk);
    const cr = Cards.crestOf ? Cards.crestOf(c) : '';
    const beats = [
      `<span class="po-wi-flag">${esc(c.flag || '🏳️')}</span><b>${esc(c.nat || '')}</b>`,
      `<span class="po-wi-pos">${esc(c.pos || '')}</span><b>Позиция</b>`,
      cr ? `<img class="po-wi-crest" src="${esc(cr)}" alt=""><b>${esc(c.club || c.series || '')}</b>` : `<span class="po-wi-pos">${c.r}</span><b>${esc(c.club || c.series || 'Рейтинг')}</b>`,
    ];
    for (const html of beats) {
      if (skip) break;
      box.innerHTML = `<div class="po-wi-beat">${html}</div>`;
      flash(el, false); Sound.play('kick'); haptic('tap');
      await wait(special ? 900 : 700);
    }
    el.removeEventListener('pointerdown', sk);
    box.remove();
  }
  // ---------- выход 3D-игрока (assets3d/player.glb, PlayerKit) ----------
  // После флага, позиции и клуба: игрок в форме своего клуба выбегает из глубины к камере и встаёт, потом карточка.
  // Модель грузится заранее (prepMan), не успела или нет WebGL — шаг пропускается, выход идёт как раньше.
  let manReady = null;
  function prepMan() {
    if (manReady || reduce || typeof PlayerKit === 'undefined' || typeof Arena3D === 'undefined' || !Arena3D.supported()) return manReady;
    manReady = Arena3D.three().then(() => PlayerKit.load()).catch(() => { manReady = null; return null; });
    return manReady;
  }
  async function walkMan(el, c, special) {
    if (c.model3d || c.walkout) return;   // у героев (Балотелли) свой выход и своя модель
    const ready = prepMan(); if (!ready) return;
    const g = await Promise.race([ready, wait(1500).then(() => null)]); if (!g) return;
    const box = document.createElement('div'); box.className = 'po-wi po-man'; el.appendChild(box);
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { box.remove(); return; }
    renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    Object.assign(renderer.domElement.style, { width: '100%', height: '100%', display: 'block' });   // размер — по слою, каждый кадр
    let lw = 0, lh = 0;
    renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
    box.appendChild(renderer.domElement);
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 2, 0.1, 60);
    const rim = new THREE.Color(RCOL[c.rar] || '#ffffff');
    scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x203020, 0.85));
    const key = new THREE.DirectionalLight(0xfff4e0, 1.2); key.position.set(2, 4, 5); scene.add(key);
    const back = new THREE.DirectionalLight(rim, 1.6); back.position.set(-1, 3, -4); scene.add(back);
    // пятно света под ногами в цвет редкости
    const glowC = document.createElement('canvas'); glowC.width = glowC.height = 128; const gx = glowC.getContext('2d'), gr = gx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); gx.fillStyle = gr; gx.fillRect(0, 0, 128, 128);
    const spot = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(glowC), color: rim, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
    spot.rotation.x = -Math.PI / 2; spot.position.y = 0.01; scene.add(spot);
    // бег — анимация Mixamo «jog» (есть в модели с 28.10), в старой модели — два кадра run/run2
    const p = PlayerKit.make(g, PlayerKit.forCard(c), 'stand'); scene.add(p);
    if (p.userData.lod) p.userData.lod.pin = true; // стадион меню считает LOD по своей камере — тут игрок крупно, всегда полная модель
    if (PlayerKit.photoFace) await Promise.race([PlayerKit.photoFace(p, c).catch(() => false), wait(700)]); // 20.12: лицо, кожа и причёска — с фото карточки
    const has = (n) => !!THREE.AnimationClip.findByName(g.animations, n), live = has('jog');
    if (live) PlayerKit.play(p, 'jog', { fade: 0, speed: 1.35 });
    let last = performance.now();
    let skip = false; const sk = () => { skip = true; }; el.addEventListener('pointerdown', sk);
    flash(el, false); Sound.play('kick');
    const RUN = special ? 1300 : 1000, HOLD = special ? 900 : 700, t0 = performance.now();
    await new Promise((done) => {
      const frame = (now) => {
        const t = now - t0, k = Math.min(1, t / RUN), e = 1 - Math.pow(1 - k, 2.2);
        p.userData.mixer.update(Math.min(0.05, (now - last) / 1000)); last = now;
        if (t < RUN && !skip) {
          if (!live) PlayerKit.play(p, Math.floor(t / 150) % 2 ? 'run2' : 'run', { fade: 0 });
          p.position.set(0, live ? 0 : Math.abs(Math.sin(t / 150 * Math.PI)) * 0.06, -9 + 9 * e);
          cam.position.set(0.5, 1.3 - 0.15 * e, 5.8); cam.lookAt(0, 1.15, -1.5 + 1.5 * e);
        } else {
          if (!p.userData.stood) { p.userData.stood = true; PlayerKit.play(p, 'stand', { fade: live ? 0.3 : 0 }); p.position.set(0, 0, 0); haptic(special ? 'ok' : 'pop'); }
          const h = Math.min(1, (t - RUN) / 600);
          cam.position.set(0.5 - 0.3 * h, 1.15, 5.8 - 0.8 * h); cam.lookAt(0, 1.15, 0);   // во весь рост, голова ниже заголовка
          if (skip || t > RUN + HOLD) { done(); return; }
        }
        const w = box.clientWidth || innerWidth, h = box.clientHeight || innerHeight;
        if (w !== lw || h !== lh) { renderer.setSize(w, h, false); lw = w; lh = h; }
        cam.aspect = w / Math.max(1, h); cam.updateProjectionMatrix();
        renderer.render(scene, cam);
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
    el.removeEventListener('pointerdown', sk);
    anim(box, [{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' }); await wait(200);
    PlayerKit.dispose(p); spot.geometry.dispose(); spot.material.map.dispose(); spot.material.dispose();
    renderer.dispose(); if (renderer.forceContextLoss) renderer.forceContextLoss();   // у телефона мало WebGL-контекстов
    box.remove();
  }

  // купленный пак: сначала сам пак крупно, нажатие — тряска и разрыв, потом карточки
  async function packIntro(el, lv, name, look = lv) {
    const stage = $('.po-stage', el);
    el.dataset.phase = 'pack'; setCol(el, PCOL(lv));
    $('.po-k', el).textContent = 'Твой пак'; const nm = $('.po-name', el); nm.textContent = name || LV[lv].name; nm.classList.toggle('long', nm.textContent.length > 13); slam(nm);
    stage.innerHTML = `<div class="po-pack" data-lv="${lv}">${art(look, 'xxl')}</div>`;
    const packEl = $('.po-pack', stage), hint = $('.po-hint', el);
    anim(packEl, [{ transform: 'translateY(50vh) rotateX(40deg) scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 700, easing: 'cubic-bezier(.2,1,.3,1)' });
    hint.textContent = 'Нажми на пак, чтобы открыть';
    const f3 = foil(el, look, PCOL(lv));
    await tapOnce(el);
    hint.textContent = '';
    if ((el._f3 = await f3)) { el._f3.tear(); return; }
    await crack(el, packEl);
    await wait(320);
  }
  // мяч-пак (4.11): тряска с разгорающимися трещинами, потом мяч разлетается на куски со вспышкой
  // 22.12: фольга — пак дрожит, верхняя полоска отрывается слева направо, изнутри бьёт свет, пакет уходит вниз
  async function tear(el, packEl) {
    const b = $('.fpk-b', packEl), f = $('.fpk-f', packEl), im = $('.fpk-img', packEl);
    packEl.classList.add('ripping'); Sound.play('tap'); haptic('tap');
    anim(b, [0, -2.5, 3, -3.5, 3.5, -2, 0].map((d) => ({ transform: `rotate(${d}deg) scale(${1 + Math.abs(d) * 0.012})` })), { duration: 420 });
    await wait(430);
    const CL = 13.5, CR = 8.5, body = im.cloneNode(), top = im.cloneNode(), light = document.createElement('i'), slit = document.createElement('i');
    body.className = 'rip-body'; top.className = 'rip-top'; light.className = 'rip-light'; slit.className = 'rip-slit';
    body.style.clipPath = `polygon(0 ${CL}%, 100% ${CR}%, 100% 100%, 0 100%)`; top.style.clipPath = `polygon(0 0, 100% 0, 100% ${CR}%, 0 ${CL}%)`; slit.style.top = `${(CL + CR) / 2}%`; light.style.bottom = `${100 - CL}%`;
    f.style.visibility = 'hidden'; b.append(light, body, top, slit);
    Sound.play('kick'); haptic('pop');
    anim(slit, [{ clipPath: 'inset(-20px 100% -20px 0)' }, { clipPath: 'inset(-20px 0 -20px 0)' }], { duration: 300, easing: 'ease-in', fill: 'both' });
    anim(top, [{ transform: 'none' }, { transform: 'translate(2%, -1%) rotate(-5deg)', offset: 0.45 }, { transform: 'translate(75%, -34%) rotate(38deg)', opacity: 1, offset: 0.8 }, { transform: 'translate(110%, -30%) rotate(70deg)', opacity: 0 }], { duration: 820, easing: 'ease-in-out', fill: 'both' });
    if (reduce) top.style.display = 'none';
    await wait(330);
    light.classList.add('on'); haptic('ok');
    if (typeof FX !== 'undefined') { const r = b.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top + r.height * 0.12, 26, true); }
    await wait(430);
    flash(el, true); Sound.play('goal');
    anim(body, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(70%) scale(.86)', opacity: 0 }], { duration: 420, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'both' });
    if (reduce) body.style.display = 'none';
    await wait(260); light.classList.remove('on'); slit.remove(); packEl.classList.add('burst');
  }
  async function crack(el, packEl) {
    if ($('.fpk.foil', packEl)) return tear(el, packEl);
    packEl.classList.add('charge'); Sound.play('kick'); haptic('tap');
    // 23.11: трещины по швам — светящиеся линии цвета редкости растут на каждом толчке, потом мяч разлетается
    const b = $('.fpk-b', packEl), f = $('.fpk-f', packEl), im = $('.fpk-img', packEl);
    let cr = null;
    if (!reduce && b) { cr = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); cr.setAttribute('viewBox', '0 0 100 100'); cr.setAttribute('class', 'po-crack');
      let sd = Math.floor(Math.random() * 1e6); const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
      const paths = []; for (let k = 0; k < 6; k++) { let x = 50, y = 58, a = (k / 6) * 6.283 + rnd(), d = `M${x} ${y}`; for (let j = 0; j < 4; j++) { a += (rnd() - 0.5) * 0.9; x += Math.cos(a) * (7 + rnd() * 6); y += Math.sin(a) * (7 + rnd() * 6); d += ` L${x.toFixed(1)} ${y.toFixed(1)}`; } paths.push(d); }
      cr.innerHTML = paths.map((d, k) => `<path d="${d}" pathLength="1" style="--d:${k}"/>`).join(''); b.appendChild(cr); }
    const grow = (n) => { if (cr) cr.style.setProperty('--g', n); };
    grow(.35); await wait(330); haptic('tap'); grow(.7); await wait(330); haptic('pop'); grow(1); await wait(300);
    if (cr) cr.remove();
    const box = document.createElement('i'); box.className = 'po-shards'; b.appendChild(box);
    const W = b.offsetWidth, N = reduce ? 0 : 10, a0 = Math.random() * 6.28;
    for (let i = 0; i < N; i++) {
      const a1 = a0 + (i / N) * 6.283, a2 = a0 + ((i + 1) / N) * 6.283, pt = (a) => `${50 + Math.cos(a) * 95}% ${60 + Math.sin(a) * 60}%`;
      const sh = document.createElement('img'); sh.src = im.src; sh.alt = ''; sh.style.clipPath = `polygon(50% 60%, ${pt(a1)}, ${pt((a1 + a2) / 2)}, ${pt(a2)})`; box.appendChild(sh);
      const m = (a1 + a2) / 2, d = W * (0.9 + Math.random() * 0.8);
      anim(sh, [{ transform: 'none', opacity: 1 }, { transform: `translate(${Math.cos(m) * d}px, ${Math.sin(m) * d + W * 0.5}px) rotate(${(Math.random() - 0.5) * 260}deg) scale(.7)`, opacity: 0 }],
        { duration: 780 + Math.random() * 300, easing: 'cubic-bezier(.15,.75,.35,1)', fill: 'forwards' });
    }
    packEl.classList.remove('charge'); packEl.classList.add('burst'); f.style.visibility = 'hidden';
    flash(el, true); Sound.play('goal'); haptic('ok');
    if (!reduce) { const r = f.getBoundingClientRect(); [0, 120].forEach((d) => { const rg = document.createElement('i'); rg.className = 'po-ring'; rg.style.left = `${r.left + r.width / 2}px`; rg.style.top = `${r.top + r.height * 0.6}px`; rg.style.animationDelay = `${d}ms`; el.appendChild(rg); setTimeout(() => rg.remove(), 1000 + d); }); }
    if (typeof FX !== 'undefined') { const r = f.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top + r.height * 0.6, 26, true); }
  }
  // одна награда злого мяча — монеты, лаймовые очки, очки пропуска или пак — крупно, с лучами и всплеском
  async function showPrize(el, p, onDone) {
    const stage = $('.po-stage', el), K = typeof Eco !== 'undefined' && Eco.on() ? Eco.K() : 1, F = (v) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    el.dataset.phase = 'prize'; el.classList.add('prize');
    const [art, big, sub, col] = p.coins ? [`<span class="pz-coins">${'<i class="coin"></i>'.repeat(5)}</span>`, `+${F(p.coins * K)}`, 'монет', '#ffd23c']
      : p.lime ? ['<i class="lime pz-lime"></i>', `+${F(p.lime)}`, 'лаймовых очков прокачки', '#c6ff3d']
      : p.xp ? ['<span class="pz-xp">★</span>', `+${p.xp}`, 'очков пропуска', '#7fd8ff']
      : [`<img class="pz-pk" src="img/packs/fp${p.pack}-360.webp?v=f1" alt="">`, LV[p.pack].name, 'откроется следом', LV[p.pack].css];
    setCol(el, col);
    $('.po-k', el).textContent = 'Злой мяч'; const nm = $('.po-name', el); nm.textContent = sub.toUpperCase(); nm.classList.remove('long'); slam(nm);
    stage.innerHTML = `<div class="po-prize"><i class="pz-rays"></i><span class="pz-art">${art}</span><b class="pz-n">${esc(big)}</b><small>${esc(sub)}</small></div>`;
    anim($('.pz-art', stage), [{ transform: 'scale(.2) rotate(-40deg)', opacity: 0 }, { transform: 'scale(1.25) rotate(8deg)', opacity: 1, offset: 0.6 }, { transform: 'none' }], { duration: 700, easing: 'cubic-bezier(.2,1.3,.4,1)' });
    anim($('.pz-n', stage), [{ transform: 'translateY(30px) scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 500, delay: 250, easing: 'cubic-bezier(.2,1.4,.4,1)', fill: 'backwards' });
    flash(el, true); Sound.play(p.coins ? 'coin' : 'goal'); haptic('ok');
    if (typeof FX !== 'undefined') setTimeout(() => { const a = $('.pz-art', stage); if (a) { const r = a.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top + r.height / 2, 20, true); } }, 350);
    await wait(500);
    finish(el, [], { onDone, take: 'Забрать', coins: 0 });
  }
  function finish(el, list, { onDone, take, coins }) {
    const dup = list.reduce((s, x) => s + x.coins, 0);
    el.dataset.phase = 'done';
    $('.po-sum', el).innerHTML = [dup ? `<span>Повторы <b>+${dup}</b> <i class="coin"></i></span>` : '', coins ? `<span>В паке <b>+${coins}</b> <i class="coin"></i></span>` : ''].join('');
    const b = $('.po-take', el); b.textContent = take; b.hidden = false;
    anim(b, [{ transform: 'translateY(30px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 360, easing: 'cubic-bezier(.2,1,.3,1)' });
    b.onclick = () => { close(el); onDone && onDone(); };
  }
  const slam = (nm) => { nm.classList.remove('slam'); void nm.offsetWidth; nm.classList.add('slam'); const el = nm.closest('.po'), g = el && $('.po-ghost', el); if (g) { g.textContent = nm.textContent; g.style.setProperty('--n', Math.max(6, nm.textContent.length)); g.classList.remove('slam'); void g.offsetWidth; g.classList.add('slam'); } };
  const tapOnce = (el) => new Promise((r) => { const f = (e) => { if (e.target.closest('.po-x')) return; el.removeEventListener('pointerup', f); r(); }; setTimeout(() => el.addEventListener('pointerup', f), 250); });
  function close(el) { if (el.classList.contains('out')) return; Cover.off(); el.classList.add('out'); if (el._f3) el._f3.stop(); setTimeout(() => el.remove(), 320); }

  // ---------- сам пак ----------
  // contents(level) → { coins, cards:[keys] }; commit(got) записывает награду и возвращает [{c,isNew,coins}]
  async function drop({ gift = false, title = '', minLevel = 0, contents, commit, onStart, onTake, onDone, label = '', angry = false, level: fixed, keep = false } = {}) {
    const final = fixed !== undefined ? fixed : Math.max(minLevel, typeof window.__packLv === 'number' ? window.__packLv : rollLevel());
    PIMG.forEach((_, i) => { if (i >= minLevel && i <= final) new Image().src = pimg(i, 'xxl'); }); // смена редкости без мигания
    const got = contents ? contents(final) : { coins: 0, cards: [] };
    const el = layer('pack');
    let level = minLevel, started = false, busy = false, opened = false;
    setCol(el, PCOL(level));
    el.dataset.phase = 'pack';
    $('.po-k', el).textContent = title || (gift ? 'Подарок · пак дня' : 'Пак дня');
    $('.po-name', el).textContent = LV[level].name; $('.po-ghost', el).textContent = LV[level].name; el.classList.add('meter');
    $('.po-steps', el).innerHTML = LV.map((l, i) => `<i style="--c:${PCOL(i)}" class="${i <= level ? 'on' : ''}"></i>`).join('');
    const stage = $('.po-stage', el);
    stage.innerHTML = `<div class="po-pack" data-lv="${level}">${art(level, 'xxl', false, !!angry)}</div>`;
    const hint = $('.po-hint', el); hint.textContent = 'Жми на пак — редкость может вырасти';
    const packEl = $('.po-pack', stage), f3 = angry ? Promise.resolve(null) : foil(el, level, PCOL(level)).then((f) => (el._f3 = f));
    const AIMG = 'img/packs/angry-360.webp?v=a2';
    if (angry) { el.classList.add('angry'); const im = $('.fpk-img', packEl); im.src = AIMG; im.parentNode.style.webkitMaskImage = im.parentNode.style.maskImage = `url(${AIMG})`; }
    anim(packEl, [{ transform: 'translateY(50vh) rotateX(40deg) scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 700, easing: 'cubic-bezier(.2,1,.3,1)' });
    $('.po-x', el).onclick = () => { if (!started) close(el); }; if (keep) $('.po-x', el).hidden = true; // награда уже выдана — пак надо открыть

    function setLevel(lv) {
      level = lv;
      setCol(el, PCOL(lv));
      const f = $('.fpk', packEl); f.className = f.className.replace(/\bp\d\b/, 'p' + lv); $('.fpk-f em', packEl).textContent = LV[lv].short; const im = $('.fpk-img', packEl); if (im && !angry) { im.src = pimg(lv, 'xxl'); im.parentNode.style.webkitMaskImage = im.parentNode.style.maskImage = `url(${pimg(lv, 'xxl')})`; }
      const nm = $('.po-name', el); nm.textContent = LV[lv].name; slam(nm);
      $$('.po-steps i', el).forEach((s, i) => s.classList.toggle('on', i <= lv));
      el.classList.toggle('jackson', lv === 4);
    }
    async function tap() {
      if (busy || opened) return;
      busy = true;
      const F = await f3;
      if (!started) { started = true; $('.po-x', el).hidden = true; onStart && onStart(); }
      if (level === final && F) { opened = true; hint.textContent = ''; F.tear(); return showCards(el, commit ? commit(got) : [], { coins: got.coins, take: 'Забрать', onDone: () => { onTake && onTake(got); onDone && onDone(got); } }); }
      Sound.play('kick'); haptic('tap');
      if (level < final) {
        if (F) F.level(pimg(level + 1, 'xxl'), PCOL(level + 1));
        else if (!angry) anim($('.fpk-b', packEl), [{ transform: 'none' }, { transform: 'translateY(-26px) rotateY(180deg) scale(1.06)', offset: 0.5 }, { transform: 'rotateY(360deg)' }], { duration: 620, easing: 'cubic-bezier(.4,0,.2,1)' });
        else anim($('.fpk-b', packEl), [{ transform: 'none' }, { transform: 'translateY(-34px) rotate(-200deg) scale(.9)', offset: 0.45 }, { transform: 'translateY(4px) rotate(-360deg) scale(1.08, .9)', offset: 0.8 }, { transform: 'rotate(-360deg)' }], { duration: 620, easing: 'cubic-bezier(.4,0,.2,1)' });
        await wait(300);
        setLevel(level + 1); if (!F) flash(el, level >= 3);
        Sound.play(level === 4 ? 'whistle' : level >= 3 ? 'goal' : 'coin'); haptic(level >= 3 ? 'ok' : 'pop');
        if (level === 4 && typeof confetti === 'function') confetti();
        await wait(380);
        hint.textContent = level < 4 ? 'Жми ещё — пак может стать лучше' : 'Нажми, чтобы открыть';
        busy = false;
        return;
      }
      opened = true; hint.textContent = '';
      // тряска с трещинами, мяч разлетается, вспышка
      await crack(el, packEl);
      const res = commit ? commit(got) : [];
      await wait(320);
      const done = () => { onTake && onTake(got); onDone && onDone(got); };
      await showCards(el, res, { coins: got.coins, take: 'Забрать', onDone: done });
    }
    stage.addEventListener('pointerup', (e) => { if (el.dataset.phase === 'pack') tap(); });
    $('.po-hint', el).addEventListener('pointerup', () => { if (el.dataset.phase === 'pack') tap(); });
    return { final };
  }

  // ---------- злой мяч (5.11): отдельная система, как стардропы — своя лестница редкостей, мяч и экран в цвет редкости ----------
  // prize(lv) → награда; commit(p) → результат карточек (если внутри карточка)
  const AR = [{ n: 'Редкий', c: '#3fd94a', h: 120 }, { n: 'Сверхредкий', c: '#2f8cff', h: 215 }, { n: 'Эпический', c: '#b14bff', h: 285 },
    { n: 'Мифический', c: '#ff3b3b', h: 0 }, { n: 'Легендарный', c: '#ffd23c', h: 48 }];
  const AW = [50, 28, 14, 6, 2];
  async function angry({ title = 'Злой мяч', prize, commit, onStart, onDone } = {}) {
    let x = Math.random() * AW.reduce((a, b) => a + b, 0), final = 0; while ((x -= AW[final]) > 0 && final < 4) final++;
    if (typeof window.__angryLv === 'number') final = window.__angryLv;
    const el = layer('pack angry2'); let level = 0, busy = false, opened = false, started = false;
    el.dataset.phase = 'pack';
    const stage = $('.po-stage', el);
    stage.innerHTML = `<div class="po-pack" data-lv="0">${art(0, 'xxl', false, true)}</div>`;
    const packEl = $('.po-pack', stage), im = $('.fpk-img', packEl), AIMG = 'img/packs/angry-360.webp?v=a2';
    im.src = AIMG; im.parentNode.style.webkitMaskImage = im.parentNode.style.maskImage = `url(${AIMG})`;
    $('.po-k', el).textContent = title; el.classList.add('meter');
    $('.po-steps', el).innerHTML = AR.map((a, i) => `<i style="--c:${a.c}" class="${i <= 0 ? 'on' : ''}"></i>`).join('');
    const paint = () => { const a = AR[level]; setCol(el, a.c); el.style.setProperty('--ah', a.h + 'deg'); const nm = $('.po-name', el); nm.textContent = a.n; slam(nm);
      el.querySelectorAll('.po-steps i').forEach((st, i) => st.classList.toggle('on', i <= level)); };
    paint();
    anim(packEl, [{ transform: 'translateY(50vh) scale(.5) rotate(-30deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 700, easing: 'cubic-bezier(.2,1,.3,1)' });
    $('.po-x', el).onclick = () => { if (!started) close(el); };
    async function tap() {
      if (busy || opened) return; busy = true;
      if (!started) { started = true; $('.po-x', el).hidden = true; onStart && onStart(); }
      Sound.play('kick'); haptic('tap');
      if (level < final) {
        anim($('.fpk-b', packEl), [{ transform: 'none' }, { transform: 'translateY(-40px) rotate(-200deg) scale(.9)', offset: 0.45 }, { transform: 'translateY(4px) rotate(-360deg) scale(1.1, .88)', offset: 0.8 }, { transform: 'rotate(-360deg)' }], { duration: 620, easing: 'cubic-bezier(.4,0,.2,1)' });
        await wait(300); level++; paint(); flash(el, level >= 3);
        Sound.play(level >= 3 ? 'goal' : 'coin'); haptic(level >= 3 ? 'ok' : 'pop');
        if (level === 4 && typeof confetti === 'function') confetti();
        await wait(380); busy = false; return;
      }
      opened = true;
      await crack(el, packEl);
      const p = prize(level), res = commit ? commit(p) : [];
      await wait(700);
      if (res.length) return showCards(el, res, { take: 'Забрать', onDone });
      showPrize(el, p, onDone);
    }
    stage.addEventListener('pointerup', () => { if (el.dataset.phase === 'pack') tap(); });
  }

  // одиночные награды (покупка, ИПК, дорога трофеев): сразу выход карточки
  // opts.pack — уровень купленного пака: тогда сначала открываем сам пак
  async function reveal(res, onDone, opts = {}) {
    if (!res || !res.length) { onDone && onDone(); return; }
    const el = layer('cards');
    $('.po-x', el).hidden = true;
    if (typeof opts.pack === 'number') await packIntro(el, Math.max(0, Math.min(4, opts.pack)), opts.name, opts.art);
    // 22.11: из каждого пака — ещё и лаймовые очки прокачки (ECON.lime.pack по уровню), плашка после карточек
    let done = onDone;
    if (typeof opts.pack === 'number' && typeof Lime !== 'undefined' && ECON.lime.pack) {
      const [a, b] = ECON.lime.pack[Math.max(0, Math.min(4, opts.pack))], v = a + Math.floor(Math.random() * (b - a + 1));
      done = (...x) => { Promise.resolve(Lime.add(v, 'pack')).then((got) => { if (got && typeof Notify !== 'undefined') Notify.lime(got); }); if (onDone) onDone(...x); };
    }
    showCards(el, res, { onDone: done, take: res.length > 1 ? 'В коллекцию' : 'Отлично' });
  }

  return { LV, art, drop, reveal, rollLevel, angry, AR };
})();
