// Картинки режимов для «Играть» (20.12): кадры из 3D-сцены «Голевого момента» (prototypes/hero, ?poster).
// Запуск: python3 -m http.server 8765 в корне сайта, затем node tools/art/posters/render.js → img/fcm/poster-*.webp
const { chromium } = require('playwright'); const fs = require('fs'); const { execFileSync } = require('child_process');
const PI = Math.PI, R = 0.11;
const SHOTS = {
  three: { us: [[-2, 20, 'jog', 0.3, PI], [4, 16.5, 'jog', 0.55, PI + 0.35], [0.5, 24, 'jog', 0.1, PI - 0.2]], them: [[-1.5, 13, 'jog', 0.4, 0.2], [3, 10.5, 'idle', 0, -0.2]], ball: [-1.5, R, 19.1], cam: { p: [6, 3.2, 29], l: [0.5, 1, 15], fov: 40 } },
  hero: { us: [[1.2, 18.4, 'strike', 0.47, PI - 0.1]], them: [[-1, 12, 'idle', 1, 0.1]], gk: [-1.2, 0.8, 'dive', 1.0, 0], gkScaleX: -1, ball: [2.3, 0.9, 12.5], line: [[1.2, 17.6], [2.4, 13], [2.2, 8], [0.4, 3.5], [-2.2, 0]], cam: { p: [5.5, 4.2, 26], l: [0, 1, 7], fov: 40 } },
  mom: { us: [[0.4, 19.2, 'strike', 0.47, PI + 0.05]], them: [], ball: [0.15, 0.35, 17.7], cam: { p: [3.2, 1.35, 22.4], l: [-0.3, 1.0, 15], fov: 44 } },
  eleven: { us: [[-6, 24, 'jog', 0.1, PI], [5, 22, 'jog', 0.4, PI], [-1, 18, 'jog', 0.2, PI], [7, 15, 'jog', 0.6, PI + 0.4]], them: [[-4, 16, 'jog', 0.3, 0], [2, 13, 'idle', 0, 0], [6, 11, 'jog', 0.5, 0.3]], ball: [-0.6, R, 17.3], cam: { p: [4, 9, 35], l: [0, 0.5, 14], fov: 40 } },
  mgr: { us: [[-10, 26, 'idle', 0, PI], [10, 26, 'idle', 1, PI], [-5, 20, 'idle', 2, PI], [5, 20, 'idle', 3, PI], [0, 14, 'idle', 4, PI]], them: [[-6, 10, 'idle', 0, 0], [6, 10, 'idle', 2, 0]], ball: [0, R, 14.8], cam: { p: [0, 34, 30], l: [0, 0, 17], fov: 45 } },
  train: { us: [[0, 12, 'pass', 0.4, PI - 0.4]], them: [], ball: [-0.3, 0.2, 11.2], cam: { p: [3.4, 1.6, 16], l: [-0.5, 1, 9], fov: 44 } },
  // обложки глав «Истории» → img/story/ch1..4.webp
  ch1: { theme: 1, out: 'img/story/ch1.webp', us: [[-1.4, 13, 'jog', 0.3, PI - 0.3], [3.4, 9.5, 'idle', 1, PI]], them: [[0.6, 8.2, 'jog', 0.4, 0.2]], ball: [-1, R, 11.9], cam: { p: [3.2, 1.7, 21], l: [-0.6, 3.6, 2], fov: 42 } },
  ch2: { theme: 2, out: 'img/story/ch2.webp', us: [[2.2, 13, 'strike', 0.47, PI + 0.2]], them: [[-1.2, 8.5, 'idle', 1, 0], [-0.2, 8.4, 'idle', 2, 0]], ball: [1.6, 0.5, 11.2], cam: { p: [5, 1.8, 21], l: [-1.4, 3.8, 2], fov: 42 } },
  ch3: { theme: 3, out: 'img/story/ch3.webp', us: [[-2, 12, 'jog', 0.5, PI + 0.4]], them: [[0.8, 9, 'jog', 0.2, -0.4]], gk: [1, 0.8, 'dive', 0.9, 0], ball: [-1.3, R, 11], cam: { p: [-4.6, 1.7, 20], l: [1.4, 4, 2], fov: 42 } },
  ch4: { theme: 4, out: 'img/story/ch4.webp', us: [[0, 13.5, 'jog', 0.3, PI], [-3.2, 11, 'jog', 0.6, PI - 0.2]], them: [[2.8, 9.8, 'jog', 0.1, 0.3]], ball: [0.3, R, 12.4], cam: { p: [2.6, 1.6, 21.5], l: [-0.2, 4.6, 2], fov: 44 } },
};
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 600, height: 600 } });
  await p.goto('http://localhost:8765/prototypes/hero/index.html'); await p.waitForTimeout(9000);
  for (const [name, cfg] of Object.entries(SHOTS)) {
    if (process.argv[2] && !process.argv.slice(2).includes(name)) continue;
    await p.evaluate((c) => window.__hero.poster(c), cfg); await p.waitForTimeout(1200);
    const png = `/tmp/poster-${name}.png`; await p.screenshot({ path: png });
    execFileSync('python3', ['-I', '-c', `from PIL import Image; Image.open('${png}').convert('RGB').save('${cfg.out || `img/fcm/poster-${name}.webp`}', quality=84)`]);
    console.log('poster', name);
  }
  await b.close();
})();
