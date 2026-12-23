// Проверка сюжета: каждый уровень из js/storydata.js должен проходиться, и три звезды должны быть достижимы.
// Играет случайный бот в prototypes/hero (window.__hero.sim — без кадров). Запуск: python3 -m http.server 8765, затем
// node tools/story-check.js [номера уровней]; PART=1/4 — только четверть уровней (части можно запускать рядом).
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 200, height: 400 } }); p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto((process.env.BASE || 'http://localhost:8765') + '/prototypes/hero/index.html'); await p.waitForFunction(() => window.__hero && document.querySelector('#boot').classList.contains('off'), null, { timeout: 60000 });
  await p.evaluate(() => { window.requestAnimationFrame = () => 0; }); // кадры не нужны
  const n = await p.evaluate(() => __hero.STORY.LEVELS.length), [pi, pn] = (process.env.PART || '1/1').split('/').map(Number), only = process.argv.slice(2); let bad = 0;
  for (let lv = 0; lv < n; lv++) {
    if ((only.length && !only.includes(String(lv + 1))) || lv % pn !== pi - 1) continue;
    const r = await p.evaluate(([lv, ms]) => {
      const H = __hero, L = H.STORY.LEVELS[lv], rnd = (a, b) => a + Math.random() * (b - a), t0 = performance.now(); const stat = { n: 0, goal: 0, par: 0, bonus: 0, three: 0, cut: 0, save: 0, shots: 0 };
      const seg = (a, b, bend) => { const out = [], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, k = Math.max(6, Math.ceil(l / 1.2)); for (let i = 1; i <= k; i++) { const u = i / k, s = Math.sin(Math.PI * u) * bend; out.push([a[0] + dx * u - (dz / l) * s, a[1] + dz * u + (dx / l) * s]); } return out; };
      const first = H.sim(lv, []);
      while (performance.now() - t0 < ms && stat.three < 5) {
        const plays = []; let st = first; const passes = Math.floor(rnd(0, L.par + 1.4));
        for (let k = 0; k <= passes; k++) {
          const b0 = st.ball; let pl;
          if (k === passes) { const x = rnd(1.8, 3.6) * (Math.random() < 0.5 ? -1 : 1); pl = { shot: [x, rnd(0.2, 2.3)], pts: seg(b0, [x, 0.2], Math.random() < 0.35 ? 0 : rnd(-5, 5)) }; }
          else { const c = st.us.map((u, i) => i).filter((i) => i !== st.holder), m = c[(Math.random() * c.length) | 0]; if (m === undefined) break; const u = st.us[m], thr = Math.random() < 0.4, to = thr ? [u[0] + rnd(-5, 5), Math.max(5, u[1] - rnd(3, 8))] : u.slice(); pl = { m: thr ? undefined : m, lob: Math.random() < 0.3, pts: seg(b0, to, Math.random() < 0.4 ? 0 : rnd(-4, 4)) }; }
          plays.push(pl); st = H.sim(lv, plays); if (st.end !== 'aim') break;
        }
        stat.n++; if (st.gk) stat.shots++; if (st.end === 'cut') stat.cut++; if (st.end === 'save') stat.save++; if (st.end === 'goal') { stat.goal++; if (st.par) stat.par++; if (st.bonus) stat.bonus++; if (st.par && st.bonus) stat.three++; }
      }
      return { t: L.t, ...stat };
    }, [lv, +process.env.MS || 9000]);
    const ok = r.goal && r.three; if (!ok) bad++; console.log(`${ok ? 'ok ' : 'BAD'} ${String(lv + 1).padStart(2)} ${r.t.padEnd(22)} попыток ${r.n}, гол ${r.goal}, перехват ${r.cut}, сейв ${r.save} из ${r.shots}, по пасам ${r.par}, бонус ${r.bonus}, 3★ ${r.three}`);
  }
  await b.close(); process.exit(bad ? 1 : 0);
})();
