// 02.01: знак дивизиона в объёме для экрана повышения. В списках — готовые картинки img/div/d*.webp, снятые с этого же знака.
'use strict';

const DivBadge = (() => {
  const RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ACC = ['#ff852b', '#ff7524', '#e99544', '#149cfa', '#229df5', '#1877fb', '#ffbd27', '#ffb520', '#ffcb25', '#993dff'];
  const MET = ['#e78d60', '#fba463', '#ffbd7e', '#c5dcf4', '#cbd8f0', '#c1efff', '#ffbe44', '#ffc539', '#ffdd67', '#daf5ff'];
  const cl = (t) => Math.max(0, Math.min(1, t)), ease = (t) => cl(t) ** 2 * (3 - 2 * cl(t)), { PI, sin, cos } = Math;
  function badge(i) {
    const T = THREE, g = new T.Group(), steps = i % 3 + 1, lv = Math.floor(i / 3), B = [[], [], []], N = [[], [], []];
    const ring = (r) => Array.from({ length: 8 }, (_, k) => [r * cos(PI / 8 + k * PI / 4), r * sin(PI / 8 + k * PI / 4)]);
    const plate = (pts, z, th, bv, k = 0) => { const geo = new T.ExtrudeGeometry(new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y))), { depth: th, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelSegments: 3, steps: 1 }); geo.translate(0, 0, z);
      for (const f of geo.attributes.position.array) B[k].push(f); for (const f of geo.attributes.normal.array) N[k].push(f); geo.dispose(); };
    plate(ring(1.86), -0.28, 0.24, 0.065, 1); plate(ring(1.84), -0.02, 0.13, 0.06, 0); plate(ring(1.69), 0.12, 0.06, 0.025, 1); plate(ring(1.61), 0.18, 0.06, 0.026, 2); plate(ring(1.51), 0.235, 0.06, 0.021, 1); plate(ring(1.38), 0.3, 0.055, 0.022, 0); plate(ring(1.3), 0.36, 0.055, 0.018, 1);
    for (const sd of [-1, 1]) {
      for (const j of [-1, 1]) plate([[0.81, 1.67], [1.68, 0.8], [1.68, 0.43], [1.81, 0.51], [1.81, 0.86], [0.91, 1.79], [0.5, 1.79], [0.61, 1.67]].map(([x, y]) => [x * sd, y * j]), 0.17, 0.085, 0.023, 2);
      for (let j = 0; j < 3; j++) { const y = (j - 1) * 0.178; plate([[1.47, y - 0.072], [1.64, y + 0.018], [1.64, y + 0.09], [1.47, y]].map(([x, yy]) => [x * sd, yy]), 0.225, 0.07, 0.009, 0); }
    }
    for (let j = 0; j < steps; j++) { const x = (j - (steps - 1) * 0.5) * 0.4; plate([[x - 0.16, -1.47], [x + 0.07, -1.47], [x + 0.155, -1.29], [x - 0.075, -1.29]], 0.42, 0.032, 0.012, 0); }
    for (const j of [-1, 1]) plate([[-0.31, -0.02], [0, 0.14], [0.31, -0.02], [0.31, -0.12], [0, 0.032], [-0.31, -0.12]].map(([x, y]) => [x, y + 1.43 + j * 0.085]), 0.418, 0.025, 0.012, 0);
    for (let k = 0; k < 3; k++) {
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(B[k], 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(N[k], 3));
      g.add(new T.Mesh(geo, new T.ShaderMaterial({ uniforms: { tint: { value: new T.Color(k === 0 ? MET[i] : k === 1 ? '#253451' : ACC[i]) }, power: { value: k === 1 ? 0.26 : 1 } },
        vertexShader: 'varying vec3 N;varying vec3 P;void main(){N=normalMatrix*normal;P=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec3 N;varying vec3 P;uniform vec3 tint;uniform float power;void main(){vec3 n=normalize(N);float p=.62*P.y+.34*P.x+2.6*n.x+1.85*n.y;float l=.66+.24*sin(3.2*p)+.09*sin(8.*p)+.16*n.y;
          float h=pow(max(0.,cos(p*5.2)),8.)*.38+pow(max(0.,sin(p*3.1)),9.)*.33;gl_FragColor=vec4(tint*(l+.24)+power*(h+.2*abs(n.y)),1.);}` })));
    }
    const cv = document.createElement('canvas'); cv.width = cv.height = 768; const x = cv.getContext('2d');
    x.translate(384, 384); x.scale(256, -256); x.beginPath(); ring(1.299).forEach(([a, b]) => x.lineTo(a, b)); x.closePath(); x.clip(); x.setTransform(1, 0, 0, 1, 0, 0);
    let d = x.createLinearGradient(160, 0, 525, 740); d.addColorStop(0, ACC[i]); d.addColorStop(0.52, ['#993519', '#1047ce', '#132454', '#4b20aa'][lv]); d.addColorStop(1, '#040c23'); x.fillStyle = d; x.fillRect(0, 0, 768, 768);
    for (let n = -6; n < 25; n++) { x.beginPath(); x.moveTo(n * 52, 0); x.lineTo(n * 52 - 335, 768); x.lineWidth = n % 4 ? 3 : 14; x.strokeStyle = '#ffffff0b'; x.stroke(); }
    x.beginPath(); x.moveTo(0, 505); x.lineTo(768, 220); x.lineTo(768, 768); x.lineTo(0, 768); x.fillStyle = '#06124035'; x.fill();
    const fam = '"Inter Tight", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `italic 900 ${i === 0 ? 365 : 505}px ${fam}`;
    d = x.createLinearGradient(0, 170, 0, 558); ['#ffffff', '#ffffff', lv === 2 ? '#ffca56' : '#dceaff', '#fffef9'].forEach((c, j) => d.addColorStop(j / 3, c));
    for (let n = 13; n >= 0; n--) { x.fillStyle = n ? '#061333' : d; x.fillText(String(10 - i), 364, 378 + n); }
    x.font = `900 33px ${fam}`; x.fillStyle = '#fff'; x.fillText(i === 9 ? 'E L I T E' : 'J F C', 384, 602);
    const face = new T.Mesh(new T.PlaneGeometry(3, 3), new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), transparent: true })); face.position.z = 0.444; g.add(face);
    return g;
  }
  const kill = (g) => g.children.forEach((o) => { o.geometry.dispose(); if (o.material.map) o.material.map.dispose(); o.material.dispose(); });

  // экран повышения: старый знак поворачивается и становится новым. o: { i, title, line, prize (html), img(i) → картинка на случай без 3D }
  async function promo(o) {
    const el = document.createElement('div'); el.className = 'dvp'; const c = ACC[o.i], from = Math.max(0, o.i - 1); el.style.setProperty('--tone', c);
    el.innerHTML = `<canvas class="dvp-d"></canvas><b class="dvp-k">Повышение</b><div class="dvp-b"><img src="${o.img(o.i)}" alt=""></div><section><h1>${o.title}</h1><p>${o.line}</p><div class="dvp-w"><span><b>Награда недели</b><small>Теперь больше</small></span>${o.prize}</div><button class="fm-btn gold">Продолжить</button></section>`;
    document.body.appendChild(el); if (typeof Cover !== 'undefined') Cover.on();
    const dust = el.querySelector('canvas'), g = dust.getContext('2d'), host = el.querySelector('.dvp-b'), sec = el.querySelector('section'); let gl = null, A, B, scene, cam, on = true, raf = 0, W, H;
    const shut = () => { if (!on) return; on = false; cancelAnimationFrame(raf); el.classList.add('out'); if (typeof Cover !== 'undefined') Cover.off(); setTimeout(() => { if (gl) { kill(A); kill(B); gl.dispose(); if (gl.forceContextLoss) gl.forceContextLoss(); } el.remove(); }, 260); };
    sec.querySelector('button').onclick = shut;
    if (!RM && typeof Arena3D !== 'undefined' && Arena3D.supported()) try {
      await Promise.race([Arena3D.three(), new Promise((r) => setTimeout(r, 1800))]);
      if (window.THREE && on) { gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(26, 1, 0.1, 60); A = badge(from); B = badge(o.i); scene.add(A, B); host.innerHTML = ''; host.appendChild(gl.domElement); }
    } catch (e) { gl = null; }
    if (!on) return;
    const size = () => { W = el.clientWidth; H = el.clientHeight; const r = Math.min(devicePixelRatio || 1, 2, 1300 / H); dust.width = W * r; dust.height = H * r; g.setTransform(r, 0, 0, r, 0, 0);
      if (gl) { const w = host.clientWidth, h = host.clientHeight; gl.setSize(w * r, h * r, false); cam.aspect = w / h; cam.position.z = Math.max(10, 15.2 / cam.aspect); cam.updateProjectionMatrix(); } }; size();
    const light = (x, y, w, h, col, a) => { g.save(); g.translate(x, y); g.scale(w, h); const d = g.createRadialGradient(0, 0, 0, 0, 0, 1); d.addColorStop(0, col); d.addColorStop(1, col + '00'); g.globalAlpha = cl(a); g.fillStyle = d; g.fillRect(-1, -1, 2, 2); g.restore(); };
    if (RM) { el.classList.add('still'); return; }
    if (typeof PackFoil !== 'undefined') PackFoil.play('up'); haptic('ok'); const t0 = performance.now(); let last = 0, hap = false;
    const frame = (ms) => {
      if (!on) return; raf = requestAnimationFrame(frame); const q = Math.max(0, (ms - t0) / 1000); if (q > 2.6 && ms - last < 32) return; last = ms; if (el.clientWidth !== W || el.clientHeight !== H) size();
      const flip = ease(q / 1.05), hit = sin(PI * ease((q - 0.47) / 0.84)), x = W / 2, y = H * 0.32, w = Math.min(W, H * 0.62), t = ms / 1000; if (!hap && q > 0.53) { hap = true; haptic('ok'); }
      g.clearRect(0, 0, W, H); light(x, y, w * 0.53, H * 0.2, c, 0.26 + hit * 0.42); light(x, H * 0.48, w * 0.34, 14, c, 0.38);
      for (let k = 0; k < 110; k++) { const a = k * 2.3999, l = q - 0.49 - (k % 8) * 0.019; if (l < 0 || l > 2) continue; const r = w * (0.3 + (k % 11) * 0.065) * (1 - Math.exp(-3 * l)); g.save(); g.globalAlpha = cl((2 - l) * 1.25); g.translate(x + cos(a) * r, y + sin(a) * r + H * (0.35 * l * l - 0.2 * l)); g.rotate(a + 5 * l); g.fillStyle = k % 3 ? c : '#e5ff86'; g.fillRect(0, 0, 2.4, 6); g.restore(); }
      if (gl) { A.visible = flip < 0.5; B.visible = !A.visible; const m = A.visible ? A : B; m.rotation.set(0.05 * sin(t * 2), sin(t * 1.52) * 0.25 * (1 - sin(PI * flip)) + PI * flip + (flip >= 0.5 ? PI : 0), 0); m.position.y = 0.05 * sin(t * 2); m.scale.setScalar(1 + hit * 0.1); gl.render(scene, cam); }
      const f = ease((q - 0.47) / 0.41); if (f < 1 || sec.style.opacity !== '1') { sec.style.opacity = f; sec.style.transform = `translateY(${(1 - f) * 20}px)`; }
    };
    frame(t0);
  }
  return { promo };
})();
