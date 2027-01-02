// Статистика карточек: голы и передачи совпадают с событиями матча, чужие и учебные матчи не считаются.
'use strict';
const assert = require('assert');
global.Store = { d: { div: { w: 5, dr: 1, l: 2 }, cards: { own: { a1: 1, a9: 1 } } }, save() {} };
const C = require('../js/cstat.js');
const xi = Array.from({ length: 11 }, (_, i) => ({ name: 'И ' + i, key: 'a' + i, r: 70 + i })), M = { T: [{ xi }, { xi: xi.map((p) => ({ ...p, key: 'b' + p.key })) }], ev: [{ s: 0, k: 'goal', i: 9, as: 7, min: 10 }, { s: 0, k: 'goal', i: 9, as: 9, min: 20 }, { s: 1, k: 'goal', i: 9, as: 7, min: 30 }, { s: 0, k: 'save', i: 8, as: 7, min: 40 }] };
C.add({ score: [2, 1], M, me: 0 }, { k: 'Дивизионы', n: 'Соперник' });
assert.deepStrictEqual([C.of('a9').g, C.of('a7').a, C.of('a9').a, C.of('a8').g, C.of('a9').b, C.of('a0').cs], [2, 1, 0, 0, 1, 0]);
assert.deepStrictEqual([C.S().t.w, C.S().t.gf, C.S().t.ga, C.S().last.length], [6, 2, 1, 1], 'прежние победы дивизионов остались в счёте');
C.add({ score: [1, 2], M, me: 1 }, {}); assert.strictEqual(C.of('a9').m, 1, 'состав не из своих карточек не считается');
C.add({ score: [0, 0], M: { ...M, ev: [] }, me: 0 }, { win: false }); assert.deepStrictEqual([C.S().t.l, C.of('a0').cs, C.of('a0').m], [3, 1, 2]);
C.quit({}); assert.deepStrictEqual([C.S().t.l, C.of('a0').m], [4, 2]);
console.log('cstat ok');
