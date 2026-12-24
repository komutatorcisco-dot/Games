// «История»: режим уровней «нарисуй пас». Телефон стоя, камера за спиной игрока с мячом.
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
  const TOUCH = matchMedia('(pointer: coarse)').matches, DPRS = TOUCH ? [1.1, 1.4, 1.75] : [1, 1.5, 2], inkK = () => Math.min(2, devicePixelRatio || 1);
  ren.setPixelRatio(Math.min(DPRS[2], devicePixelRatio || 1)); ren.outputEncoding = THREE.sRGBEncoding; ren.toneMapping = THREE.ACESFilmicToneMapping; ren.toneMappingExposure = 1.08;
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
  Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 1, far: 280 }); sun.shadow.mapSize.set(TOUCH ? 1024 : 2048, TOUCH ? 1024 : 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; scene.add(sun);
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
    const dot = (cx, cz) => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.11, 16), lineM); m.rotation.x = -Math.PI / 2; m.position.set(cx, Y, cz); scene.add(m); };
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
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.76, 0.87, 48), new THREE.MeshBasicMaterial({ color: 0xc6ff3d, transparent: true, opacity: 0.8, depthWrite: false }));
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
    // стойки: у каждого своя, время от времени меняются (раньше все стоящие играли одну запись с одного кадра)
    add('idle2', 'offensive_idle', [0, 1]); add('ready', 'goalkeeper_idle_2', [0, 1]); add('ready2', 'goalkeeper_idle', [0, 1]); add('ask', 'goalkeeper_directing_2', [0, 1]);
    const st = add('strike', 'strike_foward_jog', [0, 1]); if (st) hit.strike = { t: 0.48, d: fwd(st, 0.48) };
    add('pass', 'kick_soccerball_2', [0, 1]); hit.pass = { t: 0.3 }; hit.strike = hit.strike || { t: 0.48 };
    add('receive', 'receive_soccerball', [0, 1]); add('jog', 'jog_forward', [0, 1]); add('slide', 'soccer_tackle', [0, 1, 2]) || add('slide', 'soccer_tackle_2', [0, 1, 2]);
    add('dive', 'goalkeeper_diving_save_2', [0, 1]); add('block', 'goalkeeper_body_block_2', [0, 1]); add('catch', 'goalkeeper_catch_2', [0, 1]); add('catchHi', 'goalkeeper_catch_4', [0, 1]); add('catchLo', 'goalkeeper_catch', [0, 1]); add('gkstep', 'goalkeeper_sidestep', [0, 1]);
    Object.assign(hit, { dive: { t: 0.85 }, block: { t: 0.85 }, catch: { t: 0.5 }, catchHi: { t: 0.8 }, catchLo: { t: 0.75 } });
    // где в этот миг носок бьющего и руки вратаря — относительно точки игрока на поле
    { const m = g.scene, mx = new THREE.AnimationMixer(m), at = new THREE.Vector3(), bone = (re) => { let o = null; m.traverse((x) => { if (!o && x.isBone && re.test(x.name)) o = x; }); return o; }, toe = bone(/RightToeBase$/), h1 = bone(/LeftHand$/), h2 = bone(/RightHand$/), q = new THREE.Vector3();
      const pose = (n, t) => { mx.stopAllAction(); mx.clipAction(clips[n]).reset().play(); mx.setTime(t); m.updateMatrixWorld(true); };
      ['strike', 'pass'].forEach((n) => { if (clips[n]) { pose(n, hit[n].t); toe.getWorldPosition(at); hit[n].toe = Math.max(0.35, Math.min(1.4, at.z)); } });
      ['dive', 'block', 'catch', 'catchHi', 'catchLo'].forEach((n) => { if (clips[n]) { pose(n, hit[n].t); h1.getWorldPosition(at); h2.getWorldPosition(q); at.add(q).multiplyScalar(0.5); Object.assign(hit[n], { x: at.x, y: at.y, z: at.z }); } }); mx.stopAllAction(); mx.uncacheRoot(m); }
    g.scene.traverse((o) => { if (o.isMesh) { o.material.metalness = 0; o.material.metalnessMap = null; o.material.roughness = 0.75; o.material.envMapIntensity = 0.6; } });
    C = { scene: g.scene, clips, hit };
  }
  function man(team, i) {
    const p = new THREE.Group();
    if (C) {
      const m = THREE.SkeletonUtils.clone(C.scene), kit = KIT[team];
      m.traverse((o) => { if (!o.isMesh) return; o.material = o.material.clone(); if (team === 'us' && i === 0 && o.name === 'Ch38_Body') o.material.color.set(0x5c4034).convertSRGBToLinear().multiplyScalar(1.5); const part = PART[o.name]; if (part) o.material.color.set(kit[part]).convertSRGBToLinear(); o.castShadow = !/Eye|Hair_|Lash|Brow/i.test(o.name); o.receiveShadow = true; o.frustumCulled = false; });
      p.add(m); p.userData.hands = []; m.traverse((o) => { if (o.isBone && /(Left|Right)Hand$/.test(o.name)) p.userData.hands.push(o); }); p.userData.model = m; p.userData.mixer = new THREE.AnimationMixer(m); p.userData.act = {};
      anim(p, team === 'gk' ? 'gk_idle' : 'idle', { loop: true, fade: 0, at: (i * 1.7) % 5 });
    } else { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.7, 10), new THREE.MeshStandardMaterial({ color: KIT[team].shirt })); b.position.y = 0.9; b.castShadow = true; p.add(b); }
    p.userData.team = team; scene.add(p); return p;
  }
  // включить движение: плавный переход от прежнего; once — после конца вернуться к стойке
  function anim(p, name, { loop = false, fade = 0.15, at = 0, speed = 1 } = {}) {
    if (SIM) return null;
    const mx = p.userData.mixer; if (mx && name === 'idle') { name = pickIdle(p); const T = C.clips[name].duration; if (!at) at = Math.random() * T * 0.9; speed *= 0.88 + Math.random() * 0.24; } else if (mx && name === 'jog' && !at) at = Math.random() * C.clips.jog.duration;
    if (!mx || !C.clips[name]) return null;
    const A = p.userData.act[name] || (p.userData.act[name] = mx.clipAction(C.clips[name]));
    const prev = p.userData.cur; A.reset(); A.time = at; A.timeScale = speed; A.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); A.clampWhenFinished = true; A.enabled = true; A.play();
    if (prev && prev !== A) { if (fade) prev.crossFadeTo(A, fade, false); else prev.stop(); }
    p.userData.cur = A; p.userData.back = loop ? 0 : (C.clips[name].duration - at) / speed; return A;
  }
  // какая стойка сейчас: с мячом — спокойная, соперник — пригнулся и ждёт, партнёр — иногда поднимает руку и просит мяч
  const IDLES = { us: ['idle', 'idle2', 'idle2', 'ask'], them: ['ready', 'ready2', 'idle2', 'ready'], hold: ['idle2'] };
  function pickIdle(p) {
    const u = p.userData, L_ = (u.team === 'them' ? IDLES.them : us[holder] === p ? IDLES.hold : IDLES.us).filter((n) => C.clips[n]), busy = [...us, ...them].filter((o) => o !== p).map((o) => o.userData.idle);
    const list = L_.filter((n) => n !== u.idle && !(n === 'ask' && busy.includes('ask'))); u.idle = (list.length ? list : L_.length ? L_ : ['idle'])[Math.floor(Math.random() * (list.length || L_.length || 1))]; u.idleT = 4 + Math.random() * 5; return u.idle;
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

  // ---------- празднование гола: автор бежит к камере, партнёры к нему; каждый раз другой праздник, конфетти ----------
  // Руки и колени ставятся поверх бега или стойки поворотами костей (раньше «скольжением» была запись подката: лежал на спине).
  let cele = null, celeN = Math.floor(Math.random() * 4);
  const CELES = ['knees', 'plane', 'sky', 'fist'];
  function celebrate() {
    const p = us[holder], f = p.position.clone(), side = f.x > 5 ? -1 : f.x < -5 ? 1 : ball.position.x >= 0 ? 1 : -1, spot = new THREE.Vector3(clamp(f.x + side * 4.5, -HW + 4, HW - 4), 0, f.z + 5);
    cele = { t: 0, p, spot, k: 0, run: Math.max(0.9, flat(f, spot) / 5.4), slid: false, from: f, kind: CELES[celeN++ % 4] };
    p.lookAt(spot.x, 0, spot.z); play(p, 'jog', { loop: true, fade: 0.2, speed: 1.5 });
    us.forEach((m) => { if (m === p) return; m.userData.celeFrom = m.position.clone(); m.userData.celeStop = false; m.lookAt(spot.x, 0, spot.z); play(m, 'jog', { loop: true, fade: 0.25, speed: 1.4 }); });
    them.forEach((o) => { if (o.userData.model) play(o, 'idle', { loop: true, fade: 0.3, speed: 0.6 }); });
    confetti();
  }
  function celeTick(dt) {
    if (!cele) return; const c = cele; c.t += dt; const dir = c.spot.clone().sub(c.from).normalize();
    if (!c.slid) { c.p.position.lerpVectors(c.from, c.spot, Math.min(1, c.t / c.run)); if (c.t >= c.run) { c.slid = true; play(c.p, 'idle', { loop: true, fade: 0.2 }); } }
    else { const s = Math.min(1, (c.t - c.run) / 0.9), e = 1 - Math.pow(1 - s, 3), d = c.kind === 'knees' ? 1.9 : 0.5; c.p.position.copy(c.spot).addScaledVector(dir, d * e); // на коленях проезжает, иначе — пара шагов
      if (c.kind !== 'knees') { cq2.setFromAxisAngle(ca.set(0, 1, 0), Math.atan2(cam.position.x - c.p.position.x, cam.position.z - c.p.position.z)); c.p.quaternion.slerp(cq2, 1 - Math.exp(-dt * 6)); } } // лицом к камере
    const far = c.spot.clone().addScaledVector(dir, c.kind === 'knees' ? 1.9 : 0.5);
    us.forEach((m, i) => { const f = m.userData.celeFrom; if (m === c.p || !f) return; const at = far.clone().add(new THREE.Vector3((f.x > far.x ? 1 : -1) * 1.5, 0, -0.9 - (i % 2) * 0.5)), w = Math.min(1, c.t * 6 / Math.max(1, flat(f, at))); m.position.lerpVectors(f, at, w); if (w >= 1 && !m.userData.celeStop) { m.userData.celeStop = true; m.lookAt(far.x, 0, far.z); play(m, 'idle', { loop: true, fade: 0.3, speed: 1.4 }); } });
  }
  const cq = new THREE.Quaternion(), cq2 = new THREE.Quaternion(), cq3 = new THREE.Quaternion(), ca = new THREE.Vector3(), cb = new THREE.Vector3(), cd1 = new THREE.Vector3();
  const boneOf = (p, n) => { const B = p.userData.bones || (p.userData.bones = {}); if (!(n in B)) { B[n] = null; const re = new RegExp(n + '$'); p.userData.model.traverse((o) => { if (!B[n] && o.isBone && re.test(o.name)) B[n] = o; }); } return B[n]; };
  // повернуть кость так, чтобы следующий сустав смотрел в сторону (вправо, вверх, вперёд) относительно игрока
  function aimBone(p, n, next, dx, dy, dz, w) {
    const b = boneOf(p, n), e = boneOf(p, next); if (!b || !e || w <= 0) return; const s = Math.sin(p.userData.fy), c = Math.cos(p.userData.fy);
    b.getWorldPosition(ca); e.getWorldPosition(cb).sub(ca).normalize(); cd1.set(-c * dx + s * dz, dy, s * dx + c * dz).normalize();
    b.getWorldQuaternion(cq); cq2.setFromUnitVectors(cb, cd1).multiply(cq); cq.slerp(cq2, w); b.parent.getWorldQuaternion(cq3).invert(); b.quaternion.copy(cq3.multiply(cq)); b.updateMatrixWorld(true);
  }
  function arms(p, w, x, y, z, fx, fy, fz, only) { for (const [L_, s] of [['Right', 1], ['Left', -1]]) { if (only && only !== L_) continue; aimBone(p, L_ + 'Arm', L_ + 'ForeArm', x * s, y, z, w); aimBone(p, L_ + 'ForeArm', L_ + 'Hand', fx * s, fy, fz, w); } }
  function celePose(dt) {
    const c = cele, w = clamp(c.t / 0.35, 0, 1), sm = (u) => u * u * (3 - 2 * u); if (!c.p.userData.model) return; c.k = Math.min(1, c.k + (c.slid ? dt * 4 : 0)); const u = sm(c.k);
    us.forEach((m) => { m.userData.fy = Math.atan2(2 * (m.quaternion.w * m.quaternion.y), 1 - 2 * m.quaternion.y * m.quaternion.y); m.updateMatrixWorld(true); });
    const p = c.p;
    if (c.kind === 'knees' && u > 0) { const h = boneOf(p, 'Hips'); if (h) { h.getWorldPosition(ca); ca.y += (0.52 - ca.y) * u; h.position.copy(h.parent.worldToLocal(ca)); h.updateMatrixWorld(true); } aimBone(p, 'Spine', 'Spine1', 0, 1, -0.22, u);
      for (const [L_, s] of [['Right', 1], ['Left', -1]]) { aimBone(p, L_ + 'UpLeg', L_ + 'Leg', 0.22 * s, -1, 0.34, u); aimBone(p, L_ + 'Leg', L_ + 'Foot', 0.05 * s, 0.02, -1, u); aimBone(p, L_ + 'Foot', L_ + 'ToeBase', 0, -0.12, -1, u); } }
    if (c.kind === 'sky') arms(p, sm(w), 0.35, 1, 0.12, 0.16, 1, 0.05); else if (c.kind === 'fist') arms(p, sm(w), 0.3, 0.9, 0.3, 0.02, 1, 0.1, 'Right'); else arms(p, sm(w), 1, 0.1 + 0.35 * u, 0.05, 1, 0.12 + 0.5 * u, 0.12);
    us.forEach((m, i) => { if (m !== p && m.userData.model) arms(m, sm(w), 0.45, 0.8, 0.2, 0.15, 1, 0.1 + Math.sin(c.t * 9 + i) * 0.2); });
  }
  function confetti() {
    const cv = $('#conf'), x = cv.getContext('2d'), cd = Math.min(1.5, devicePixelRatio || 1), W = cv.width = innerWidth * cd, H = cv.height = innerHeight * cd, C2 = ['#c6ff3d', '#ffd23c', '#ffffff', '#2f5bd8', '#d8263c'];
    const ps = Array.from({ length: 160 }, () => ({ x: W * (0.2 + Math.random() * 0.6), y: H * 0.42, vx: (Math.random() - 0.5) * 18, vy: -8 - Math.random() * 16, r: 4 + Math.random() * 6, c: C2[(Math.random() * C2.length) | 0], a: Math.random() * 6, va: (Math.random() - 0.5) * 0.4 }));
    let t0 = performance.now();
    const step = (now) => { const t = (now - t0) / 1000; x.clearRect(0, 0, W, H); ps.forEach((p) => { p.vy += 0.55; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c; x.fillRect(-p.r, -p.r * 0.4, p.r * 2, p.r * 0.8); x.restore(); }); if (t < 2.6) requestAnimationFrame(step); else x.clearRect(0, 0, W, H); };
    requestAnimationFrame(step);
  }

  // ---------- состояние уровня ----------
  // 23.12, ядро переписано. Всё идёт в обычном темпе, замедлений нет: пока игрок целится, партнёры и соперники добегают
  // до своих мест и ждут. Мяч летит по дуге, снятой с линии пальца, с настоящей скоростью и высотой (удар — туда, куда
  // показали в воротах, в том числе под перекладину). Перехват считается заранее той же функцией, что рисует красную
  // метку на линии: показанное и случившееся совпадают. Камеру крутит палец по пустому месту, два пальца — ближе и дальше.
  let L = null, us = [], them = [], gk = null, holder = 0, passes = 0, phase = 'aim', flight = null, gkPlan = null, lvI = 0, flags = {}, lastEnd = '', snaps = [], rewound = false, drawn = false;
  const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), DOWN = 9.8;
  function clearLevel() { [...us, ...them, gk].forEach((p) => { if (p) { scene.remove(p); if (p.userData.mixer) { p.userData.mixer.stopAllAction(); p.userData.mixer.uncacheRoot(p.userData.model); } p.traverse((o) => { if (!o.isMesh) return; if (o.skeleton) o.skeleton.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose()); }); } }); us = []; them = []; gk = null; }
  // широкие и длинные расстановки собираем к центру: на вертикальном экране партнёры остаются в кадре крупными
  function shape(lv) { const all = [...lv.a, ...lv.o].filter(([x]) => Math.abs(x) < 30), wide = all.some(([x, z]) => Math.abs(x) > 13 || z > 29); return ([x, z]) => (wide && Math.abs(x) < 30 ? [x * 0.62, z > 20 ? 20 + (z - 20) * 0.66 : z] : [x, z]); }
  function start(i) {
    clearLevel(); cele = null; lb = null; goalId = finish = null; cutBy = null; trail.length = 0; goalG.scale.z = 1; lvI = i; L = LEVELS[i]; passes = 0; lastEnd = ''; talkQ = null; $('#talk').classList.remove('on'); document.body.classList.remove('talking'); phase = 'aim'; flight = null; gkPlan = null; kickS = null; path = null; holder = 0; flags = {}; snaps = []; rewound = false; drawn = false;
    KIT.them = STORY.CHAPTERS[L.ch - 1].them; if (!SIM) theme(L.ch);
    const sh = shape(L), put = (team) => (at, k) => { const [x, z] = sh(at), p = man(team, k); p.position.set(x, 0, z); p.userData.v = V(0, 0, 0); p.userData.to = null; if (!SIM && Math.abs(x) < 30) { p.position.z += team === 'us' ? 2.4 : -1.2; go(p, x, z, team === 'us' ? 3.6 : 2.4); } return p; };
    us = L.a.map(put('us')); them = L.o.map(put('them'));
    gk = man('gk', 0); gk.position.set(0, 0, 0.8); gk.userData.v = V(0, 0, 0); gk.position.x = gkX(us[0].position);
    faceAll(); holdBall(1); setLob(false); snap(); $('#miss').classList.remove('on');
    if (SIM) return;
    const ch = STORY.CHAPTERS[L.ch - 1]; $('#lvn').textContent = i - ch.from + 1; $('#lvt').textContent = L.t; $('#lvd').textContent = L.d;
    tip(L.tip || L.d || L.sub || 'Веди линию от мяча к партнёру или в ворота');
    document.body.classList.remove('poster'); $('#res').classList.remove('on'); $('#map').classList.remove('on');
    aimCam(us[holder].userData.to || us[holder].position); frameCam(1, true);
    if (L.pre && !(prog.seen || {})[i] && !prog.stars[i]) { phase = 'talk'; frameCam(1, true); talk(L.pre, () => { (prog.seen = prog.seen || {})[i] = 1; save(); phase = 'aim'; frameCam(1, true); }); }
  }
  // запомнить момент перед передачей — чтобы после ошибки вернуться на один пас, а не в начало атаки
  const snap = () => { snaps[passes] = { holder, flags: { ...flags }, us: us.map((p) => { const t = p.userData.to || p.position; return [t.x, t.z]; }), them: them.map((p) => { const t = p.userData.to || p.position; return [t.x, t.z]; }) }; };
  function rewind() {
    const k = passes, s = snaps[k]; if (!s) return start(lvI);
    lb = null; cutBy = null; flight = null; gkPlan = null; kickS = null; trail.length = 0; holder = s.holder; flags = { ...s.flags }; phase = 'aim'; lastEnd = ''; rewound = true;
    const set = (L2, at) => L2.forEach((p, i) => { p.position.set(at[i][0], 0, at[i][1]); p.userData.to = null; p.userData.v.set(0, 0, 0); p.userData.mode = ''; p.userData.back = 0; }); set(us, s.us); set(them, s.them);
    gk.position.set(gkX(us[holder].position), 0, 0.8); gk.userData.mode = ''; gk.userData.back = 0; if (gk.userData.model) gk.userData.model.scale.x = 1;
    faceAll(); holdBall(1); $('#miss').classList.remove('on'); aimCam(us[holder].position); frameCam(1, true);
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
  const gkX = (b) => clamp((b.x / (b.z + 5)) * 2.6, -1.5, 1.5); // стоит на линии «мяч — центр ворот»
  function faceAll() { const b = us[holder].position; us.forEach((p) => p.lookAt(p.position.x * 0.6, 0, -6)); them.forEach((p) => p.lookAt(b.x, 0, b.z)); gk.lookAt(b.x, 0, b.z); }

  // ---------- бег: разгон, торможение, плавный поворот; шаг ног — по настоящей скорости ----------
  function go(p, x, z, sp) { p.userData.to = V(clamp(x, -HW + 1, HW - 1), 0, Math.max(1.2, z)); p.userData.sp = sp; }
  const turn = (p, yaw, k) => { let d = yaw - p.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); p.rotation.set(0, p.rotation.y + d * k, 0); };
  const vt = new THREE.Vector3();
  function moveOne(p, dt) {
    const u = p.userData, v = u.v; let wx = 0, wz = 0;
    if (u.to) { const dx = u.to.x - p.position.x, dz = u.to.z - p.position.z, l = Math.hypot(dx, dz); if (l < 0.1) u.to = null; else { const s = Math.min(u.sp, Math.sqrt(14 * l)); wx = (dx / l) * s; wz = (dz / l) * s; } }
    const ax = wx - v.x, az = wz - v.z, al = Math.hypot(ax, az), k = al > 0 ? Math.min(1, (u.to ? 18 : 26) * dt / al) : 0; v.x += ax * k; v.z += az * k;
    p.position.x += v.x * dt; p.position.z += v.z * dt;
    if (SIM) return; const s = Math.hypot(v.x, v.z);
    if (u.back > 0) return; // разовое движение (подкат, приём) не перебиваем
    if (s > 0.7) turn(p, Math.atan2(v.x, v.z), 1 - Math.exp(-dt * 11)); else { const t = p === us[holder] ? vt.set(p.position.x * 0.5, 0, -4) : ball.position; turn(p, Math.atan2(t.x - p.position.x, t.z - p.position.z), 1 - Math.exp(-dt * 6)); }
    const mode = s > (u.mode === 'jog' ? 0.35 : 0.8) ? 'jog' : 'idle'; if (mode !== u.mode) { u.mode = mode; play(p, mode, { loop: true, fade: 0.2 }); }
    else if (mode === 'idle' && u.idle && (u.idleT -= dt) <= 0) { if (p === us[holder] && u.idle === 'idle2') u.idleT = 9; else play(p, 'idle', { loop: true, fade: 0.5 }); }
    if (mode === 'jog' && u.cur) u.cur.timeScale = clamp(s / 3, 0.7, 2.2);
  }
  function moveTick(dt) {
    const kicker = phase === 'kick' && kickS ? kickS.p : null, all = [...us, ...them]; all.forEach((p) => { if (p !== kicker && !(cele && p.userData.team === 'us')) moveOne(p, dt); }); // празднующих ведёт celeTick
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const a = all[i], b = all[j], dx = b.position.x - a.position.x, dz = b.position.z - a.position.z, d = Math.hypot(dx, dz); if (d < 0.75 && d > 0.001 && a !== kicker && b !== kicker) { const q = (0.75 - d) / d / 2; a.position.x -= dx * q; a.position.z -= dz * q; b.position.x += dx * q; b.position.z += dz * q; } }
    // вратарь переступает за мячом
    if (!gkPlan && phase !== 'over') { const u = gk.userData, x = gkX(phase === 'fly' ? ball.position : us[holder].position), dx = x - gk.position.x, s = clamp(dx * 4, -2.6, 2.6); gk.position.x += s * dt; if (SIM) return; turn(gk, Math.atan2(ball.position.x - gk.position.x, ball.position.z - gk.position.z), 1 - Math.exp(-dt * 6));
      const mode = Math.abs(s) > (u.mode === 'gkstep' ? 0.25 : 0.6) ? 'gkstep' : 'gk_idle'; if (mode !== u.mode) { u.mode = mode; play(gk, mode, { loop: true, fade: 0.18 }); } if (u.model) u.model.scale.x = mode === 'gkstep' && s < 0 ? -1 : 1; if (mode === 'gkstep' && u.cur) u.cur.timeScale = clamp(Math.abs(s) / 2.2, 0.5, 1.3); }
  }
  const settled = () => [...us, ...them].every((p) => !p.userData.to && Math.hypot(p.userData.v.x, p.userData.v.z) < 0.05);
  // мяч у ног: чуть впереди игрока, катится вместе с ним
  function holdBall(k) { const p = us[holder], y = p.rotation.y, x = p.position.x + Math.sin(y) * 0.62, z = p.position.z + Math.cos(y) * 0.62, ox = ball.position.x, oz = ball.position.z; ball.position.set(ox + (x - ox) * k, R, oz + (z - oz) * k); ball.rotation.x -= Math.hypot(ball.position.x - ox, ball.position.z - oz) * 6; ring.position.set(p.position.x, 0.02, p.position.z); ring.visible = true; }

  // ---------- камера: за спиной игрока с мячом, в кадре ворота и партнёры ----------
  const camP = new THREE.Vector3(), camL = new THREE.Vector3(), fitCam = new THREE.PerspectiveCamera(), tv = new THREE.Vector3();
  let base = { b: V(0, 0, 20), yaw: 0, d: 10, h: 6, s: 0 }, yawOff = 0, pitOff = 0, zoom = 1, touched = false;
  const place = (o, yo, po, z) => { const y = o.yaw + yo, fx = Math.sin(y), fz = -Math.cos(y), rx = -fz, rz = fx, dist = Math.hypot(o.d, o.h) * z, el = clamp(Math.atan2(o.h, o.d) + po, 0.16, 1.25), c = V(o.b.x + rx * o.s, 0, o.b.z + rz * o.s); return { P: V(c.x - fx * dist * Math.cos(el), dist * Math.sin(el), c.z - fz * dist * Math.cos(el)), L: V(c.x + fx * (4 + o.d * 0.45), 0.6, c.z + fz * (4 + o.d * 0.45)) }; };
  // подбор ракурса: перебираем поворот, отъезд и сдвиг; дорого — потерять ворота или ближнего партнёра, чуть дороже — отъехать
  function aimCam(at) {
    const b = V(at.x, 0, at.z), g = Math.atan2(-b.x, b.z), gd = Math.hypot(b.x, b.z), want = [[V(0, 1.2, 0), gd < 26 ? 6 : 3], [V(-GW, 1, 0), 2.5], [V(GW, 1, 0), 2.5]];
    us.forEach((p, i) => { if (i === holder) return; const t = p.userData.to || p.position, d = flat(t, b); want.push([V(t.x, 1, t.z), (d < 24 ? 4 : 1.5) * (gd < 19 || t.z > b.z + 4 ? 0.3 : 1)]); });
    them.forEach((p) => { const t = p.userData.to || p.position; want.push([V(t.x, 1, t.z), flat(t, b) < 14 ? 1 : 0.4]); });
    let best = null, bc = 1e9; fitCam.fov = cam.fov; fitCam.aspect = cam.aspect; fitCam.updateProjectionMatrix();
    for (let y = -8; y <= 8; y++) for (let d = 0; d < 7; d++) for (let s = -2; s <= 2; s++) {
      const o = { b, yaw: g + y * 0.1, d: 8 + d * 1.7, h: 7.4 + d * 1.75, s: s * 1.7 }, c = place(o, 0, 0, 1); fitCam.position.copy(c.P); fitCam.lookAt(c.L); fitCam.updateMatrixWorld();
      let cost = d * 1.3 + Math.abs(y) * 0.14 + Math.abs(s) * 0.12; tv.set(b.x, 0, b.z).project(fitCam); if (Math.abs(tv.x) > 0.72 || tv.y < -0.72) cost += 30;
      for (const [w, k] of want) { tv.copy(w).project(fitCam); if (tv.z > 1 || Math.abs(tv.x) > 0.88 || tv.y > 0.74 || tv.y < -0.8) cost += k * 2.2; }
      if (cost < bc) { bc = cost; best = o; }
    }
    base = best; if (!SIM) { yawOff = pitOff = 0; zoom = 1; touched = false; $('#cam0').classList.remove('on'); }
  }
  const celeCam = () => { const c = cele.p.position; return { P: V(c.x * 0.7, 3.4, c.z + 7.5), L: V(c.x, 0.9, c.z) }; };
  function talkCam() { const c = us[holder].position, a = performance.now() / 9000; return { P: V(c.x + Math.sin(a) * 3.2 + 2, 2.1, c.z + 7.5), L: V(c.x * 0.6, 3.4, c.z - 14) }; }
  // удар: камера идёт за мячом низом и показывает ворота; пас — едет к принимающему
  function shotCam() { const b = ball.position, z = Math.max(3, b.z), x = b.x * 0.8; return { P: V(x + base.s * 0.2, 5.6 + z * 0.12, z + 9), L: V(x * 0.45, 0, 2.4 + z * 0.12) }; }
  // пас: камера ведёт мяч к принимающему, а не ждёт его там
  const ballLead = () => { const u = flight ? clamp(flight.t / flight.T, 0, 1) : 0, b = flight ? ball.position : base.from; return V(b.x + (base.b.x - b.x) * u * u, 0, b.z + (base.b.z - b.z) * u * u); };
  function frameCam(dt, now) {
    const shot = (flight && flight.how.kind === 'shot') || (phase === 'over' && lb && lb.r !== 'cut'), T = cele ? celeCam() : phase === 'talk' ? talkCam() : shot && phase !== 'kick' ? shotCam() : place(base.from && (phase === 'kick' || phase === 'fly') ? { ...base, b: ballLead() } : base, yawOff, pitOff, zoom);
    const k = now ? 1 : 1 - Math.exp(-dt * (cele ? 5 : rot ? 22 : shot ? 5.5 : phase === 'fly' ? 8 : 4.6)); camP.lerp(T.P, k); camL.lerp(T.L, k); cam.position.copy(camP); cam.lookAt(camL);
    const d = camP.distanceTo(camL); scene.fog.near = 60 + d; scene.fog.far = 190 + d;
  }
  function size() { const w = innerWidth, h = innerHeight; ren.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 60 : 40; cam.updateProjectionMatrix(); ink.width = w * inkK(); ink.height = h * inkK(); if (L && us.length && phase === 'aim') aimCam(us[holder].position); }
  addEventListener('resize', size); size();

  // ---------- палец: от мяча — линия, по пустому месту — поворот камеры, два пальца — ближе и дальше, нажатие на партнёра — пас ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), ground = new THREE.Plane(V(0, 1, 0), 0), goalP = new THREE.Plane(V(0, 0, 1), 0), hit = new THREE.Vector3();
  const cast = (cx, cy, pl) => { ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1); ray.setFromCamera(ndc, cam); return ray.ray.intersectPlane(pl, hit) ? hit.clone() : null; };
  const toScreen = (v) => { const p = tv.copy(v).project(cam); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight, p.z < 1]; };
  let path = null, plan = null, rot = null, lobOn = false; const fingers = new Map();
  function setLob(v) { lobOn = v; const b = $('#lob'); b.classList.toggle('on', v); b.querySelector('b').textContent = v ? 'Верхом' : 'Низом'; }
  $('#lob').addEventListener('click', () => { setLob(!lobOn); buzz('tap'); });
  $('#cam0').addEventListener('click', () => { yawOff = pitOff = 0; zoom = 1; touched = false; $('#cam0').classList.remove('on'); });
  // где партнёр на экране; за краем — стрелка у края
  function mateMark(i) { const p = us[i].position, [x, y, ok] = toScreen(V(p.x, 1, p.z)); const out = !ok || x < 14 || x > innerWidth - 14 || y < 96 || y > innerHeight - 40; if (!out) return { x, y, out }; let dx = x - innerWidth / 2, dy = y - innerHeight / 2; if (!ok) { dx = -dx; dy = -dy; } const k = Math.min((innerWidth / 2 - 30) / Math.max(1, Math.abs(dx)), (innerHeight / 2 - 130) / Math.max(1, Math.abs(dy))); const r = { x: innerWidth / 2 + dx * k, y: innerHeight / 2 + dy * k, out, a: Math.atan2(dy, dx) }; for (let j = 0; j < i; j++) { if (j === holder) continue; const m = mateMark(j); if (m.out && Math.hypot(m.x - r.x, m.y - r.y) < 52) r.y = m.y + 52; } return r; } // две стрелки у одного края не слипаются
  // телефон может «потерять» поднятый палец (жест системы, звонок, сворачивание): новый первый палец начинает всё с чистого листа
  const dropAll = () => { fingers.clear(); path = plan = rot = null; };
  document.addEventListener('visibilitychange', () => { if (document.hidden) dropAll(); }); addEventListener('blur', dropAll);
  gl.addEventListener('lostpointercapture', (e) => { fingers.delete(e.pointerId); if (path && path.id === e.pointerId) path = plan = null; if (rot && (rot.pinch ? !fingers.size : rot.id === e.pointerId)) rot = null; });
  gl.addEventListener('pointerdown', (e) => {
    if (e.isPrimary) dropAll();
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { gl.setPointerCapture(e.pointerId); } catch (err) { /* палец уже поднят */ }
    if (fingers.size === 2) { path = plan = null; const [a, b] = [...fingers.values()]; rot = { pinch: Math.hypot(a.x - b.x, a.y - b.y), z: zoom }; return; }
    if (phase !== 'aim' && phase !== 'fly' && phase !== 'kick') return;
    if (phase === 'aim') { const [bx, by] = toScreen(ball.position), [hx, hy] = toScreen(V(us[holder].position.x, 1.5, us[holder].position.z)), k = clamp((e.clientY - by) / ((hy - by) || 1), 0, 1), d = Math.hypot(e.clientX - (bx + (hx - bx) * k), e.clientY - (by + (hy - by) * k));
      if (d < 76) { us[holder].userData.to = null; path = { id: e.pointerId, t0: performance.now(), pts: [V(ball.position.x, 0, ball.position.z)], sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY }; return; } }
    rot = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t0: performance.now(), far: 0 };
  });
  gl.addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId); if (!f) return; f.x = e.clientX; f.y = e.clientY;
    if (rot && rot.pinch) { const [a, b] = [...fingers.values()]; if (b) { zoom = clamp(rot.z * rot.pinch / Math.max(40, Math.hypot(a.x - b.x, a.y - b.y)), 0.6, 1.9); mark(); } return; }
    if (rot && e.pointerId === rot.id) { const dx = e.clientX - rot.x, dy = e.clientY - rot.y; rot.far = Math.max(rot.far, Math.hypot(e.clientX - rot.sx, e.clientY - rot.sy)); rot.x = e.clientX; rot.y = e.clientY; if (rot.far > 8) { yawOff -= dx * 0.0062; pitOff = clamp(pitOff + dy * 0.004, -0.4, 0.75); mark(); } return; }
    if (path && e.pointerId === path.id) { path.x = e.clientX; path.y = e.clientY; path.dirty = true; if (path.n === frameN) return; path.n = frameN; trace(); }
  });
  const mark = () => { if (!touched) { touched = true; $('#cam0').classList.add('on'); } };
  const up = (e) => {
    fingers.delete(e.pointerId); if (rot && rot.pinch) { if (!fingers.size) rot = null; return; }
    if (rot && e.pointerId === rot.id) { const r = rot; rot = null; if (e.type === 'pointerup' && r.far <= 10 && performance.now() - r.t0 < 350 && phase === 'aim') { let b = -1, bd = 46; us.forEach((p, i) => { if (i === holder) return; const m = mateMark(i), d = Math.hypot(m.x - r.x, m.y - r.y); if (d < bd) { bd = d; b = i; } }); if (b >= 0) { const F = autoPass(b); if (F.cut) { tip('Этот партнёр закрыт. Нарисуй линию в обход или отдай другому'); buzz('error'); } else go2(F); } } return; }
    if (!path || e.pointerId !== path.id) return; if (e.type === 'pointerup' && path.dirty) trace(); const P = path, pl = plan; path = plan = null; if (e.type !== 'pointerup' || phase !== 'aim' || Math.hypot(P.x - P.sx, P.y - P.sy) < 26) return;
    if (!pl) { tip('Доведи линию до партнёра, до свободного места или до ворот'); return; } go2(pl);
  };
  gl.addEventListener('pointerup', up); gl.addEventListener('pointercancel', up);
  // точка прицела чуть выше пальца, чтобы палец её не закрывал
  let frameN = 0; // линия считается не чаще раза за кадр (палец шлёт до 120 событий в секунду)
  function trace() {
    path.dirty = false;
    const pull = Math.hypot(path.x - path.sx, path.y - path.sy), ax = path.x, ay = path.y - Math.min(34, pull * 0.12), G = cast(ax, ay, goalP), inGoal = G && Math.abs(G.x) < GW + 1.4 && G.y > -0.2 && G.y < GH + 1.1, w = cast(ax, ay, ground);
    path.goal = inGoal ? { x: G.x, y: Math.max(0.12, G.y) } : null; path.end = w; path.ax = ax; path.ay = ay;
    if (!inGoal && w && w.z > 0.4 && w.z < HL + 6) { const q = path.pts[path.pts.length - 1]; if (flat(w, q) > 0.5) path.pts.push(V(w.x, 0, w.z)); }
    // вернулся к мячу — линия начинается заново
    if (path.pts.length > 4 && w && flat(w, path.pts[0]) < 1) path.pts.length = 1;
    plan = judge();
  }
  // что означает линия: удар, пас в ноги, пас на ход
  function judge() {
    const P = path; if (P.goal) return build([...P.pts, V(P.goal.x, 0, 0)], { kind: 'shot', gy: P.goal.y, flick: performance.now() - P.t0 < 380 }); if (!P.end || flat(P.end, P.pts[0]) < 2.2) return null;
    let m = -1, bd = 40; us.forEach((p, i) => { if (i === holder) return; const [x, y, ok] = toScreen(V(p.position.x, 0.8, p.position.z)); const d = ok ? Math.hypot(x - P.ax, (y - P.ay) * 0.8) : 1e9; if (d < bd || flat(p.position, P.end) < 1.8) { bd = Math.min(d, bd); m = i; } });
    return aimAt(P.pts, P.end, m);
  }
  function aimAt(pts, end, m, lob = lobOn) {
    if (m >= 0) return build([...pts, V(us[m].position.x, 0, us[m].position.z)], { kind: 'pass', to: m, lob });
    if (end.z < 2.5 && Math.abs(end.x) < 9) return build([...pts, V(end.x, 0, 0)], { kind: 'shot', gy: 0.35 });
    if (Math.abs(end.x) > HW - 1 || end.z > HL) return null;
    const F = build([...pts, V(end.x, 0, Math.max(1.5, end.z))], { kind: 'pass', to: -1, lob, through: true }); let r = -1, bt = F.T + 1.3; us.forEach((p, i) => { if (i === holder) return; const t = 0.3 + Math.max(0, flat(p.position, F.end) - 0.6) / 7.2; if (t < bt) { bt = t; r = i; } }); if (r < 0) return null; F.how.to = r; F.run = bt; F.cut = cutOf(F); return F;
  }

  // ---------- полёт ----------
  // линия пальца → плавная дуга: кубическая кривая методом наименьших квадратов, дрожание пальца пропадает, изгиб остаётся
  function curve(raw) {
    // последняя точка — цель (партнёр, ворота): всю линию плавно подтягиваем к ней, без крючка на конце
    let pts = raw; if (raw.length > 2) { const e = raw[raw.length - 1], p = raw[raw.length - 2], c = [0]; for (let i = 1; i < raw.length - 1; i++) c.push(c[i - 1] + flat(raw[i], raw[i - 1])); const far = flat(e, p), tot = c[c.length - 1] || 1; if (far < Math.max(4, tot * 0.35)) pts = raw.slice(0, -1).map((v, i) => { const k = c[i] / tot; return V(v.x + (e.x - p.x) * k, 0, v.z + (e.z - p.z) * k); }); }
    const a = pts[0], b = pts[pts.length - 1], n = pts.length, l = flat(a, b) || 1; let c1 = V(a.x + (b.x - a.x) / 3, 0, a.z + (b.z - a.z) / 3), c2 = V(a.x + (b.x - a.x) * 2 / 3, 0, a.z + (b.z - a.z) * 2 / 3);
    if (n > 4) { const cum = [0]; for (let i = 1; i < n; i++) cum.push(cum[i - 1] + flat(pts[i], pts[i - 1])); const tot = cum[n - 1]; let A = 0.02, B = 0, C2 = 0.02; const X = [0, 0], Z = [0, 0];
      for (let i = 1; i < n - 1; i++) { const t = cum[i] / tot, u = 1 - t, p = 3 * u * u * t, q = 3 * u * t * t, lx = a.x + (b.x - a.x) * t, lz = a.z + (b.z - a.z) * t, ex = pts[i].x - lx, ez = pts[i].z - lz; A += p * p; B += p * q; C2 += q * q; X[0] += p * ex; X[1] += q * ex; Z[0] += p * ez; Z[1] += q * ez; }
      const D = A * C2 - B * B; if (Math.abs(D) > 1e-6) { const lim = l * 0.55, f = (c, x, z) => { const k = Math.min(1, lim / (Math.hypot(x, z) || 1)); c.x += x * k; c.z += z * k; }; f(c1, (X[0] * C2 - X[1] * B) / D, (Z[0] * C2 - Z[1] * B) / D); f(c2, (X[1] * A - X[0] * B) / D, (Z[1] * A - Z[0] * B) / D); } }
    const out = [], N = Math.max(10, Math.ceil(l * 1.4)); for (let i = 0; i <= N; i++) { const t = i / N, u = 1 - t, k0 = u * u * u, k1 = 3 * u * u * t, k2 = 3 * u * t * t, k3 = t * t * t; out.push(V(a.x * k0 + c1.x * k1 + c2.x * k2 + b.x * k3, 0, a.z * k0 + c1.z * k1 + c2.z * k2 + b.z * k3)); } return out;
  }
  const bend = (P) => { const a = P[0], b = P[P.length - 1], l = flat(a, b) || 1; let m = 0; P.forEach((v) => { m = Math.max(m, Math.abs((v.x - a.x) * (b.z - a.z) - (v.z - a.z) * (b.x - a.x)) / l); }); return m; };
  // весь полёт известен заранее: длина, время, высота в каждый момент
  function build(pts, how) {
    const P = curve(pts), cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + flat(P[i], P[i - 1])); const len = cum[P.length - 1], F = { P, cum, len, how, end: P[P.length - 1], t: 0, bend: bend(P) };
    if (how.kind === 'shot') { F.v0 = how.flick ? 29 : 27; F.a = 4; } else if (how.lob) { F.T = 1.1 + len * 0.03; F.v0 = len / F.T; F.a = 0; } else { F.v0 = how.through ? clamp(9.5 + len * 0.4, 11, 19) : clamp(11.5 + len * 0.42, 13, 21); F.a = 3; }
    if (F.a) F.T = (F.v0 - Math.sqrt(Math.max(1, F.v0 * F.v0 - 2 * F.a * len))) / F.a;
    const y1 = how.kind === 'shot' ? how.gy : R; F.g = how.kind === 'shot' && how.gy < 0.7 ? 3.5 : how.lob || how.kind === 'shot' ? DOWN : 0; F.vy = F.g ? (y1 - R + F.g * F.T * F.T / 2) / F.T : 0;
    if (how.kind === 'pass' && how.to >= 0) F.cut = cutOf(F); if (how.kind === 'shot') F.cut = cutOf(F); return F;
  }
  function posAt(F, t, out) { t = clamp(t, 0, F.T); const s = Math.min(F.len, F.v0 * t - F.a * t * t / 2); let i = 1; while (i < F.cum.length - 1 && F.cum[i] < s) i++; const k = clamp((s - F.cum[i - 1]) / Math.max(0.001, F.cum[i] - F.cum[i - 1]), 0, 1); out.lerpVectors(F.P[i - 1], F.P[i], k); out.y = Math.max(R, R + F.vy * t - F.g * t * t / 2); return s; }
  // кто из соперников успеет к мячу: реакция, бег, длина ноги; высокий мяч не достать; у самого принимающего мяч уже его
  const DEF = { sp: 4.6, react: 0.42, leg: 0.75, up: 1.75 };
  // навес защитник ловит, только если стоит у точки приземления: пока мяч в воздухе, он за ним не успевает прочитать
  const reactOf = (F) => (F.how.lob ? F.T - 0.6 : DEF.react);
  function cutOf(F) { const shot = F.how.kind === 'shot', q = V(0, 0, 0); let best = null; for (let t = 0.06; t < F.T; t += 0.04) { const s = posAt(F, t, q); if (s < 1.2) continue; if (!shot && s > F.len - 1.4) break; if (q.y > DEF.up) continue; for (const o of them) { const d = Math.hypot(o.position.x - q.x, o.position.z - q.z); if (d - (shot ? 0.55 : DEF.leg) <= Math.max(0, t + 0.12 - (shot ? DEF.react : reactOf(F))) * (shot ? 2.6 : DEF.sp)) { best = { o, t, x: q.x, y: q.y, z: q.z }; break; } } if (best) break; }
    // мяч на ход: кто раньше у точки — наш или соперник
    if (!best && F.run) for (const o of them) { const t = Math.max(F.T, reactOf(F) + Math.max(0, flat(o.position, F.end) - DEF.leg) / 5); if (t < F.run - 0.1 && (!best || t < best.t)) best = { o, t, x: F.end.x, y: R, z: F.end.z }; }
    return best; }

  // пас нажатием: сам ищет свободный путь — прямо, дугой в обход, верхом; если закрыто всё, вернёт перехваченный
  function autoPass(i) {
    const a = V(ball.position.x, 0, ball.position.z), b = V(us[i].position.x, 0, us[i].position.z), l = flat(a, b) || 1, nx = (b.z - a.z) / l, nz = -(b.x - a.x) / l;
    const way = (k, lob) => { const P = []; for (let j = 0; j <= 14; j++) { const u = j / 14, w = Math.sin(Math.PI * u) * k * l; P.push(V(a.x + (b.x - a.x) * u + nx * w, 0, a.z + (b.z - a.z) * u + nz * w)); } return build(P, { kind: 'pass', to: i, lob }); };
    if (lobOn) return way(0, true); let first = null;
    for (const k of [0, 0.1, -0.1, 0.2, -0.2, 0.3, -0.3]) { const F = way(k, false); if (!F.cut) return F; first = first || F; }
    if (l > 9) { const F = way(0, true); if (!F.cut) return F; } return first;
  }

  let kickS = null;
  function go2(F) { // линия готова — игрок подходит к мячу и бьёт
    phase = 'kick'; ring.visible = false; drawn = true; rot = null; const shot = F.how.kind === 'shot', p = us[holder], a = F.P[0], c = F.P[Math.min(2, F.P.length - 1)], dir = V(c.x - a.x, 0, c.z - a.z).normalize(), name = shot ? 'strike' : 'pass', H = C && C.hit[name] ? C.hit[name] : { t: 0.3, toe: 0.7 }, sp = shot ? 1.35 : 1.25;
    p.userData.to = null; p.userData.v.set(0, 0, 0); p.userData.mode = ''; play(p, name, { fade: 0.1, speed: sp, at: shot ? 0.14 : 0 });
    kickS = { t: 0, hit: (H.t - (shot ? 0.14 : 0)) / sp, from: p.position.clone(), to: a.clone().addScaledVector(dir, -H.toe), yaw: Math.atan2(dir.x, dir.z), p, F }; planMoves(F); if (!shot) aimCamTo(F);
  }
  function aimCamTo(F) { const h = holder; holder = F.how.to; aimCam(F.end); holder = h; base.from = F.P[0].clone(); }
  // свободное место для партнёра: подальше от соперников и своих, с чистой линией от будущего владельца, ближе к воротам
  function openSpot(p, from, taken) {
    let best = p.position, bs = -1e9; const seg = (x, z, o) => { const dx = x - from.x, dz = z - from.z, k = clamp(((o.x - from.x) * dx + (o.z - from.z) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(from.x + dx * k - o.x, from.z + dz * k - o.z); };
    for (const dx of [-6, -3, 0, 3, 6]) for (const dz of [-9, -6, -3, 0, 3]) { const x = p.position.x + dx, z = p.position.z + dz; if (Math.abs(x) > 15 || z < 5 || z > HL - 4) continue; let near = 9, lane = 9; them.forEach((o) => { near = Math.min(near, flat(o.position, { x, z })); lane = Math.min(lane, seg(x, z, o.position)); }); let sp = 9; taken.forEach((t) => { sp = Math.min(sp, flat(t, { x, z })); }); const far = Math.hypot(x - from.x, z - from.z);
      const v = Math.min(near, 4.5) + Math.min(lane, 2.5) * 1.8 + Math.min(sp, 7) * 0.9 - dz * 0.42 - Math.abs(x) * 0.08 - Math.hypot(dx, dz) * 0.12 - Math.max(0, far - 17) * 0.4 - Math.max(0, 6 - far) * 0.8; if (v > bs) { bs = v; best = { x, z }; } }
    return best;
  }
  function planMoves(F) {
    const shot = F.how.kind === 'shot', E = F.end, T = F.T + kickS.hit, taken = [E];
    us.forEach((p, i) => { if (!shot && i === F.how.to) { const d = flat(p.position, E); if (d > 0.3) go(p, E.x, E.z, clamp(d / Math.max(0.3, T) * 1.25, 3.5, 7.6)); else p.userData.to = null; } });
    if (shot) { us.forEach((p, i) => { if (i !== holder && p.position.z > 6) go(p, p.position.x * 0.85, Math.max(5, p.position.z - 5), 5.5); }); }
    else us.forEach((p, i) => { if (i === F.how.to) return; const t = openSpot(p, E, taken); taken.push(t); const n = () => go(p, t.x, t.z, 6); if (i === holder) kickS.after = n; else n(); });
    const spot = (i) => (us[i].userData.to || us[i].position); let pr = null, pd = 1e9; them.forEach((o) => { const d = flat(o.position, E); if (d < pd) { pd = d; pr = o; } });
    them.forEach((o) => {
      if (F.cut && F.cut.o === o) { const d = flat(o.position, F.cut); go(o, F.cut.x, F.cut.z, clamp(d / Math.max(0.15, F.cut.t + kickS.hit - 0.1) * 1.3, 3, 7)); return; }
      if (shot) { go(o, o.position.x * 0.8, Math.max(2.5, o.position.z - 2.5), 4.5); return; }
      if (o === pr) { const g = Math.hypot(E.x, E.z) || 1, x = E.x - (E.x / g) * 3, z = E.z - (E.z / g) * 3; go(o, o.position.x + (x - o.position.x) * 0.7, o.position.z + (z - o.position.z) * 0.7, 5); return; } // встречает нового владельца со стороны ворот, но не вплотную
      let m = E, md = 1e9; us.forEach((p, i) => { const t = spot(i), d = flat(t, o.position); if (d < md) { md = d; m = t; } }); const g = Math.hypot(m.x, m.z) || 1; go(o, o.position.x + (m.x - (m.x / g) * 2.2 - o.position.x) * 0.6, o.position.z + (m.z - (m.z / g) * 2.2 - o.position.z) * 0.6, 4.6);
    });
  }
  // ---------- вратарь: выбирает сейв под точку удара, руки приходят к мячу в тот же миг ----------
  function planSave(F) {
    // сторону и приём вратарь выбирает по месту, где мяч пройдёт мимо него, а не по точке в сетке: закрученный мяч приходит иначе
    const q = V(0, 0, 0), gy = F.how.gy, pw = L.gk || 1, when = (z) => { for (let t = 0; t < F.T; t += 0.01) { posAt(F, t, q); if (q.z <= z) return t; } return F.T; };
    posAt(F, when(gk.position.z + 0.7), q); const side = Math.sign(q.x - gk.position.x) || 1, dx = Math.abs(q.x - gk.position.x), y0 = q.y;
    const name = dx < 0.8 ? (y0 > 1.75 ? 'catchHi' : y0 < 0.9 ? 'catchLo' : 'catch') : y0 < 0.75 ? 'block' : 'dive', S = (C && C.hit[name]) || { t: 0.7, x: -1.4, y: 1.2, z: 0.8 };
    const tc = when(gk.position.z + S.z * 0.85); posAt(F, tc, q);
    const flip = name === 'dive' || name === 'block' ? (side < 0 ? 1 : -1) : 1, hx = S.x * flip, need = q.x - hx - gk.position.x, react = 0.2 + Math.min(0.2, F.bend * 0.05); // закрученный мяч читается позже
    const can = clamp((tc - react) * 4.4, 0.15, name === 'dive' || name === 'block' ? 1.45 : 0.9) * pw, dy = q.y - S.y, okY = dy < (name === 'dive' ? 0.62 : 0.45) * Math.min(1, pw) && dy > -0.95, saved = Math.abs(need) <= can && okY && Math.abs(F.end.x) < GW + 0.3 && gy < GH + 0.2 && tc > 0.16;
    gkPlan = { name, S, flip, tc, x0: gk.position.x, x1: gk.position.x + clamp(need, -can, can), y1: saved ? dy : clamp(dy, -0.5, 0.3), saved, hold: saved && name !== 'dive' && name !== 'block' && F.v0 < 29.5, sp: 1.15, on: false };
    gkPlan.st = Math.max(0, S.t / gkPlan.sp - tc); // клип начинается с середины, если мяч летит быстрее, чем длится прыжок
  }
  function saveTick(t) {
    const g = gkPlan; if (!g) return; const t0 = Math.max(0.08, g.tc - g.S.t / g.sp);
    if (!g.on && t >= t0) { g.on = true; if (!SIM) { const m = gk.userData.model; if (m) m.scale.x = g.flip; gk.rotation.set(0, 0, 0); gk.userData.mode = ''; play(gk, g.name, { fade: 0.07, speed: g.sp, at: Math.max(0, g.S.t - (g.tc - t) * g.sp) }); gk.userData.hold = true; } }
    if (g.on) { const w = clamp((t - t0) / Math.max(0.12, g.tc - t0), 0, 1), e = w * w * (3 - 2 * w), dn = t > g.tc ? clamp((t - g.tc) / 0.45, 0, 1) : 0; gk.position.x = g.x0 + (g.x1 - g.x0) * e; gk.position.y = g.y1 * e * (1 - dn); }
  }

  function tick(dt) {
    if (phase === 'aim') { if (!path) { moveTick(dt); holdBall(1 - Math.exp(-dt * 14)); } else { const p = us[holder]; moveTick(dt); p.position.y = 0; ring.position.set(p.position.x, 0.02, p.position.z); } return; }
    if (phase === 'over') { moveTick(dt); if (gkPlan) { gkPlan.t += dt; saveTick(gkPlan.t); } return; }
    if (phase === 'kick' && kickS) { const K = kickS; K.t += dt; moveTick(dt); const w = Math.min(1, K.t / K.hit), e = w * w * (3 - 2 * w); K.p.position.lerpVectors(K.from, K.to, e); if (!SIM) turn(K.p, K.yaw, 1 - Math.exp(-dt * 16));
      if (K.t >= K.hit) { const F = K.F; if (!SIM) SFX.kick(F.how.kind === 'shot' ? 1 : 0.6); phase = 'fly'; flight = F; kickS = null; F.t = 0; if (F.how.lob) flags.lob = true; F.from = F.P[0].clone(); if (F.how.kind === 'shot') planSave(F); else if (K.after) { K.p.userData.lag = 0.22; F.after = K.after; } } return; }
    if (phase !== 'fly' || !flight) return;
    const F = flight; F.t += dt; if (F.after && F.t > 0.22) { F.after(); F.after = null; } moveTick(dt);
    const px = ball.position.x, pz = ball.position.z; posAt(F, F.t, ball.position); ball.rotation.x -= Math.hypot(ball.position.x - px, ball.position.z - pz) * 5; if (F.how.kind === 'shot') ball.rotation.y += dt * F.bend * 5;
    if (F.cut && F.t >= F.cut.t) { cutBy = F.cut.o; return end('cut'); }
    if (gkPlan) { gkPlan.t = F.t; saveTick(F.t); if (gkPlan.saved && F.t >= gkPlan.tc) return end('save'); }
    if (F.how.kind === 'shot') {
      if (F.t < F.T) return; const gx = F.end.x, gy = F.how.gy;
      if ((Math.abs(Math.abs(gx) - GW) < 0.12 && gy < GH + 0.1) || (Math.abs(gy - GH) < 0.1 && Math.abs(gx) < GW + 0.1)) return end('post');
      if (Math.abs(gx) > GW || gy > GH) return end('wide');
      if (Math.abs(gx) > 2.2) flags.corner = true; if (F.bend > 1.2) flags.curve = true; const f = F.from; if (f.z > 16.5 || Math.abs(f.x) > 20.16) flags.outside = true;
      return end('goal');
    }
    if (F.t >= F.T) { const d = flat(us[F.how.to].position, ball.position); if (d < 1 || F.t > F.T + 2) end('recv'); } // мяч на ход ждёт, пока партнёр добежит
  }
  const buzz = (kind) => { if (!SIM) tell({ jg: 'haptic', kind }); };
  // мяч после развязки живёт сам: сетка гасит, штанга и вратарь отбивают, мимо — улетает, перехват — у ног защитника
  let cutBy = null, lb = null; const trail = [];
  function loose(r, F) {
    const p = ball.position, a = V(0, 0, 0), b = V(0, 0, 0); posAt(F, Math.max(0, F.t - 0.05), a); posAt(F, F.t, b); const v = b.sub(a).multiplyScalar(20); if (v.length() < 3) v.set(0, 0, -12);
    if (r === 'save') { if (gkPlan.hold) { lb = { r, v: V(0, 0, 0), t: 0, hold: true }; return; } const o = Math.sign(p.x - gk.position.x) || 1; v.set(o * (4 + Math.random() * 3), 2.5 + Math.random() * 2, 3 + Math.random() * 4); SFX.kick(0.5); }
    else if (r === 'post') { const top = Math.abs(F.how.gy - GH) < 0.1; v.set(top ? v.x * 0.5 : -Math.sign(p.x) * 4, top ? 4 : 1.5, 9); }
    else if (r === 'cut') { const o = cutBy; o.userData.to = null; if (!SIM) { play(o, F.how.kind === 'shot' ? 'pass' : 'slide', { fade: 0.08, at: F.how.kind === 'shot' ? 0.1 : 0.15 }); o.userData.mode = ''; } v.set((o.position.x - p.x) * 2 + (p.x >= 0 ? 2 : -2), 1, 5); }
    lb = { r, v, t: 0 };
  }
  const hand = [new THREE.Vector3(), new THREE.Vector3()];
  function looseTick(dt) {
    if (!lb || (phase !== 'over' && phase !== 'talk')) return; const p = ball.position, v = lb.v; lb.t += dt;
    if (lb.hold) { const h = gk.userData.hands; if (h) { h[0].getWorldPosition(hand[0]); h[1].getWorldPosition(hand[1]); p.lerpVectors(hand[0], hand[1], 0.5); p.z += 0.08; } return; }
    v.y -= DOWN * dt; p.addScaledVector(v, dt); ball.rotation.x -= v.length() * dt * 2;
    if (p.y < R) { p.y = R; v.y = Math.abs(v.y) > 0.8 ? -v.y * 0.55 : 0; const k = Math.exp(-dt * 6); v.x *= k; v.z *= k; } const k2 = Math.exp(-dt * 0.4); v.x *= k2; v.z *= k2;
    if (lb.r === 'goal') { // сетка: задняя и боковые стенки гасят мяч и прогибаются
      if (p.z < -2.0) { p.z = -2.0; netT = 1; v.multiplyScalar(0.12); v.z = 0.7; } if (Math.abs(p.x) > GW - 0.16) { p.x = Math.sign(p.x) * (GW - 0.16); v.x *= -0.15; } if (p.y > GH - 0.25 && p.z < -0.1) { p.y = GH - 0.25; v.y = -0.5; } if (p.z > -0.35 && lb.t > 0.2) { p.z = -0.35; v.z = 0; }
    }
  }
  let netT = 0, goalId = null, finish = null;
  gl.addEventListener('pointerup', () => { if (finish && lb && lb.t > 0.5) finish(); }); // нажатие — пропустить праздник
  function end(r) {
    const F = flight; flight = null;
    if (r === 'recv') {
      holder = F.how.to; passes++; if (F.how.through) flags.through = true; flags.pass = true; phase = 'aim'; const p = us[holder]; p.userData.to = null;
      // свободен — продвигается с мячом на пару шагов
      const g = Math.hypot(p.position.x, p.position.z) || 1, x = p.position.x - (p.position.x / g) * 2.2, z = p.position.z - (p.position.z / g) * 2.2; if (z > 8 && them.every((o) => flat(o.userData.to || o.position, { x, z }) > 2.6 && flat(o.position, { x, z }) > 2.6)) go(p, x, z, 3.2);
      snap(); setLob(false); if (SIM) return; ring.visible = true; buzz('tap'); SFX.kick(0.25); aimCam(p.userData.to || p.position); tip(passes === 1 ? 'Ещё пас или удар, решай сам' : 'Бей или отдавай'); return;
    }
    phase = 'over'; lastEnd = r; if (SIM) return; loose(r, F); trail.length = 0;
    if (r === 'goal') { buzz('ok'); SFX.net(); SFX.roar(true); setTimeout(() => SFX.whistle(), 400); flash('ГОЛ!', '#c6ff3d'); const lv = lvI, first = !prog.stars[lv], G0 = goalId = {}; setTimeout(() => { if (goalId === G0) celebrate(); }, 900);
      finish = () => { if (goalId !== G0 || lvI !== lv || phase !== 'over') return; goalId = finish = null; if (first && L.post) talk(L.post, () => result(true)); else result(true); }; const f = finish; setTimeout(() => { if (finish === f) f(); }, 4000); return; }
    buzz('bad'); if (r === 'post') SFX.post(); SFX.groan(); flash({ post: 'ШТАНГА', save: 'СЕЙВ', cut: 'ПЕРЕХВАТ' }[r] || 'МИМО', '#ff4f66'); { const l0 = lb; setTimeout(() => { if (lb === l0 && phase === 'over') miss(r, F); }, 900); }
  }
  // ошибка: без большого окна — подсказка и кнопки под пальцем
  function miss(r, F) {
    const shot = F.how.kind === 'shot'; $('#miss-t').textContent = r === 'cut' ? (shot ? 'Удар накрыли' : 'Перехватили пас') : r === 'post' ? (Math.abs(F.how.gy - GH) < 0.12 ? 'Перекладина' : 'Штанга') : r === 'save' ? 'Вратарь взял' : F.how.gy > GH ? 'Выше ворот' : 'Мимо ворот';
    $('#miss-d').textContent = r === 'cut' ? 'Красная метка на линии показывает, где мяч перехватят. Изогни линию или пусти верхом.' : r === 'save' ? 'Целься ближе к штанге или под перекладину, закрученный мяч вратарь читает позже.' : 'Веди линию чуть ближе к центру ворот.';
    $('#miss-b').hidden = passes < 1; $('#miss-n').hidden = passes < 1; $('#miss-a').textContent = passes < 1 ? 'Ещё раз' : 'Сначала'; $('#miss').classList.add('on');
  }
  $('#miss-a').addEventListener('click', () => start(lvI)); $('#miss-b').addEventListener('click', rewind);
  const BONUS = { goal: 'Забей', corner: 'Забей в угол', curve: 'Закрути удар', outside: 'Забей из-за штрафной', through: 'Отдай пас на ход', lob: 'Сделай навес', pass: 'Забей после паса' };
  function result(win, why) {
    const goals = [['Забей гол', win], [L.par ? `Не больше ${L.par} ${L.par === 1 ? 'паса' : 'пасов'}` : 'Без пасов', win && passes <= L.par], [BONUS[L.bonus] || 'Бонус', win && !rewound && !!flags[L.bonus]]];
    const stars = win ? goals.filter((g) => g[1]).length : 0;
    // награды — только за новые звёзды (лучший результат), приз уровня — за первое прохождение
    const got = { coins: 0, lime: 0, balls: 0 }, was = prog.paid[lvI] || 0;
    if (win) {
      for (let k = was + 1; k <= stars; k++) { const p = STAR_PRIZE[k]; got.coins += p.coins || 0; got.lime += p.lime || 0; }
      if (!was && L.prize) { got.coins += L.prize.coins || 0; got.balls += L.prize.balls || 0; }
      prog.paid[lvI] = Math.max(was, stars); prog.stars[lvI] = Math.max(prog.stars[lvI] || 0, stars); save();
      if (got.coins || got.lime || got.balls) grant(got);
    }
    $('#rt').textContent = 'Гол!';
    const rw = [got.coins ? `+${got.coins} монет` : '', got.lime ? `+${got.lime} лаймовых` : '', got.balls ? `+${got.balls} мяч-дроп` : ''].filter(Boolean).join(' · ');
    $('#rp').innerHTML = goals.map(([t, ok]) => `<span class="goalrow ${ok ? 'ok' : ''}">${ok ? '✓' : '○'} ${t}</span>`).join('') + (rw ? `<b class="rw">${rw}</b>` : '');
    [...$('#rs').children].forEach((s, i) => { s.classList.remove('on'); if (i < stars) setTimeout(() => s.classList.add('on'), 250 + i * 220); });
    const last = lvI >= LEVELS.length - 1, chEnd = last || LEVELS[lvI + 1].ch !== L.ch;
    $('#next').hidden = !win; $('#next').textContent = last ? 'К истории' : chEnd ? 'Новая глава' : 'Дальше'; $('#next').dataset.exit = last || chEnd ? '1' : ''; $('#res').classList.add('on');
    if (win) tell({ jg: 'story-win', lv: lvI, stars });
  }
  function flash(t, c) { const f = $('#flash'); f.textContent = t; f.style.setProperty('--c', c); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
  let tipT = 0; function tip(t) { const e = $('#tip'); e.textContent = t; e.style.opacity = 1; clearTimeout(tipT); tipT = setTimeout(() => { e.style.opacity = 0; }, 6000); }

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
  // ---------- слой линий: прицел, метки партнёров, след мяча, подсказка-палец ----------
  let inkClean = false;
  function paint(now) {
    const k = inkK(), quiet = phase !== 'aim' && phase !== 'fly' && !trail.length; if (quiet && inkClean) return; inkClean = quiet; ix.setTransform(k, 0, 0, k, 0, 0); ix.clearRect(0, 0, innerWidth, innerHeight); ix.lineCap = ix.lineJoin = 'round';
    const live = phase === 'fly' && flight && (flight.how.kind === 'shot' || flight.how.lob);
    if (live) { trail.push(ball.position.clone()); if (trail.length > 18) trail.shift(); } else if (trail.length) trail.shift();
    for (let i = 1; i < trail.length; i++) { const [a, b] = toScreen(trail[i - 1]), [c, d] = toScreen(trail[i]), q = i / trail.length; ix.strokeStyle = `rgba(230,255,150,${(q * 0.55).toFixed(2)})`; ix.lineWidth = 1 + q * 7; ix.beginPath(); ix.moveTo(a, b); ix.lineTo(c, d); ix.stroke(); }
    if (phase !== 'aim' || document.body.classList.contains('poster')) return;
    const to = plan && plan.how.kind === 'pass' ? plan.how.to : -1;
    us.forEach((p, i) => { if (i === holder) return; const m = mateMark(i), on = i === to; ix.fillStyle = on ? '#ffffff' : '#c6ff3d'; ix.strokeStyle = 'rgba(4,10,24,.7)'; ix.lineWidth = 3;
      if (m.out) { ix.save(); ix.translate(m.x, m.y); ix.beginPath(); ix.arc(0, 0, 20, 0, 7); ix.fillStyle = 'rgba(4,10,24,.75)'; ix.fill(); ix.rotate(m.a); ix.fillStyle = '#c6ff3d'; ix.beginPath(); ix.moveTo(12, 0); ix.lineTo(-6, -9); ix.lineTo(-6, 9); ix.closePath(); ix.fill(); ix.restore(); return; }
      const [x, y] = toScreen(V(p.position.x, 2.15, p.position.z)), b = Math.sin(now / 260 + i) * 2; ix.beginPath(); ix.moveTo(x - 9, y - 11 + b); ix.lineTo(x + 9, y - 11 + b); ix.lineTo(x, y + b); ix.closePath(); ix.stroke(); ix.fill();
      if (on && !plan.how.through) oval(p.position, '#c6ff3d', 0.95); });
    if (!(path && plan)) disp = null; if (path && plan) line(plan, now); else if (path && path.end) { const [a, b] = toScreen(path.pts[0]); ix.strokeStyle = 'rgba(255,255,255,.75)'; ix.lineWidth = 5; ix.setLineDash([0.1, 13]); ix.beginPath(); ix.moveTo(a, b); path.pts.forEach((v) => { const [x, y] = toScreen(v); ix.lineTo(x, y); }); ix.lineTo(path.ax, path.ay); ix.stroke(); ix.setLineDash([]); }
    else if (!drawn && !path && !rot && lvI < 6) ghost(now);
  }
  function oval(v, c, r) { ix.strokeStyle = c; ix.lineWidth = 4; ix.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2, [x, y] = toScreen(tv2.set(v.x + Math.cos(a) * r, 0.03, v.z + Math.sin(a) * r)); i ? ix.lineTo(x, y) : ix.moveTo(x, y); } ix.stroke(); }
  const tv2 = new THREE.Vector3(), tq = new THREE.Vector3();
  // линия — светящаяся лента по траектории мяча: у ног шире, вдали тоньше, по ней бегут огоньки в сторону удара
  let disp = null;
  const rgba = (c, a) => `rgba(${c},${a})`;
  function ribbon(S, k, fill) { const n = S.length; if (n < 2) return; const A = [], B = []; for (let i = 0; i < n; i++) { const a = S[Math.max(0, i - 1)], b = S[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = S[i][2] * k / 2, nx = -(b[1] - a[1]) / l * w, ny = (b[0] - a[0]) / l * w; A.push([S[i][0] + nx, S[i][1] + ny]); B.push([S[i][0] - nx, S[i][1] - ny]); }
    ix.fillStyle = fill; ix.beginPath(); A.forEach(([x, y], i) => (i ? ix.lineTo(x, y) : ix.moveTo(x, y))); const e = S[n - 1]; ix.arc(e[0], e[1], e[2] * k / 2, 0, 7); B.reverse().forEach(([x, y]) => ix.lineTo(x, y)); ix.closePath(); ix.fill(); }
  function line(F, now) {
    const shot = F.how.kind === 'shot', out = shot && (Math.abs(F.end.x) > GW - 0.05 || F.how.gy > GH - 0.05), col = out ? '255,92,104' : shot ? '255,214,74' : '198,255,61', n = 44, f = innerHeight / (2 * Math.tan(cam.fov * Math.PI / 360)), t0 = Math.min(F.T * 0.3, 0.85 / F.v0), S = [];
    for (let i = 0; i <= n; i++) { const t = t0 + (F.T - t0) * i / n; posAt(F, t, tq); const d = cam.position.distanceTo(tq), [x, y] = toScreen(tq); S.push([x, y, clamp(f / d * 0.2, 4, 12), t]); }
    if (disp && disp.length === S.length) S.forEach((p, i) => { p[0] = disp[i][0] + (p[0] - disp[i][0]) * 0.55; p[1] = disp[i][1] + (p[1] - disp[i][1]) * 0.55; }); disp = S; // без дрожи от пальца
    const ct = F.cut ? F.cut.t : 1e9, ok = S.filter((p) => p[3] <= ct), a = S[0], e = S[n], gr = (c, m) => { const g = ix.createLinearGradient(a[0], a[1], e[0], e[1]); g.addColorStop(0, rgba(c, 0)); g.addColorStop(0.16, rgba(c, 0.75 * m)); g.addColorStop(1, rgba(c, m)); return g; };
    if (Math.hypot(a[0] - e[0], a[1] - e[1]) < 2) return;
    ribbon(S, 1.7, gr('6,14,26', 0.22)); ribbon(ok, 2.6, gr(col, 0.2)); ribbon(ok, 1, gr(col, 1)); ribbon(ok, 0.32, gr('255,255,255', 0.9));
    if (F.cut) { const bad = S.filter((p) => p[3] >= ct - F.T / n); ribbon(bad, 0.6, 'rgba(255,92,104,.6)'); }
    for (let i = 1; i < ok.length; i++) { const u = (i / n * 3 - now / 650) % 1, q = u < 0 ? u + 1 : u; if (q > 0.16 || i < 5) continue; ix.fillStyle = rgba('255,255,255', (1 - q / 0.16) * 0.9); ix.beginPath(); ix.arc(ok[i][0], ok[i][1], ok[i][2] * 0.55, 0, 7); ix.fill(); }
    if (F.cut) { const [x, y] = toScreen(tq.set(F.cut.x, F.cut.y, F.cut.z)); ix.strokeStyle = '#ff5c68'; ix.lineWidth = 5; ix.beginPath(); ix.moveTo(x - 8, y - 8); ix.lineTo(x + 8, y + 8); ix.moveTo(x + 8, y - 8); ix.lineTo(x - 8, y + 8); ix.stroke(); oval(F.cut.o.position, '#ff5c68', 0.9); }
    if (F.how.through) { oval(F.end, '#c6ff3d', 1.1); const r = us[F.how.to].position, [a1, b] = toScreen(tq.set(r.x, 0.05, r.z)), [c, d] = toScreen(F.end); ix.strokeStyle = 'rgba(198,255,61,.6)'; ix.lineWidth = 3; ix.setLineDash([4, 8]); ix.beginPath(); ix.moveTo(a1, b); ix.lineTo(c, d); ix.stroke(); ix.setLineDash([]); }
    if (shot) { // прицел: четыре дуги и точка; мимо ворот — красный и словами почему
      const [x, y] = [e[0], e[1]], r = 14 + Math.sin(now / 160) * 1.2, c = rgba(col, 1); ix.lineWidth = 3.5; ix.strokeStyle = c; for (let i = 0; i < 4; i++) { const g = i * Math.PI / 2 + Math.PI / 4 + now / 1400; ix.beginPath(); ix.arc(x, y, r, g - 0.5, g + 0.5); ix.stroke(); } ix.fillStyle = '#fff'; ix.beginPath(); ix.arc(x, y, 3.5, 0, 7); ix.fill();
      if (out) { const t = F.how.gy > GH - 0.05 ? 'Выше ворот' : 'Мимо ворот'; ix.font = '800 14px "Inter Tight", sans-serif'; ix.textAlign = 'center'; ix.textBaseline = 'middle'; const w = ix.measureText(t).width + 20, tx = clamp(x, w / 2 + 8, innerWidth - w / 2 - 8), ty = y - 36; ix.fillStyle = 'rgba(150,20,34,.92)'; ix.beginPath(); ix.moveTo(tx - w / 2 + 12, ty - 13); ix.arcTo(tx + w / 2, ty - 13, tx + w / 2, ty + 13, 12); ix.arcTo(tx + w / 2, ty + 13, tx - w / 2, ty + 13, 12); ix.arcTo(tx - w / 2, ty + 13, tx - w / 2, ty - 13, 12); ix.arcTo(tx - w / 2, ty - 13, tx + w / 2, ty - 13, 12); ix.closePath(); ix.fill(); ix.fillStyle = '#fff'; ix.fillText(t, tx, ty + 1); } }
  }
  // первые уровни: призрачный палец показывает, что делать
  function ghost(now) {
    if (!settled()) return; const u = (now % 2200) / 1500; if (u > 1.15) return; const a = ball.position, shot = !L.par, e = shot ? tq.set(-2.7, 1.1, 0) : tq.copy(us[1].position), n = 26, bx = L.bonus === 'curve' ? 5 : 0; let last = null; ix.lineWidth = 6;
    const ex = e.x, ey = shot ? 1.1 : 0, ez = e.z, thr = L.bonus === 'through' ? 5 : 0; for (let i = 0; i <= n; i++) { const t = i / n; if (t > u) break; const p = toScreen(tv2.set(a.x + (ex - a.x) * t + Math.sin(Math.PI * t) * bx, ey * t, a.z + (ez - thr - a.z) * t)); if (last) { ix.strokeStyle = `rgba(255,255,255,${0.15 + 0.55 * t})`; ix.beginPath(); ix.moveTo(last[0], last[1]); ix.lineTo(p[0], p[1]); ix.stroke(); } last = p; }
    if (last) { ix.fillStyle = 'rgba(255,255,255,.35)'; ix.beginPath(); ix.arc(last[0], last[1], 20, 0, 7); ix.fill(); ix.fillStyle = '#fff'; ix.beginPath(); ix.arc(last[0], last[1], 9, 0, 7); ix.fill(); }
  }
  let last = performance.now(), qual = 2, pw = { n: 0, ms: 0, bad: 0 }, was = 0, capped = false;
  // слабый телефон: чуть ниже чёткость и тени через кадр. Тени на ходу не отключаются: из-за этого пересобирались все
  // материалы, и игра замирала. Ровные 30 кадров (экономия заряда) — не слабость: одна проба, не помогло — вернули как было.
  function setQual(q) { qual = q; ren.setPixelRatio(Math.min(DPRS[q], devicePixelRatio || 1)); ren.shadowMap.autoUpdate = q === 2; ren.shadowMap.needsUpdate = true; }
  function perf(ms) {
    if (document.hidden || path || phase !== 'aim') return; pw.n++; pw.ms += ms; if (ms > 45) pw.bad++; if (pw.n < 70) return;
    const avg = pw.ms / pw.n, bad = pw.bad / pw.n; pw = { n: 0, ms: 0, bad: 0 };
    if (was) { if (avg > was * 0.85 && was < 37) { capped = true; setQual(qual + 1); } was = 0; return; }
    if (qual > 0 && (avg > 37 || bad > 0.2 || (avg > 24 && !capped))) { was = avg; setQual(qual - 1); }
  }
  function loop(now) {
    requestAnimationFrame(loop); frameN++; const raw = now - last; last = now; const dt = Math.min(0.12, raw / 1000); if (raw < 400 && L) perf(raw);
    if (L && phase !== 'poster') {
      // палец у края экрана во время рисования — камера сама поворачивается туда
      if (path) { const e = path.x < 44 ? -1 : path.x > innerWidth - 44 ? 1 : 0; if (e) { yawOff += e * dt * 0.8; mark(); } if (path.dirty || (path.pts.length > 1 || path.goal) && path.n !== frameN - 1) trace(); }
      for (let r = dt; r > 1e-5; r -= 1 / 60) { const h = Math.min(r, 1 / 60); tick(h); looseTick(h); celeTick(h); }
    }
    if (netT > 0) { netT = Math.max(0, netT - dt * 2.2); goalG.scale.z = 1 + Math.sin(netT * 14) * 0.09 * netT; }
    [...us, ...them, gk].forEach((p) => { if (!p || !p.userData.mixer) return; const u = p.userData; u.mixer.update(dt); if (u.back > 0 && !(p === gk && gkPlan) && !(cele && cele.p === p)) { u.back -= dt; if (u.back <= 0.2) { u.back = 0; u.mode = ''; if (phase === 'over' && cele) anim(p, idleOf(p), { loop: true, fade: 0.25 }); } } });
    document.body.classList.toggle('action', phase !== 'aim' && phase !== 'talk'); document.body.classList.toggle('draw', !!path);
    $('#lob').hidden = us.length < 2 || phase !== 'aim';
    ring.scale.setScalar(1 + Math.sin(now / 250) * 0.08); if (ARENA.visible) ARENA.userData.flash.geometry.setDrawRange(((now / 130) | 0) * 7 % 80, 5);
    if (L && phase !== 'poster') { frameCam(dt, false); cam.updateMatrixWorld(); paint(now); }
    if (cele) celePose(dt);
    if (qual < 2) ren.shadowMap.needsUpdate = !(frameN & 1); // слабый телефон: тени через кадр
    if (!window.__norender) ren.render(scene, cam); // __norender — быстрые проверки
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
  }
  window.__hero = { STORY, scr: ([x, y, z]) => toScreen(new THREE.Vector3(x, y, z)),
    // прогон без кадров: ходы { pts, m (номер партнёра) или shot: [x, y], lob } подряд; ответ — чем кончилось и какие цели выполнены
    sim: (lv, plays) => { SIM = true; start(lv); const rest = () => { for (let k = 0; k < 240 && !settled(); k++) tick(1 / 60); holdBall(1); }; let k0 = 0;
      for (const pl of plays) { if (phase !== 'aim') break; const b = ball.position, pts = [V(b.x, 0, b.z), ...pl.pts.map(([x, z]) => V(x, 0, z))]; let F; if (pl.shot) F = build([...pts, V(pl.shot[0], 0, 0)], { kind: 'shot', gy: pl.shot[1] }); else { const e = pts.pop(); F = aimAt(pts, e, pl.m === undefined ? -1 : pl.m, !!pl.lob); } if (!F) { lastEnd = 'none'; break; } if (pl.peek) { SIM = false; return { cut: F.cut && F.cut.t, T: F.T }; } go2(F); for (let k = 0; k < 900 && (phase === 'kick' || phase === 'fly'); k++) tick(1 / 60); if (phase === 'aim') rest(); }
      SIM = false; return { end: phase === 'aim' && lastEnd !== 'none' ? 'aim' : lastEnd, passes, holder, ball: [ball.position.x, ball.position.z], us: us.map((p) => [p.position.x, p.position.z]), them: them.map((p) => [p.position.x, p.position.z]), gk: gkPlan && { n: gkPlan.name, saved: gkPlan.saved, hold: gkPlan.hold }, bonus: !!flags[L.bonus], par: passes <= L.par }; },
    flags: () => flags, poster, cele: (k) => { celeN = k; celebrate(); }, qual: (q) => (q === undefined ? qual : setQual(q)), touch: () => ({ path: !!path, plan: !!plan, rot: !!rot, fingers: fingers.size }), dbg: () => [...us, ...them].map((p) => { const v = new THREE.Vector3(); let n = 0, vis = 0, bb = new THREE.Box3(); p.traverse((o) => { if (o.isMesh) { n++; if (o.visible) vis++; } }); p.getWorldPosition(v); const hips = p.getObjectByName('Hips'); const h = new THREE.Vector3(); if (hips) hips.getWorldPosition(h); return [p.userData.team, v.toArray().map((x) => +x.toFixed(1)), h.toArray().map((x) => +x.toFixed(1)), n, vis]; }), start, LEVELS, state: () => ({ phase, holder, passes, ball: ball.position.toArray().map((v) => +v.toFixed(2)) }), rewind, autoPass, cam: () => ({ yawOff, pitOff, zoom, base }), settled, plan: () => plan && { kind: plan.how.kind, to: plan.how.to, gy: plan.how.gy, x: plan.end.x, cut: !!plan.cut, thr: !!plan.how.through }, gk: () => gkPlan && { n: gkPlan.name, saved: gkPlan.saved, hold: gkPlan.hold, tc: gkPlan.tc }, hands: () => { const h = gk.userData.hands; return h.map((o) => o.getWorldPosition(new THREE.Vector3()).toArray()); }, hit: () => C.hit };
  // модель игроков грузится — пока карта уровней
  // всё, что видеокарте нужно собрать, собирается под заставкой: первый поворот камеры и первый удар не дёргаются
  const warm = () => { const off = []; scene.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; off.push(o); } }); try { ren.compile(scene, cam); ren.render(scene, cam); } catch (e) { /* соберётся по ходу */ } off.forEach((o) => { o.frustumCulled = true; }); last = performance.now(); };
  gl.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setTimeout(() => location.reload(), 300); }); // телефон отобрал видеопамять — уровень откроется заново, а не застынет
  loadCh38().catch((e) => { console.warn('player.glb', e); C = null; }).then(() => { const done = () => { warm(); $('#boot').classList.add('off'); }; if (EMBED || Q.has('lv')) start(Math.max(0, Math.min(LEVELS.length - 1, +Q.get('lv') || 0))); else showMap(); done(); requestAnimationFrame(loop); });
})();
