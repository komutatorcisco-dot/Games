// Данные сюжета (js/storydata.js): уровни полные, реплики — от известных персонажей, призы и цели — из допустимых
const fs = require('fs'), assert = require('assert'), vm = require('vm');
const c = {}; vm.createContext(c); vm.runInContext(fs.readFileSync('js/storydata.js', 'utf8') + '\nthis.S = STORY;', c); const S = c.S;
const BONUS = ['corner', 'curve', 'outside', 'through', 'lob', 'pass'];
assert.strictEqual(S.LEVELS.length, S.CHAPTERS.reduce((n, x) => n + x.levels.length, 0));
S.CHAPTERS.forEach((ch, i) => { assert.strictEqual(ch.id, i + 1); assert.ok(ch.t && ch.about); ch.levels.forEach((l, k) => assert.strictEqual(S.LEVELS[ch.from + k], l)); });
S.LEVELS.forEach((l) => {
  assert.ok(l.t && l.d && l.a.length, l.t); assert.ok(BONUS.includes(l.bonus), l.t + ': bonus'); assert.ok(l.par >= 0 && (l.par === 0 || l.a.length > 1), l.t + ': par');
  [...l.a, ...l.o].forEach(([x, z]) => assert.ok(Math.abs(x) <= 34 && z >= 0 && z <= 52, l.t + ': игрок вне поля'));
  assert.ok(l.pre && l.pre.length, l.t + ': нет завязки'); [...l.pre, ...(l.post || [])].forEach(([w, t]) => { assert.ok(S.CAST[w], l.t + ': ' + w); assert.ok(t.length <= 110, l.t + ': длинная реплика'); });
});
Object.keys(S.CAST).forEach((k) => assert.ok(fs.existsSync(`img/story/${k}.webp`), k));
assert.strictEqual(S.LEVELS.length, 40);
// награда истории начисляется без множителя экономики
assert.ok(/Coins\.add\(g\.coins \/ \(typeof Eco/.test(fs.readFileSync('js/fcm.js', 'utf8')));
console.log('story-data ok');
