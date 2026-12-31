// «Игрок дня» виден в мини-играх, состояние дня считается верно, суммы на экране равны настоящим
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), R = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const fcm = R('js/fcm.js'), html = R('index.html'), src = R('js/daily.js');
assert.ok(/gx-day[^`]*data-act="dly"/.test(fcm), 'плитка в мини-играх'); ['dly-name', 'dly-photo', 'dly-clues', 'dly-result'].forEach((id) => assert.ok(html.includes(`id="${id}"`), id)); assert.ok(/css\/daily\.css\?v=/.test(html));
const day = (n = 0) => new Date(Date.now() + 3 * 3600e3 + n * 864e5).toISOString().slice(0, 10);
const Store = { d: { dly: { day: day(-1), ev: ['w'], level: 1, done: true, won: true, streak: 3, best: 3, lastWin: day(-1), tries: 6, guessed: [] } }, save() {} };
const Daily = new Function('Store', 'Eco', src + ';return Daily')(Store, { K: () => 10 });
let s = Daily.state(); assert.deepStrictEqual([s.done, s.begun, s.streak], [false, false, 3], 'новый день: снова можно играть, серия цела');
Store.d.dly.lastWin = day(-3); assert.strictEqual(Daily.state().streak, 0, 'пропустил день: серии нет');
Object.assign(Store.d.dly, { ev: ['h', 'w'], done: true, won: true, level: 2 }); s = Daily.state(); assert.deepStrictEqual([s.done, s.won, s.level], [true, true, 2]);
assert.ok(src.includes('money(REWARD[s.level])') && src.includes('money(RETRY_COST)'), 'показываем столько, сколько начислим и спишем');
console.log('daily-player ok');
