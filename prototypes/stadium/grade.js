// Сочные цвета для вида сверху: берёт рендер stadium.webp, красит траву свежее, трибуны насыщеннее.
// node prototypes/stadium/grade.js <исходник.webp> <результат.webp>   (нужен playwright)
const fs = require('fs'), { chromium } = require('playwright');
const [, , from, to] = process.argv;
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  const out = await p.evaluate(async (src) => {
    const q = new Image(); q.src = src; await q.decode();
    const c = document.createElement('canvas'); c.width = q.naturalWidth; c.height = q.naturalHeight;
    const g = c.getContext('2d'); g.drawImage(q, 0, 0);
    const I = g.getImageData(0, 0, c.width, c.height), D = I.data, cl = (v) => Math.max(0, Math.min(255, v));
    for (let i = 0; i < D.length; i += 4) {
      let r = D[i], a = D[i + 1], e = D[i + 2];
      // доля «травы»: насколько зелёный выше красного и синего
      const t = Math.max(0, Math.min(1, (a - Math.max(r, e)) / 22));
      const m = r * 0.3 + a * 0.59 + e * 0.11, s = 1.32, l = 1.1;
      const r1 = (m + (r - m) * s) * l, a1 = (m + (a - m) * s) * l, e1 = (m + (e - m) * s) * l;
      const r2 = r * 0.84, a2 = a * 1.25 + 4, e2 = e * 0.84;
      D[i] = cl(r1 + (r2 - r1) * t); D[i + 1] = cl(a1 + (a2 - a1) * t); D[i + 2] = cl(e1 + (e2 - e1) * t);
    }
    g.putImageData(I, 0, 0); return c.toDataURL('image/webp', 0.84);
  }, 'data:image/webp;base64,' + fs.readFileSync(from).toString('base64'));
  fs.writeFileSync(to, Buffer.from(out.split(',')[1], 'base64')); console.log(to, fs.statSync(to).size); await b.close();
})();
