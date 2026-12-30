// Первый день в клубе: слова президента, лица команды, первые слова меняют только настроение
'use strict';
require('./seed.js');
const assert = require('assert'), fs = require('fs'), path = require('path'), D = require('../js/careerdata.js'), E = require('../js/careereng.js'), DB = require('../js/data/careerdb.js'), F = require('../js/careerstart.js');
const LOW = new Function(fs.readFileSync(path.join(__dirname, '../js/data/cards-low.js'), 'utf8') + ';return CARDS_LOW')();
E.setWorld(...D.world(LOW.map(([id, name, r, pos, club, lg, nat, , born]) => ({ key: 'L:' + id, name, r, pos, club, lg, nat, born })), DB));
for (const c of ['Динамо Киев', 'Черноморец', 'Барселона']) {
  const s = E.create(c); E.camp(s); assert(F.boss(s).length > 10); const L = F.faces(s); assert.equal(L.length, 3, c); assert.equal(new Set(L.map((x) => x[1].i)).size, 3, 'три разных игрока');
}
for (const k of Object.keys(F.SAY)) {
  const s = E.create('Динамо Киев'), b = s.bud, m = s.mor, h = s.sq.map((p) => p.h).join(); assert(F.say(s, k)); assert.equal(s.bud, b, 'деньги не трогаем'); assert(s.mor !== m || s.sq.map((p) => p.h).join() !== h, k); assert(s.sq.every((p) => p.h >= 0 && p.h <= 100)); assert.equal(F.say(s, k), null, 'второй раз нельзя');
}
assert.equal(F.say(E.create('Динамо Киев'), 'нет'), null);
// у каждого номера лица есть файл
const t = fs.readFileSync(path.join(__dirname, '../js/careermode.js'), 'utf8'), N = JSON.parse(t.match(/const FACES = (\{[^}]+\})/)[1].replace(/(\w+):/g, '"$1":'));
for (const [g, n] of Object.entries(N)) for (let i = 0; i < n; i++) assert(fs.existsSync(path.join(__dirname, `../img/career/f/${g}${i}.webp`)), g + i);
console.log('career-start ok');
