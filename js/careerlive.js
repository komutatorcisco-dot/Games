// Живые 3D-игроки поверх нарисованных сцен карьеры: раздевалка, выход команд, проводы.
// Модель и движения общие для игры (js/playerkit.js, assets3d/player.glb), фон — картинка, камера совпадает с той, что была в Blender.
//   CLive.mount(host, { k: 'lock' | 'walk' | 'bye', ... }) → Promise<true | false>;  CLive.stop()
//   игрок: { n — фамилия, num, kit: { c1, c2, ink, shorts, socks }, seed, ph — портрет (берём только цвет кожи и волос), gk }
'use strict';

const CLive = (() => {
  // камера кадра: [откуда], [куда], вертикальный угол, ширина/высота кадра
  const CAM = { lock: [[0, 1.62, 0], [0, 1.64, -3.82], 46.4, 900 / 1260], walk: [[0, 1.5, 3], [0, 1.36, -3], 78.58, 900 / 1260], bye: [[0, 1.5, 3.5], [0, 1.36, -3], 51.1, 1200 / 860] };
  let R = null, cur = null, seq = 0;
  const ok = () => typeof PlayerKit !== 'undefined' && typeof Arena3D !== 'undefined' && Arena3D.supported(), RM = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const load = () => Arena3D.three().then(() => PlayerKit.load());
  const ez = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); }, wait = (ms) => new Promise((f) => setTimeout(f, ms));
  function rend() {
    if (R) return R; R = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 0.86; R.domElement.className = 'l27';
    R.domElement.addEventListener('webglcontextlost', () => { stop(); R = null; }); return R;
  }
  function stop() {
    const m = cur; seq++; if (!m) return; cur = null; cancelAnimationFrame(m.raf); if (m.end) m.end(false); m.men.forEach((p) => PlayerKit.dispose(p)); m.own.forEach((o) => { o.geometry.dispose(); if (o.material.map) o.material.map.dispose(); o.material.dispose(); });
    if (R && R.domElement.parentNode) R.domElement.remove();
  }
  // оттенок кожи по портрету: шесть готовых тонов модели, от светлого к тёмному
  const tone = (h) => { const n = parseInt(h.slice(1), 16), l = (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11; return l > 163 ? 0 : l > 146 ? 1 : l > 128 ? 2 : l > 106 ? 3 : l > 80 ? 4 : 5; };
  // цвет волос по портрету: средний тон макушки (светловолосый остаётся светлым)
  const hairs = new Map(), hairOf = (src) => { if (hairs.has(src)) return hairs.get(src); const q = new Promise((ok) => { const im = new Image(); im.onerror = () => ok(null); im.onload = () => { try {
    const N = 64, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); x.drawImage(im, 0, 0, N, N); const D = x.getImageData(0, 0, N, N).data, at = (u, v) => D.subarray((v * N + u) * 4, (v * N + u) * 4 + 4); let y = 0; while (y < 30 && at(32, y)[3] < 200) y++;
    const L = []; for (let v = y + 1; v < y + 7; v++) for (let u = 25; u < 40; u++) { const a = at(u, v); if (a[3] > 220) L.push([a[0], a[1], a[2]]); } if (!L.length) return ok(null); L.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]); const m = L[Math.floor(L.length * 0.6)], k = 1.25; ok('#' + m.map((n) => Math.min(235, Math.round(n * k)).toString(16).padStart(2, '0')).join('')); } catch (e) { ok(null); } }; im.src = src; }); hairs.set(src, q); return q; };
  async function man(g, x) {
    const hr = x.ph ? await Promise.race([hairOf(x.ph), wait(700).then(() => null)]) : null, ph = x.ph && PlayerKit.photoLook ? await Promise.race([PlayerKit.photoLook(x.ph), wait(700).then(() => null)]).catch(() => null) : null;
    const look = PlayerKit.random(PlayerKit.hash(String(x.seed)), Object.assign({ pattern: 'plain', number: x.num || '', back: x.n || '' }, x.kit, ph ? { skin: tone(ph.skin), hair: hr || ph.hair, style: ph.style === 'shaved' || ph.style === 'afro' ? ph.style : PlayerKit.hash(String(x.seed)) % 3 ? 'short' : 'medium' } : {}), x.gk ? 'ВРТ' : '');
    const p = PlayerKit.make(g, look, 'stand'), B = {}; p.traverse((o) => { if (o.isBone) B[o.name.replace(/^mixamorig:?/, '')] = o; if (o.isMesh) o.frustumCulled = false; }); p.userData.B = B; p.userData.base = Object.values(B).map((b) => [b, b.quaternion.clone()]); return p;
  }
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
  let warmed = 0;
  async function warm() {
    if (warmed || !ok()) return; warmed = 1; let g; try { g = await load(); } catch (e) { warmed = 0; return; } if (cur) return;
    try {
      const r = rend(), sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, 0.1, 20), p = await man(g, { n: 'А', num: 1, seed: 'w', kit: {} }), M = []; cam.position.set(0, 1, 4); lamps(sc, [0xffffff, 0x333333, 0.6, 0xffffff, 1, 0xffffff, 1]); sc.add(p);
      p.traverse((o) => { if (o.isMesh) { M.push(o); o.visible = false; } }); PlayerKit.lodTick(cam, 99); M.forEach((o) => { o.visible = false; });
      for (const o of M) { if (cur) break; o.visible = true; r.setSize(8, 8, false); r.render(sc, cam); o.visible = false; await wait(90); }
      PlayerKit.dispose(p);
    } catch (e) { /* не вышло — подготовится при показе */ }
  }
  async function mount(host, o) {
    if (!ok()) return false; stop(); const my = seq; let g; try { g = await load(); } catch (e) { return false; } if (my !== seq || !host.isConnected) return false;
    let L; try { L = await Promise.all(o.men.map((x) => man(g, x))); } catch (e) { return false; } if (my !== seq || !host.isConnected) { L.forEach((p) => PlayerKit.dispose(p)); return false; }
    let r; try { r = rend(); } catch (e) { L.forEach((p) => PlayerKit.dispose(p)); return false; }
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
      L.forEach((p) => { p.userData.base.forEach(([b, q]) => b.quaternion.copy(q)); p.userData.mixer.update(dt); }); act(rm ? 9 : T, dt); L.forEach((p) => p.userData.sh.position.set(p.position.x, 0.012, p.position.z)); PlayerKit.lodTick(cam, o.k === 'walk' ? 2.6 : 7); r.render(sc, cam); if (nf === 3) { host.classList.add('on'); ready(true); } if (rm && nf > 4) cancelAnimationFrame(me.raf);
    };
    host.appendChild(r.domElement); f(performance.now() + 16); return first;
  }
  const SC = {
    // у шкафчика: подходит сбоку, поворачивается и стоит, изредка машет
    lock([p], o) {
      const d = o.dir < 0 ? 1 : -1, x1 = -0.4, x0 = o.dir ? x1 + d * 1.5 : x1; let st = o.dir ? 0 : 1; if (!st) PlayerKit.play(p, 'jog', { fade: 0, loop: true });
      return (t) => { const u = o.dir ? Math.min(1, t / 0.75) : 1; if (!st && u > 0.72) { st = 1; PlayerKit.play(p, 'stand', { fade: 0.3, loop: true }); } p.position.set(x0 + (x1 - x0) * (1 - (1 - u) * (1 - u)), 0, -2.75); p.rotation.y = (1 - ez((u - 0.5) * 2)) * -d * 1.3 + 0.2 + Math.sin(t * 0.5) * 0.06; const c = t % 11, w = ez((c - 5) / 0.4) * (1 - ez((c - 7.2) / 0.5)); rest(p, t, o.dir ? ez((u - 0.72) / 0.28) : 1); wave(p, t, w); };
    },
    // две колонны бегут к полю
    walk(L) {
      L.forEach((p, i) => { PlayerKit.play(p, 'jog', { fade: 0, loop: true, at: (i * 0.37) % 1, speed: 0.92 }); p.rotation.y = Math.PI; });
      return (t) => L.forEach((p, i) => { const s = i % 2 ? 1 : -1, n = i >> 1; p.position.set(s * (0.78 + (n % 2) * 0.08), 0, 0.75 - n * 1.3 + (s > 0 ? 0.3 : 0) - t * 1.75); });
    },
    // проводы: благодарит трибуны, партнёры хлопают
    bye(L) {
      L.forEach((p, i) => { p.userData.n = i * 1.7; });
      return (t) => { const [p, ...M] = L; p.position.set(0, 0, 0.75 + (1 - ez(t / 1.2)) * -0.5); p.rotation.y = Math.sin(t * 0.45) * 0.22; L.forEach((q) => rest(q, t)); const c = t % 9, w = ez(c / 0.45) * (1 - ez((c - 4) / 0.5)), h = ez((c - 4.8) / 0.5) * (1 - ez((c - 8.2) / 0.5)); wave(p, t, w); heart(p, h); M.forEach((q, i) => { const s = i % 2 ? 1 : -1, n = i >> 1; q.position.set(s * (1.12 + n * 0.02), 0, -0.1 - n * 0.95); q.rotation.y = -s * (0.95 - n * 0.08); clap(q, t + i * 0.31); }); };
    },
  };
  return { ok, load, warm, mount, stop, get cur() { return cur; } };
})();
if (typeof window !== 'undefined') window.CLive = CLive;
