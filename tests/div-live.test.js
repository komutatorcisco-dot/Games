// Дивизионы играют только с живым соперником: ни кнопки бота, ни запасного компьютера в поиске.
const fs = require('node:fs'), assert = require('node:assert/strict');
const d = fs.readFileSync('js/division.js', 'utf8'), o = fs.readFileSync('js/online.js', 'utf8');
const call = d.slice(d.indexOf('Online.open(V'), d.indexOf('onReady'));
assert.match(call, /live: true/); assert.doesNotMatch(call, /bot:|quick:/); assert.doesNotMatch(d, /botOpp|offline\(/);
const wait = o.slice(o.indexOf('function wait('), o.indexOf('function fail(')); assert.doesNotMatch(wait, /data-on="bot"/);
assert.ok(o.indexOf('o.live && ms < 300000') < o.indexOf('data-on="bot"'), 'живой поиск не доходит до предложения бота');
console.log('Дивизионы: только живой соперник');
