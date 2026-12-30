// Случайность в проверках карьеры повторяемая: упало здесь — упадёт и у тебя. Другие случаи: SEED=17 node tests/career-mode.test.js
'use strict';
let a = (+process.env.SEED || 1) * 0x9E3779B1 >>> 0;
Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
