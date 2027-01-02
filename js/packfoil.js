// 02.01: вскрытие пака. Объёмная фольга рвётся, потом флаг-ткань во весь экран, позиция, герб, и выходит настоящая карточка.
// Одна шкала времени q (секунды от нажатия): разрыв 0,43; флаг 1,12; позиция 2,00; клуб 2,88; карточка 3,77; конец 5,0.
// Карточка — обычная Cards.html поверх сцены (js/packs.js). Награды здесь не считаются и не выдаются.
// Нет WebGL, сцена не успела загрузиться или движение отключено — js/packs.js открывает пак по-старому.
'use strict';

const PackFoil = (() => {
  const RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COL = ['#7fe0a0', '#56d4ff', '#b98bff', '#f2cb5c', '#c6ff3d'];
  const POS = { ВРТ: 'Вратарь', ЛЗ: 'Левый защитник', ПЗ: 'Правый защитник', ЦЗ: 'Центральный защитник', ЦОП: 'Опорный полузащитник', ЦП: 'Центральный полузащитник', ЦАП: 'Атакующий полузащитник',
    ЛП: 'Левый полузащитник', ПП: 'Правый полузащитник', ЛПЗ: 'Левый полузащитник', ППЗ: 'Правый полузащитник', ЛВ: 'Левый вингер', ПВ: 'Правый вингер', ЛФА: 'Левый вингер', ПФА: 'Правый вингер', ФРВ: 'Нападающий' };
  const cl = (x) => Math.min(1, Math.max(0, x)), s = (x) => cl(x) ** 2 * (3 - 2 * cl(x)), { sin, cos, PI: pi } = Math;
  const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const can = () => !RM && typeof Arena3D !== 'undefined' && Arena3D.supported();
  const pic = (src) => { const im = new Image(); im.src = src; return im.decode().then(() => im, () => null); };

  // ---------- звук: рисуем один раз, играем через общий выключатель звука ----------
  const bufs = {};
  function buf(name, len, fill) {
    if (bufs[name]) return bufs[name];
    const sr = 32000, b = new AudioBuffer({ length: Math.floor(sr * len), sampleRate: sr, numberOfChannels: 1 }); fill(b.getChannelData(0), sr); return (bufs[name] = b);
  }
  const SFX = {
    tear: () => buf('tear', 1.72, (D, sr) => { const r0 = rng(67); let pr = 0;
      for (let i = 0; i < D.length; i++) { const t = i / sr, n = r0() * 2 - 1, high = n - pr; pr = n; const h = t - 0.91, r = t - 0.44;
        const bass = 0.27 * sin(6.283 * (61 * t + 1.6 * (1 - Math.exp(-45 * t)))) * Math.exp(-12 * t);
        const foil = r >= 0 && r < 0.47 ? 0.14 * high * (0.56 + 0.44 * sin(205 * r + sin(62 * r) * 4)) * sin(pi * r / 0.47) : 0;
        const pop = h >= 0 ? 0.37 * sin(6.283 * (52 * h + 1.7 * (1 - Math.exp(-58 * h)))) * Math.exp(-6 * h) + 0.19 * n * Math.exp(-16 * h) + 0.049 * (sin(7490 * h) + sin(11250 * h)) * Math.exp(-7 * h) : 0;
        D[i] = (bass + foil + 0.044 * n * sin(pi * cl(t / 0.88)) ** 3 + pop) * s((1.72 - t) / 0.11); } }),
    beat: (j) => buf('beat' + j, j === 3 ? 1.5 : 0.62, (D, sr) => { const big = j === 3, r0 = rng(7 + j);
      for (let i = 0; i < D.length; i++) { const t = i / sr - 0.17, n = r0() * 2 - 1;
        const tone = t < 0 ? 0 : sin(6.283 * ((big ? 49 : 95 + j * 14) * t + 1.55 * (1 - Math.exp(-60 * t)))) * Math.exp(-(big ? 5 : 13) * t);
        D[i] = (big ? 0.34 : 0.17) * tone + n * (t < 0 ? 0.045 * (1 + t / 0.17) ** 3 : 0.095 * Math.exp(-32 * t)) + (big && t >= 0 ? 0.04 * (sin(6910 * t) + sin(9320 * t)) * Math.exp(-4 * t) : 0); } }),
    deal: () => buf('deal', 0.22, (D, sr) => { const r0 = rng(71);
      for (let i = 0; i < D.length; i++) { const t = i / sr, l = t - 0.04; D[i] = (r0() * 2 - 1) * 0.056 * Math.exp(-((t - 0.034) ** 2) / 0.00044) + (l < 0 ? 0 : Math.exp(-34 * l) * (0.086 * sin(6.283 * l * 190) + 0.04 * sin(6.283 * l * 1400))); } }),
    up: () => buf('up', 2.45, (D, sr) => { const r0 = rng(1); let pr = 0;
      for (let i = 0; i < D.length; i++) { const t = i / sr, f = t - 0.525, N = r0() * 2 - 1; pr = 0.89 * pr + 0.11 * N;
        const tap = 0.25 * sin(6.283 * (105 * t + 1.6 * (1 - Math.exp(-38 * t)))) * Math.exp(-25 * t), whoosh = 0.19 * pr * Math.exp(-((f + 0.085) ** 2) / 0.026);
        const crowd = f < 0 ? 0 : ((0.52 + 0.13 * sin(f * 9)) * (pr + 0.04 * N) + 0.037 * sin(1480 * f + 0.9 * sin(21 * f)) + 0.026 * sin(1920 * f + 0.6 * sin(16 * f))) * Math.exp(-1.3 * f);
        const boom = f < 0 ? 0 : (0.46 * sin(6.283 * (57 * f + 1.75 * (1 - Math.exp(-55 * f)))) + 0.18 * N) * Math.exp(-7 * f);
        D[i] = tap + (whoosh + crowd + boom) * cl((2.44 - t) / 0.55); } }),
  };
  function play(name, j, at = 0) {
    if (!Store.d || !Store.d.sound) return null;
    try { const c = (Sound.ctx = Sound.ctx || new (window.AudioContext || window.webkitAudioContext)()); if (c.state === 'suspended') c.resume();
      const n = c.createBufferSource(), g = c.createGain(); g.gain.value = 0.75; n.buffer = SFX[name](j); n.connect(g).connect(c.destination); n.start(c.currentTime + at); return n;
    } catch (e) { return null; }
  }

  // флаг — глиф нашего шрифта флагов крупно, без скруглённых краёв: одинаковый на всех телефонах
  async function flagPic(emo) {
    if (!emo) return null;
    try { await document.fonts.load('400px "Twemoji Country Flags"', emo); } catch (e) { /* возьмёт системный */ }
    const c = document.createElement('canvas'); c.width = c.height = 480; const g = c.getContext('2d', { willReadFrequently: true });
    g.font = '400px "Twemoji Country Flags", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(emo, 240, 250);
    const d = g.getImageData(0, 0, 480, 480).data; let x0 = 480, x1 = 0, y0 = 480, y1 = 0;
    for (let y = 0; y < 480; y += 2) for (let x = 0; x < 480; x += 2) if (d[(y * 480 + x) * 4 + 3] > 200) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 - x0 < 60 || y1 - y0 < 60) return null;
    const m = (x1 - x0) * 0.035, o = document.createElement('canvas'); o.width = 512; o.height = 256;
    o.getContext('2d').drawImage(c, x0 + m, y0 + m, x1 - x0 - 2 * m, y1 - y0 - 2 * m, 0, 0, 512, 256); return o;
  }

  const FOILV = 'varying vec2 V;varying vec3 N;void main(){V=uv;N=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
  const FOILF = `varying vec2 V;varying vec3 N;uniform sampler2D tex;uniform float clock;
    void main(){vec4 ink=texture2D(tex,V);if(ink.a<.12)discard;vec3 b=ink.rgb;vec3 n=normalize(N);float x=V.x+.24*V.y+n.x*.52;float f=pow(max(0.,cos(8.*x+clock)),18.);float g=pow(max(0.,sin(4.5*x-clock*.4)),5.);
    float spec=pow(max(0.,dot(n,normalize(vec3(-.26,.23,1.)))),40.);float h=.94+.09*n.y+.10*g+.14*f;
    gl_FragColor=vec4(b*h+vec3(.69,.78,1.)*(.025*g+.048*f+.086*spec+.085*abs(n.x)),ink.a);}`;
  const CLOTHV = `varying vec2 uv0;uniform float time;void main(){uv0=uv;vec3 p=position;float t=time;float a=uv.x*9.-t*3.+uv.y*1.6;
    p.y+=.084*sin(a)+.045*sin(a*1.91+uv.y)-.09*p.x;p.z+=.13*sin(a);p.x+=.028*sin(2.*a);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`;
  const CLOTHF = `varying vec2 uv0;uniform sampler2D tex;uniform float time;uniform float fade;void main(){vec2 p=uv0;float a=p.x*9.-time*3.+p.y*1.6;
    float b=2.15*a+1.4*sin(4.*p.y+time)+.6*sin(8.*p.x-time);float val=.68+.28*cos(a)+.19*sin(b)+.068*cos(b*2.35+p.y*2.);
    float silk=.22*pow(max(0.,cos(b+.85)),9.)+.085*pow(max(0.,sin(4.5*a+p.y*4.)),12.);
    vec3 color=texture2D(tex,p).rgb*val+vec3(.93,.95,1.)*silk;float edge=smoothstep(0.,.26,p.y)*smoothstep(0.,.21,1.-p.y);gl_FragColor=vec4(color,fade*edge);}`;

  // el — слой .po. cover — картинка пака (null: пака нет, сразу выход карточки). Возвращает сцену или null.
  async function mount(el, { cover = null, color = '#f2cb5c', wait = 2000 } = {}) {
    if (!can()) return null;
    const late = new Promise((r) => setTimeout(() => r(null), wait));
    const got = await Promise.race([Promise.all([Arena3D.three().then(() => true, () => false), cover ? pic(cover) : 1, pic('img/bg/night.webp')]), late]);
    if (!got || !got[0] || !got[1] || !el.isConnected) return null;
    let gl; try { gl = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' }); } catch (e) { return null; }
    const T = THREE, box = document.createElement('div'), night = got[2];
    box.className = 'pf3'; const bgC = document.createElement('canvas'), fxC = document.createElement('canvas'); box.append(bgC, gl.domElement, fxC); el.prepend(box);
    const bg = bgC.getContext('2d'), fx = fxC.getContext('2d'); let c = color, W = 0, H = 0, R = 1, w0 = 0, alive = true, glOn = true;
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(36, 1, 0.1, 40), grp = new T.Group(); scene.add(grp); cam.position.z = 10;
    const tx = (im) => { const t = new T.Texture(im); t.minFilter = T.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };
    let map = cover ? tx(got[1]) : null; const pieces = [];
    if (cover) for (const top of [0, 1]) {
      const geo = new T.PlaneGeometry(2, 2.88, 72, top ? 8 : 48), p = geo.attributes.position, u = geo.attributes.uv, base = [];
      for (let i = 0; i < p.count; i++) {
        const a = u.getX(i), x = 2 * a - 1, tear = 0.878 + 0.006 * sin(91 * x) + 0.004 * sin(35 * x), v = top ? tear + (1 - tear) * u.getY(i) : u.getY(i) * tear, y = v * 2.88 - 1.44;
        const z = 0.155 * Math.max(0, 1 - x * x) ** 0.42 * s((1.28 - Math.abs(y)) / 0.31) + 0.009 * sin(31 * x + 4 * y) * sin(7 * x + y) + (0.012 * sin(56 * x + y * 6) + 0.016 * sin(19 * x - 7 * y)) * s((Math.abs(y) - 0.73) / 0.48) + 0.004 * sin(y * 13 + x * 11);
        p.setXYZ(i, x, y, z); u.setY(i, v); base.push([x, y, z, a, v]);
      }
      geo.computeVertexNormals();
      const mesh = new T.Mesh(geo, new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, uniforms: { tex: { value: map }, clock: { value: 0 } }, vertexShader: FOILV, fragmentShader: FOILF }));
      grp.add(mesh); pieces.push({ mesh, p, geo, base, top });
    }
    const sc2 = new T.Scene(), lens = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 15); lens.position.z = 5;
    const cloth = new T.Mesh(new T.PlaneGeometry(2, 2, 72, 32), new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, uniforms: { time: { value: 0 }, tex: { value: null }, fade: { value: 1 } }, vertexShader: CLOTHV, fragmentShader: CLOTHF })); sc2.add(cloth);
    const r5 = rng(55), sparks = Array.from({ length: 80 }, () => [r5(), r5(), r5(), r5()]);

    function glow(g, x, y, w, h, color, alpha) { if (alpha <= 0) return; g.save(); g.translate(x, y); g.scale(w, h); const d = g.createRadialGradient(0, 0, 0, 0, 0, 1); d.addColorStop(0, color); d.addColorStop(1, color + '00'); g.globalAlpha = cl(alpha); g.fillStyle = d; g.fillRect(-1, -1, 2, 2); g.restore(); }
    function backdrop() {
      const r0 = rng(12), X = W / 2; bg.globalAlpha = 1; bg.fillStyle = '#05070d'; bg.fillRect(0, 0, W, H); glow(bg, X, H * 0.46, W * 0.9, H * 0.5, '#232c42', 1); glow(bg, X, H * 0.456, w0 * 0.67, H * 0.38, c, 0.26);
      for (let i = 0; i < 220; i++) { bg.fillStyle = i % 4 ? '#ffffff4d' : c; bg.fillRect(W * r0(), H * (0.23 + 0.46 * r0()), r0() * 1.8, 1); }
      for (let i = -14; i <= 14; i++) { const x = X + w0 * i * 0.036, y = H * (0.285 - 0.068 * (i / 14) ** 2); for (let j = 0; j < 3; j++) { bg.fillStyle = '#ffffffa3'; bg.fillRect(x - 3, y + j * 4, 6, 2); } glow(bg, x, y, 27, 34, '#cbe4ff', 0.18); }
      glow(bg, X, H * 0.73, w0 * 0.58, 27, c, 0.34); glow(bg, X, H * 0.73, w0 * 0.33, 13, '#000000', 0.96);
    }
    function arena() {
      bg.globalAlpha = 1; bg.fillStyle = '#070b15'; bg.fillRect(0, 0, W, H); if (!night) return;
      const k = Math.max(W / night.width, H * 0.75 / night.height), w = night.width * k, h = night.height * k;
      bg.globalAlpha = 0.53; bg.drawImage(night, (W - w) / 2, H * 0.16, w, h); bg.globalAlpha = 1;
      const d = bg.createLinearGradient(0, H * 0.16, 0, H * 0.91); [[0, '#070b15'], [0.13, '#070b1500'], [0.75, '#070b1500'], [1, '#070b15']].forEach((a) => d.addColorStop(...a)); bg.fillStyle = d; bg.fillRect(0, H * 0.16 - 1, W, H * 0.84 + 2);
    }
    let inArena = false;
    function size() {
      W = el.clientWidth || innerWidth; H = el.clientHeight || innerHeight; w0 = Math.min(W, H * 0.65); R = Math.min(devicePixelRatio || 1, 1.75, 1200 / H);
      for (const g of [bg, fx]) { g.canvas.width = W * R; g.canvas.height = H * R; g.setTransform(R, 0, 0, R, 0, 0); }
      if (glOn) { gl.setSize(W * R, H * R, false); cam.aspect = W / H; cam.updateProjectionMatrix(); cam.position.z = Math.max(10.6, 5.55 * H / w0); }
      if (inArena) arena(); else backdrop();
    }
    let spin = null;
    function foil(t, q, ms) {
      const pre = s(q / 0.45), rip = s((q - 0.43) / 0.48), out = s((q - 0.94) / 0.67), hit = sin(pi * pre), inn = 1 - s((ms - born) / 620);
      let turn = 0; if (spin) { const k = (ms - spin.at) / 620; if (k >= 0.5 && spin.im) { map.dispose(); map = tx(spin.im); pieces.forEach((x) => { x.mesh.material.uniforms.tex.value = map; }); c = spin.c; spin.im = null; backdrop(); } turn = s(k) * 2 * pi; if (k >= 1) { spin = null; turn = 0; } }
      grp.rotation.set(0.07 + 0.14 * hit + inn * 0.6, 0.15 * sin(t * 1.65 + 0.6) - 0.31 * hit + 0.12 * rip + turn, -0.073 + 0.028 * sin(2 * t) + 0.06 * hit);
      grp.position.y = 0.1 + 0.052 * sin(2.4 * t) - 0.12 * hit - 5.8 * out - inn * 4.5 + (turn ? 0.25 * sin(turn / 2) : 0);
      grp.scale.setScalar(1 - 0.062 * hit + 0.047 * rip); grp.scale.x *= 0.891;
      for (const { mesh, p, geo, base, top } of pieces) {
        mesh.material.uniforms.clock.value = t * 1.25 + pre * 3;
        if (mesh.userData.rip !== rip || mesh.userData.out !== out) {
          for (let i = 0; i < base.length; i++) { const [x, y, z, a, v] = base[i], lift = s((rip * 1.37 - a) / 0.37), edge = s((v - 0.74) / 0.14), bend = sin(pi * a);
            if (top) p.setXYZ(i, x + lift * (rip * 0.36 - 0.15) - out * 2, y + lift * (0.29 + 0.48 * (1 - a) + 0.13 * sin(6 * a)) + out * 10, z + lift * 0.28 * bend);
            else p.setXYZ(i, x - 0.06 * x * edge * lift, y - 0.12 * edge * lift * bend, z + edge * lift * bend * 0.36); }
          mesh.userData.rip = rip; mesh.userData.out = out; p.needsUpdate = true; geo.computeVertexNormals();
        }
      }
      gl.render(scene, cam); fx.clearRect(0, 0, W, H);
      const x = W / 2, y = H * (0.475 - 1.09 / cam.position.z / 0.65) + out * 0.8 * H, power = sin(pi * s((q - 0.42) / 1.32));
      if (power > 0) {
        glow(fx, x, y, w0 * 0.85, H * 0.38, c, 0.73 * power); glow(fx, x, y, w0 * 0.54 * rip, 12, '#fffada', power); glow(fx, x + w0 * (cl(rip * 1.37 - 0.1) - 0.5) * 0.52, y, 72, 72, '#fffbee', 1.45 * power);
        for (const [a, b, d, f] of sparks) { const l = q - 0.48 - a * 0.32; if (l < 0 || l > 1) continue;
          fx.save(); fx.globalAlpha = sin(pi * l); fx.translate(x + w0 * ((a - 0.5) * 0.46 + (b - 0.5) * l * 1.13), y + H * (0.58 * l * l - (0.21 + 0.53 * d) * l)); fx.rotate(a * 15 + l * 7); fx.fillStyle = f > 0.55 ? c : '#fff8d8'; fx.fillRect(0, 0, 1 + 3 * sin(16 * l + a), 2 + 7 * f); fx.restore(); }
      }
      glow(fx, x, H * 0.44, W * 1.13, H * 0.84, '#fff6d5', 0.85 * sin(pi * s((q - 0.82) / 0.77)));
    }
    let who = null;   // { tex, pos, nat, club, crest, lab }
    function word(label, sz, y, alpha, color, it) {
      fx.save(); fx.textAlign = 'center'; fx.textBaseline = 'middle'; const m = Math.min(W, H * 0.54), fnt = (k) => `${it ? 'italic ' : ''}900 ${m * sz * k}px "Inter Tight", sans-serif`; fx.font = fnt(1);
      const w = fx.measureText(label).width, mx = Math.min(W, m * 1.1) * 0.86; if (w > mx) fx.font = fnt(mx / w); fx.fillStyle = color; fx.globalAlpha = cl(alpha); fx.fillText(label, W / 2, y); fx.restore();
    }
    function lights(q) {
      const m = Math.min(W, H * 0.54), x = W / 2, y = H * 0.444, first = s((q - 1.08) / 0.31), card = s((q - 3.68) / 0.62), beat = sin(pi * s((q - 3.85) / 0.8)), full = who && who.intro;
      const cover = full && who.tex ? first * (1 - 0.79 * s((q - 1.91) / 0.34)) * (1 - s((q - 3.58) / 0.6)) : 0;
      if (glOn) { if (cover > 0) { const u = cloth.material.uniforms; u.tex.value = who.tex; u.time.value = q; u.fade.value = cover; cloth.position.y = 0.17 + 0.49 * s((q - 3.49) / 0.72);
        cloth.scale.set(1.13 + 0.48 * (1 - first) + 0.36 * (1 - cover), 0.39 + 0.16 * (1 - first), 1); gl.render(sc2, lens); } else if (q > 1.78) gl.clear(); }
      fx.save();
      for (const j of [-1, 1]) { const xx = x + j * m * 0.427, yy = H * 0.192; fx.save(); fx.translate(xx, yy); fx.rotate(j * (0.44 + 0.24 * sin(q * 2.4)));
        const k = fx.createLinearGradient(-m * 0.21, 0, m * 0.21, 0); ['#ffffff00', '#daeaff', '#ffffff00'].forEach((col, i) => k.addColorStop(i * 0.5, col)); fx.fillStyle = k; fx.globalAlpha = first * (0.12 + 0.17 * beat);
        fx.beginPath(); fx.moveTo(-2, 0); fx.lineTo(3, 0); fx.lineTo(m * 0.24, H * 0.56); fx.lineTo(-m * 0.24, H * 0.56); fx.fill(); fx.restore();
        glow(fx, xx, yy, m * 0.26, m * 0.21, '#bcd6ff', first * 0.7); glow(fx, xx, yy, m * 0.24, 3, '#ffffff', first); }
      const base = H * 0.754; glow(fx, x, base, m * 0.64, m * 0.135, c, first * (0.51 + 0.27 * beat));
      for (let i = 0; i < 4; i++) { fx.globalAlpha = first * [0.26, 0.84, 0.35, 0.22][i]; fx.strokeStyle = i === 1 ? '#fff5df' : c; fx.lineWidth = i === 1 ? 2 : 1; fx.beginPath(); fx.ellipse(x, base, m * (0.33 + i * 0.04), m * (0.044 + i * 0.009), 0, 0, 2 * pi); fx.stroke(); } fx.globalAlpha = 1;
      for (const [a, b, d, f] of sparks) { const u = q - 3.91 - a * 0.4; if (u <= 0 || u > 1.8) continue; const px = x + (b > 0.5 ? 1 : -1) * m * (0.36 + (f - 0.4) * u * 0.32), py = base - H * ((0.6 + 0.77 * d) * u - 0.91 * u * u); if (py > base) continue;
        fx.save(); fx.globalAlpha = cl(2.4 - u * 1.7); fx.translate(px, py); fx.rotate(f * 4 + u * 5); fx.fillStyle = f > 0.6 ? c : '#fff8d8'; fx.fillRect(0, 0, 1.3 + 2 * sin(16 * u + a), 2 + 7 * f); fx.restore(); }
      if (full) {
        const pos = s((q - 1.94) / 0.29) * (1 - s((q - 2.75) / 0.27)), club = s((q - 2.82) / 0.32) * (1 - s((q - 3.64) / 0.36));
        const metal = () => { const g = fx.createLinearGradient(0, H * 0.32, 0, H * 0.51); ['#e1ebff', '#ffffff', '#a6b5c5', '#ffffff'].forEach((a, i) => g.addColorStop(i / 3, a)); return g; };
        if (pos > 0) for (let i = 8; i >= 0; i--) word(who.pos, 0.39, H * 0.42 + i + (1 - pos) * 24, pos, i ? '#282d38' : metal(), true);
        if (club > 0) { glow(fx, x, y, m * 0.42, m * 0.45, c, 0.48 * club);
          if (who.crest) { const im = who.crest, r = m * 0.255 * (0.56 + 0.44 * club), k = r / Math.max(im.width, im.height); fx.globalAlpha = club; fx.drawImage(im, x - im.width * k, H * 0.42 - im.height * k, im.width * k * 2, im.height * k * 2); fx.globalAlpha = 1; }
          else for (let i = 8; i >= 0; i--) word(String(who.r), 0.39, H * 0.42 + i, club, i ? '#282d38' : metal(), true); }
        for (let i = 0; i < 3; i++) { const t = q - 1.12 - 0.88 * i, k = s(t / 0.24) * (1 - s((t - 0.73) / 0.22)); if (k > 0 && who.lab[i]) { word(who.lab[i].toUpperCase(), 0.116, H * 0.65 + (1 - k) * 20, k, '#ffffff', true); glow(fx, x, H * 0.705, m * 0.38, 2, c, k); } }
      }
      glow(fx, x, y, m * 0.67, H * 0.45, c, card * 0.35 + beat * 0.48); glow(fx, x, H * 0.49, m * 0.37, H * 0.49, '#fff6dc', beat * 0.95); fx.restore();
    }

    const born = performance.now(); let t0 = 0, skew = 0, last = 0, run = null, snd = [], cue = 0, raf = 0;
    const Q = (ms) => (t0 ? Math.max(0, (ms - t0) / 1000 + skew) : 0);
    const AT = [1.15, 2.03, 2.91, 3.97];
    function frame(ms) {
      if (!alive) return; if (!el.isConnected) return stop();
      raf = requestAnimationFrame(frame);
      const rect = el.clientWidth !== W || el.clientHeight !== H; if (rect) size();
      let q = Q(ms);
      if (!t0) { if (cover && (ms - last >= 30 || spin || ms - born < 700)) { foil(ms / 1000, 0, ms); last = ms; } return; }
      if (!run && q > 1.02) { t0 = ms; skew = 1.02; q = 1.02; }                       // карточка ещё готовится — ждём в самой вспышке
      if (run && !run.intro && q > (cover ? 1.58 : 1.1) && q < 3.6) { skew += 3.6 - q; q = 3.6; cue = 3; }
      if (run && cue < 4 && q >= AT[cue]) { if (cue === 3 || (run.intro && q < AT[cue] + 0.3)) { snd.push(play('beat', cue)); haptic(cue === 3 ? 'ok' : 'tap'); } cue++; }
      if (q >= 1.22 && !inArena) { inArena = true; arena(); }
      if (q < 1.78 && cover) foil(ms / 1000, q, ms); else fx.clearRect(0, 0, W, H);
      if (q > 1.08) lights(q);
      if (run && q >= 3.84 && !run.shown) { run.shown = true; run.card(); }
      if (q > 4.4 && glOn) { glOn = false; free(); }
      if (run && q >= 4.75 && !run.ok) { run.ok = true; run.done(); }
      if (q > 6.3) { cancelAnimationFrame(raf); raf = 0; }
    }
    function free() { pieces.forEach((x) => { x.geo.dispose(); x.mesh.material.dispose(); }); if (map) map.dispose(); if (who && who.tex) who.tex.dispose(); cloth.geometry.dispose(); cloth.material.dispose(); gl.domElement.remove(); gl.dispose(); if (gl.forceContextLoss) gl.forceContextLoss(); }
    function stop() { if (!alive) return; alive = false; cancelAnimationFrame(raf); snd.forEach((n) => { try { if (n) n.stop(); } catch (e) { /* уже кончился */ } }); if (glOn) { glOn = false; free(); } if (run && !run.ok) { run.ok = true; run.done(); } }
    size(); if (cover) try { SFX.tear(); SFX.beat(3); } catch (e) { /* нет звука */ }
    raf = requestAnimationFrame(frame);
    return {
      stop,
      // пак стал реже: оборот и новая обложка на середине
      async level(src, col) { const im = await pic(src); if (im) spin = { at: performance.now(), im, c: col }; },
      tear() { if (t0) return; t0 = performance.now(); skew = cover ? 0 : 1.05; if (cover) { snd.push(play('tear')); haptic('pop'); } },
      // выход карточки: card() зовём, когда пора показать саму карточку; обещание — когда она встала
      async reveal(k, { intro, color: col, card }) {
        const cr = k.crest; const [fl, im] = await Promise.race([Promise.all([intro ? flagPic(k.flag) : null, intro && cr ? pic(cr) : null]), new Promise((r) => setTimeout(() => r([null, null]), 900))]);
        who = { intro: !!intro, tex: fl && glOn ? tx(fl) : null, pos: k.pos || '', r: k.r, crest: im, lab: [k.nat || '', POS[k.pos] || k.pos || '', k.club || 'Рейтинг'] };
        if (inArena && col) c = col; this.tear(); if (col) c = col;
        return new Promise((done) => { run = { intro: !!intro, card, done }; if (!alive) { card(); done(); } });
      },
      skip() { const q = Q(performance.now()); if (run && q > 1.25 && q < 3.62) { skew += 3.62 - q; cue = 3; snd.forEach((n) => { try { if (n) n.stop(); } catch (e) { /* уже кончился */ } }); } },
      calm() { cancelAnimationFrame(raf); raf = 0; fx.clearRect(0, 0, W, H); },
    };
  }
  return { mount, can, play, COL, flagPic };
})();
