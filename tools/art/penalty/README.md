Картинки пенальти (`img/pen`, показывает `js/penart.js`).
1. В пустую папку положить `r.html`, `render.js`, `pack.py`, `assets3d/squad-hi.glb`, `prototypes/shot/assets/{player.glb,ball.glb,grass3.webp}`, выполнить `npm i three@0.170`, `mkdir out`, раздать папку на порту 8791.
2. `node render.js a`, `node render.js b`, `node render.js kick`, затем `python3 pack.py` — файлы в `out/`; данные из `out/pen.json` вставить в `DATA` в `js/penart.js`.
Авторы моделей и движений: `prototypes/shot/CREDITS.md`.
