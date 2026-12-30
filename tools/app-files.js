// Список файлов игры без интернета (app/files.json): путь → [отпечаток, размер]. Приложение скачивает по нему и так же узнаёт об обновлениях.
// Запускать после любой правки сайта: node tools/app-files.js. Забыл — тест tests/app-files.test.js не пропустит.
// core — без этого игра не запустится, more — фото и картинки, догружаются следом.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const ROOT = path.join(__dirname, '..');
const DIRS = ['js', 'css', 'fonts', 'vendor', 'img', 'assets3d'], ONE = ['index.html', 'app/index.html', 'app/load.js', 'app/manifest.webmanifest', 'app/icons/180.png', 'app/icons/192.png'];
// в игре без интернета не нужны: оформление ссылок и бота, новости канала, магазин и паки, каталог для сервера, звонки между телефонами
const SKIP = [/^img\/brand\/(?!logo-white\.png|channel\.jpg|mark-lime\.png)/, /^img\/(news|packs|skins|div|leagues|story)\//, /^js\/data\/catalog\.json$/, /^js\/build\.js$/, /^assets3d\/(hero|player)/, /LICENSE|\.md$|\.txt$|\/\./];
const MORE = /^(img\/(players|cards|career|clubs|faces|bg|pen)|assets3d)\//;
function build() {
  const out = { core: {}, more: {} }, all = [];
  const walk = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).forEach((e) => { const p = `${d}/${e.name}`; if (e.isDirectory()) walk(p); else if (!SKIP.some((r) => r.test(p))) all.push(p); });
  DIRS.forEach(walk);
  ONE.concat(all).forEach((p) => { const b = fs.readFileSync(path.join(ROOT, p)); out[MORE.test(p) ? 'more' : 'core'][p] = [crypto.createHash('sha256').update(b).digest('hex').slice(0, 12), b.length]; });
  const v = crypto.createHash('sha256').update(JSON.stringify(out)).digest('hex').slice(0, 10);
  return JSON.stringify({ v, ...out }) + '\n';
}
module.exports = { build };
if (require.main === module) { const s = build(), o = JSON.parse(s), n = (x) => `${Object.keys(x).length} файлов, ${(Object.values(x).reduce((a, f) => a + f[1], 0) / 1048576).toFixed(1)} МБ`; fs.writeFileSync(path.join(ROOT, 'app/files.json'), s); console.log(`app/files.json ${o.v}: главное ${n(o.core)}; фото ${n(o.more)}`); }
