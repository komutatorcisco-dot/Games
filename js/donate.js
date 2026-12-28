// Донат звёздами Telegram (Stars). Счёт создаёт наш сервер (server/worker.js), игра открывает его в Telegram.
// За донат — рамка «Спонсор» и спасибо от бота. Пока сервер не подключён (CONFIG.api пуст), кнопки не показываются.
'use strict';

const Donate = (() => {
  // суммы те же, что принимает сервер (ALLOWED в server/worker.js)
  const AMOUNTS = [[50, 'Угостить кофе'], [100, 'Новый мяч'], [250, 'Форма команде'], [500, 'Вынести кубок']];
  let host = null, sel = 100, busy = false;
  let gid = 0;
  const star = (w, id = 'dnG' + ++gid) => `<svg class="dn-s" width="${w}" height="${w}" viewBox="0 0 48 48" aria-hidden="true"><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe58c"/><stop offset=".55" stop-color="#ffc53a"/><stop offset="1" stop-color="#ee9518"/></linearGradient><path d="M24 4.5c1.2 0 2.2.7 2.7 1.8l4.4 9.6 10.4 1.3c2.5.3 3.5 3.3 1.7 5l-7.7 7.2 2 10.4c.5 2.4-2.1 4.3-4.2 3.1L24 37.8l-9.3 5.1c-2.1 1.2-4.7-.7-4.2-3.1l2-10.4-7.7-7.2c-1.8-1.7-.8-4.7 1.7-5l10.4-1.3 4.4-9.6c.5-1.1 1.5-1.8 2.7-1.8z" fill="url(#${id})"/><path d="M24 8.5l-4.6 10-9.6 1.2c5.700.3 11-1.600 14.200-6.200z" fill="#fff" opacity=".45"/></svg>`;
  function close() { if (!host) return; const h = host; host = null; h.classList.add('out'); document.removeEventListener('keydown', onKey); setTimeout(() => h.remove(), 180); }
  function onKey(e) { if (e.key === 'Escape') close(); }
  function show(html) {
    if (host) host.remove(); else document.addEventListener('keydown', onKey);
    host = document.createElement('div'); host.className = 'dn30'; host.innerHTML = `<section role="dialog" aria-modal="true" aria-label="Поддержка канала"><button class="dn-x" data-dn="x" aria-label="Закрыть">✕</button>${html}</section>`;
    host.addEventListener('click', (e) => {
      e.stopPropagation(); if (e.target === host) return close(); const b = e.target.closest('[data-dn]'); if (!b) return; const v = b.dataset.dn;
      if (v === 'x') close(); else if (v === 'go') pay(ready() && !api() ? 0 : sel); else { sel = +v; host.querySelectorAll('.dn-a button').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); host.querySelector('.dn-go b').textContent = `Поддержать на ${sel}`; if (typeof haptic === 'function') haptic('tap'); }
    });
    document.body.appendChild(host);
  }
  const ava = () => { const u = Store.d.user || {}; return `<span class="dn-ava">${u.emoji && u.emoji !== '⚽' ? esc(u.emoji) : '<img src="img/ui3d/ball.webp" alt="">'}</span>`; };
  const api = () => CONFIG.api || CONFIG.donateApi || '';
  const ready = () => !!(api() || CONFIG.donateUrl);

  function thank(stars) {
    const u = Store.d.user;
    u.donor = (u.donor || 0) + stars;
    Store.d.shop.owned['frame:sponsor'] = true;
    Store.d.shop.frame = 'sponsor';
    Store.save();
    if (typeof Shop !== 'undefined') Shop.apply();
    confetti(); Sound.play('goal');
    show(`<div class="dn-top">${ava()}</div><h2>Спасибо!</h2><p>${stars} звёзд помогут делать игры дальше. Золотая рамка «Спонсор» уже на твоём профиле.</p><button class="dn-go" data-dn="x"><b>Круто</b></button>`);
  }

  async function pay(stars) {
    if (typeof CONFIG !== 'undefined' && CONFIG.stage) { toast('В превью покупки отключены — это проверочная версия'); return; }
    const base = api();
    if (base && TG && TG.openInvoice && stars > 0) {
      if (busy) return; busy = true; // двойное нажатие не открывает два счёта
      try {
        const nick = encodeURIComponent((Store.d.user && Store.d.user.nick) || '');
        const r = await fetch(`${base}/invoice?stars=${stars}&nick=${nick}`).then((x) => x.json());
        if (!r.ok) throw new Error(r.error || 'invoice');
        close();
        TG.openInvoice(r.link, (status) => {
          if (status === 'paid') thank(stars);
          else if (status === 'failed') toast('Платёж не прошёл');
        });
      } catch (e) { toast(`Не получилось открыть оплату${e && e.message && e.message !== 'invoice' ? `: ${e.message}` : ''}. Попробуй позже`); } finally { busy = false; }
      return;
    }
    if (CONFIG.donateUrl) { try { TG && TG.openLink ? TG.openLink(CONFIG.donateUrl) : window.open(CONFIG.donateUrl, '_blank'); } catch (e) { window.open(CONFIG.donateUrl, '_blank'); } return; }
    toast('Открой игры в Telegram, чтобы поддержать звёздами');
  }

  function open() {
    const u = Store.d.user || {}, stars = !!api(); // есть сервер — выбираем сумму в звёздах, иначе запасная ссылка
    if (!ready()) return;
    show(`<div class="dn-top">${star(92)}</div><h2>Поддержать канал</h2><p>Игры бесплатные и без рекламы. Звёзды идут «Старикам Джексонам» на новые режимы.</p>
      ${stars ? `<div class="dn-a">${AMOUNTS.map(([n, x]) => `<button class="${n === sel ? 'on' : ''}" data-dn="${n}" aria-pressed="${n === sel}"><span><b>${n}</b>${star(24)}</span><small>${x}</small></button>`).join('')}</div>` : ''}
      <div class="dn-gift">${ava()}<span><b>${u.donor ? `Ты уже поддержал на ${u.donor}` : 'Рамка «Спонсор»'}</b><small>${u.donor ? 'Спасибо, это правда помогает' : 'Золотая, в подарок за любую сумму'}</small></span></div>
      <button class="dn-go" data-dn="go"><b>${stars ? `Поддержать на ${sel}` : 'Поддержать'}</b>${stars ? star(24) : ''}</button>`);
  }
  // тонкая золотая полоса на главной
  const strip = () => (ready() ? `<button class="dn-st" data-act="donate">${star(30)}<b>Поддержать канал</b><i>›</i></button>` : '');

  function render() { $$('.donate-entry').forEach((el) => { el.hidden = !ready(); }); }

  return { open, close, render, ready, strip };
})();
