// Проверка сюжета (22.12): каждый уровень из js/storydata.js должен проходиться, и три звезды должны быть достижимы.
// Играет случайный бот в prototypes/hero (window.__hero.sim — без кадров). Запуск: python3 -m http.server 8765, затем node tools/story-check.js [номера уровней]
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 300, height: 600 } }); p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto('http://localhost:8765/prototypes/hero/index.html'); await p.waitForFunction(() => window.__hero && document.querySelector('#boot').classList.contains('off'), null, { timeout: 60000 });
  await p.evaluate(() => { window.requestAnimationFrame = () => 0; }); // кадры не нужны
  const n = await p.evaluate(() => __hero.STORY.LEVELS.length); let bad = 0;
  for (let lv = 0; lv < n; lv++) {
    if (process.argv[2] && !process.argv.slice(2).includes(String(lv + 1))) continue;
    const r = await p.evaluate((lv) => {
      const H = __hero, L = H.STORY.LEVELS[lv], rnd = (a, b) => a + Math.random() * (b - a), t0 = performance.now(); const stat = { n: 0, goal: 0, par: 0, bonus: 0, three: 0, best: null };
      const seg = (a, b, bend) => { const out = [], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, k = Math.max(5, Math.ceil(l / 1.2)); for (let i = 1; i <= k; i++) { const u = i / k, s = Math.sin(Math.PI * u) * bend; out.push([a[0] + dx * u - (dz / l) * s, a[1] + dz * u + (dx / l) * s]); } return out; };
      while (performance.now() - t0 < 9000 && stat.three < 3) {
        const plays = []; let st = { end: 'aim', holder: 0, ball: L.a[0].slice(), us: L.a }; const passes = Math.floor(rnd(0, L.par + 1.6));
        for (let k = 0; k <= passes; k++) {
          const shot = k === passes, b0 = st.ball; let to, bend = 0, dur = 600;
          if (shot) { to = [rnd(2.3, 3.45) * (Math.random() < 0.5 ? -1 : 1), 0.5]; bend = Math.random() < 0.4 ? 0 : rnd(-6, 6); }
          else { const c = st.us.map((u, i) => i).filter((i) => i !== st.holder), m = st.us[c[(Math.random() * c.length) | 0]]; if (!m) break; const thr = Math.random() < 0.5; to = thr ? [m[0] + rnd(-6, 6), Math.max(5, m[1] - rnd(4, 9))] : m.slice(); bend = Math.random() < 0.5 ? 0 : rnd(-4, 4); dur = Math.random() < 0.4 ? 200 : 600; }
          plays.push([seg(b0, to, bend), dur]); st = H.sim(lv, plays); if (st.end !== 'aim') break;
        }
        stat.n++; if (st.end === 'goal') { stat.goal++; if (st.par) stat.par++; if (st.bonus) stat.bonus++; if (st.par && st.bonus) stat.three++; }
      }
      return { t: L.t, ...stat };
    }, lv);
    const ok = r.goal && r.three; if (!ok) bad++; console.log(`${ok ? 'ok ' : 'BAD'} ${String(lv + 1).padStart(2)} ${r.t.padEnd(22)} попыток ${r.n}, гол ${r.goal}, по пасам ${r.par}, бонус ${r.bonus}, 3★ ${r.three}`);
  }
  await b.close(); process.exit(bad ? 1 : 0);
})();
