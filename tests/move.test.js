// Счётчики в js/move.js: число по дороге записано так же, как начальное и конечное, без «NaN» и чужих единиц
const assert = require('assert'); global.matchMedia = () => ({ matches: false }); global.document = { addEventListener() {} }; global.Element = class {};
const M = require('../js/move.js'), at = (a, b, q) => { const x = M.read(a), y = M.read(b); return M.word(x.v + (y.v - x.v) * q, x, y); };
assert.strictEqual(at('7,5 млн €', '6,9 млн €', 0.5), '7,2 млн €'); assert.strictEqual(at('950 тыс. €', '7,5 млн €', 0.5), '4,2 млн €'); assert.strictEqual(at('500', '1900', 0.5), '1200'); assert.strictEqual(at('1 200', '1 400', 0.5), '1 300'); assert.strictEqual(at('800 €', '2 тыс. €', 0.1), '920 €');
assert.strictEqual(M.read('без торга'), null); [['0', '10'], ['1 млрд €', '900 млн €'], ['+5%', '+12%']].forEach(([a, b]) => { for (let q = 0; q <= 1; q += 0.1) assert.ok(!/NaN|undefined/.test(at(a, b, q))); });
console.log('move ok');
