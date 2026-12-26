// Калитка тестового сайта (Cloudflare Pages Functions). preview.yml кладёт её в functions/_middleware.js и подставляет ключ.
// Страницы игры открываются только с подписанным пропуском; пропуск выдаёт сервер (/beta) админу и тестерам по личному приглашению.
// На рабочем сайте её нет: он на GitHub Pages и эту папку не использует.
const KEY = '';
const API = 'https://jackson-games-staging.komutatorcisco.workers.dev/beta', APP = 'https://t.me/JacksonGamesbot/preview';
const enc = new TextEncoder(), page = (s) => /^\/($|index(\.html)?$|runner(\.html)?$)|^\/prototypes\/(.*\/)?([^/.]*(\.html)?)?$/.test(s);
async function good(pass) {
  const m = /^(\d+\.(\d+))\.([0-9a-f]{64})$/.exec(pass || ''); if (!KEY || !m || Number(m[2]) < Date.now()) return false;
  const k = await crypto.subtle.importKey('raw', enc.encode(KEY), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  return crypto.subtle.verify('HMAC', k, new Uint8Array(m[3].match(/../g).map((x) => parseInt(x, 16))), enc.encode(m[1]));
}
const html = () => `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><title>Закрытый тест</title>
<script src="https://telegram.org/js/telegram-web-app.js"></script>
<style>*{box-sizing:border-box;margin:0}body{min-height:100vh;display:grid;place-items:center;padding:28px;background:radial-gradient(90% 60% at 50% 0,#26407f,#0b1226 72%);color:#fff;font:500 17px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:center}main{display:grid;justify-items:center;gap:14px;max-width:360px}h1{font-size:27px;line-height:1.15;font-weight:900}p{color:#c3cdec}a{display:none;width:100%;padding:16px;border-radius:16px;background:#c6ff3d;color:#10162a;font-weight:800;text-decoration:none}i{width:34px;height:34px;border:4px solid rgba(255,255,255,.2);border-top-color:#c6ff3d;border-radius:50%;animation:r .8s linear infinite}@keyframes r{to{transform:rotate(1turn)}}.e i{display:none}.e a{display:block}</style></head>
<body><main id="m" data-gate="beta"><i></i><h1 id="h">Открываем игру</h1><p id="p"></p><a id="a" href="${APP}">Открыть в Telegram</a></main><script>
(function(){var W=window.Telegram&&Telegram.WebApp,$=function(i){return document.getElementById(i)},T={none:['Закрытый тест','Игра пока открыта только по личному приглашению.'],taken:['Приглашение уже занято','Эта ссылка личная, её открыл другой человек. Попроси свою.'],other:['Приглашение не для этого аккаунта','Открой ссылку с того аккаунта Telegram, которому её прислали.'],off:['Доступ закрыт','Тест для этого приглашения закончился. Спасибо!'],old:['Ссылка устарела','Она работает один раз и только 10 минут.'],out:['Открой в Telegram','Игра узнаёт тебя по аккаунту Telegram.'],net:['Нет связи','Проверь интернет и открой игру ещё раз.'],ck:['Не получилось войти','Открой игру в приложении Telegram на телефоне или компьютере.']};
function say(k){var t=T[k]||T.none;$('m').className='e';$('h').textContent=t[0];$('p').textContent=t[1];$('a').style.display=k==='out'||k==='ck'?'':'none'}
try{if(W){W.ready();W.expand()}}catch(e){}
var one=/[?&]pc=([A-Za-z0-9]+)/.exec(location.search),init=W&&W.initData;if(!one&&!init)return say('out');
var n=0;try{n=+sessionStorage.getItem('jgb')||0;if(n>2){sessionStorage.removeItem('jgb');return say('ck')}sessionStorage.setItem('jgb',n+1)}catch(e){}
fetch('${API}',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(one?{act:'one',code:one[1]}:{act:'enter',initData:init})}).then(function(r){return r.json()}).then(function(r){if(!r.ok||!r.pass)return say(r.why||'none');return fetch('/beta-in',{method:'POST',credentials:'same-origin',body:r.pass}).then(function(x){if(!x.ok)return say('net');if(one)location.replace('/');else location.reload()})}).catch(function(){say('net')})})();
</script></body></html>`;
export async function onRequest({ request, next }) {
  const url = new URL(request.url);
  if (url.pathname === '/beta-in' && request.method === 'POST') {
    const pass = (await request.text()).slice(0, 200); if (!(await good(pass))) return new Response('no', { status: 403 });
    const age = Math.floor((Number(pass.split('.')[1]) - Date.now()) / 1000);
    return new Response('ok', { headers: { 'set-cookie': `jgb=${pass}; Path=/; Max-Age=${age}; Secure; HttpOnly; SameSite=None; Partitioned`, 'cache-control': 'no-store' } });
  }
  if (!page(url.pathname)) return next();
  const c = /(?:^|;\s*)jgb=([^;]+)/.exec(request.headers.get('cookie') || '');
  if (await good(c && c[1])) { const n = await next(), r = new Response(n.body, n); r.headers.set('cache-control', 'private, no-cache'); return r; }
  return new Response(html(), { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}
