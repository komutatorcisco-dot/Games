// Каталог карточек для рабочего сервера: js/data/catalog.json. Столбцами, чтобы сервер разбирал его за пару миллисекунд:
// k — ключи и n — имена через перенос строки; r, rar, pos, nat — по одному знаку на карточку (код − 48 = рейтинг или номер в списке R, P, N); d — 1, если выпадает из паков.
// Запускать после любой правки карточек: node tools/catalog.js; проверка в тестах: node tools/catalog.js --check
const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path'), OUT = 'js/data/catalog.json';
process.chdir(path.join(__dirname, '..'));
const ctx = { console, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, matchMedia: () => ({ matches: true }), document: { addEventListener() {} }, window: { matchMedia: () => ({ matches: true }) },
  Store: { d: {}, save() {} }, UI: {}, Ui: { get: () => '' }, Release: { weekKey: () => '' }, Day: { key: () => '' }, Coins: { add() {} }, esc: String, addEventListener() {} };
ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['js/players.js', 'js/media.js', 'js/data/fcstats.js', 'js/data/fcpos.js', 'js/positions.js', 'js/data/cards-low.js', 'js/data/cards.js', 'js/economy.js', 'js/cards.js']) vm.runInContext(fs.readFileSync(f, 'utf8'), ctx, { filename: f });
vm.runInContext("globalThis.L = Cards.all().map((c) => [c.key, c.name, c.r, c.rar, c.pos || '', c.club || '', c.nat || '', c.retired || c.sbcOnly || ['jg', 'future', 'forgotten'].includes(c.rar) ? 0 : 1]);", ctx);
const L = ctx.L, uniq = (i) => [...new Set(L.map((x) => x[i]))].sort(), R = uniq(3), P = uniq(4), N = uniq(6), ch = (n) => String.fromCharCode(48 + n), col = (g) => L.map(g).join('');
if (L.some((x) => /\n/.test(x[0] + x[1]))) throw new Error('перенос строки в имени');
const out = JSON.stringify({ c: L.length, R, P, N, r: col((x) => ch(x[2])), rar: col((x) => ch(R.indexOf(x[3]))), pos: col((x) => ch(P.indexOf(x[4]))), nat: col((x) => ch(N.indexOf(x[6]))), d: col((x) => String(x[7])), k: L.map((x) => x[0]).join('\n'), n: L.map((x) => x[1]).join('\n') }) + '\n';
if (process.argv.includes('--check')) { if (fs.readFileSync(OUT, 'utf8').replace(/\r/g, '') !== out) { console.error('js/data/catalog.json устарел: node tools/catalog.js'); process.exit(1); } } else fs.writeFileSync(OUT, out);
console.log('Каталог: ' + ctx.L.length + ' карточек');
