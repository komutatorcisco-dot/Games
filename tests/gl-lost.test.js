// Телефон отобрал графику: мёртвый холст не используем, пробный сразу отпускаем; облако не ответило — чужое сохранение не берём.
const fs = require('fs'), assert = require('assert'), R = (f) => fs.readFileSync(f, 'utf8');
for (const f of ['js/career3d.js', 'js/careerlive.js']) { const s = R(f), b = s.slice(s.indexOf('function rend()')).slice(0, 420); assert(/isContextLost|dead\(\)/.test(b), `${f}: проверка перед рисованием`); }
assert(/c3lost/.test(R('js/career3d.js')) && /addEventListener\('c3lost'/.test(R('js/careermode.js')), 'сцена собирается заново');
const A = R('js/arena3d.js'); assert(/WEBGL_lose_context/.test(A) && /__lite && !window\.__started/.test(A)); assert(/window\.__started = true/.test(R('index.html')));
assert(/if \(!m\) return null;/.test(R('js/core.js')), 'молчание облака — не первый запуск'); console.log('gl-lost ok');
