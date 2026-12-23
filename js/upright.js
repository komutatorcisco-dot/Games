// Игра только стоя (23.12, решение пользователя: горизонтальный вид убран). Подключается первым.
// Широкое окно в браузере на компьютере — та же игра в стоячем экране по центру (фрейм того же адреса: сохранения общие).
// Телефон, который повернули боком, и широкое окно Telegram — просьба вернуть стоячий экран (класс lying, css/land.css).
(function () {
  var de = document.documentElement, top = window.top === window, tg = /tgWebApp/.test(location.hash + location.search) || !!window.TelegramWebviewProxy;
  var touch = window.matchMedia && matchMedia('(pointer: coarse)').matches, wide = function () { return innerWidth > innerHeight * 1.05; };
  if (top && !tg && !touch && wide() && innerHeight > 480) {
    var url = location.pathname + (location.search ? location.search + '&' : '?') + 'up=1' + location.hash; window.stop(); // дальше страницу не грузим — она откроется во фрейме
    de.innerHTML = '<head><meta charset="utf-8"><title>Jackson Games</title><style>html,body{margin:0;height:100%;background:radial-gradient(90% 70% at 50% 40%,#1c3166,#070d1c 75%)}iframe{display:block;width:min(100vw,calc(100vh * .5));height:100vh;margin:0 auto;border:0;background:#070d1c;box-shadow:0 0 60px rgba(0,0,0,.6)}</style></head><body></body>';
    var f = document.createElement('iframe'); f.allow = 'autoplay; clipboard-write; fullscreen'; f.src = url; document.body.appendChild(f); window.__jgShell = true; return;
  }
  function check() {
    var a = document.activeElement, typing = a && /^(INPUT|TEXTAREA)$/.test(a.tagName); // клавиатура сжимает экран — это не поворот
    var lying = wide() && !typing && !(touch && screen.width < screen.height && !/landscape/.test((screen.orientation || {}).type || ''));
    de.classList.toggle('lying', lying);
    if (lying && !touch) { var t = document.getElementById('rot-t'), d = document.getElementById('rot-d'); if (t) { t.textContent = 'Сделай окно уже'; d.textContent = 'Игра теперь только стоя, как на телефоне'; } }
  }
  addEventListener('resize', check); document.addEventListener('DOMContentLoaded', check); document.addEventListener('focusout', function () { setTimeout(check, 400); });
})();
