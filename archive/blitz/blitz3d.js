// «Блиц» в 3D: мультяшные футболисты (общая модель assets3d/player.glb, большая голова, тёмный контур), поле, ворота, мяч.
// Правила и ходы — js/blitz.js; здесь только картинка. Нет графики — blitz.js остаётся плоским.
//   B3.mount(host) → Promise<сцена|null>; сцена: sync(люди, box), ball(x, y, высота), lanes(tgt, свой, выбор), act(id, запись), kick(...), keeper(...), cheer(s), stop()
// Координаты — проценты экрана поля (как у плоской версии): x — поперёк, y — вдоль.
'use strict';
const B3 = (() => {
  const KIT = [{ c1: '#1f63f2', c2: '#ffffff', shorts: '#ffffff', socks: '#1f63f2' }, { c1: '#e8273f', c2: '#ffffff', shorts: '#2a1020', socks: '#e8273f' }], GK = [{ c1: '#ffc928', c2: '#ffc928', shorts: '#1c1c24', socks: '#ffc928' }, { c1: '#19b982', c2: '#19b982', shorts: '#10261f', socks: '#19b982' }];
  const ok = () => typeof Arena3D !== 'undefined' && typeof PlayerKit !== 'undefined' && Arena3D.supported();
  let ld = null, clips = null;
  const load = () => ld || (ld = Arena3D.three().then(() => PlayerKit.load()).then((g) => {
    // записи: без масштаба костей (голову увеличиваем сами), бег и удары — на месте, двигаем игрока сами
    if (!clips) clips = g.animations.map((c) => { const t = []; c.tracks.forEach((k) => { if (/\.scale$/.test(k.name)) return; if (/\.position$/.test(k.name)) { if (!/Hips/.test(k.name)) return; k = k.clone(); for (let i = 0; i < k.values.length; i += 3) { k.values[i] = k.values[0]; k.values[i + 2] = k.values[2]; } } t.push(k); }); return new THREE.AnimationClip(c.name, c.duration, t); });
    return g; }).catch((e) => { ld = null; throw e; }));
  const warm = () => { if (ok()) load().catch(() => {}); };
  const col = (c) => new THREE.Color(c).convertSRGBToLinear();

  async function mount(host) {
    if (!ok()) return null; let g; try { g = await Promise.race([load(), new Promise((_, n) => setTimeout(() => n(new Error('долго')), 15000))]); } catch (e) { return null; } if (!host.isConnected) return null;
    let R; try { R = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' }); } catch (e) { return null; }
    R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.outputEncoding = THREE.sRGBEncoding; R.domElement.className = 'bz-3d'; const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(15, 0.7, 1, 190); S.background = col('#17305c');
    S.add(new THREE.HemisphereLight(0xffffff, 0xa9c9a8, 0.88)); const sun = new THREE.DirectionalLight(0xfff3d6, 0.72); sun.position.set(-4, 9, 7); S.add(sun);
    const own = [], keep = (o) => (own.push(o), o), P = new Map(), T = { fx: [] }; let dead = false, raf = 0, last = 0, W = 0, H = 0, turf = null, box = null, zN = 6, zF = -6, cheer = -1;
    const v = new THREE.Vector3(), ray = new THREE.Raycaster(), pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), HW = 3.7, LW = HW * 2 / 3, X = (x) => (x - 50) / 50 * HW, hit = (nx, ny) => { ray.setFromCamera({ x: nx, y: ny }, cam); return ray.ray.intersectPlane(pl, new THREE.Vector3()); }, Z = (y) => hit(0, 1 - y / 50).z;

    // ---------- поле ----------
    const mesh = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(keep(geo), m); o.position.set(x, y, z); return o; }, flat = (c, o = {}) => keep(new THREE.MeshBasicMaterial(Object.assign({ color: col(c) }, o))), lam = (c) => keep(new THREE.MeshLambertMaterial({ color: col(c) }));
    const LM = [0, 1, 2].map(() => flat('#ffffff', { transparent: true, opacity: 0, depthWrite: false })); let lanes = [], goals = [];
    function field() {
      if (turf) { S.remove(turf); turf = null; } turf = new THREE.Group(); S.add(turf); zF = Z(25); zN = Z(93); const L = zN - zF, c = document.createElement('canvas'); c.width = 512; c.height = 1024; const q = c.getContext('2d'), px = (x) => (x + HW + 0.1) / (HW * 2 + 0.2) * 512, pz = (z) => (z - zF) / L * 1024;
      for (let i = 0; i < 12; i++) { q.fillStyle = i % 2 ? '#46b35a' : '#3ca552'; q.fillRect(0, i * 1024 / 12, 512, 1024 / 12 + 1); } q.globalAlpha = 0.16; for (let i = 0; i < 2600; i++) { q.fillStyle = i % 2 ? '#1f7a3a' : '#8be08c'; const a = (i * 0.618034) % 1, b = (i * 0.754877) % 1; q.fillRect(a * 512, b * 1024, 2, 7); } q.globalAlpha = 0.9; q.strokeStyle = '#eafff0'; q.lineWidth = 5; q.strokeRect(5, 5, 502, 1014); q.beginPath(); q.moveTo(5, 512); q.lineTo(507, 512); q.stroke(); q.beginPath(); q.ellipse(256, 512, 92, 92 * 1024 / L * (HW * 2 + 0.2) / 512, 0, 0, 7); q.stroke();
      for (const t of [0, 1]) { const h = 1.9 / L * 1024, h2 = 0.8 / L * 1024; q.strokeRect(px(-1.75), t ? 1019 - h : 5, px(1.75) - px(-1.75), h); q.strokeRect(px(-1), t ? 1019 - h2 : 5, px(1) - px(-1), h2); }
      q.globalAlpha = 0.4; q.setLineDash([12, 20]); q.lineWidth = 3; for (const x of [-LW / 2, LW / 2]) { q.beginPath(); q.moveTo(px(x), 5); q.lineTo(px(x), 1019); q.stroke(); }
      const tx = keep(new THREE.CanvasTexture(c)); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 4; const gr = mesh(new THREE.PlaneGeometry(HW * 2 + 0.2, L), keep(new THREE.MeshLambertMaterial({ map: tx })), 0, 0, (zN + zF) / 2); gr.rotation.x = -Math.PI / 2; const out = mesh(new THREE.PlaneGeometry(40, 60), lam('#2c7f45'), 0, -0.02); out.rotation.x = -Math.PI / 2; turf.add(out, gr);
      lanes = LM.map((m, i) => { const o = mesh(new THREE.PlaneGeometry(LW - 0.03, L - 0.1), m, (i - 1) * LW, 0.01, (zN + zF) / 2); o.rotation.x = -Math.PI / 2; turf.add(o); return o; });
      // ворота с сеткой
      const nc = document.createElement('canvas'); nc.width = nc.height = 64; const n = nc.getContext('2d'); n.strokeStyle = 'rgba(255,255,255,.75)'; n.lineWidth = 5; n.strokeRect(0, 0, 64, 64); const nt = keep(new THREE.CanvasTexture(nc)); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; const nm = (a, b) => { const t = keep(nt.clone()); t.needsUpdate = true; t.repeat.set(a, b); return keep(new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false })); };
      const post = lam('#ffffff'); goals = [zN, zF].map((z, k) => { const G = new THREE.Group(), d = k ? -1 : 1, h = 1.5, w = 1.25, bar = mesh(new THREE.CylinderGeometry(0.06, 0.06, w * 2 + 0.12, 8), post, 0, h, 0); bar.rotation.z = Math.PI / 2; G.add(bar); for (const s of [-1, 1]) { G.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, h, 8), post, s * w, h / 2, 0)); const sd = mesh(new THREE.PlaneGeometry(0.8, h), nm(4, 7), s * w, h / 2, d * 0.4); sd.rotation.y = Math.PI / 2; G.add(sd); } const bk = mesh(new THREE.PlaneGeometry(w * 2, h), nm(11, 7), 0, h / 2, d * 0.8), tp = mesh(new THREE.PlaneGeometry(w * 2, 0.8), nm(11, 4), 0, h, d * 0.4); tp.rotation.x = -Math.PI / 2; G.add(bk, tp); G.position.z = z; turf.add(G); return G; });
      // щиты и трибуна за дальними воротами: зрители — точки одной картинкой
      const cc = document.createElement('canvas'); cc.width = 512; cc.height = 128; const u = cc.getContext('2d'); u.fillStyle = '#14264d'; u.fillRect(0, 0, 512, 128); const CL = ['#1f63f2', '#e8273f', '#ffd23c', '#ffffff', '#c6ff3d', '#ff8a2e']; for (let r = 0; r < 7; r++) for (let i = 0; i < 42; i++) { const a = (i * 13 + r * 29) % 41; if (a < 5) continue; const x = i * 12.3 + (r % 2) * 6, y = 12 + r * 17; u.fillStyle = CL[a % 6]; u.fillRect(x, y + 4, 9, 11); u.fillStyle = ['#f0c39f', '#b07850', '#5e3a24'][a % 3]; u.beginPath(); u.arc(x + 4.5, y, 4.4, 0, 7); u.fill(); }
      const ct = keep(new THREE.CanvasTexture(cc)); ct.encoding = THREE.sRGBEncoding; const st = mesh(new THREE.PlaneGeometry(17, 4.8), keep(new THREE.MeshBasicMaterial({ map: ct })), 0, 2, zF - 3.4); st.rotation.x = -0.5; turf.add(st); const ad = mesh(new THREE.BoxGeometry(17, 0.42, 0.1), lam('#1f63f2'), 0, 0.2, zF - 1.25); turf.add(ad);
      for (const s of [-1, 1]) { const a = mesh(new THREE.BoxGeometry(0.1, 0.34, 40), lam('#1b3f8f'), s * (HW + 1.1), 0.16, 0); turf.add(a); }
      masts();
    }

    // ---------- прожекторы ----------
    // вышка стороны s (0 — моя) на краю q (0 — слева): падает, когда прочность кончилась, и край у ворот темнеет
    const TW = [[{}, {}], [{}, {}]], steel = lam('#dfe7f7'), dark = lam('#33405f'), lit = flat('#fff6c4'), off = flat('#2a3148');
    const masts = () => TW.forEach((A, s) => A.forEach((w, q) => {
      const G = new THREE.Group(), sx = q ? 1 : -1, z = s ? zF + 2.1 : zN - 2.5, h = 2.9; G.position.set(sx * (HW + 0.12), 0, z); const B = new THREE.Group(); G.add(B); w.B = B; w.x = G.position.x; w.z = z; w.q = sx;
      for (const a of [-1, 1]) for (const b of [-1, 1]) { const l = mesh(new THREE.CylinderGeometry(0.035, 0.05, h, 5), steel, a * 0.13, h / 2, b * 0.13); l.rotation.set(-b * 0.035, 0, a * 0.035); B.add(l); } for (let i = 0; i < 6; i++) { const r = mesh(new THREE.BoxGeometry(0.34, 0.035, 0.035), steel, 0, 0.25 + i * 0.42, 0.14); r.rotation.z = i % 2 ? 0.7 : -0.7; B.add(r); }
      const P9 = new THREE.Group(); P9.position.y = h + 0.3; P9.rotation.y = -sx * 0.55; B.add(P9); P9.add(mesh(new THREE.BoxGeometry(1.15, 0.8, 0.14), dark)); w.L = []; for (let i = 0; i < 6; i++) { const m = mesh(new THREE.CircleGeometry(0.155, 16), lit, (i % 3 - 1) * 0.35, i < 3 ? 0.19 : -0.19, 0.08); P9.add(m); w.L.push(m); }
      const base = mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.24, 12), lam(s ? '#e8273f' : '#1f63f2'), 0, 0.12, 0); G.add(base);
      const zz = s ? zF + 1.4 : zN - 1.4, gl = mesh(new THREE.PlaneGeometry(LW, 2.8), flat('#ffffff', { transparent: true, opacity: 0, depthWrite: false }), sx * LW, 0.012, zz); gl.rotation.x = -Math.PI / 2; turf.add(G, gl); w.g = gl; const d = w.dead; w.dead = undefined; light(w, d || false, true);
    }));
    function light(w, d, now) { if (w.dead === d || !w.B) return; w.dead = d; w.t = now ? 1 : 0; w.L.forEach((m) => { m.material = d ? off : lit; }); w.g.material.color.copy(col(d ? '#04101f' : '#fff7bf')); w.g.material.opacity = d ? 0.5 : 0.16; w.B.rotation.z = d ? w.q * 0.01 : 0; if (d && now) w.B.visible = false; if (d && !now) { puff(w.x, w.z, '#ffd23c'); puff(w.x - w.q, w.z); } }
    const towers = (A) => A.forEach((p, s) => p.forEach((hp, q) => light(TW[s][q], hp <= 0, !TW[s][q].seen && (TW[s][q].seen = 1) && hp <= 0))), smash = (s, q) => { const w = TW[s][q]; if (!w.B) return; w.sh = 0.4; };
    const atTower = (s, q) => { const w = TW[s][q]; if (!w.B) return; BL.a = [BL.x, BL.z]; BL.b = [w.x - w.q * 0.25, w.z + 0.1]; BL.t = 0; BL.d = 0.3; BL.h = 0.9; };

    // ---------- игроки ----------
    const disc = keep(new THREE.CircleGeometry(0.5, 28)), ringG = keep(new THREE.RingGeometry(0.44, 0.56, 32)), ink = keep(new THREE.MeshBasicMaterial({ color: col('#160b22'), side: THREE.BackSide, skinning: true }));
    ink.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * 0.016;'); };
    function man(m, gk) {
      const key = m.key || m.name || 'x', look = PlayerKit.random(PlayerKit.hash(key), Object.assign({ pattern: 'sleeves', boots: '#16121f', number: gk ? 1 : 2 + PlayerKit.hash(key) % 22 }, (gk ? GK : KIT)[m.s]), m.pos || ''), p = PlayerKit.make(Object.assign({}, g, { animations: clips, scene: g.scene }), look, 'idle');
      const d = p.userData; if (d.lod) d.lod.pin = true; if (m.card) PlayerKit.photoFace(p, m.card, { plate: false }).then(async () => { const L = await PlayerKit.photoLook(m.card.faceUrl); if (L && L.top) { const c = new THREE.Color(L.top[0] / 255, L.top[1] / 255, L.top[2] / 255).convertSRGBToLinear(); p.traverse((o) => { if (o.isMesh && /^hair/i.test(o.material.name || '')) o.material.color.copy(c); }); } }).catch(() => {});
      const hull = d.lod && d.lod.lod; p.traverse((o) => { if (o.isMesh) o.frustumCulled = false; }); if (hull) { hull.visible = true; hull.material = ink; }
      d.b = {}; p.traverse((o) => { if (o.isBone) d.b[o.name.replace(/^mixamorig:?/, '')] = o; }); const B = d.b; if (B.Head) B.Head.scale.setScalar(1.72); for (const n of ['LeftHand', 'RightHand']) if (B[n]) B[n].scale.setScalar(1.45); for (const n of ['LeftFoot', 'RightFoot']) if (B[n]) B[n].scale.setScalar(1.35);
      const G = new THREE.Group(), k = gk ? 1.12 : 1.22; p.scale.multiplyScalar(k); p.scale.x *= 1.14; p.scale.z *= 1.14; G.add(p); const sh = new THREE.Mesh(disc, flat('#0a2412', { transparent: true, opacity: 0.34, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.014; G.add(sh); const rg = new THREE.Mesh(ringG, flat(m.s ? '#ff4b60' : '#4d8bff', { transparent: true, opacity: gk ? 0 : 0.95, depthWrite: false })); rg.rotation.x = -Math.PI / 2; rg.position.y = 0.02; G.add(rg);
      S.add(G); return { G, p, rg, s: m.s, x: 0, z: 0, tx: 0, tz: 0, fall: 0, busy: 0, mv: false, gk, yaw: m.s ? 0 : Math.PI };
    }
    const play = (o, n, q) => PlayerKit.play(o.p, n, q), free = (o) => { S.remove(o.G); PlayerKit.dispose(o.p); };
    const puff = (x, z, c = '#ffffff') => { const m = new THREE.Mesh(ringG, flat(c, { transparent: true, opacity: 0.9, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.03, z); S.add(m); T.fx.push({ m, t: 0 }); };
    let KP = [];
    // люди: [{ id, s, x, y, gh, key, name, pos, card }]; новые падают на поле, ушедшие убегают за бровку
    function sync(list, b) {
      box = b; const seen = new Set(); list.forEach((m) => { seen.add(m.id); let o = P.get(m.id); const tx = X(m.x), tz = Z(m.y); if (o && o.out) { free(o); P.delete(m.id); o = null; } if (!o) { o = man(m); P.set(m.id, o); o.x = tx; o.z = tz; o.fall = 2.6; o.vy = 0; } o.tx = tx; o.tz = tz; o.gh = !!m.gh; o.rg.material.color.copy(col(m.gh ? '#ffffff' : m.s ? '#ff4b60' : '#4d8bff')); });
      P.forEach((o, id) => { if (!seen.has(id) && !o.out) { if (o.gh) { free(o); P.delete(id); return; } o.out = 1; o.busy = 0; o.tx = o.x < 0 ? -4.6 : 4.6; o.tz = o.z + (o.s ? -1 : 1) * 0.6; } });
      labels();
    }
    let LB = [], HB = []; const labels = () => { HB = [...host.querySelectorAll('.bz-hp')].map((t) => [t, +t.dataset.s, +t.dataset.q]); LB = []; if (box) box.querySelectorAll('.bz-tk').forEach((t) => { const o = P.get(t.dataset.id); if (o) LB.push([t, o]); }); };
    const act = (id, n, wait = 0.7, q = {}) => { const o = P.get(id) || KP[id]; if (!o) return; o.busy = wait; o.mv = false; play(o, n, Object.assign({ fade: 0.1 }, q)); };

    // ---------- мяч ----------
    const ballM = Arena3D.ball ? Arena3D.ball('classic', 0.2) : new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 14), new THREE.MeshLambertMaterial({ color: 0xffffff })); S.add(ballM); const bs = new THREE.Mesh(keep(new THREE.CircleGeometry(0.2, 20)), flat('#06200f', { transparent: true, opacity: 0.4, depthWrite: false })); bs.rotation.x = -Math.PI / 2; bs.position.y = 0.022; S.add(bs);
    const BL = { x: 0, z: 0, a: [0, 0], b: [0, 0], t: 1, d: 0.45, h: 0, set: false };
    function ball(x, y, h = 0, d = 0.45) { const tx = X(x), tz = typeof y === 'string' ? (y === 'far' ? zF - 0.45 : zN + 0.45) : Z(y); if (BL.set && Math.abs(BL.b[0] - tx) < 0.01 && Math.abs(BL.b[1] - tz) < 0.01) return; BL.a = [BL.x, BL.z]; BL.b = [tx, tz]; BL.t = 0; BL.d = BL.set ? d : 0.01; BL.h = h; BL.set = true; }
    const LC = { tgt: 1, own: true, aim: false }, setL = (tgt, mine, aim) => { LC.tgt = tgt; LC.own = mine; LC.aim = aim; LM.forEach((m, i) => { m.color.copy(col(aim ? '#ffffff' : mine ? '#d4ff4a' : '#ff5468')); m.opacity = aim ? (i === tgt ? 0.3 : 0.2) : i === tgt ? 0.26 : 0; }); };
    // вратарь k (0 — мой) прыгает в сторону dir; g — гол
    const keeper = (k, dir, miss) => { const o = KP[k]; if (!o) return; o.busy = 1.1; o.dv = miss ? -dir : dir; play(o, 'gk_dive', { fade: 0.08, speed: 1.35 }); o.p.scale.x = Math.abs(o.p.scale.x); };

    function size() {
      const w = host.clientWidth, h = host.clientHeight; if (!w || !h || (w === W && h === H)) return; W = w; H = h; R.setSize(w, h, false); cam.aspect = w / h; const e = 0.9; let D = 12; for (; D < 120; D += 0.5) { cam.position.set(0, Math.sin(e) * D, Math.cos(e) * D); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); if (v.set(4.35, 0, 0).project(cam).x < 0.97) break; }
      cam.far = D + 40; cam.updateProjectionMatrix(); field(); KP.forEach((o, k) => { o.z = o.tz = k ? zF + 0.25 : zN - 0.25; }); if (api.again) api.again();
    }
    const near = (a, b, k) => a + (b - a) * Math.min(1, k);
    function frame(now) {
      if (dead) return; raf = requestAnimationFrame(frame); if (document.hidden || now - last < 22) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; size(); if (!W) return;
      const step = (o, id) => {
        if (o.fall > 0) { o.vy += dt * 26; o.fall = Math.max(0, o.fall - o.vy * dt); if (!o.fall) { puff(o.x, o.z); o.sq = 0.22; } } if (o.sq > 0) o.sq = Math.max(0, o.sq - dt);
        const dx = o.tx - o.x, dz = o.tz - o.z, d = Math.hypot(dx, dz), run = d > 0.06 && !o.fall; let want;
        if (o.busy > 0) { o.busy -= dt; want = Math.atan2(BL.x - o.x, BL.z - o.z); if (o.dv) o.x = near(o.x, o.dv * 0.9, dt * 5); if (o.busy <= 0) { o.dv = 0; o.mv = false; play(o, o.gk ? 'gk_idle' : 'idle', { fade: 0.2, at: Math.random() * 0.8 }); } }
        else if (run) { if (!o.mv) { o.mv = true; play(o, 'jog', { fade: 0.12, speed: 1.5, at: Math.random() * 0.5 }); } const q = Math.min(d, dt * (o.out ? 5 : Math.max(2.6, d * 3))); o.x += dx / d * q; o.z += dz / d * q; want = Math.atan2(dx, dz); }
        else { if (o.mv) { o.mv = false; play(o, o.gk ? 'gk_idle' : 'idle', { fade: 0.18 }); } want = Math.atan2(BL.x - o.x, BL.z - o.z); if (o.out) { free(o); P.delete(id); return; } }
        let a = want - o.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); o.yaw += a * Math.min(1, dt * 10); o.G.position.set(o.x, 0, o.z); o.p.position.y = o.fall; o.p.rotation.y = o.yaw; const s = o.sq ? 1 - Math.sin(o.sq / 0.22 * Math.PI) * 0.22 : 1; o.G.scale.set(1 + (1 - s) * 0.7, s, 1 + (1 - s) * 0.7); o.p.userData.mixer.update(dt);
      };
      P.forEach(step); KP.forEach((o, k) => step(o, k));
      // две фигуры не стоят друг в друге, пока бегут
      if (BL.t < 1) { BL.t = Math.min(1, BL.t + dt / BL.d); const k = BL.t, e = 1 - (1 - k) ** 2; const ox = BL.x, oz = BL.z; BL.x = BL.a[0] + (BL.b[0] - BL.a[0]) * e; BL.z = BL.a[1] + (BL.b[1] - BL.a[1]) * e; ballM.position.set(BL.x, 0.2 + BL.h * 4 * k * (1 - k), BL.z); ballM.rotation.x += (BL.z - oz) * 5; ballM.rotation.z -= (BL.x - ox) * 5; bs.position.x = BL.x; bs.position.z = BL.z; }
      T.fx = T.fx.filter((f) => { f.t += dt; f.m.scale.setScalar(1 + f.t * 3.4); f.m.material.opacity = Math.max(0, 0.9 - f.t * 2.4); if (f.t < 0.4) return true; S.remove(f.m); return false; });
      TW.forEach((A) => A.forEach((w) => { if (!w.B) return; if (w.dead && w.t < 1) { w.t = Math.min(1, w.t + dt / 0.75); const k = w.t * w.t, b = w.t > 0.86 ? Math.sin((w.t - 0.86) / 0.14 * Math.PI) * 0.06 : 0; w.B.rotation.z = w.q * (1.42 * k - b); if (w.t === 1) { puff(w.x - w.q * 2.6, w.z); w.gone = 1.5; } } else if (w.gone > 0) { w.gone -= dt; if (w.gone < 0.5) w.B.scale.setScalar(Math.max(0.01, w.gone * 2)); if (w.gone <= 0) w.B.visible = false; } else if (w.sh > 0) { w.sh -= dt; w.B.rotation.z = Math.sin(w.sh * 60) * 0.09 * Math.max(0, w.sh) * 2.5; } }));
      if (LC.aim) LM.forEach((m) => { m.opacity = 0.17 + 0.08 * Math.sin(now / 170); });
      R.render(S, cam);
      LB.forEach(([t, o]) => { v.set(o.x, 0, o.z + 0.42).project(cam); t.style.transform = `translate(${((v.x + 1) / 2 * W).toFixed(1)}px,${((1 - v.y) / 2 * H).toFixed(1)}px) translate(-50%,0)`; });
      HB.forEach(([t, s, q]) => { const w = TW[s][q]; if (!w.B) return; v.set(w.x, w.dead ? 0.5 : 1.75, w.z).project(cam); const hx = Math.max(30, Math.min(W - 30, (v.x + 1) / 2 * W)); t.style.transform = `translate(${hx.toFixed(1)}px,${((1 - v.y) / 2 * H).toFixed(1)}px) translate(-50%,0)`; });
    }
    const api = { get info() { return R.info.render; }, towers, smash, atTower, sync, labels, ball, lanes: setL, act, keeper, get K() { return KP; }, get P() { return P; }, cheer: (s) => { P.forEach((o, id) => { if (o.s === s && !o.out) act(id, 'header', 1.1); }); }, stop() { if (dead) return; dead = true; cancelAnimationFrame(raf); P.forEach(free); KP.forEach(free); own.forEach((x) => x.dispose()); R.dispose(); R.forceContextLoss(); R.domElement.remove(); } };
    R.domElement.addEventListener('webglcontextlost', () => { if (!dead) { api.stop(); if (api.lost) api.lost(); } });
    host.prepend(R.domElement); size(); KP = [0, 1].map((k) => { const o = man({ s: k, key: 'gk' + k, pos: 'ВРТ' }, true); o.z = o.tz = k ? zF + 0.25 : zN - 0.25; play(o, 'gk_idle', { fade: 0 }); return o; }); setL(1, true, false); raf = requestAnimationFrame(frame); return api;
  }
  return { ok, warm, mount };
})();
