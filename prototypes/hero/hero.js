// «Голевой момент» (прототип, 20.12): режим уровней в духе «нарисуй пас». Телефон стоя, камера за спиной атаки.
// Палец от мяча: линия к партнёру — пас по этой линии, линия к воротам — удар (изгиб линии = подкрутка).
// Соперник рядом с линией перехватывает, вратарь прыгает за мячом. Звёзды: гол — 1, в пределах паса — 2, идеально — 3.
// Поле: x — поперёк (−34…34), z — от линии ворот соперника (0) к центру (52). Ворота 7,32 × 2,44 на z = 0.
'use strict';
(() => {
  const $ = (s) => document.querySelector(s);
  const HW = 34, HL = 56, GW = 3.66, GH = 2.44, R = 0.11;
  // ---------- уровни и сюжет — js/storydata.js (те же данные у вкладки «История») ----------
  const LEVELS = STORY.LEVELS, Q = new URLSearchParams(location.search), EMBED = Q.get('embed') === '1' && parent !== window, SND = Q.get('snd') !== '0';
  const tell = (m) => { if (EMBED) parent.postMessage(m, location.origin); };
  let SIM = false; // tools/story-check.js: проверка уровней без анимаций, звука и окон
  // награды (решение 20.12, тестовая версия): впервые за звезду уровня — 1★ 100 монет, 2★ +150, 3★ +250 и 20 лаймовых очков;
  // у некоторых уровней — приз за первое прохождение. Копятся в localStorage 'jg.hero.pending', игра забирает при возвращении.
  const STAR_PRIZE = [null, { coins: 100 }, { coins: 150 }, { coins: 250, lime: 20 }];
  const SAVE = 'hero.proto.v2';
  const prog = (() => { try { return JSON.parse(localStorage.getItem(SAVE)) || { stars: {}, paid: {} }; } catch (e) { return { stars: {}, paid: {} }; } })();
  prog.paid = prog.paid || {};
  const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(prog)); } catch (e) { /* без памяти */ } };
  function grant(g) {
    try { const k = 'jg.hero.pending', cur = JSON.parse(localStorage.getItem(k) || '{}'); ['coins', 'lime', 'balls'].forEach((x) => { if (g[x]) cur[x] = (cur[x] || 0) + g[x]; }); localStorage.setItem(k, JSON.stringify(cur)); } catch (e) { /* без памяти */ }
  }

  // ---------- сцена: вечерний матч под прожекторами ----------
  const gl = $('#gl'), ink = $('#ink'), ix = ink.getContext('2d');
  const ren = new THREE.WebGLRenderer({ canvas: gl, antialias: true, powerPreference: 'high-performance' });
  ren.setPixelRatio(Math.min(2, devicePixelRatio || 1)); ren.outputEncoding = THREE.sRGBEncoding; ren.toneMapping = THREE.ACESFilmicToneMapping; ren.toneMappingExposure = 1.08;
  ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap; ren.physicallyCorrectLights = false;
  const scene = new THREE.Scene(); const SKY = 0x0d1b3a; scene.background = new THREE.Color(SKY); scene.fog = new THREE.Fog(SKY, 80, 200);
  const cam = new THREE.PerspectiveCamera(46, 1, 0.1, 400);
  // небо: градиентный купол (сумерки) + отражения неба на игроках и мяче (PMREM из sky.webp матча)
  let skyPaint = null;
  (() => {
    const c = document.createElement('canvas'); c.width = 16; c.height = 256; const x = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    skyPaint = (st) => { const g = x.createLinearGradient(0, 0, 0, 256); st.forEach(([o, k]) => g.addColorStop(o, k)); x.fillStyle = g; x.fillRect(0, 0, 16, 256); t.needsUpdate = true; };
    skyPaint([[0, '#060b1c'], [0.42, '#13285a'], [0.5, '#3c5e9e'], [0.53, '#1a2a4a'], [1, '#0a1226']]);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false })); dome.position.y = -20; scene.add(dome);
    new THREE.TextureLoader().load('../shot/assets/sky.webp', (tx) => { tx.mapping = THREE.EquirectangularReflectionMapping; tx.encoding = THREE.sRGBEncoding; const pm = new THREE.PMREMGenerator(ren); scene.environment = pm.fromEquirectangular(tx).texture; pm.dispose(); });
  })();
  // свет: мягкое небо, тёплый «ключ» прожектора с тенью, холодный контровой со стороны ворот
  const hemi = new THREE.HemisphereLight(0xb8ccff, 0x1a3418, 0.42); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe9c8, 1.9); sun.position.set(-40, 75, 85); sun.target.position.set(0, 0, 26); scene.add(sun.target); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 280 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; scene.add(sun);
  const rim = new THREE.DirectionalLight(0x8fb8ff, 0.8); rim.position.set(30, 40, -40); scene.add(rim);

  // газон: текстура травы (ambientCG Grass003 из матча) + полосы стрижки + разметка, всё в одной канве
  const groundM = new THREE.MeshLambertMaterial({ color: 0x0d2207 }); // земля за полем: без отражений неба (от них светилась)
  const grassMat = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, color: 0xffffff, envMapIntensity: 0.3 });
  (() => {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 2048; const x = c.getContext('2d');
    const sx = c.width / (HW * 2 + 12), sz = c.height / (HL + 12), X = (m) => (m + HW + 6) * sx, Z = (m) => (m + 6) * sz;
    const paint = (img) => {
      x.globalAlpha = 1; x.fillStyle = '#2f8f3c'; x.fillRect(0, 0, c.width, c.height);
      if (img) { const tile = document.createElement('canvas'); tile.width = tile.height = 256; tile.getContext('2d').drawImage(img, 0, 0, 256, 256); x.globalAlpha = 0.9; x.filter = 'saturate(1.35) brightness(.95) contrast(1.1)'; x.fillStyle = x.createPattern(tile, 'repeat'); x.fillRect(0, 0, c.width, c.height); x.filter = 'none'; }
      x.globalAlpha = 0.14; for (let i = 0; i < 14; i++) { if (i % 2) continue; x.fillStyle = '#0a2a08'; x.fillRect(0, Z(i * (HL / 14)), c.width, (HL / 14) * sz + 1); }
      // тёплое пятно прожектора по центру штрафной, к краям темнее
      x.globalAlpha = 1; const vg = x.createRadialGradient(X(0), Z(14), 40, X(0), Z(20), c.width * 0.75); vg.addColorStop(0, 'rgba(255,240,200,.10)'); vg.addColorStop(1, 'rgba(0,10,0,.35)'); x.fillStyle = vg; x.fillRect(0, 0, c.width, c.height);
      grassT.needsUpdate = true;
    };
    const grassT = new THREE.CanvasTexture(c); grassT.encoding = THREE.sRGBEncoding; grassT.anisotropy = Math.min(16, ren.capabilities.getMaxAnisotropy());
    grassMat.map = grassT; paint(null);
    const im = new Image(); im.onload = () => paint(im); im.src = '../shot/assets/grass3.webp';
    const nm = new THREE.TextureLoader().load('../shot/assets/grass3_n.webp'); nm.wrapS = nm.wrapT = THREE.RepeatWrapping; nm.repeat.set(26, 22); grassMat.normalMap = nm; grassMat.normalScale.set(0.35, 0.35);
    // разметка — отдельными полосами (в текстуре на телефоне линии мылились и рвались)
    const lineM = new THREE.MeshStandardMaterial({ color: 0xf4f7f0, roughness: 0.8, envMapIntensity: 0.2, polygonOffset: true, polygonOffsetFactor: -4 }), LW = 0.12, Y = 0.012;
    const seg = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0), m = new THREE.Mesh(new THREE.PlaneGeometry(LW, l + LW), lineM); m.rotation.set(-Math.PI / 2, 0, -Math.atan2(x1 - x0, z1 - z0)); m.position.set((x0 + x1) / 2, Y, (z0 + z1) / 2); m.receiveShadow = true; scene.add(m); };
    const rect = (x0, z0, w, h) => { seg(x0, z0, x0 + w, z0); seg(x0 + w, z0, x0 + w, z0 + h); seg(x0 + w, z0 + h, x0, z0 + h); seg(x0, z0 + h, x0, z0); };
    const arc = (cx, cz, r, a0, a1) => { const g = new THREE.RingGeometry(r - LW / 2, r + LW / 2, 64, 1, a0, a1 - a0), m = new THREE.Mesh(g, lineM); m.rotation.x = -Math.PI / 2; m.position.set(cx, Y, cz); m.receiveShadow = true; scene.add(m); };
    const dot = (cx, cz) => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.2, 20), lineM); m.rotation.x = -Math.PI / 2; m.position.set(cx, Y, cz); scene.add(m); };
    rect(-HW, 0, HW * 2, 52.5); rect(-20.16, 0, 40.32, 16.5); rect(-9.16, 0, 18.32, 5.5); dot(0, 11); dot(0, 52.5);
    // RingGeometry лежит в плоскости XY; после поворота на −90° по X угол θ смотрит: 0 — вдоль +x, π/2 — к −z (к воротам)
    const a = Math.acos(5.5 / 9.15); arc(0, 11, 9.15, -Math.PI / 2 - a, -Math.PI / 2 + a); // концы ровно на линии штрафной (z = 16,5)
    arc(0, 52.5, 9.15, 0, Math.PI); arc(-HW, 0, 1, -Math.PI / 2, 0); arc(HW, 0, 1, Math.PI, Math.PI * 1.5);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2 + 12, HL + 12), grassMat); m.rotation.x = -Math.PI / 2; m.position.set(0, 0, HL / 2); m.receiveShadow = true; scene.add(m);
    const g = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), groundM); g.rotation.x = -Math.PI / 2; g.position.set(0, -0.03, 60); g.receiveShadow = true; scene.add(g);
  })();

  // стадион: трибуны с болельщиками за воротами и по бокам, рекламные щиты, мачты прожекторов со свечением
  const STAD = new THREE.Group(), LAMPS = new THREE.Group(), STANDS = [];
  ((scene) => {
    // болельщики: плитка 30 × 20 м, 34 точки на метр по обеим осям (раньше по высоте было втрое меньше — фигуры вытягивались)
    const crowd = (() => { const c = document.createElement('canvas'); c.width = 1024; c.height = 700; const x = c.getContext('2d'); x.fillStyle = '#10172c'; x.fillRect(0, 0, 1024, 700);
      const PAL = ['#b9d64a', '#c9ccd4', '#3b56a8', '#a83240', '#c9a23c', '#5d667c', '#dcdee2', '#2c3654', '#424c68', '#7a8296'], SK = ['#d9a883', '#c08a64', '#8a5a3e', '#e6bc9a'], RN = 17, rh = 700 / RN;
      for (let r = 0; r < RN; r++) { const Y = r * rh; x.fillStyle = r % 2 ? '#1a2340' : '#17203a'; x.fillRect(0, Y, 1024, rh - 3);
        for (let k = 0; k < 56; k++) { if (Math.random() < 0.1) continue; const X = (k + 0.5 + (r % 2) * 0.5) * (1024 / 56) + Math.random() * 3 - 1.5, y = Y + 14 + Math.random() * 4; x.fillStyle = PAL[(Math.random() * PAL.length) | 0];
          x.beginPath(); x.moveTo(X - 8, Y + rh - 3); x.lineTo(X - 7.5, y + 9); x.quadraticCurveTo(X, y + 3, X + 7.5, y + 9); x.lineTo(X + 8, Y + rh - 3); x.fill();
          x.fillStyle = SK[(Math.random() * SK.length) | 0]; if (Math.random() < 0.12) { x.fillRect(X - 9, y - 9, 3, 17); x.fillRect(X + 6, y - 9, 3, 17); } x.beginPath(); x.arc(X, y, 5, 0, 7); x.fill(); x.fillStyle = ['#241a14', '#3a2a1c', '#6a4a2a', '#1a1a1e'][(Math.random() * 4) | 0]; x.beginPath(); x.arc(X, y - 1.5, 5, Math.PI, 0); x.fill(); } }
      const g = x.createLinearGradient(0, 0, 0, 700); g.addColorStop(0, 'rgba(4,8,20,.55)'); g.addColorStop(1, 'rgba(4,8,20,0)'); x.fillStyle = g; x.fillRect(0, 0, 1024, 700);
      const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t; })();
    const stand = (w, x0, z0, ry) => { const t = crowd.clone(); t.needsUpdate = true; t.repeat.set(w / 30, 1);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 20), new THREE.MeshStandardMaterial({ map: t, roughness: 1, color: 0xb8c0d8 }));
      m.position.set(x0, 9, z0); m.rotation.set(-0.62, ry, 0, 'YXZ'); scene.add(m); STANDS.push(m);
      const base = new THREE.Mesh(new THREE.BoxGeometry(w, 1.4, 0.6), new THREE.MeshStandardMaterial({ color: 0x0f1830 })); base.position.set(x0, 0.7, z0 + Math.cos(ry) * 7.6 + 0); base.rotation.y = ry; };
    stand(130, 0, -14, 0); stand(110, -HW - 14, 40, Math.PI / 2); stand(110, HW + 14, 40, -Math.PI / 2);
    // щиты
    const boards = [];
    const ad = document.createElement('canvas'); ad.width = 2048; ad.height = 128; const ax = ad.getContext('2d');
    const adT = new THREE.CanvasTexture(ad); adT.encoding = THREE.sRGBEncoding; adT.wrapS = THREE.RepeatWrapping; adT.anisotropy = 8;
    const adDraw = () => { const gr = ax.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#1a2f78'); gr.addColorStop(1, '#0c1a4a'); ax.fillStyle = gr; ax.fillRect(0, 0, 2048, 128);
      ax.font = '900 64px "Inter Tight", "Arial Black", sans-serif'; ax.textBaseline = 'middle'; ['JACKSON GAMES', '@OLDJACKSONS'].forEach((t, i) => { ax.fillStyle = i ? '#c6ff3d' : '#ffd23c'; const w = ax.measureText(t).width, sc = Math.min(1, 940 / w); ax.save(); ax.translate(40 + i * 1024, 68); ax.scale(sc, 1); ax.fillText(t, 0, 0); ax.restore(); }); adT.needsUpdate = true; boards.forEach((t) => { t.needsUpdate = true; }); };
    adDraw(); if (document.fonts) document.fonts.load('900 64px "Inter Tight"').then(adDraw).catch(() => {});
    const board = (w, x0, z0, ry) => { const t = adT.clone(); t.needsUpdate = true; t.repeat.set(w / 16, 1); boards.push(t); const b = new THREE.Mesh(new THREE.PlaneGeometry(w, 1), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); b.position.set(x0, 0.5, z0); b.rotation.y = ry; scene.add(b); };
    // за щитами — тёмная дорожка до трибун (без неё светилась земля)
    [[0, -8.5, 140, 9, 0], [-HW - 9, 40, 9, 120, 0], [HW + 9, 40, 9, 120, 0]].forEach(([x0, z0, w, d]) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: 0x03060d })); f.rotation.x = -Math.PI / 2; f.position.set(x0, 0.01, z0); scene.add(f); });
    board(80, 0, -4, 0); board(70, -HW - 4, 30, Math.PI / 2); board(70, HW + 4, 30, -Math.PI / 2);
    // прожекторы: мачта, яркий диск со свечением (спрайт)
    const gc = document.createElement('canvas'); gc.width = gc.height = 128; const gx = gc.getContext('2d'), rg = gx.createRadialGradient(64, 64, 0, 64, 64, 64);
    rg.addColorStop(0, 'rgba(255,252,240,1)'); rg.addColorStop(0.2, 'rgba(255,236,190,.6)'); rg.addColorStop(1, 'rgba(255,220,160,0)'); gx.fillStyle = rg; gx.fillRect(0, 0, 128, 128);
    const glowT = new THREE.CanvasTexture(gc);
    [[-HW - 22, -12], [HW + 22, -12], [-HW - 22, 70], [HW + 22, 70]].forEach(([x0, z0]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.7, 34, 8), new THREE.MeshStandardMaterial({ color: 0x3a4460, metalness: 0.4, roughness: 0.6 })); pole.position.set(x0, 17, z0); LAMPS.add(pole);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(7, 3.4, 0.6), new THREE.MeshBasicMaterial({ color: 0xfff6dc })); panel.position.set(x0, 35, z0); panel.lookAt(0, 0, 26); LAMPS.add(panel);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: 0xfff2d0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); sp.position.set(x0, 35, z0); sp.scale.set(30, 30, 1); LAMPS.add(sp);
    });
  })(STAD);
  scene.add(STAD, LAMPS);

  // ---------- двор (глава 1) и район (глава 2): панельные дома, сетка-забор, деревья, стена с надписью ----------
  const YARD = new THREE.Group(), FENCE = new THREE.Group(), ARENA = new THREE.Group(); scene.add(YARD, FENCE, ARENA);
  (() => {
    let sd = 7; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    const houseT = (wall, lit) => { const c = document.createElement('canvas'); c.width = 512; c.height = 512; const x = c.getContext('2d'); x.fillStyle = wall; x.fillRect(0, 0, 512, 512);
      for (let r = 0; r < 8; r++) for (let k = 0; k < 8; k++) { const X = k * 64, Y = r * 64; x.strokeStyle = 'rgba(0,0,0,.16)'; x.lineWidth = 2; x.strokeRect(X, Y, 64, 64); const on = rnd() < lit; x.fillStyle = '#eef0ee'; x.fillRect(X + 13, Y + 13, 38, 36); x.fillStyle = on ? '#ffd88a' : ['#4b5f78', '#5b7190', '#3f5068'][(rnd() * 3) | 0]; x.fillRect(X + 16, Y + 16, 15, 30); x.fillRect(X + 33, Y + 16, 15, 30);
        if (k % 4 === 1) { x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(X + 6, Y + 38, 52, 20); x.fillStyle = ['#b9c4cf', '#c9b79a', '#a9bfae'][(rnd() * 3) | 0]; x.fillRect(X + 8, Y + 36, 48, 18); } }
      const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
    const HM = YARD.userData.houses = [];
    const T = ['#cfc6b4', '#b9c3c9', '#d2b79c'].map((w) => houseT(w, 0.16)), roofM = new THREE.MeshStandardMaterial({ color: 0x4a4f58, roughness: 1 });
    const house = (x, z, w, h, d, k) => { const m = (n, v) => { const t = T[k].clone(); t.needsUpdate = true; t.repeat.set(n, v); const q = new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, envMapIntensity: 0.2 }); HM.push(q); return q; }, f = m(w / 24, h / 24), s2 = m(d / 24, h / 24); const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [s2, s2, roofM, roofM, f, f]); b.position.set(x, h / 2, z); YARD.add(b); };
    house(-46, -34, 44, 27, 12, 0); house(4, -40, 40, 33, 12, 1); house(50, -34, 40, 27, 12, 2); house(-64, 22, 12, 27, 60, 1); house(66, 26, 12, 30, 64, 0); house(-20, -62, 34, 48, 14, 2); house(32, -66, 30, 54, 14, 0);
    const trunk = new THREE.MeshStandardMaterial({ color: 0x5a4332, roughness: 1 }), leaf = [0x16300c, 0x21400f, 0x34480f].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, flatShading: true }));
    for (let i = 0; i < 26; i++) { const side = i % 3, x = side === 0 ? -60 + rnd() * 120 : (side === 1 ? -1 : 1) * (45 + rnd() * 6), z = side === 0 ? -16 - rnd() * 6 : -8 + rnd() * 60, h = 4 + rnd() * 3; const g = new THREE.Group(), tr = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, h * 0.6, 6), trunk); tr.position.y = h * 0.3; g.add(tr);
      for (let k = 0; k < 3; k++) { const l = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5 + rnd() * 0.9, 1), leaf[(rnd() * 3) | 0]); l.position.set(rnd() * 1.6 - 0.8, h * 0.62 + k * 0.9, rnd() * 1.6 - 0.8); g.add(l); } g.position.set(x, 0, z); FENCE.add(g); }
    // забор-сетка и бетонная стена с граффити за воротами
    const fc = document.createElement('canvas'); fc.width = fc.height = 64; const fx = fc.getContext('2d'); fx.strokeStyle = '#cfd6dd'; fx.lineWidth = 4; fx.beginPath(); fx.moveTo(0, 0); fx.lineTo(64, 64); fx.moveTo(64, 0); fx.lineTo(0, 64); fx.stroke();
    const net = (w, x, z, ry) => { const t = new THREE.CanvasTexture(fc); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / 0.7, 4 / 0.7); t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 4), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })); m.position.set(x, 3, z); m.rotation.y = ry; FENCE.add(m);
      for (let k = 0; k <= w / 6; k++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 5, 6), trunk); const o = -w / 2 + k * 6; p.position.set(x + Math.cos(ry) * o, 2.5, z - Math.sin(ry) * o); FENCE.add(p); } };
    net(92, 0, -7, 0); net(78, -HW - 8, 31, Math.PI / 2); net(78, HW + 8, 31, Math.PI / 2);
    const wc = document.createElement('canvas'); wc.width = 2048; wc.height = 128; const wx = wc.getContext('2d'), wt = new THREE.CanvasTexture(wc); wt.encoding = THREE.sRGBEncoding; wt.anisotropy = 8;
    const wall = () => { wx.fillStyle = '#9aa0a3'; wx.fillRect(0, 0, 2048, 128); for (let i = 0; i < 17; i++) { wx.fillStyle = i % 2 ? '#a5abae' : '#90969a'; wx.fillRect(i * 128, 0, 122, 128); } wx.font = 'italic 900 88px "Inter Tight", sans-serif'; wx.textBaseline = 'middle'; wx.lineJoin = 'round'; wx.lineWidth = 14;
      [['СТАРИКИ ДЖЕКСОНЫ', 700, '#ff9a3d'], ['НАШ ДВОР', 120, '#c6ff3d'], ['НЕ ПАРКОВАТЬ', 1640, '#ffffff']].forEach(([t, X, k]) => { wx.save(); wx.translate(X, 66); if (t !== 'СТАРИКИ ДЖЕКСОНЫ') wx.scale(0.62, 0.8); wx.strokeStyle = '#1b2333'; wx.strokeText(t, 0, 0); wx.fillStyle = k; wx.fillText(t, 0, 0); wx.restore(); }); wt.needsUpdate = true; };
    wall(); if (document.fonts) document.fonts.load('italic 900 88px "Inter Tight"').then(wall).catch(() => {});
    const w = new THREE.Mesh(new THREE.PlaneGeometry(56, 1.7), new THREE.MeshStandardMaterial({ map: wt, roughness: 1, envMapIntensity: 0.3 })); w.position.set(0, 0.85, -6.6); FENCE.add(w);
    // финал: второй ярус трибун и вспышки фотоаппаратов
    STANDS.slice(0, 3).forEach((m) => { const u = m.clone(); u.position.y += 17; const n = new THREE.Vector3(0, 0, 1).applyEuler(new THREE.Euler(0, m.rotation.y, 0)); u.position.addScaledVector(n, -14); ARENA.add(u); });
    const N = 90, pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) { pos[i * 3] = rnd() * 120 - 60; pos[i * 3 + 1] = 5 + rnd() * 22; pos[i * 3 + 2] = -14 - pos[i * 3 + 1] * 0.7; }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const pts = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.1, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); ARENA.add(pts); ARENA.userData.flash = pts;
  })();
  // площадка главы: небо, свет, газон, что стоит вокруг
  const THEMES = {
    1: { sky: [[0, '#4a7fb8'], [0.38, '#9cc3dc'], [0.49, '#ffd9a0'], [0.53, '#d9a878'], [1, '#7a6a58']], fog: 0xd9c3a4, sun: [0xffd9a0, 2.1, -60, 42, 60], hemi: [0xcfe2ff, 0x5a6a3a, 0.62], rim: 0.35, grass: 0xf2e2b4, exp: 1.02, yard: 1, fence: 1, house: 0xc9a27a },
    2: { sky: [[0, '#141d3f'], [0.4, '#3b3f78'], [0.5, '#c97a6a'], [0.53, '#4a3a55'], [1, '#141a2c']], fog: 0x3a3557, sun: [0xffe2c0, 1.75, -40, 75, 85], hemi: [0xaab4f0, 0x24402a, 0.48], rim: 0.9, grass: 0xf0f4dc, exp: 1.05, yard: 1, house: 0x3a3560, stad: 0.5, lamps: 1 },
    3: { sky: [[0, '#060b1c'], [0.42, '#13285a'], [0.5, '#3c5e9e'], [0.53, '#1a2a4a'], [1, '#0a1226']], fog: 0x0d1b3a, sun: [0xffe9c8, 1.9, -40, 75, 85], hemi: [0xb8ccff, 0x1a3418, 0.42], rim: 0.8, grass: 0xffffff, exp: 1.08, stad: 1, lamps: 1 },
    4: { sky: [[0, '#0a0618'], [0.4, '#2a1457'], [0.5, '#7a3fae'], [0.53, '#241340'], [1, '#0b0716']], fog: 0x1c1038, sun: [0xfff0d8, 2.0, 30, 80, 80], hemi: [0xc9b4ff, 0x1a3418, 0.45], rim: 1.2, grass: 0xf4f6ff, exp: 1.12, stad: 1, lamps: 1, arena: 1 },
  };
  let themeN = 0;
  function theme(n) {
    if (themeN === n) return; themeN = n; const T = THEMES[n] || THEMES[3];
    skyPaint(T.sky); scene.fog.color.setHex(T.fog); sun.color.setHex(T.sun[0]); sun.intensity = T.sun[1]; sun.position.set(T.sun[2], T.sun[3], T.sun[4]); hemi.color.setHex(T.hemi[0]); hemi.groundColor.setHex(T.hemi[1]); hemi.intensity = T.hemi[2]; rim.intensity = T.rim;
    grassMat.color.setHex(T.grass); ren.toneMappingExposure = T.exp; (YARD.userData.houses || []).forEach((m) => m.color.setHex(T.house || 0xffffff)); YARD.visible = !!T.yard; FENCE.visible = !!T.fence; STAD.visible = !!T.stad; LAMPS.visible = !!T.lamps; ARENA.visible = !!T.arena;
    STANDS.forEach((m) => { m.scale.y = T.stad || 1; m.position.y = 9 * (T.stad || 1); });
  }
  // ворота: стойки и перекладина, задняя рама, сетка (клетка видна и издалека), тени
  const goalG = new THREE.Group(); scene.add(goalG);
  (() => {
    const wm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.1 }), fm = new THREE.MeshStandardMaterial({ color: 0xd8dce4, roughness: 0.5 }), r = 0.065, D = 2.2;
    const bar = (a, b, rr, mat) => { const l = a.distanceTo(b), m = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr, l, 12), mat); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); m.castShadow = true; goalG.add(m); };
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    bar(V(-GW, 0, 0), V(-GW, GH, 0), r, wm); bar(V(GW, 0, 0), V(GW, GH, 0), r, wm); bar(V(-GW - r, GH, 0), V(GW + r, GH, 0), r, wm);
    bar(V(-GW, GH, 0), V(-GW, GH * 0.8, -D), 0.035, fm); bar(V(GW, GH, 0), V(GW, GH * 0.8, -D), 0.035, fm);
    bar(V(-GW, GH * 0.8, -D), V(-GW, 0, -D), 0.035, fm); bar(V(GW, GH * 0.8, -D), V(GW, 0, -D), 0.035, fm); bar(V(-GW, GH * 0.8, -D), V(GW, GH * 0.8, -D), 0.035, fm);
    bar(V(-GW, 0.02, 0), V(-GW, 0.02, -D), 0.03, fm); bar(V(GW, 0.02, 0), V(GW, 0.02, -D), 0.03, fm); bar(V(-GW, 0.02, -D), V(GW, 0.02, -D), 0.03, fm);
    const nc = document.createElement('canvas'); nc.width = nc.height = 32; const nx = nc.getContext('2d'); nx.strokeStyle = 'rgba(255,255,255,.95)'; nx.lineWidth = 3; nx.strokeRect(0, 0, 32, 32);
    const net = (w, h) => { const t = new THREE.CanvasTexture(nc); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / 0.14, h / 0.14); t.anisotropy = 8;
      return new THREE.MeshStandardMaterial({ map: t, alphaMap: t, transparent: true, alphaTest: 0.25, side: THREE.DoubleSide, roughness: 0.9, color: 0xeef2ff }); };
    const quad = (pts, w, h) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); const m = new THREE.Mesh(g, net(w, h)); m.castShadow = true; goalG.add(m); };
    quad([[-GW, 0, -D], [GW, 0, -D], [GW, GH * 0.8, -D], [-GW, GH * 0.8, -D]], GW * 2, GH * 0.8);           // задняя
    quad([[-GW, GH * 0.8, -D], [GW, GH * 0.8, -D], [GW, GH, 0], [-GW, GH, 0]], GW * 2, D);                   // крыша
    quad([[-GW, 0, 0], [-GW, 0, -D], [-GW, GH * 0.8, -D], [-GW, GH, 0]], D, GH);                            // бока
    quad([[GW, 0, -D], [GW, 0, 0], [GW, GH, 0], [GW, GH * 0.8, -D]], D, GH);
  })();
  // мяч
  const ball = (window.Arena3D && Arena3D.ball) ? Arena3D.ball('classic', R) : new THREE.Mesh(new THREE.SphereGeometry(R, 24, 16), new THREE.MeshStandardMaterial({ color: 0xffffff }));
  ball.castShadow = true; scene.add(ball);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.95, 40), new THREE.MeshBasicMaterial({ color: 0xc6ff3d, transparent: true, opacity: 0.85, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; scene.add(ring);

  // ---------- игроки: модель матча 3 на 3 (Mixamo Ch38, ../shot/assets/player.glb) с записанными движениями ----------
  // Форма перекрашивается умножением цвета футболки, шорт и гетр (складки из текстуры остаются). Движения с перемещением
  // (разбег, сейв) сделаны «на месте»: перемещение таза вынуто, игрока двигаем сами — так он точно приходит к мячу.
  let C = null; // { scene, clips: {имя: клип}, hit: {имя: {t, d}} }
  const KIT = { us: { shirt: '#c2f52e', shorts: '#2a352c', socks: '#c2f52e' }, them: { shirt: '#d8263c', shorts: '#f2f2f2', socks: '#d8263c' }, gk: { shirt: '#ffd23c', shorts: '#1a1d26', socks: '#ffd23c' } };
  const PART = { Ch38_Shirt: 'shirt', Ch38_Shorts: 'shorts', Ch38_Socks: 'socks' };
  async function loadCh38() {
    await PlayerKit.load('../../'); // загрузчики GLTF и SkeletonUtils
    const { MeshoptDecoder } = await import('../balotelli/vendor/meshopt_decoder.module.js'); await MeshoptDecoder.ready;
    const g = await new Promise((ok, bad) => new THREE.GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load('../shot/assets/player.glb', ok, undefined, bad));
    const src = (n) => g.animations.find((a) => a.name === n);
    const inPlace = (c, axes) => { c = c.clone(); const hp = c.tracks.find((t) => /Hips\.position$/.test(t.name)); if (hp) { const v = hp.values; for (let i = 3; i < v.length; i += 3) axes.forEach((k) => { v[i + k] = v[k]; }); } return c; };
    const fwd = (c, t) => { const hp = c.tracks.find((tr) => /Hips\.position$/.test(tr.name)), T = hp.times, v = hp.values; let i = T.findIndex((x) => x >= t); if (i < 0) i = T.length - 1; return (v[i * 3 + 1] - v[1]) * 0.01; };
    const clips = {}, hit = {};
    const add = (name, from, axes) => { const c = src(from); if (c) { clips[name] = inPlace(c, axes); clips[name].name = name; } return c; };
    add('idle', 'soccer_idle', [0, 1]); add('gk_idle', 'goalkeeper_idle', [0, 1]) || add('gk_idle', 'soccer_idle', [0, 1]);
    const st = add('strike', 'strike_foward_jog', [0, 1]); if (st) hit.strike = { t: 0.48, d: fwd(st, 0.48) };
    add('pass', 'kick_soccerball_2', [0, 1]); hit.pass = { t: 0.44, d: 0 };
    add('receive', 'receive_soccerball', [0, 1]); add('jog', 'jog_forward', [0, 1]); add('slide', 'soccer_tackle', [0, 1, 2]) || add('slide', 'soccer_tackle_2', [0, 1, 2]);
    add('dive', 'goalkeeper_diving_save', [0, 1]); hit.dive = { t: 0.8 };
    g.scene.traverse((o) => { if (o.isMesh) { o.material.metalness = 0; o.material.metalnessMap = null; o.material.roughness = 0.75; o.material.envMapIntensity = 0.6; } });
    C = { scene: g.scene, clips, hit };
  }
  function man(team, i) {
    const p = new THREE.Group();
    if (C) {
      const m = THREE.SkeletonUtils.clone(C.scene), kit = KIT[team];
      m.traverse((o) => { if (!o.isMesh) return; o.material = o.material.clone(); if (team === 'us' && i === 0 && o.name === 'Ch38_Body') o.material.color.set(0x5c4034).convertSRGBToLinear().multiplyScalar(1.5); const part = PART[o.name]; if (part) o.material.color.set(kit[part]).convertSRGBToLinear(); o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; });
      p.add(m); p.userData.model = m; p.userData.mixer = new THREE.AnimationMixer(m); p.userData.act = {};
      anim(p, team === 'gk' ? 'gk_idle' : 'idle', { loop: true, fade: 0, at: (i * 1.7) % 5 });
    } else { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.7, 10), new THREE.MeshStandardMaterial({ color: KIT[team].shirt })); b.position.y = 0.9; b.castShadow = true; p.add(b); }
    p.userData.team = team; scene.add(p); return p;
  }
  // включить движение: плавный переход от прежнего; once — после конца вернуться к стойке
  function anim(p, name, { loop = false, fade = 0.15, at = 0, speed = 1 } = {}) {
    const mx = p.userData.mixer; if (!mx || !C.clips[name]) return null;
    const A = p.userData.act[name] || (p.userData.act[name] = mx.clipAction(C.clips[name]));
    const prev = p.userData.cur; A.reset(); A.time = at; A.timeScale = speed; A.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); A.clampWhenFinished = true; A.enabled = true; A.play();
    if (prev && prev !== A) { if (fade) prev.crossFadeTo(A, fade, false); else prev.stop(); }
    p.userData.cur = A; p.userData.back = loop ? 0 : (C.clips[name].duration - at) / speed; return A;
  }
  const idleOf = (p) => (p.userData.team === 'gk' ? 'gk_idle' : 'idle');
  const play = (p, n, o) => (C ? anim(p, n, o) : null);

  // ---------- звук: синтез WebAudio (без файлов) — удар, пас, сетка, свисток, рёв трибун ----------
  const SFX = (() => {
    let ac = null, noiseB = null, crowd = null;
    const ctx = () => { if (!SND) return null; if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ac = new A(); const n = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; noiseB = n; } if (ac.state === 'suspended') ac.resume(); return ac; };
    const noise = (a, t, dur, f0, f1, q, vol, type = 'bandpass') => { const s = a.createBufferSource(); s.buffer = noiseB; const f = a.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); const g = a.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(f); f.connect(g); g.connect(a.destination); s.start(t, Math.random()); s.stop(t + dur + 0.05); };
    const tone = (a, t, dur, f0, f1, vol, type = 'sine') => { const o = a.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); const g = a.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.05); };
    return {
      unlock: () => ctx(),
      kick(power = 1) { const a = ctx(); if (!a) return; const t = a.currentTime; tone(a, t, 0.16, 150 * power + 60, 45, 0.9 * power); noise(a, t, 0.07, 2600, 700, 1.2, 0.5 * power); noise(a, t, 0.03, 6000, 3000, 0.8, 0.25); },
      post() { const a = ctx(); if (!a) return; const t = a.currentTime; tone(a, t, 0.5, 1250, 1180, 0.35, 'triangle'); tone(a, t, 0.3, 2900, 2700, 0.14); },
      net() { const a = ctx(); if (!a) return; const t = a.currentTime; noise(a, t, 0.45, 5200, 900, 0.7, 0.35); noise(a, t + 0.04, 0.3, 1800, 600, 1, 0.25); },
      whistle() { const a = ctx(); if (!a) return; const t = a.currentTime; [0, 0.32].forEach((d, i) => { const o = a.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(2900, t + d); const l = a.createOscillator(); l.frequency.value = 38; const lg = a.createGain(); lg.gain.value = 90; l.connect(lg); lg.connect(o.frequency); const g = a.createGain(); g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(0.22, t + d + 0.02); g.gain.setValueAtTime(0.22, t + d + (i ? 0.5 : 0.2)); g.gain.linearRampToValueAtTime(0, t + d + (i ? 0.56 : 0.25)); o.connect(g); g.connect(a.destination); o.start(t + d); l.start(t + d); o.stop(t + d + 0.6); l.stop(t + d + 0.6); }); },
      roar(big = true) { const a = ctx(); if (!a) return; const t = a.currentTime, dur = big ? 3.4 : 1.4; const s = a.createBufferSource(); s.buffer = noiseB; s.loop = true; const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.6; const f2 = a.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = 2400;
        const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(big ? 0.55 : 0.18, t + 0.35); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(f); f.connect(f2); f2.connect(g); g.connect(a.destination); s.start(t); s.stop(t + dur + 0.1); },
      groan() { const a = ctx(); if (!a) return; const t = a.currentTime; noise(a, t, 1.2, 500, 260, 0.8, 0.28); },
    };
  })();
  addEventListener('pointerdown', () => SFX.unlock(), { once: true });

  // ---------- празднование гола: автор бежит к угловому флажку и скользит на коленях, партнёры бегут к нему, конфетти ----------
  let cele = null;
  function celebrate() {
    const p = us[holder], side = ball.position.x >= 0 ? 1 : -1, spot = new THREE.Vector3(side * 18, 0, 9);
    cele = { t: 0, p, spot, slid: false, from: p.position.clone() };
    p.lookAt(spot.x, 0, spot.z); play(p, 'jog', { loop: true, fade: 0.2, speed: 1.35 });
    us.forEach((m) => { if (m === p) return; m.userData.celeFrom = m.position.clone(); m.lookAt(spot.x, 0, spot.z); play(m, 'jog', { loop: true, fade: 0.25, speed: 1.2 }); });
    them.forEach((o) => { if (o.userData.model) play(o, 'idle', { loop: true, fade: 0.3, speed: 0.6 }); });
    confetti();
  }
  function celeTick(dt) {
    if (!cele) return; const c = cele; c.t += dt;
    const runT = 1.6, k = Math.min(1, c.t / runT), to = c.spot.clone().addScaledVector(c.spot.clone().sub(c.from).normalize(), -1.8);
    if (!c.slid) { c.p.position.lerpVectors(c.from, to, k); if (k >= 1) { c.slid = true; play(c.p, 'slide', { fade: 0.1 }); c.slideFrom = c.p.position.clone(); } }
    else { const s = Math.min(1, (c.t - runT) / 0.7); c.p.position.lerpVectors(c.slideFrom, c.spot, 1 - Math.pow(1 - s, 2)); }
    us.forEach((m) => { if (m === c.p || !m.userData.celeFrom) return; const d = m.userData.celeFrom.distanceTo(c.spot), w = Math.min(1, c.t * 6.5 / Math.max(1, d - 2.2)); m.position.lerpVectors(m.userData.celeFrom, c.spot.clone().add(new THREE.Vector3((m.userData.celeFrom.x > c.spot.x ? 1 : -1) * 1.4, 0, 1.2)), w); if (w >= 1 && !m.userData.celeStop) { m.userData.celeStop = true; m.lookAt(c.spot.x, 0, c.spot.z); play(m, 'idle', { loop: true, fade: 0.3, speed: 1.6 }); } });
  }
  function confetti() {
    const cv = $('#conf'), x = cv.getContext('2d'), W = cv.width = innerWidth * devicePixelRatio, H = cv.height = innerHeight * devicePixelRatio, C2 = ['#c6ff3d', '#ffd23c', '#ffffff', '#2f5bd8', '#d8263c'];
    const ps = Array.from({ length: 160 }, () => ({ x: W * (0.2 + Math.random() * 0.6), y: H * 0.42, vx: (Math.random() - 0.5) * 18, vy: -8 - Math.random() * 16, r: 4 + Math.random() * 6, c: C2[(Math.random() * C2.length) | 0], a: Math.random() * 6, va: (Math.random() - 0.5) * 0.4 }));
    let t0 = performance.now();
    const step = (now) => { const t = (now - t0) / 1000; x.clearRect(0, 0, W, H); ps.forEach((p) => { p.vy += 0.55; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c; x.fillRect(-p.r, -p.r * 0.4, p.r * 2, p.r * 0.8); x.restore(); }); if (t < 2.6) requestAnimationFrame(step); else x.clearRect(0, 0, W, H); };
    requestAnimationFrame(step);
  }

  // ---------- состояние уровня ----------
  // Ход игры: время стоит, пока игрок целится; линия от мяча — пас партнёру, пас на ход (в свободную зону — догонит
  // ближайший партнёр), удар (линия к воротам). Пока мяч летит, партнёры делают забегания, защитники смещаются за ними
  // и прессингуют; перехват — если защитник окажется у мяча (навес пролетает над ними). Камеру можно двигать пальцем.
  let L = null, us = [], them = [], gk = null, holder = 0, passes = 0, phase = 'aim', flight = null, gkDive = null, lvI = 0, flags = {}, moves = [];
  function clearLevel() { [...us, ...them, gk].forEach((p) => { if (p) { scene.remove(p); if (p.userData.mixer) p.userData.mixer.stopAllAction(); } }); us = []; them = []; gk = null; moves = []; }
  let lastEnd = '';
  function start(i) {
    clearLevel(); cele = null; lb = null; goalId = finish = null; cutBy = null; trail.length = 0; goalG.scale.z = 1; lvI = i; L = LEVELS[i]; passes = 0; lastEnd = ''; talkQ = null; $('#talk').classList.remove('on'); document.body.classList.remove('talking'); phase = 'aim'; flight = null; gkDive = null; holder = 0; flags = {}; camOff.set(0, 0, 0);
    KIT.them = STORY.CHAPTERS[L.ch - 1].them; if (!SIM) theme(L.ch);
    L.a.forEach(([x, z], k) => { const p = man('us', k); p.position.set(x, 0, z); us.push(p); });
    L.o.forEach(([x, z], k) => { const p = man('them', k); p.position.set(x, 0, z); them.push(p); });
    gk = man('gk', 0); gk.position.set(0, 0, 0.8);
    gkSpot(); faceAll(); putBall();
    if (SIM) return;
    const ch = STORY.CHAPTERS[L.ch - 1]; $('#lvn').textContent = i - ch.from + 1; $('#lvt').textContent = L.t; $('#lvd').textContent = L.d;
    tip(L.tip || 'Веди линию от мяча: к партнёру — пас, к воротам — удар');
    document.body.classList.remove('poster'); $('#res').classList.remove('on'); $('#map').classList.remove('on');
    frameCam(true);
    // завязка уровня — один раз; повтор уровня сразу начинается с игры
    if (L.pre && !(prog.seen || {})[i] && !prog.stars[i]) { phase = 'talk'; frameCam(true); talk(L.pre, () => { (prog.seen = prog.seen || {})[i] = 1; save(); phase = 'aim'; frameCam(true); }); }
  }
  // ---------- диалоги: портрет, имя, реплика печатается по буквам; нажатие — дописать или дальше ----------
  let talkQ = null;
  function talk(lines, done) {
    const el = $('#talk'), slot = { l: $('#tk-l'), r: $('#tk-rr') }, on = { l: '', r: '' }; let n = -1, tm = 0, full = '', shown = 0; const me = talkQ = {};
    // стороны: соперники и молодые справа, остальные слева; если оба на одной стороне — второй встаёт напротив
    const cast = [...new Set(lines.map((x) => x[0]))], side = {}; cast.forEach((w, i) => { let k = STORY.CAST[w].side === 'r' ? 'r' : 'l'; if (i === 1 && k === side[cast[0]]) k = k === 'l' ? 'r' : 'l'; side[w] = k; });
    ['l', 'r'].forEach((k) => { slot[k].className = 'tk-face ' + k; slot[k].innerHTML = ''; });
    const next = () => { n++; if (n >= lines.length) return stop(); const [w, t] = lines[n], c = STORY.CAST[w], k = side[w]; full = t; shown = 0;
      if (on[k] !== w) { on[k] = w; slot[k].innerHTML = STORY.face(w, '../../'); slot[k].classList.remove('in'); void slot[k].offsetWidth; slot[k].classList.add('in'); }
      slot[k].classList.add('say'); slot[k === 'l' ? 'r' : 'l'].classList.remove('say');
      el.style.setProperty('--c', c.c); el.classList.toggle('right', k === 'r'); $('#tk-n').textContent = c.n; $('#tk-r').textContent = c.r; $('#tk-t').textContent = ''; clearInterval(tm);
      const t0 = performance.now(); tm = setInterval(() => { if (talkQ !== me) return clearInterval(tm); shown = Math.min(full.length, Math.ceil((performance.now() - t0) / 18)); $('#tk-t').textContent = full.slice(0, shown); if (shown >= full.length) clearInterval(tm); }, 28); };
    const stop = () => { clearInterval(tm); el.classList.remove('on'); document.body.classList.remove('talking'); el.onclick = null; if (talkQ === me) { talkQ = null; done(); } };
    el.onclick = (e) => { if (e.target.closest('#tk-skip')) return stop(); if (shown < full.length) { shown = full.length; clearInterval(tm); $('#tk-t').textContent = full; } else next(); };
    document.body.classList.add('talking'); el.classList.add('on'); next();
  }
  const gkSpot = () => { const b = us[holder].position; gk.position.x = Math.max(-1.5, Math.min(1.5, (b.x / (b.z + 5)) * 2.6)); }; // стоит на линии «мяч — центр ворот»
  // свои смотрят на ворота, соперники и вратарь — на мяч
  function faceAll() {
    const b = us[holder].position;
    us.forEach((p) => p.lookAt(p.position.x * 0.6, 0, -6));
    them.forEach((p) => p.lookAt(b.x, 0, b.z));
    gk.lookAt(b.x, 0, b.z);
  }
  function putBall() { const p = us[holder].position, f = new THREE.Vector3(); p === undefined || us[holder].getWorldDirection(f); ball.position.set(p.x + f.x * 0.5, R, p.z + f.z * 0.5); ring.position.set(p.x, 0.02, p.z); ring.visible = true; }

  // ---------- камера: за спиной атаки; палец по пустому газону — сдвиг камеры ----------
  const camP = new THREE.Vector3(), camL = new THREE.Vector3(), camOff = new THREE.Vector3();
  const fitCam = new THREE.PerspectiveCamera(), tv = new THREE.Vector3();
  function camFor() {
    const b = phase === 'fly' ? ball.position : us[holder].position;
    const pts = [new THREE.Vector3(b.x, 0, b.z + 2.2), new THREE.Vector3(b.x, 1.8, b.z), new THREE.Vector3(-GW - 1, GH, -1), new THREE.Vector3(GW + 1, GH, -1)];
    us.forEach((p) => { if (p.position.z <= b.z + 1 && Math.hypot(p.position.x - b.x, p.position.z - b.z) < 40) pts.push(new THREE.Vector3(p.position.x, 1.8, p.position.z), new THREE.Vector3(p.position.x, 0, p.position.z + 1)); });
    const c = pts.reduce((a, v) => a.add(v), new THREE.Vector3()).multiplyScalar(1 / pts.length); c.y = 0;
    fitCam.copy(cam); const pitch = THREE.MathUtils.degToRad(36);
    const hx = -b.x, hz = -Math.max(0, b.z), hl = Math.hypot(hx, hz) || 1, wz = Math.min(1, b.z / 30);
    let fx = (hx / hl) * (1 - wz * 0.5), fz = (hz / hl) * (1 - wz * 0.5) - wz * 0.5; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
    const dir = new THREE.Vector3(fx * Math.cos(pitch), -Math.sin(pitch), fz * Math.cos(pitch));
    let d = 12;
    for (let k = 0; k < 60; k++) {
      fitCam.position.copy(c).addScaledVector(dir, -d); fitCam.lookAt(c); fitCam.updateMatrixWorld(); fitCam.updateProjectionMatrix();
      if (pts.every((v) => { tv.copy(v).project(fitCam); return Math.abs(tv.x) < 0.86 && tv.y > -0.74 && tv.y < 0.72; })) break;
      d *= 1.06;
    }
    scene.fog.near = d * 1.4; scene.fog.far = d * 3.5;
    return { P: fitCam.position.clone().add(camOff), L: c.add(camOff) };
  }
  function celeCam() { const c = cele.p.position, L2 = new THREE.Vector3(c.x, 0.9, c.z); return { P: new THREE.Vector3(c.x * 0.7, 4.2, c.z + 8.5), L: L2 }; }
  const shotCam = () => { const b = ball.position; return { P: new THREE.Vector3(b.x * 0.75, 2.6, Math.max(b.z, 0) + 8.5), L: new THREE.Vector3(b.x * 0.6, 1, -1) }; };
  function talkCam() { const c = us[holder].position, a = performance.now() / 9000; scene.fog.near = 60; scene.fog.far = 190; return { P: new THREE.Vector3(c.x + Math.sin(a) * 3.2 + 2, 2.1, c.z + 7.5), L: new THREE.Vector3(c.x * 0.6, 3.4, c.z - 14) }; }
  function frameCam(snap) {
    const T = cele ? celeCam() : phase === 'talk' ? talkCam() : (phase === 'fly' && flight && flight.how.kind === 'shot' && ball.position.z < 13) || (phase === 'over' && lb && lb.r !== 'cut') ? shotCam() : camFor();
    const kk = cele ? 0.14 : panning ? 0.35 : 0.05; if (snap) { camP.copy(T.P); camL.copy(T.L); } else { camP.lerp(T.P, kk); camL.lerp(T.L, kk); }
    cam.position.copy(camP); cam.lookAt(camL);
  }
  function size() { const w = innerWidth, h = innerHeight; ren.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 52 : 40; cam.updateProjectionMatrix(); ink.width = w * devicePixelRatio; ink.height = h * devicePixelRatio; }
  addEventListener('resize', size); size();

  // ---------- палец ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  const toWorld = (cx, cy) => { ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1); ray.setFromCamera(ndc, cam); return ray.ray.intersectPlane(ground, hit) ? hit.clone() : null; };
  const toScreen = (v) => { const p = v.clone().project(cam); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; };
  let path = null, pathT0 = 0, panning = null;
  gl.addEventListener('pointerdown', (e) => {
    if (phase !== 'aim' || panning || path) return;
    const w = toWorld(e.clientX, e.clientY); if (!w) return;
    const [bx, by] = toScreen(ball.position);
    if (Math.hypot(e.clientX - bx, e.clientY - by) < 60) { path = [new THREE.Vector3(ball.position.x, 0, ball.position.z)]; pathT0 = performance.now(); gl.setPointerCapture(e.pointerId); return; }
    panning = { id: e.pointerId, x: e.clientX, y: e.clientY }; gl.setPointerCapture(e.pointerId); // не от мяча — двигаем камеру
  });
  gl.addEventListener('pointermove', (e) => {
    if (panning && e.pointerId === panning.id) {
      const a = toWorld(panning.x, panning.y), b = toWorld(e.clientX, e.clientY); panning.x = e.clientX; panning.y = e.clientY;
      if (a && b) { camOff.add(a.sub(b)); camOff.x = Math.max(-30, Math.min(30, camOff.x)); camOff.z = Math.max(-25, Math.min(30, camOff.z)); camOff.y = 0; }
      return;
    }
    if (!path) return; const w = toWorld(e.clientX, e.clientY); if (!w) return;
    if (w.distanceTo(path[path.length - 1]) > 0.6) path.push(w);
    drawInk();
  });
  const up = (e) => {
    if (panning && e.pointerId === panning.id) { panning = null; return; }
    if (!path) return; const P = path, dur = performance.now() - pathT0; path = null; drawInk(); if (P.length > 3) release(P, dur);
  };
  gl.addEventListener('pointerup', up); gl.addEventListener('pointercancel', up);

  const mateAt = (v, r = 3.2) => { let best = -1, bd = r; us.forEach((p, i) => { if (i === holder) return; const d = Math.hypot(p.position.x - v.x, p.position.z - v.z); if (d < bd) { bd = d; best = i; } }); return best; };
  const runnerFor = (v, len) => { let best = -1, bt = 1e9; const T = len / 16 + 0.5; us.forEach((p, i) => { if (i === holder) return; const t = Math.hypot(p.position.x - v.x, p.position.z - v.z) / 7; if (t < T && t < bt) { bt = t; best = i; } }); return best; };
  const inMouth = (v) => v.z < 4 && Math.abs(v.x) < 8;
  function drawInk() {
    const k = devicePixelRatio; ix.setTransform(k, 0, 0, k, 0, 0); ix.clearRect(0, 0, innerWidth, innerHeight);
    if (!path || path.length < 2) return;
    let len = 0; for (let i = 1; i < path.length; i++) len += path[i].distanceTo(path[i - 1]);
    const end = path[path.length - 1], m = mateAt(end), run = m < 0 && !inMouth(end) ? runnerFor(end, len) : -1, shot = m < 0 && run < 0 && end.z < 25;
    ix.lineCap = 'round'; ix.lineJoin = 'round';
    ix.strokeStyle = 'rgba(0,0,0,.35)'; ix.lineWidth = 11; ix.beginPath(); path.forEach((v, i) => { const [x, y] = toScreen(v); i ? ix.lineTo(x, y + 3) : ix.moveTo(x, y + 3); }); ix.stroke();
    ix.strokeStyle = m >= 0 || run >= 0 ? '#c6ff3d' : shot ? '#ffd23c' : 'rgba(255,255,255,.7)'; ix.lineWidth = 7; ix.setLineDash([2, 13]);
    ix.beginPath(); path.forEach((v, i) => { const [x, y] = toScreen(v); i ? ix.lineTo(x, y) : ix.moveTo(x, y); }); ix.stroke(); ix.setLineDash([]);
    // опасные места: соперник достанет мяч (навес пролетит поверху) — отрезок красный, соперник обведён
    if (performance.now() - pathT0 >= 320 || len <= 8) them.forEach((o) => { const near = path.filter((v, i) => i > 1 && Math.hypot(v.x - o.position.x, v.z - o.position.z) < 1.35); if (!near.length) return;
      ix.strokeStyle = '#ff4f5e'; ix.lineWidth = 9; near.forEach((v) => { const [x, y] = toScreen(v); ix.beginPath(); ix.moveTo(x - 1, y); ix.lineTo(x + 1, y); ix.stroke(); });
      const [x, y] = toScreen(o.position); ix.lineWidth = 4; ix.beginPath(); ix.ellipse(x, y, 24, 11, 0, 0, 7); ix.stroke(); });
    const ring2 = (v, c) => { const [x, y] = toScreen(v); ix.strokeStyle = c; ix.lineWidth = 4; ix.beginPath(); ix.ellipse(x, y, 26, 12, 0, 0, 7); ix.stroke(); };
    if (m >= 0) ring2(us[m].position, '#c6ff3d'); if (run >= 0) { ring2(end, '#c6ff3d'); ring2(us[run].position, 'rgba(198,255,61,.5)'); }
  }

  // ---------- пас, пас на ход, удар ----------
  function smooth(P) {
    const s = P.map((v, i) => { let x = 0, z = 0, n = 0; for (let k = Math.max(0, i - 2); k <= Math.min(P.length - 1, i + 2); k++) { x += P[k].x; z += P[k].z; n++; } return new THREE.Vector3(x / n, 0, z / n); });
    s[0].copy(P[0]); s[s.length - 1].copy(P[P.length - 1]);
    const out = [s[0].clone()]; let acc = 0;
    for (let i = 1; i < s.length; i++) { const d = s[i].distanceTo(s[i - 1]); acc += d; if (acc >= 0.5) { out.push(s[i].clone()); acc = 0; } }
    if (out[out.length - 1].distanceTo(s[s.length - 1]) > 0.05) out.push(s[s.length - 1].clone());
    return out;
  }
  const bend = (P) => { const a = P[0], b = P[P.length - 1], ab = b.clone().sub(a), l = ab.length() || 1; let mx = 0; P.forEach((v) => { const t = v.clone().sub(a), cr = Math.abs(t.x * ab.z - t.z * ab.x) / l; if (cr > mx) mx = cr; }); return mx; };
  function release(P0, dur = 500) {
    if (phase !== 'aim') return;
    let P = smooth(P0); const end = P[P.length - 1]; let len = 0; for (let i = 1; i < P.length; i++) len += P[i].distanceTo(P[i - 1]);
    const lob = dur < 320 && len > 8;
    const m = mateAt(end);
    if (m >= 0) { P[P.length - 1] = us[m].position.clone(); return kick(P, { kind: 'pass', to: m, lob }); }
    if (!inMouth(end)) { const r = runnerFor(end, len); if (r >= 0) return kick(P, { kind: 'pass', to: r, lob, through: true }); }
    const a = P[Math.max(0, P.length - 4)], dir = end.clone().sub(a); dir.y = 0;
    if (dir.z >= -0.05 || end.z > 25) { tip('Веди линию к партнёру, в свободную зону перед ним или к воротам'); return; }
    dir.normalize(); const ext = end.clone(); let guard = 0; while (ext.z > -1.5 && guard++ < 400) { ext.addScaledVector(dir, 0.5); P.push(ext.clone()); }
    kick(P, { kind: 'shot', v: Math.max(22, Math.min(31, 20 + (len / Math.max(0.12, dur / 1000)) * 0.2)), curve: bend(P0) > 1.6, from: us[holder].position.clone() });
  }
  let kickS = null;
  function kick(P, how) {
    phase = 'kick'; ring.visible = false; camOff.multiplyScalar(0);
    const p = us[holder], b = new THREE.Vector3(ball.position.x, 0, ball.position.z), k = P.findIndex((v) => v.distanceTo(b) > 1.2), dir = (k > 0 ? P[k] : P[P.length - 1]).clone().sub(b); dir.y = 0; dir.normalize();
    const name = how.kind === 'shot' ? 'strike' : 'pass', H = C && C.hit[name] ? C.hit[name] : { t: 0.25, d: 0 };
    const reach = how.kind === 'shot' ? 0.42 : 0.5, from = b.clone().addScaledVector(dir, -(H.d + reach)), to = b.clone().addScaledVector(dir, -reach);
    p.position.copy(from); p.lookAt(p.position.x + dir.x, 0, p.position.z + dir.z);
    play(p, name, { fade: 0.08 });
    kickS = { t: 0, hit: H.t, from, to, p, P, how };
  }
  // забегания: принимающий — к точке паса, остальные — вперёд в свободную зону; защитники — за ними и к мячу
  function planMoves(how, end, T) {
    moves = [];
    const go = (p, to, speed) => { to.x = Math.max(-HW + 2, Math.min(HW - 2, to.x)); to.z = Math.max(1.5, to.z); moves.push({ p, to, speed }); };
    us.forEach((p, i) => {
      if (i === holder) { go(p, p.position.clone().add(new THREE.Vector3(-p.position.x * 0.08, 0, -4)), 4.5); return; }
      if (how.kind === 'pass' && i === how.to) { go(p, end.clone(), Math.max(4, p.position.distanceTo(end) / Math.max(0.3, T))); return; }
      const t = new THREE.Vector3(p.position.x * 0.85, 0, Math.max(7, p.position.z - 6));
      them.forEach((o) => { if (o.position.distanceTo(t) < 2.5) t.x += t.x > o.position.x ? 2.5 : -2.5; });
      go(p, t, 6.5);
    });
    const targets = us.map((p) => { const mv = moves.find((m) => m.p === p); return mv ? mv.to : p.position; });
    let presser = null, pd = 1e9; them.forEach((o) => { const d = o.position.distanceTo(end); if (d < pd) { pd = d; presser = o; } });
    them.forEach((o) => {
      if (o === presser && how.kind === 'pass') { const away = o.position.clone().sub(end); away.y = 0; const t = end.clone().add(away.setLength(Math.min(away.length(), 2.2))); go(o, o.position.clone().lerp(t, 0.7), 5.2); return; } // прессинг, но не вплотную
      let mark = targets[0], md = 1e9; targets.forEach((t) => { const d = t.distanceTo(o.position); if (d < md) { md = d; mark = t; } });
      const goal = new THREE.Vector3(0, 0, 0), to = mark.clone().add(goal.clone().sub(mark).normalize().multiplyScalar(1.8));
      go(o, o.position.clone().lerp(to, 0.6), 4.6);
    });
  }
  function fly(P, how) {
    phase = 'fly'; ring.visible = false; kickS = null;
    let len = 0; const cum = [0]; for (let i = 1; i < P.length; i++) { len += P[i].distanceTo(P[i - 1]); cum.push(len); }
    const speed = how.kind === 'shot' ? how.v || 26 : how.lob ? 14 : len > 22 ? 19 : 16;
    flight = { P, cum, len, t: 0, dur: len / speed, how };
    if (how.lob) flags.lob = true;
    planMoves(how, P[P.length - 1], len / speed);
    if (how.kind === 'shot') {
      const gi = P.findIndex((v) => v.z <= 0), gx = gi >= 0 ? P[gi].x : P[P.length - 1].x, tAt = (gi >= 0 ? cum[gi] : len) / speed;
      const curve = P.reduce((s, v, i) => (i > 1 ? s + Math.abs((P[i].x - P[i - 1].x) - (P[i - 1].x - P[i - 2].x)) : s), 0);
      const reach = (Math.max(0.6, Math.min(2.9, (tAt - 0.22) * 6.2)) - Math.min(1.2, curve * 0.35)) * (L.gk || 1); // gk — сила вратаря уровня
      const from = gk.position.x, want = Math.max(-GW, Math.min(GW, gx)), to = from + Math.max(-reach, Math.min(reach, want - from));
      gkDive = { from, to, t0: 0.2, t1: Math.max(0.35, tAt), gx, saved: Math.abs(to - gx) < 0.9 && Math.abs(gx) <= GW + 0.2 };
      if (Math.abs(gx) > GW - 0.1) gkDive.miss = true;
    }
  }
  function moveTick(dt) {
    moves.forEach((m) => {
      const d = m.to.clone().sub(m.p.position); d.y = 0; const l = d.length();
      if (l < 0.15) { if (m.p.userData.running) { m.p.userData.running = false; anim(m.p, idleOf(m.p), { loop: true, fade: 0.2 }); m.p.lookAt(ball.position.x, 0, ball.position.z); } return; }
      if (!m.p.userData.running && C) { m.p.userData.running = true; anim(m.p, 'jog', { loop: true, fade: 0.15, speed: Math.min(1.6, m.speed / 4.5) }); }
      m.p.position.addScaledVector(d.normalize(), Math.min(l, m.speed * dt)); m.p.lookAt(m.to.x, 0, m.to.z);
    });
  }
  function tick(dt) {
    if (phase === 'kick' && kickS) { const K = kickS; K.t += dt; const w = Math.min(1, K.t / K.hit); K.p.position.lerpVectors(K.from, K.to, w); if (K.t >= K.hit) { if (!SIM) SFX.kick(K.how.kind === 'shot' ? 1 : 0.6); fly(K.P, K.how); } return; }
    if (phase !== 'fly' || !flight) return;
    moveTick(dt);
    const F = flight; F.t += dt; const s = Math.min(F.len, (F.t / F.dur) * F.len);
    // точка паса едет за принимающим (он бежит навстречу)
    if (F.how.kind === 'pass') F.P[F.P.length - 1].lerp(us[F.how.to].position, 0.25);
    let i = F.cum.findIndex((c) => c >= s); if (i < 1) i = 1; const a = F.P[i - 1], b = F.P[i], k = (s - F.cum[i - 1]) / Math.max(0.001, F.cum[i] - F.cum[i - 1]);
    ball.position.lerpVectors(a, b, k);
    const u = s / F.len;
    ball.position.y = R + (F.how.lob ? Math.sin(Math.PI * u) * Math.min(7, F.len * 0.2) : F.how.kind === 'shot' ? Math.sin(Math.PI * Math.min(1, u * 0.9)) * 1.1 + u * 0.6 : 0);
    ball.rotation.x -= dt * 18;
    // перехват: защитник у мяча, мяч низко, не в самом начале
    if (u > 0.08) for (const o of them) { if (Math.hypot(o.position.x - ball.position.x, o.position.z - ball.position.z) < 0.85 && ball.position.y < 1.6) { cutBy = o; return end('cut'); } }
    if (gkDive) { const g = gkDive, w = Math.max(0, Math.min(1, (F.t - g.t0) / (g.t1 - g.t0))); gk.position.x = g.from + (g.to - g.from) * (1 - Math.pow(1 - w, 2)); if (!g.anim && C && F.t >= g.t1 - C.hit.dive.t * 0.75) { g.anim = true; const m = gk.userData.model; if (m) m.scale.x = (g.to - g.from) * (gk.getWorldDirection(new THREE.Vector3()).z > 0 ? 1 : -1) < 0 ? -1 : 1; play(gk, 'dive', { at: 0.25, speed: 1.25 }); } }
    if (F.how.kind === 'shot' && ball.position.z <= 0.2) {
      const gx = ball.position.x;
      if (Math.abs(Math.abs(gx) - GW) < 0.13) return end('post');
      if (Math.abs(gx) > GW) return end('wide');
      if (gkDive && gkDive.saved && !gkDive.miss) return end('save');
      if (Math.abs(gx) > 2.2) flags.corner = true; if (F.how.curve) flags.curve = true; const f = F.how.from; if (f && (f.z > 16.5 || Math.abs(f.x) > 20.16)) flags.outside = true;
      return end('goal');
    }
    if (s >= F.len) return end(F.how.kind === 'pass' ? 'recv' : 'wide');
  }
  const buzz = (kind) => { if (!SIM) tell({ jg: 'haptic', kind }); };
  // мяч после развязки живёт сам: сетка гасит, штанга и вратарь отбивают, мимо — улетает, перехват — у ног защитника
  let cutBy = null, lb = null; const trail = [];
  function loose(r, F) {
    const p = ball.position, a = F.P[Math.max(0, F.P.length - 6)], b = F.P[F.P.length - 1], d = b.clone().sub(a); d.y = 0; d.normalize(); const v = d.multiplyScalar(r === 'goal' ? 17 : 15), out = p.x >= gk.position.x ? 1 : -1;
    if (r === 'save') v.set(out * 7, 3.5, 5); else if (r === 'post') v.set(-Math.sign(p.x) * 3, 1.5, 11); else if (r === 'cut') { lb = null; const o = cutBy; if (o) { play(o, 'slide', { fade: 0.08, at: 0.15 }); lb = { r, v: new THREE.Vector3(o.position.x - p.x, 0, Math.max(3, o.position.z - p.z)).setLength(6), t: 0 }; } return; } else v.y = 1;
    lb = { r, v, t: 0 };
  }
  function looseTick(dt) {
    if (!lb || phase !== 'over' && phase !== 'talk') { return; } const p = ball.position, v = lb.v; lb.t += dt;
    v.y -= 9.8 * dt; p.addScaledVector(v, dt); ball.rotation.x -= v.length() * dt * 2;
    if (p.y < R) { p.y = R; v.y = Math.abs(v.y) > 0.8 ? -v.y * 0.55 : 0; v.x *= 0.86; v.z *= 0.86; } v.x *= 1 - dt * 0.5; v.z *= 1 - dt * 0.5;
    if (lb.r === 'goal') { // сетка: задняя и боковые стенки гасят мяч и прогибаются
      if (p.z < -2.0) { p.z = -2.0; netT = 1; v.multiplyScalar(0.12); v.z = 0.7; } if (Math.abs(p.x) > GW - 0.16) { p.x = Math.sign(p.x) * (GW - 0.16); v.x *= -0.15; } if (p.y > GH - 0.25 && p.z < -0.1) { p.y = GH - 0.25; v.y = -0.5; } if (p.z > -0.35 && lb.t > 0.2) { p.z = -0.35; v.z = 0; }
    }
  }
  let netT = 0, goalId = null, finish = null;
  gl.addEventListener('pointerup', () => { if (finish && lb && lb.t > 0.5) finish(); }); // нажатие — пропустить праздник
  function end(r) {
    const F = flight; flight = null;
    if (r === 'recv') {
      moveTick(5); moves = []; [...us, ...them].forEach((p) => { if (p.userData.running) { p.userData.running = false; anim(p, idleOf(p), { loop: true, fade: 0.2 }); } });
      holder = F.how.to; passes++; if (F.how.through) flags.through = true; flags.pass = true; phase = 'aim';
      play(us[holder], 'receive', { at: 0.15, speed: 1.2 }); gkSpot(); faceAll(); putBall(); if (SIM) return; buzz('tap'); tip('Ещё пас или удар, решай сам'); return;
    }
    phase = 'over'; moves = []; lastEnd = r; if (SIM) return; loose(r, F); trail.length = 0;
    if (r === 'goal') { buzz('ok'); SFX.net(); SFX.roar(true); setTimeout(() => SFX.whistle(), 400); flash('ГОЛ!', '#c6ff3d'); const lv = lvI, first = !prog.stars[lv], G0 = goalId = {}; setTimeout(() => { if (goalId === G0) celebrate(); }, 1300);
      finish = () => { if (goalId !== G0 || lvI !== lv || phase !== 'over') return; goalId = finish = null; if (first && L.post) talk(L.post, () => result(true)); else result(true); }; const f = finish; setTimeout(() => { if (finish === f) f(); }, 4600); return; }
    buzz('bad'); if (r === 'post') SFX.post(); SFX.groan(); flash(r === 'post' ? 'ШТАНГА' : r === 'save' ? 'СЕЙВ' : r === 'cut' ? 'ПЕРЕХВАТ' : 'МИМО', '#ff4f66'); { const lv = lvI; setTimeout(() => { if (lvI === lv && phase === 'over') result(false, r); }, 1300); }
  }
  const BONUS = { goal: 'Забей', corner: 'Забей в угол', curve: 'Закрути удар', outside: 'Забей из-за штрафной', through: 'Отдай пас на ход', lob: 'Сделай навес', pass: 'Забей после паса' };
  function result(win, why) {
    const goals = [['Забей гол', win], [L.par ? `Не больше ${L.par} ${L.par === 1 ? 'паса' : 'пасов'}` : 'Без пасов', win && passes <= L.par], [BONUS[L.bonus] || 'Бонус', win && !!flags[L.bonus]]];
    const stars = win ? goals.filter((g) => g[1]).length : 0;
    // награды — только за новые звёзды (лучший результат), приз уровня — за первое прохождение
    const got = { coins: 0, lime: 0, balls: 0 }, was = prog.paid[lvI] || 0;
    if (win) {
      for (let k = was + 1; k <= stars; k++) { const p = STAR_PRIZE[k]; got.coins += p.coins || 0; got.lime += p.lime || 0; }
      if (!was && L.prize) { got.coins += L.prize.coins || 0; got.balls += L.prize.balls || 0; }
      prog.paid[lvI] = Math.max(was, stars); prog.stars[lvI] = Math.max(prog.stars[lvI] || 0, stars); save();
      if (got.coins || got.lime || got.balls) grant(got);
    }
    $('#rt').textContent = win ? 'Гол!' : why === 'post' ? 'Штанга!' : why === 'save' ? 'Вратарь взял' : why === 'cut' ? 'Перехват' : 'Мимо';
    const rw = [got.coins ? `+${got.coins} монет` : '', got.lime ? `+${got.lime} лаймовых` : '', got.balls ? `+${got.balls} мяч-дроп` : ''].filter(Boolean).join(' · ');
    $('#rp').innerHTML = goals.map(([t, ok]) => `<span class="goalrow ${ok ? 'ok' : ''}">${ok ? '✓' : '○'} ${t}</span>`).join('') + (rw ? `<b class="rw">${rw}</b>` : win ? '' : `<span class="hint2">${why === 'cut' ? 'Обведи соперника — изогни линию или навес' : why === 'post' ? 'Возьми чуть ближе к центру' : why === 'save' ? 'Бей в угол, закрути или махни быстрее: удар будет сильнее' : 'Целься в створ'}</span>`);
    [...$('#rs').children].forEach((s, i) => { s.classList.remove('on'); if (i < stars) setTimeout(() => s.classList.add('on'), 250 + i * 220); });
    const last = lvI >= LEVELS.length - 1, chEnd = last || LEVELS[lvI + 1].ch !== L.ch;
    $('#next').hidden = !win; $('#next').textContent = last ? 'К истории' : chEnd ? 'Новая глава' : 'Дальше'; $('#next').dataset.exit = last || chEnd ? '1' : ''; $('#res').classList.add('on');
    if (win) tell({ jg: 'story-win', lv: lvI, stars });
  }
  function flash(t, c) { const f = $('#flash'); f.textContent = t; f.style.setProperty('--c', c); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
  let tipT = 0; function tip(t) { const e = $('#tip'); e.textContent = t; e.style.opacity = 1; clearTimeout(tipT); tipT = setTimeout(() => { e.style.opacity = 0.75; }, 2500); }

  // ---------- карта уровней ----------
  const exit = () => { if (EMBED) tell({ jg: 'football-exit' }); else showMap(); };
  function showMap() {
    const open = (i) => i === 0 || (prog.stars[i - 1] || 0) > 0;
    $('#lvls').innerHTML = LEVELS.map((l, i) => { const st = prog.stars[i] || 0; return `<button class="lvl ${open(i) ? '' : 'lock'}" data-i="${i}" ${open(i) ? '' : 'disabled'}><span class="n">${i + 1}</span><span><b>${l.t}</b><small>${l.d}</small></span><span class="s">${'★'.repeat(st)}<i>${'★'.repeat(3 - st)}</i></span></button>`; }).join('');
    const tot = Object.values(prog.stars).reduce((a, b) => a + b, 0); $('#map .sub').textContent = `★ ${tot} / ${LEVELS.length * 3} · награды придут в игру`;
    $('#map').classList.add('on'); $('#res').classList.remove('on');
  }
  $('#lvls').addEventListener('click', (e) => { const b = e.target.closest('.lvl'); if (b && !b.disabled) start(+b.dataset.i); });
  $('#toMap').addEventListener('click', exit); if (EMBED) $('#home').addEventListener('click', (e) => { e.preventDefault(); exit(); });
  // отступы под кнопки Telegram и «Назад» — от игры-хозяина
  addEventListener('message', (e) => { if (e.origin !== location.origin || !e.data) return; if (e.data.jg === 'safe') { const st = document.documentElement.style; st.setProperty('--st', (e.data.top || 0) + 'px'); st.setProperty('--sb', (e.data.bottom || 0) + 'px'); } if (e.data.jg === 'back') exit(); });
  $('#again').addEventListener('click', () => start(lvI));
  $('#next').addEventListener('click', () => ($('#next').dataset.exit ? exit() : start(lvI + 1)));

  // ---------- цикл ----------
  // след мяча при ударе и навесе — на слое линий
  function drawTrail() {
    if (phase === 'aim' || phase === 'talk') return; const live = phase === 'fly' && flight && (flight.how.kind === 'shot' || flight.how.lob);
    if (live) { trail.push(ball.position.clone()); if (trail.length > 16) trail.shift(); } else if (!trail.length) { if (phase === 'over') { ix.setTransform(1, 0, 0, 1, 0, 0); ix.clearRect(0, 0, ink.width, ink.height); } return; }
    const k = devicePixelRatio; ix.setTransform(k, 0, 0, k, 0, 0); ix.clearRect(0, 0, innerWidth, innerHeight); ix.lineCap = 'round';
    for (let i = 1; i < trail.length; i++) { const [a, b] = toScreen(trail[i - 1]), [c, d] = toScreen(trail[i]), q = i / trail.length; ix.strokeStyle = `rgba(230,255,150,${(q * 0.5).toFixed(2)})`; ix.lineWidth = 1 + q * 7; ix.beginPath(); ix.moveTo(a, b); ix.lineTo(c, d); ix.stroke(); }
  }
  let last = performance.now();
  function loop(now) {
    requestAnimationFrame(loop); const dt = Math.min(0.05, (now - last) / 1000) * (window.__slow || 1); last = now; // __slow — замедление для проверки
    const shotNear = phase === 'fly' && flight && flight.how.kind === 'shot' && ball.position.z < 9, slowK = shotNear || (phase === 'over' && lb && lb.t < 0.22) ? 0.32 : 1;
    tick(dt * slowK); looseTick(dt * slowK); drawTrail(); if (netT > 0) { netT = Math.max(0, netT - dt * 2.2); goalG.scale.z = 1 + Math.sin(netT * 14) * 0.09 * netT; }
    celeTick(dt); [...us, ...them, gk].forEach((p) => { if (!p || !p.userData.mixer) return; p.userData.mixer.update(dt); if (p.userData.back > 0) { p.userData.back -= dt; if (p.userData.back <= 0.2 && !(p === gk && phase === 'over') && !(cele && cele.p === p)) { p.userData.back = 0; anim(p, idleOf(p), { loop: true, fade: 0.25 }); } } });
    document.body.classList.toggle('action', phase !== 'aim' && phase !== 'talk');
    ring.scale.setScalar(1 + Math.sin(now / 250) * 0.08); if (ARENA.visible) ARENA.userData.flash.geometry.setDrawRange(((now / 130) | 0) * 7 % 80, 5);
    if (L && phase !== 'poster') frameCam(false);
    ren.render(scene, cam);
  }
  // ---------- постеры режимов (tools: ?poster): сцена по описанию, движения на паузе в нужной позе ----------
  function poster(cfg) {
    if (cfg.theme) { KIT.them = STORY.CHAPTERS[cfg.theme - 1].them; theme(cfg.theme); }
    clearLevel(); cele = null; L = { a: [[0, 0]], o: [], par: 0, need: 0 }; phase = 'poster';
    const put = (team, [x, z, an, t, yaw]) => { const p = man(team, 0); p.position.set(x, 0, z); p.rotation.y = yaw || 0; if (an && C) { const A = anim(p, an, { fade: 0, at: t || 0 }); if (A) A.paused = true; } p.userData.back = 0; return p; };
    us = (cfg.us || []).map((u) => put('us', u)); them = (cfg.them || []).map((u) => put('them', u)); gk = cfg.gk ? put('gk', cfg.gk) : put('gk', [0, 0.8, 'gk_idle', 0, 0]);
    if (cfg.gkScaleX && gk.userData.model) gk.userData.model.scale.x = cfg.gkScaleX;
    [...us, ...them, gk].forEach((p) => { if (p.userData.mixer) p.userData.mixer.update(0); });
    ball.position.set(...(cfg.ball || [0, R, 20])); ring.visible = false;
    cam.position.set(...cfg.cam.p); cam.fov = cfg.cam.fov || 40; cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); cam.lookAt(new THREE.Vector3(...cfg.cam.l));
    camP.copy(cam.position); camL.set(...cfg.cam.l); scene.fog.near = 60; scene.fog.far = 200;
    document.body.classList.add('poster'); $('#map').classList.remove('on'); $('#res').classList.remove('on');
    path = cfg.line ? cfg.line.map(([x, z]) => new THREE.Vector3(x, 0, z)) : null; drawInk(); path = null;
  }
  window.__hero = { STORY, scr: ([x, y, z]) => toScreen(new THREE.Vector3(x, y, z)),
    // прогон без кадров: ходы [[точки], длительность] подряд; ответ — чем кончилось и какие цели выполнены
    sim: (lv, plays) => { SIM = true; start(lv); for (const [pts, dur] of plays) { if (phase !== 'aim') break; const b = ball.position; release([new THREE.Vector3(b.x, 0, b.z), ...pts.map(([x, z]) => new THREE.Vector3(x, 0, z))], dur); if (phase === 'aim') break; for (let k = 0; k < 900 && (phase === 'kick' || phase === 'fly'); k++) tick(1 / 60); } SIM = false;
      const sts = { end: lastEnd || phase, passes, holder, ball: [ball.position.x, ball.position.z], us: us.map((p) => [p.position.x, p.position.z]), them: them.map((p) => [p.position.x, p.position.z]), bonus: !!flags[L.bonus], par: passes <= L.par }; return sts; }, flags: () => flags, poster, dbg: () => [...us, ...them].map((p) => { const v = new THREE.Vector3(); let n = 0, vis = 0, bb = new THREE.Box3(); p.traverse((o) => { if (o.isMesh) { n++; if (o.visible) vis++; } }); p.getWorldPosition(v); const hips = p.getObjectByName('Hips'); const h = new THREE.Vector3(); if (hips) hips.getWorldPosition(h); return [p.userData.team, v.toArray().map((x) => +x.toFixed(1)), h.toArray().map((x) => +x.toFixed(1)), n, vis]; }), start, LEVELS, state: () => ({ phase, holder, passes, ball: ball.position.toArray().map((v) => +v.toFixed(2)) }), release: (pts, dur) => release(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), dur || 500) };
  // модель игроков грузится — пока карта уровней
  loadCh38().catch((e) => { console.warn('player.glb', e); C = null; }).then(() => { $('#boot').classList.add('off'); if (EMBED || Q.has('lv')) start(Math.max(0, Math.min(LEVELS.length - 1, +Q.get('lv') || 0))); else showMap(); requestAnimationFrame(loop); });
})();
