// Имена классов: полноэкранные сцены и окна карьеры не должны менять друг другу вид.
// Новая сцена со своим «.xx9 {…}» молча ломала старое окно с таким же именем (кнопка «Войти в клуб», стол переговоров).
const assert = require('assert'), fs = require('fs'), dir = __dirname + '/../', css = fs.readFileSync(dir + 'css/career.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const base = new Set(); for (const m of css.matchAll(/([^{}]+)\{[^{}]*\}/g)) m[1].split(',').forEach((s) => { const c = /^\s*(?:\.ck )?\.([\w-]+)\s*$/.exec(s); if (c) base.add(c[1]); });
const use = {}; fs.readdirSync(dir + 'js').filter((f) => /^(career|match11).*\.js$/.test(f)).forEach((f) => { for (const m of fs.readFileSync(dir + 'js/' + f, 'utf8').matchAll(/class="([^"$]*)/g)) m[1].split(/\s+/).filter(Boolean).forEach((c) => { (use[c] = use[c] || new Set()).add(f); }); });
// общие детали, которые нарочно используются в нескольких файлах
const SHARED = new Set(['an9', 'bs9', 'cm-fc', 'dk27', 'on', 'sp27', 'wh9', 'two', 'three', 'st27h', 'k27', 'ht9', 'ft30', 'hn37', 'hr37', 'ro67']);
const bad = Object.keys(use).filter((c) => use[c].size > 1 && base.has(c) && !SHARED.has(c) && c.length > 1 && !/^(ck|cm|pt|hb)-/.test(c)); assert.deepStrictEqual(bad.map((c) => `${c}: ${[...use[c]].join(', ')}`), [], 'одно имя класса в разных файлах');
console.log('career-css ok');
