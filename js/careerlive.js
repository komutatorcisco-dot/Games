// Живые 3D-игроки поверх нарисованных сцен карьеры: раздевалка, выход команд, проводы.
// Игрок и причёски — из набора ChatGPT (Squad), сжаты prototypes/scenes/squad.py: assets3d/squad-hi.glb (вблизи) и squad-lo.glb (толпа).
// Фон — картинка, камера совпадает с той, что была в Blender.
//   CLive.mount(host, { k: 'lock' | 'walk' | 'bye', ... }) → Promise<true | false>;  CLive.stop()
//   игрок: { n — фамилия, num, kit: { c1, c2, ink, shorts, socks }, seed, ph — портрет (берём только цвет кожи и волос), gk }
'use strict';

const CLive = (() => {
  // камера кадра: [откуда], [куда], вертикальный угол, ширина/высота кадра
  const CAM = { lock: [[0, 1.62, 0], [0, 1.64, -3.82], 46.4, 900 / 1260], walk: [[0, 1.5, 3], [0, 1.36, -3], 78.58, 900 / 1260], bye: [[0, 1.5, 3.5], [0, 1.36, -3], 51.1, 1200 / 860] };
  let R = null, cur = null, seq = 0, offT = 0;
  const ok = () => typeof PlayerKit !== 'undefined' && typeof Arena3D !== 'undefined' && Arena3D.supported(), RM = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const add = (src) => new Promise((y, n) => { const s = document.createElement('script'); s.src = src; s.onload = y; s.onerror = n; document.head.appendChild(s); });
  let ld = null; const load = () => ld || (ld = Arena3D.three().then(() => THREE.GLTFLoader || add('vendor/three-ext/GLTFLoader.js')).then(() => THREE.DRACOLoader || add('vendor/three-ext/DRACOLoader.js')).then(() => THREE.SkeletonUtils || add('vendor/three-ext/SkeletonUtils.js')).then(() => {
    const d = new THREE.DRACOLoader(), l = new THREE.GLTFLoader(); d.setDecoderPath('vendor/draco/'); l.setDRACOLoader(d); const one = (n) => new Promise((y, bad) => l.load(`assets3d/squad-${n}.glb?v=1`, y, undefined, bad)); return Promise.all([one('hi'), one('lo')]).then(([hi, lo]) => ({ hi, lo }));
  }).catch((e) => { ld = null; throw e; }));
  const ez = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); }, wait = (ms) => new Promise((f) => setTimeout(f, ms));
  function rend() {
    clearTimeout(offT); if (R && R.getContext().isContextLost()) { stop(); R = null; } if (R) return R; R = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); R.debug.checkShaderErrors = false;
    R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 0.86; R.domElement.className = 'l27';
    const own = R; R.domElement.addEventListener('webglcontextlost', () => { if (R === own) { stop(); R = null; } }); return R;
  }
  function stop() {
    const m = cur; seq++; if (!m) return; cur = null; cancelAnimationFrame(m.raf); if (m.end) m.end(false); m.men.forEach(drop); m.own.forEach((o) => { o.geometry.dispose(); if (o.material.map) o.material.map.dispose(); o.material.dispose(); });
    if (R && R.domElement.parentNode) R.domElement.remove(); clearTimeout(offT); offT = setTimeout(() => { if (cur || !R) return; const x = R; R = null; x.dispose(); x.forceContextLoss(); }, 15000); // вторую графику без дела не держим: у телефона мало памяти
  }
  // оттенок кожи по портрету: шесть готовых тонов модели, от светлого к тёмному
  const tone = (h) => { const n = parseInt(h.slice(1), 16), l = (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11; return l > 163 ? 0 : l > 146 ? 1 : l > 128 ? 2 : l > 106 ? 3 : l > 80 ? 4 : 5; };
  // цвет волос по портрету: средний тон макушки (светловолосый остаётся светлым)
  const hairs = new Map(), hairOf = (src) => { if (hairs.has(src)) return hairs.get(src); const q = new Promise((ok) => { const im = new Image(); im.onerror = () => ok(null); im.onload = () => { try {
    const N = 64, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, N, N); const D = x.getImageData(0, 0, N, N).data, at = (u, v) => D.subarray((v * N + u) * 4, (v * N + u) * 4 + 4); let y = 0; while (y < 30 && at(32, y)[3] < 200) y++;
    const L = []; for (let v = y + 1; v < y + 7; v++) for (let u = 25; u < 40; u++) { const a = at(u, v); if (a[3] > 220) L.push([a[0], a[1], a[2]]); } const F = []; for (let v = y + 22; v < Math.min(62, y + 32); v++) for (const u of [23, 24, 25, 38, 39, 40]) { const a = at(u, v); if (a[3] > 220) F.push([a[0], a[1], a[2]]); } const hx = (m, k) => '#' + m.map((n) => Math.min(235, Math.round(n * k)).toString(16).padStart(2, '0')).join(''), sum = (a) => a[0] + a[1] + a[2], skin = F.length ? hx(F.sort((a, b) => sum(a) - sum(b))[F.length >> 1], 1) : ''; if (!L.length) return ok(null); L.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]); const m = L[Math.floor(L.length * 0.5)], k = 1.05; ok({ hair: hx(m, k), skin }); } catch (e) { ok(null); } }; im.src = src; }); hairs.set(src, q); return q; };
  const SKIN = ['#ffefe3', '#fbe0ca', '#ecc09e', '#c98f68', '#ad7350', '#8a573d'], sr = (h, k = 1) => new THREE.Color(h).convertSRGBToLinear().multiplyScalar(k), pic = (u) => new Promise((y) => { if (!u) return y(null); const i = new Image(); i.onload = () => y(i); i.onerror = () => y(null); i.src = u; });
  // причёска поверх головы (генератор ChatGPT): 1 — ёжик, 2 — кудри, 3 — длинные, 4 — пучок, 5 — без волос; 0 — волосы самой модели
  const cuts = new Map();
  function barber(o, cut) {
    if (!cut) return; if (cut === 5) { o.visible = false; return; } o.material.vertexColors = true; const key = cut + '|' + o.skeleton.bones.length + o.skeleton.bones.findIndex((q) => /Head$/.test(q.name)); if (cuts.has(key)) { o.geometry = cuts.get(key); return; } const pos = [], ids = [], rgb = []; let seed = 167; const r = () => ((seed = seed * 16807 % 2147483647) / 2147483647), pt = (x, y, z, c) => { pos.push(x, y, z); rgb.push(c, c, c); }, join = (i, n) => ids.push(i, i + n, i + 1, i + 1, i + n, i + n + 1);
    const scalp = (a, u) => { const q = Math.cos(a), e = u * (1.77 - 0.65 * q - 0.21 * Math.max(0, q) ** 3 + 0.029 * Math.cos(6 * a)); return [0.092 * Math.sin(a) * Math.sin(e), 1.659 + 0.12 * Math.cos(e), 0.021 + 0.104 * q * Math.sin(e)]; };
    for (let j = 0; j <= 32; j++) for (let i = 0; i <= 80; i++) { const c = (0.48 + r() * 0.63) * (1 - 0.55 * (j / 32) ** 6); if (i < 80 && j < 32) join(pos.length / 3, 81); pt(...scalp(i * Math.PI / 40, j / 32), c); }
    const lock = (x, y, z, w, h, d, k, lean = 0) => { const n = 7; for (let j = 0; j <= 6; j++) for (let i = 0; i <= n; i++) { const a = -i * 2 * Math.PI / n, e = j * Math.PI / 6, s = Math.sin(e), q = Math.cos(e); if (i < n && j < 6) join(pos.length / 3, n + 1); pt(x + w * s * Math.cos(a) + lean * q, y + h * q, z + d * s * Math.sin(a), k * (0.84 + 0.16 * q + 0.14 * Math.sin(3 * a))); } };
    if (cut === 2 || cut === 3) for (let i = 0; i < (cut === 2 ? 520 : 310); i++) { const a = i * 2.39996, u = Math.sqrt(r()) * (cut === 2 ? 0.99 : 0.74), [x, y, z] = scalp(a, u), w = (0.006 + 0.012 * r()) * (cut === 2 ? 1.12 : 0.84); lock(x * 1.04, y + 0.014 * (1 - u), z, w, w * 1.3, w, 0.41 + r() * 0.8); }
    if (cut === 4) { lock(0, 1.719, -0.094, 0.052, 0.045, 0.052, 0.65); for (let i = 0; i < 38; i++) { const a = i * 2.4; lock(0.033 * Math.sin(a), 1.724 + 0.02 * Math.cos(a), -0.096 + 0.026 * Math.sin(a * 3), 0.015, 0.026, 0.023, 0.55 + r() * 0.52, 0.012); } }
    if (cut === 3) for (let i = 0; i < 29; i++) { const a = 1.13 + i * 4.02 / 28, [x, y, z] = scalp(a, 0.72), l = 0.055 + r() * 0.046; for (let j = 0; j < 7; j++) lock(x * 1.04 + 0.004 * Math.sin(j + i), y - l * j / 4, z - 0.013 * j / 6, 0.008, 0.024, 0.009, 0.42 + r() * 0.54, 0.003); }
    const g = new THREE.BufferGeometry(), h = o.skeleton.bones.findIndex((q) => /Head$/.test(q.name)), n = pos.length / 3, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n * 4; i += 4) { si[i] = h; sw[i] = 1; }
    g.setIndex(ids); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.computeVertexNormals(); cuts.set(key, g); o.geometry = g;
  }
  // печать на форме: спереди герб и спонсор, сзади фамилия и номер
  function print(x, im, back, w) {
    const c = document.createElement('canvas'); c.width = c.height = w; const g = c.getContext('2d'), k = x.kit; g.scale(w / 1024, w / 1024); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = k.c1; g.fillRect(0, 0, 1024, 1024); g.fillStyle = k.c2; g.globalAlpha = 0.03; if (w > 600) for (let u = 0; u < 1024; u += 28) for (let v = 0; v < 1024; v += 28) { g.beginPath(); g.moveTo(u, v); g.lineTo(u + 12, v - 11); g.lineTo(u + 24, v); g.lineTo(u + 12, v + 11); g.fill(); } g.globalAlpha = 1;
    g.fillStyle = k.ink; if (back) { g.font = '900 76px Arial'; g.fillText(String(x.n || '').toUpperCase(), 512, 262, 352); g.font = '900 400px Arial'; g.fillText(String(x.num || ''), 512, 560, 366); } else { if (im) { const s = Math.min(104 / im.width, 112 / im.height); g.drawImage(im, 640 - im.width * s / 2, 290 - im.height * s / 2, im.width * s, im.height * s); } g.font = '900 80px Arial'; g.fillText(String(k.chest || '').toUpperCase(), 512, 440, 373); }
    const m = new THREE.CanvasTexture(c); m.encoding = THREE.sRGBEncoding; m.flipY = false; m.anisotropy = 4; return m;
  }
  let knit = null; const weave = () => { if (knit) return knit; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#777'; g.fillRect(0, 0, 128, 128); for (let y = 0; y < 128; y += 4) for (let x = 0; x < 128; x += 4) { g.fillStyle = (x + y) % 8 ? '#999' : '#bbb'; g.fillRect(x, y, 3, 2); } knit = new THREE.CanvasTexture(c); knit.wrapS = knit.wrapT = THREE.RepeatWrapping; knit.repeat.set(6, 6); return knit; };
  function drop(p) { p.traverse((o) => { if (!o.isMesh) return; const m = o.material; if (m.map && m.map.isCanvasTexture) m.map.dispose(); m.dispose(); }); }
  async function man(G, x, lo) {
    const slow = !lo, lim = (q) => Promise.race([q, wait(700).then(() => null)]).catch(() => null), [ph, q9, im] = await Promise.all([slow && x.ph && PlayerKit.photoLook ? lim(PlayerKit.photoLook(x.ph)) : null, x.ph ? lim(hairOf(x.ph)) : null, lo ? null : lim(pic(x.crest))]);
    const hr = q9 && q9.hair, sk0 = ph ? ph.skin : q9 && q9.skin, g = G[lo ? 'lo' : 'hi'], h = PlayerKit.hash(String(x.seed)), p = THREE.SkeletonUtils.clone(g.scene), B = {}, k = x.kit, tn = sk0 ? tone(sk0) : h % 6, sk = SKIN[tn], st = ph ? ph.style : '', cut = x.cut || (st === 'shaved' ? (h % 3 ? 1 : 5) : st === 'afro' ? 2 : tn > 3 ? (h % 5 < 2 ? 1 : 2) : 0);
    p.scale.set(1 + (h % 7 - 3) * 0.011, 1.03 + (h % 9 - 4) * 0.008, 1 + (h % 7 - 3) * 0.011);
    const cloth = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.83, skinning: true }, { bumpMap: weave(), bumpScale: 0.0003 }, o));
    p.traverse((o) => {
      if (o.isBone) { B[o.name.replace(/^mixamorig:?/, '')] = o; return; } if (!o.isMesh) return; o.frustumCulled = false; const n = o.material.name;
      if (n === 'Home' || n === 'Away') o.material = cloth({ map: print(x, im, n === 'Away', lo ? 512 : 1024) }); else if (n === 'Cuff') o.material = cloth({ color: sr(k.c1) }); else if (n === 'Shorts') o.material = cloth({ color: sr(k.shorts) }); else if (n === 'Socks') o.material = cloth({ color: sr(k.socks) }); else if (n === 'Shoes') o.material = cloth({ color: sr(['#171b23', '#f08a13', '#e9eef7', '#171b23'][h % 4]), roughness: 0.5 });
      else if (/body/i.test(n)) { o.material = o.material.clone(); Object.assign(o.material, { roughnessMap: null, metalnessMap: null, metalness: 0, roughness: 0.78, skinning: true }); o.material.color.copy(sr(sk, 1.25)); if (o.morphTargetInfluences) { o.morphTargetInfluences.fill(0); const v = h % 4; if (v) o.morphTargetInfluences[v - 1] = [0, 0.43, 1, 0.21][v]; } }
      else if (/lash/i.test(o.name) || (o.parent && /lash/i.test(o.parent.name))) { o.material = o.material.clone(); o.material.skinning = true; }
      else { o.material = new THREE.MeshStandardMaterial({ color: sr(tn > 3 ? '#1d1613' : hr || (ph && ph.hair) || '#261811', cut === 1 ? 0.6 : 1), roughness: 0.92, side: THREE.DoubleSide, skinning: true }); barber(o, cut); }
    });
    p.userData.B = B; p.userData.base = Object.values(B).map((b) => [b, b.quaternion.clone()]); p.userData.hip = B.Hips && B.Hips.position.clone(); p.userData.mixer = new THREE.AnimationMixer(p); const clip = g.animations.slice().sort((q, w) => w.tracks.length - q.tracks.length)[0]; p.userData.jog = p.userData.mixer.clipAction(clip); return p;
  }
  // бег: таз остаётся на месте и чуть пружинит, w — доля бега (0 — стойка)
  function jog(p, on, at = 0, speed = 1) { const a = p.userData.jog; if (!on) return a.stop(); a.reset(); a.timeScale = speed; a.time = at * a.getClip().duration; a.play(); }
  // повернуть кость так, чтобы следующий сустав смотрел в сторону d (w — насколько)
  function aim(bone, child, d, w) {
    if (!bone || !child || w <= 0) return; const a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Quaternion(), pq = new THREE.Quaternion(); bone.updateWorldMatrix(true, false); child.updateWorldMatrix(false, false);
    bone.getWorldPosition(a); child.getWorldPosition(b); b.sub(a).normalize(); q.setFromUnitVectors(b, d); if (w < 1) q.slerp(new THREE.Quaternion(), 1 - w);
    bone.getWorldQuaternion(pq); q.multiply(pq); bone.parent.getWorldQuaternion(pq); bone.quaternion.copy(pq.invert().multiply(q)); bone.updateWorldMatrix(false, true);
  }
  // рука в системе игрока: [наружу, вверх, вперёд] для плеча и предплечья
  function arm(p, side, U, F, w) {
    const B = p.userData.B, s = side === 'Left' ? 1 : -1, yaw = p.rotation.y, v = (a) => new THREE.Vector3(a[0] * s, a[1], a[2]).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    aim(B[side + 'Arm'], B[side + 'ForeArm'], v(U), w); aim(B[side + 'ForeArm'], B[side + 'Hand'], v(F), w); if (B[side + 'Hand'] && w > 0.5) B[side + 'Hand'].quaternion.slerp(new THREE.Quaternion(), 0.7);
  }
  // спокойная стойка: дышит, переносит вес, смотрит по сторонам, руки опущены
  const turn = (b, x, y, z) => b && b.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)));
  function rest(p, t, w = 1) {
    const B = p.userData.B, n = p.userData.n || 0, br = Math.sin(t * 1.9 + n), sw = Math.sin(t * 0.62 + n * 2); turn(B.Spine1, br * 0.012 * w, sw * 0.03 * w, sw * 0.014 * w); turn(B.Spine2, br * 0.016 * w, 0, 0); turn(B.Neck, 0, Math.sin(t * 0.43 + n * 3) * 0.16 * w, 0); turn(B.Head, 0.03 * br * w, Math.sin(t * 0.43 + n * 3) * 0.14 * w, sw * 0.03 * w);
    for (const s of ['Left', 'Right']) arm(p, s, [0.2 + br * 0.012, -1, -0.03 + sw * 0.03], [0.05, -1, 0.2 + sw * 0.05], w);
  }
  const clap = (p, t) => { const o = Math.abs(Math.sin(t * 7.5)) * 0.42; for (const s of ['Left', 'Right']) arm(p, s, [0.3, -0.85, 0.5], [-0.62 + o, 0.55, 0.75], 1); };
  const wave = (p, t, w) => arm(p, 'Right', [0.62, 0.3, 0.5], [-0.05 + Math.sin(t * 7) * 0.32, 1, 0.12], w), heart = (p, w) => arm(p, 'Right', [0.6, -0.72, 0.4], [-0.95, 0.3, 0.42], w);

  function lamps(sc, l) { const key = new THREE.DirectionalLight(l[3], l[4]), rim = new THREE.DirectionalLight(l[5], l[6]); key.position.set(1.4, 4.5, 4); rim.position.set(-2.5, 3.5, -5); sc.add(new THREE.HemisphereLight(l[0], l[1], l[2]), key, rim); }
  // первый показ модели готовит шейдеры (до полутора секунд): делаем это заранее, по одной детали, чтобы экран не замирал
  let warmed = 0, keep = null;
  async function warm() {
    if (warmed || !ok()) return; warmed = 1; let g; try { g = await load(); } catch (e) { warmed = 0; return; } if (cur) return;
    try {
      const r = rend(), sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, 0.1, 20), M = [], two = [await man(g, { n: 'А', num: 1, seed: 'w', kit: { c1: '#ffffff', c2: '#000000', ink: '#000000', shorts: '#ffffff', socks: '#ffffff' } }), await man(g, { n: 'А', num: 1, seed: 'w', kit: { c1: '#ffffff', c2: '#000000', ink: '#000000', shorts: '#ffffff', socks: '#ffffff' }, cut: 2 }, 1)]; cam.position.set(0, 1, 4); lamps(sc, [0xffffff, 0x333333, 0.6, 0xffffff, 1, 0xffffff, 1]); const sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: weave(), transparent: true, depthWrite: false })); sc.add(...two, sh);
      if (cur) return two.forEach(drop); two.forEach((p) => p.traverse((o) => { if (o.isMesh) { M.push(o); o.visible = false; } }));
      for (const o of M) { if (cur) break; o.visible = true; r.setSize(8, 8, false); r.render(sc, cam); o.visible = false; await wait(90); }
      keep = [...two, sh]; // не выбрасываем: вместе с последним игроком three.js удалил бы и готовые шейдеры
    } catch (e) { /* не вышло — подготовится при показе */ }
  }
  async function mount(host, o) {
    if (!ok()) return false; stop(); const my = seq; let g; try { g = await load(); } catch (e) { return false; } if (my !== seq || !host.isConnected) return false;
    let L; try { L = await Promise.all(o.men.map((x, i) => man(g, x, o.k === 'walk' || o.crowd || i > 0))); } catch (e) { return false; } if (my !== seq || !host.isConnected) { L.forEach(drop); return false; }
    let r; try { r = rend(); } catch (e) { L.forEach(drop); return false; }
    const [from, to, fov, asp] = CAM[o.k], sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(fov, asp, 0.1, 60), me = { men: L, own: [], raf: 0 }; cur = me; cam.position.set(...from); cam.lookAt(...to);
    const lit = o.k === 'lock' ? [0xf6f4f0, 0x2a3348, 0.7, 0xfffaf4, 1.45, 0xffdcb4, 0.8] : [0xdcebff, 0x3c4c66, 0.75, 0xeaf3ff, 1.05, 0x9fd0ff, 1.5];
    lamps(sc, lit);
    // мягкая тень под ногами
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(0,0,0,.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); const map = new THREE.CanvasTexture(c);
    L.forEach((p) => { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.6, depthWrite: false })); s.rotation.x = -Math.PI / 2; me.own.push(s); p.userData.sh = s; sc.add(p, s); });
    const act = SC[o.k](L, o), rm = RM(); let w = 0, h = 0, last = performance.now(), T = 0, pr = Math.min(o.k === 'walk' ? 1.6 : 2, devicePixelRatio || 1), ready, nf = 0, slow = 0;
    const first = new Promise((y) => { ready = y; }); me.end = ready;
    const f = (now) => {
      if (cur !== me) return; if (!host.isConnected) return stop(); me.raf = requestAnimationFrame(f); const gap = now - last; if (document.hidden) { last = now; return; } if (gap < 15) return; last = now; const dt = Math.min(0.05, gap / 1000); T += dt;
      if (++nf > 20 && nf < 80) { slow += gap > 28 ? 1 : 0; if (nf === 79 && slow > 30) { pr = Math.min(pr, 1.1); w = 0; } }
      if (host.clientWidth !== w || host.clientHeight !== h) { w = host.clientWidth; h = host.clientHeight; if (!w || !h) return; const a = w / h; r.setPixelRatio(pr); r.setSize(w, h, false); cam.aspect = a; cam.fov = a <= asp ? fov : 2 * Math.atan(Math.tan(fov * Math.PI / 360) * asp / a) * 180 / Math.PI; cam.updateProjectionMatrix(); }
      L.forEach((p) => { p.userData.base.forEach(([b, q]) => b.quaternion.copy(q)); p.userData.mixer.update(dt); if (p.userData.hip) p.userData.B.Hips.position.copy(p.userData.hip); }); act(rm ? 9 : T, dt); L.forEach((p) => p.userData.sh.position.set(p.position.x, 0.012, p.position.z)); r.render(sc, cam); if (nf === 3) { host.classList.add('on'); ready(true); } if (rm && nf > 4) cancelAnimationFrame(me.raf);
    };
    host.appendChild(r.domElement); f(performance.now() + 16); return first;
  }
  const SC = {
    // у шкафчика: подходит сбоку, поворачивается и стоит, изредка машет
    lock([p], o) {
      const d = o.dir < 0 ? 1 : -1, x1 = -0.4, x0 = o.dir ? x1 + d * 1.5 : x1; let st = o.dir ? 0 : 1; if (!st) jog(p, 1);
      return (t) => { const u = o.dir ? Math.min(1, t / 0.75) : 1; if (!st && u > 0.72) { st = 1; jog(p, 0); } p.position.set(x0 + (x1 - x0) * (1 - (1 - u) * (1 - u)), 0, -2.75); p.rotation.y = (1 - ez((u - 0.5) * 2)) * -d * 1.3 + 0.2 + Math.sin(t * 0.5) * 0.06; const c = t % 11, w = ez((c - 5) / 0.4) * (1 - ez((c - 7.2) / 0.5)); rest(p, t, o.dir ? ez((u - 0.72) / 0.28) : 1); wave(p, t, w); };
    },
    // две колонны бегут к полю
    walk(L) {
      L.forEach((p, i) => { jog(p, 1, (i * 0.37) % 1, 0.95); p.rotation.y = Math.PI; });
      return (t) => L.forEach((p, i) => { const s = i % 2 ? 1 : -1, n = i >> 1; p.position.set(s * (0.78 + (n % 2) * 0.08), 0, 0.75 - n * 1.3 + (s > 0 ? 0.3 : 0) - t * 1.75); });
    },
    // проводы: благодарит трибуны, партнёры хлопают
    bye(L, o) {
      L.forEach((p, i) => { p.userData.n = i * 1.7; });
      return (t) => { const M = o.crowd ? L : L.slice(1), p = o.crowd ? null : L[0], sd = o.crowd ? 1.42 : 1.12; if (p) p.position.set(0, 0, 0.75 + (1 - ez(t / 1.2)) * -0.5); if (p) p.rotation.y = Math.sin(t * 0.45) * 0.22; L.forEach((q) => rest(q, t)); const c = t % 9, w = ez(c / 0.45) * (1 - ez((c - 4) / 0.5)), h = ez((c - 4.8) / 0.5) * (1 - ez((c - 8.2) / 0.5)); if (p) { wave(p, t, w); heart(p, h); } M.forEach((q, i) => { const s = i % 2 ? 1 : -1, n = i >> 1; q.position.set(s * (sd - n * (o.crowd ? 0.1 : -0.02)), 0, -0.1 - n * 0.95); q.rotation.y = -s * (0.95 - n * 0.08); clap(q, t + i * 0.31); }); };
    },
  };
  return { ok, load, warm, mount, stop, get cur() { return cur; } };
})();
if (typeof window !== 'undefined') window.CLive = CLive;
