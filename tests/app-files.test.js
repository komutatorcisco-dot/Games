// Игра без интернета: список файлов совпадает с сайтом, всё нужное для запуска в нём есть, запуск и выкладка на месте.
const fs = require('node:fs'), assert = require('node:assert/strict'), { build } = require('../tools/app-files.js');
assert.equal(fs.readFileSync('app/files.json', 'utf8'), build(), 'app/files.json устарел: запусти node tools/app-files.js');
const L = JSON.parse(fs.readFileSync('app/files.json', 'utf8')), has = (p) => L.core[p] || L.more[p], ix = fs.readFileSync('index.html', 'utf8');
[...ix.matchAll(/(?:src|href)="((?:js|css|vendor)\/[^"?]+)/g)].map((m) => m[1]).filter((p) => p !== 'js/build.js').forEach((p) => assert.ok(L.core[p], `нет в списке: ${p}`));
fs.readdirSync('js').filter((f) => f.endsWith('.js')).forEach((f) => [...fs.readFileSync(`js/${f}`, 'utf8').matchAll(/\.src = '(js\/[^'?]+|vendor\/[^'?]+)/g)].forEach((m) => assert.ok(L.core[m[1]], `${f} догружает ${m[1]}, а в списке его нет`)));
['img/career', 'img/players', 'img/clubs', 'img/cards', 'img/games'].forEach((d) => { const w = (p) => fs.readdirSync(p, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? w(`${p}/${e.name}`) : assert.ok(has(`${p}/${e.name}`), `${p}/${e.name}`))); w(d); });
const size = (o) => Object.values(o).reduce((a, f) => a + f[1], 0) / 1048576; assert.ok(size(L.core) + size(L.more) < 80, 'приложение больше 80 МБ');
const m = JSON.parse(fs.readFileSync('app/manifest.webmanifest', 'utf8')); m.icons.forEach((i) => assert.ok(fs.existsSync('app/' + i.src))); assert.equal(m.scope, '../');
assert.match(fs.readFileSync('.github/workflows/preview.yml', 'utf8'), /cp -r [^\n]* app sw\.js site\//); assert.ok(!/js\/config\.js/.test(fs.readFileSync('app/index.html', 'utf8')));
console.log(`App files: ${Object.keys(L.core).length + Object.keys(L.more).length} files, ${(size(L.core) + size(L.more)).toFixed(1)} MB, list is current`);
