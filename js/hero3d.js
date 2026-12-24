// Звезда команды в 3D на главной (23.11): игрок в форме своего клуба (PlayerKit, assets3d/player.glb) чеканит мяч.
// Отдельный маленький WebGL-холст в .hm-star; ~30 кадров, пауза, когда главная скрыта. Нет WebGL/модели — остаётся карточка.
'use strict';

const Hero3D = (() => {
  let cur = null, heroG = null, heroA = null; // { host, renderer, scene, cam, p, ball, raf, key }
  const ok = () => typeof PlayerKit !== 'undefined' && typeof Arena3D !== 'undefined' && Arena3D.supported() && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  function stop() {
    if (!cur) return;
    cancelAnimationFrame(cur.raf);
    try { if (cur.p.userData.mixer) cur.p.userData.mixer.stopAllAction(); cur.renderer.dispose(); if (cur.renderer.forceContextLoss) cur.renderer.forceContextLoss(); } catch (e) { /* ок */ }
    if (cur.renderer.domElement.parentNode) cur.renderer.domElement.remove();
    cur = null;
  }
  async function mount(host, c) {
    if (!host || !c || !ok()) return;
    if (cur && cur.key === c.key && cur.host === host) return;
    if (cur && cur.key === c.key && cur.renderer) { host.appendChild(cur.renderer.domElement); cur.host = host; host.classList.add('on3d'); return; }
    stop();
    let g; try { await Arena3D.three(); g = await PlayerKit.load(); } catch (e) { return; }
    if (!host.isConnected) return;
    let renderer; try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { return; }
    renderer.setPixelRatio(Math.min(1.6, devicePixelRatio || 1));
    renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
    Object.assign(renderer.domElement.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' });
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 0.7, 0.1, 50);
    scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x203020, 0.9));
    const key = new THREE.DirectionalLight(0xfff4e0, 1.25); key.position.set(2, 4, 5); scene.add(key);
    const back = new THREE.DirectionalLight(0xffd23c, 1.5); back.position.set(-1, 3, -4); scene.add(back);
    // 23.11: модель из матча 3 на 3 (prototypes/shot/assets/hero.glb, «Мбаппе») + чеканка из общей модели:
    // скелеты одинаковые (Mixamo), у записи убираем приставку «mixamorig:» и смещение таза. Нет файла — общая модель.
    let p = null, hasJ = false;
    const act = {}; // клипы программы финтов: имя → { a, dur }
    const jug = THREE.AnimationClip.findByName(g.animations, 'juggle');
    try {
      const hg = await (heroG || (heroG = new Promise((ok, bad) => new THREE.GLTFLoader().load('prototypes/shot/assets/hero.glb', ok, undefined, bad))));
      p = THREE.SkeletonUtils.clone(hg.scene); p.scale.setScalar(1.95); // стопы на газоне; как HERO.scale в матче (prototypes/shot/shot.js)
      p.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
      const mixer = new THREE.AnimationMixer(p); p.userData.mixer = mixer;
      // 20.12: программа финтов — подбросить мяч ногой, чеканка коленями, серия ударов головой, снова колени (по кругу).
      // Записи — со скелета матча (assets3d/hero_anims.json). Касания: колено — заданный миг, голова — сама находится
      // (верхние точки головы). Мяч летит по дуге между касаниями, клипы сменяются с коротким наплывом.
      const A = await (heroA || (heroA = fetch('assets3d/hero_anims.json?v=4').then((r) => r.json())));
      const clip = (n) => { if (!act[n]) { const cl = THREE.AnimationClip.parse(A[n]); const a = mixer.clipAction(cl); a.play(); a.enabled = false; act[n] = { a, dur: cl.duration }; } return act[n]; };
      const KL = ['kneeing_soccerball', [[0.58, 'LeftLeg']]], KR = ['kneeing_soccerball_2', [[0.32, 'RightLeg']]];
      const intro = A.kick_up_soccerball ? [['kick_up_soccerball', [[0.62, 'LeftFoot']]]] : [];
      const loop = [KL, KR, KL, KR, KL, KR].concat(A.header_soccerball_2 ? [['header_soccerball_2', 'Head'], KL, KR] : []);
      p.userData.prog = { clip, intro, loop };
      hasJ = true;
    } catch (e) { p = null; }
    if (!p) { p = PlayerKit.make(g, PlayerKit.forCard(c), 'stand'); hasJ = !!jug; PlayerKit.play(p, hasJ ? 'juggle' : 'idle', { fade: 0, loop: true }); }
    p.rotation.y = 0.35; if (p.userData.lift) p.position.y = p.userData.lift; scene.add(p);
    // мяч: над той ногой, что выше; отскок — по высоте ноги
    const ball = Arena3D.ball ? Arena3D.ball('classic', 0.11) : new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 16), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    if (hasJ) scene.add(ball);
    // расписание: сегменты {a, dur, t0} и касания {t, p} — интро один раз, дальше круг
    const v = new THREE.Vector3(), PR = p.userData.prog || null, OFF = { LeftLeg: [0, 0.13, 0.08], RightLeg: [0, 0.13, 0.08], LeftFoot: [0.02, 0.12, 0.12], Head: [0, 0.27, 0.07] };
    const pose = (a, t) => { Object.values(act).forEach((o) => { o.a.enabled = false; }); a.enabled = true; a.weight = 1; a.time = t; p.userData.mixer.update(0); p.updateMatrixWorld(true); };
    const bonePos = (name, off) => { const b = p.getObjectByName(name); b.getWorldPosition(v); return v.clone().add(new THREE.Vector3(...off)); };
    const build = (list) => { const segs = [], hits = []; let t0 = 0;
      for (const [n, h] of list) { const c = PR.clip(n);
        let ht = [];
        if (h === 'Head') { // верхние точки головы после подъёма — удары
          const ys = []; for (let t = 0; t <= c.dur; t += 1 / 60) { pose(c.a, t); p.getObjectByName('Head').getWorldPosition(v); ys.push([t, v.y]); }
          for (let k = 6; k < ys.length - 6; k++) { const y = ys[k][1]; if (ys.slice(k - 6, k + 7).every((q) => q[1] <= y + 1e-4)) { const lo = Math.min(...ys.slice(Math.max(0, k - 30), k).map((q) => q[1])); if (y - lo > 0.025 && (!ht.length || ys[k][0] - ht[ht.length - 1][0] > 0.3)) ht.push([ys[k][0], 'Head']); } }
        } else ht = h;
        ht.forEach(([t, b]) => { pose(c.a, t); hits.push({ t: t0 + t, b, p: bonePos(b, OFF[b] || [0, 0.1, 0.08]) }); });
        segs.push({ a: c.a, dur: c.dur, t0 }); t0 += c.dur; }
      return { segs, hits, dur: t0 }; };
    const I = PR ? build(PR.intro) : null, Lp = PR ? build(PR.loop) : null;
    let rest = null; if (I && I.segs.length) { pose(I.segs[0].a, 0); rest = bonePos('LeftFoot', [0.05, 0.03, 0.16]); rest.y = 0.11; }
    const seg = !!PR;
    // тень
    const sh = new THREE.Mesh(new THREE.CircleGeometry(0.45, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.005; scene.add(sh);
    host.appendChild(renderer.domElement); host.classList.add('on3d');
    let T = 0;
    let last = performance.now(), by = 0.5, vy = 0, lw = 0, lh = 0;
    cur = { host, renderer, scene, cam, p, ball, key: c.key, raf: 0 };
    const frame = (now) => {
      cur.raf = requestAnimationFrame(frame);
      const h = cur.host;
      if (!h.isConnected || document.hidden || now - last < 32 || !h.getClientRects().length || document.body.classList.contains('ck-on') || (document.body.dataset.scr && document.body.dataset.scr !== 'hub')) return; // главная закрыта другим экраном — не рисуем
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (seg) { // какой клип сейчас (с наплывом 0,18 с от прошлого) и где мяч
        T += dt; const inI = I && T < I.dur, S = inI ? I : Lp, tt = inI ? T : (T - (I ? I.dur : 0)) % Lp.dur;
        let k = S.segs.findIndex((g) => tt < g.t0 + g.dur); if (k < 0) k = S.segs.length - 1;
        const g = S.segs[k], prevG = k > 0 ? S.segs[k - 1] : (!inI && (T - (I ? I.dur : 0)) >= Lp.dur ? Lp.segs[Lp.segs.length - 1] : (inI ? null : (I && I.segs.length ? I.segs[I.segs.length - 1] : null)));
        Object.values(act).forEach((o) => { o.a.enabled = false; });
        const lt = tt - g.t0, w = prevG && prevG.a !== g.a ? Math.min(1, lt / 0.18) : 1;
        g.a.enabled = true; g.a.weight = w; g.a.time = lt;
        if (w < 1) { prevG.a.enabled = true; prevG.a.weight = 1 - w; prevG.a.time = prevG.dur - 0.001; }
        p.userData.mixer.update(0);
        // мяч: до первого касания лежит у ноги; дальше — по дуге от касания к касанию (круг замыкается)
        const H = inI ? I.hits : Lp.hits;
        let pv, nx;
        if (inI) { const i2 = H.findIndex((x) => x.t > tt); if (i2 === 0 || !H.length) { pv = { t: 0, p: rest }; nx = H.length ? H[0] : { t: 1, p: rest }; } else if (i2 < 0) { pv = H[H.length - 1]; nx = { t: I.dur + Lp.hits[0].t, p: Lp.hits[0].p, b: Lp.hits[0].b }; } else { pv = H[i2 - 1]; nx = H[i2]; } }
        else { const i2 = H.findIndex((x) => x.t > tt); nx = i2 < 0 ? { t: H[0].t + Lp.dur, p: H[0].p, b: H[0].b } : H[i2]; pv = i2 <= 0 ? { t: H[H.length - 1].t - (i2 < 0 ? 0 : Lp.dur), p: H[H.length - 1].p, b: H[H.length - 1].b } : H[i2 - 1]; }
        if (pv.p === rest && nx.p !== rest && inI && tt < (H[0] ? H[0].t : 0)) { ball.position.copy(rest); }
        else { const D = Math.max(0.05, nx.t - pv.t), kk = Math.max(0, Math.min(1, (tt - pv.t) / D)); ball.position.lerpVectors(pv.p, nx.p, kk); ball.position.y += (pv.b === 'Head' && nx.b === 'Head' ? 1.3 : 2.6) * D * D * kk * (1 - kk); ball.rotation.x += dt * 8; }
      } else p.userData.mixer.update(dt);
      const W = h.clientWidth || 140, H = h.clientHeight || 200;
      if (W !== lw || H !== lh) { renderer.setSize(W, H, false); lw = W; lh = H; cam.aspect = W / H; cam.updateProjectionMatrix(); }
      cam.position.set(0, 1.15, 5.3); cam.lookAt(0, 1.08, 0); // 20.12: выше и дальше — при ударах головой мяч не уходит за край
      renderer.render(scene, cam);
    };
    cur.raf = requestAnimationFrame(frame);
  }
  return { mount, stop };
})();
