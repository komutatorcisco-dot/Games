// Лёгкий стадион «Удара»: чаша трибун вокруг полного поля 105×68 м одной поверхностью и запечённой текстурой болельщиков,
// плюс рекламные щиты. Без отдельных фигур, ферм, перил, крыши и анимации людей.
// Вызовы отрисовки: чаша (1), лицевая сторона щитов (1), обратная сторона щитов (1). Теней не отбрасывает и не принимает.
// Тот же интерфейс, что у прежнего stadium.js (crowd, U, setCrowd, setDetail, tick) — игре менять ничего не нужно.
import * as THREE from 'three';

export const STAND = {
  halfW: 42,              // передний край боковых трибун (x = ±42) — 8 м от бровки
  north: -9, south: 114,  // передний край трибун за воротами (поле — от z = 0 до z = 105)
  // сечение чаши: [вглубь от переднего края, высота] — бортик, нижний ярус, проход, верхний ярус
  profile: [[0, 0], [0, 1.2], [11, 5.6], [12.2, 5.9], [25, 14.6], [25.6, 15.4]],
  tile: 12,               // текстура болельщиков повторяется через столько метров вдоль трибуны
};
// одежда: больше светлых и нейтральных тонов, командные цвета приглушены — трибуны не спорят с полем по яркости и пестроте
const PAL = ['#2f62d8', '#2f62d8', '#2450b4', '#e9edf5', '#f1c21b', '#f0602a', '#d8dce6', '#9aa6bd', '#c6e84a', '#3b4a6b', '#e9edf5', '#c93b3b'];
const rand = (() => { let s = 77; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })(); // своё зерно: одинаковый стадион

// текстура сектора: ряды кресел с сидящими людьми (сверху — плечи и голова), проход, тёмный проём между ярусами, бортик.
// v: 0 — низ бортика, 1 — верх задней стенки (координата вдоль сечения задаётся в той же доле)
function standTexture(vOf) {
  const W = 1024, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const y = (v) => (1 - v) * H; // canvas сверху вниз; текстура переворачивается при загрузке
  g.fillStyle = '#28324a'; g.fillRect(0, 0, W, H); // бетон
  const tier = (v0, v1, rows) => {
    const y0 = y(v1), y1 = y(v0), rh = (y1 - y0) / rows, pw = W / 26; // ~26 мест на 12 м
    for (let r = 0; r < rows; r++) {
      const ry = y0 + r * rh;
      g.fillStyle = r % 2 ? '#1b2540' : '#202b4a'; g.fillRect(0, ry, W, rh * 0.92); // кресла
      for (let k = 0; k < 26; k++) {
        const x = k * pw + pw * 0.5; if (Math.abs(x - W * 0.5) < pw * 0.9) continue; // проход-лестница в середине плитки
        if (rand() < 0.07) continue; // свободные места
        const col = PAL[(rand() * PAL.length) | 0], j = (rand() - 0.5) * pw * 0.18;
        // фигура сидящего: плечи-корпус (скруглённый прямоугольник) и отдельная небольшая голова — без «капель»
        g.fillStyle = col; g.beginPath(); if (g.roundRect) g.roundRect(x + j - pw * 0.38, ry + rh * 0.44, pw * 0.76, rh * 0.5, pw * 0.14); else g.rect(x + j - pw * 0.38, ry + rh * 0.44, pw * 0.76, rh * 0.5); g.fill();
        g.fillStyle = rand() < 0.75 ? '#c49a7c' : '#6e4c38'; g.beginPath(); g.arc(x + j, ry + rh * 0.3, Math.min(pw, rh) * 0.21, 0, 7); g.fill();
      }
    }
    g.fillStyle = '#46536e'; g.fillRect(W * 0.5 - pw * 0.6, y0, pw * 1.2, y1 - y0); // ступени прохода
  };
  // сечение: 0–1 бортик, 1–2 нижний ярус, 2–3 проход между ярусами, 3–4 верхний ярус, 4–5 задняя стенка
  tier(vOf(1), vOf(2), 13); tier(vOf(3), vOf(4), 16);
  g.fillStyle = '#141c30'; g.fillRect(0, y(vOf(3)), W, y(vOf(2)) - y(vOf(3))); // проход между ярусами
  g.fillStyle = '#16213c'; g.fillRect(0, y(vOf(1)), W, y(vOf(0)) - y(vOf(1))); // бортик
  return c;
}

export function buildStadium(scene, opts = {}) {
  const S = STAND, P = S.profile, maxAniso = opts.aniso || 4;
  // длина сечения → координата v текстуры (по длине, без растяжения)
  const segL = P.map((p, i) => (i ? Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0)); let acc = 0; const cum = segL.map((l) => (acc += l));
  const vOf = (i) => cum[i] / acc;
  // обход вокруг поля на отступе d: прямые стороны + скруглённые углы радиуса d (кольца сечения стыкуются без щелей)
  // кольцо на отступе d: прямые стороны + скруглённые углы радиуса d. u (вдоль трибуны) у всех колец одинаковый: на прямых —
  // по длине стороны, в углах — по дуге среднего радиуса, поэтому ряды мест не съезжают от кольца к кольцу
  const NARC = 8, RMID = 12;
  const loop = (d) => {
    const x0 = -S.halfW, x1 = S.halfW, z0 = S.north, z1 = S.south, pts = [], sides = [z1 - z0, x1 - x0, z1 - z0, x1 - x0];
    let u = 0;
    const arc = (cx, cz, a0, side) => { for (let k = 0; k <= NARC; k++) { const a = a0 + (k / NARC) * (Math.PI / 2); pts.push([cx + Math.cos(a) * d, cz + Math.sin(a) * d, u + (k / NARC) * (Math.PI / 2) * RMID / S.tile]); }
      u += (Math.PI / 2) * RMID / S.tile + side / S.tile; };
    arc(x1, z0, -Math.PI / 2, sides[0]); arc(x1, z1, 0, sides[1]); arc(x0, z1, Math.PI / 2, sides[2]); arc(x0, z0, Math.PI, sides[3]);
    pts.push([pts[0][0], pts[0][1], u]); // замыкание
    return pts;
  };
  const pos = [], uv = [], idx = [];
  const rings = P.map(([d, h]) => loop(d).map(([x, z, u]) => [x, h, z, u]));
  const n = rings[0].length;
  for (let k = 0; k < rings.length; k++) for (let i = 0; i < n; i++) { const [x, h, z, u] = rings[k][i]; pos.push(x, h, z); uv.push(u, vOf(k)); }
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n - 1; i++) { const a = k * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(a, c, b, b, c, d); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const tex = new THREE.CanvasTexture(standTexture(vOf)); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping; tex.anisotropy = maxAniso;
  const group = new THREE.Group(); scene.add(group);
  // болельщики живые: каждый столбец мест чуть покачивается, на голе — прыгает (сдвиг картинки в шейдере, без фигур)
  const U = { uTime: { value: 0 }, uJump: { value: 0 }, uJumpT: { value: 0 } };
  const bm = new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide, color: '#b4bccb' });
  bm.onBeforeCompile = (sh) => { sh.uniforms.uTime = U.uTime; sh.uniforms.uJump = U.uJump;
    sh.fragmentShader = 'uniform float uTime, uJump;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
      vec2 cu = vMapUv; float cs = floor(cu.x * 26.0), ch = fract(sin(cs * 12.9898) * 43758.5453);
      if (cu.y > ${vOf(1).toFixed(4)}) cu.y -= (0.0012 + 0.0085 * uJump) * abs(sin(uTime * (2.0 + 5.0 * uJump + ch) + ch * 6.283));
      diffuseColor *= texture2D(map, cu);`); };
  // за верхним рядом — тёмная стена с козырьком до самого верха кадра: низкая камера не видит пустоту за чашей
  { const a = loop(26), wp = [], wc = [], wi = [], c0 = new THREE.Color('#0b1328'), c1 = new THREE.Color('#1c2f63');
    a.forEach(([x, z]) => { wp.push(x, 15, z, x, 48, z); wc.push(...c0.toArray(), ...c1.toArray()); }); for (let i = 0; i < a.length - 1; i++) wi.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wg.setAttribute('color', new THREE.Float32BufferAttribute(wc, 3)); wg.setIndex(wi);
    group.add(new THREE.Mesh(wg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }))); }
  const bowl = new THREE.Mesh(geo, bm); bowl.matrixAutoUpdate = false; group.add(bowl);

  // ---------- рекламные щиты JACKSON / GAMES: все щиты — одна геометрия лицом к полю и одна — тыльной стороной ----------
  const b = document.createElement('canvas'); b.width = 2048; b.height = 128; const bg = b.getContext('2d');
  const drawAds = () => { [['JACKSON GAMES', '#101c44', '#c6ff3d'], ['СТАРИКИ ДЖЕКСОНЫ', '#c6ff3d', '#0b1430'], ['@OLDJACKSONS', '#101c44', '#ffd23c'], ['ИГРАЙ В БОТЕ', '#2f62d8', '#ffffff']].forEach(([t, bgc, c], i) => {
    bg.fillStyle = bgc; bg.fillRect(i * 512, 0, 512, 128); bg.fillStyle = c; bg.font = '900 62px "Inter Tight", system-ui'; bg.textAlign = 'center'; bg.textBaseline = 'middle'; bg.fillText(t, i * 512 + 256, 68, 470); }); };
  drawAds();
  const bt = new THREE.CanvasTexture(b); bt.colorSpace = THREE.SRGBColorSpace; bt.wrapS = THREE.RepeatWrapping; bt.anisotropy = maxAniso;
  if (document.fonts) document.fonts.load('900 62px "Inter Tight"', 'Джек').then(() => { drawAds(); bt.needsUpdate = true; }).catch(() => {});
  // каждый щит — четырёхугольник от A до B высотой 0,9 м; лицо смотрит к центру поля, тыльная сторона — тёмная
  const fp = [], fu = [], fi = [], bp = [], bi = [];
  const board = (ax, az, bx, bz) => {
    const L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L, toC = nx * (0 - (ax + bx) / 2) + nz * (52.5 - (az + bz) / 2);
    if (toC < 0) { [ax, az, bx, bz] = [bx, bz, ax, az]; } // обход так, чтобы лицевая сторона смотрела к полю
    const o = fp.length / 3, q = [[ax, 0.05, az], [bx, 0.05, bz], [bx, 1.75, bz], [ax, 1.75, az]];
    q.forEach((v) => { fp.push(...v); bp.push(...v); }); fu.push(0, 0, L / 27, 0, L / 27, 1, 0, 1);
    fi.push(o, o + 1, o + 2, o, o + 2, o + 3); bi.push(o, o + 2, o + 1, o, o + 3, o + 2);
  };
  board(-40, -6.5, 40, -6.5); board(-40, 111.5, 40, 111.5); board(38, -4, 38, 109); board(-38, -4, -38, 109);
  const mk = (p2, u2, i2) => { const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(p2, 3)); if (u2) out.setAttribute('uv', new THREE.Float32BufferAttribute(u2, 2)); out.setIndex(i2); return out; };
  const led = new THREE.MeshBasicMaterial({ map: bt, color: new THREE.Color().setScalar(opts.ledBrightness ?? 0.8) });
  group.add(new THREE.Mesh(mk(fp, fu, fi), led), new THREE.Mesh(mk(bp, null, bi), new THREE.MeshBasicMaterial({ color: '#23272e' })));
  group.traverse((o) => { o.castShadow = false; o.receiveShadow = false; });

  // болельщиков-фигур нет: оставляем пустые поля прежнего интерфейса (празднование гола — звуком)
  const crowd = { userData: {}, count: 0 };
  return {
    group, crowd, U, led: bt, count: 0,
    setCrowd() {}, setDetail() {},
    tick(t, raw = 1 / 60) { U.uTime.value = t % 1000; U.uJump.value = Math.max(0, U.uJump.value - raw * 0.22); bt.offset.x = (t * (opts.ledSpeed ?? 0.015)) % 1; },
  };
}
