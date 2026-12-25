// «Пригласи друга»: друг пришёл по твоей ссылке и набрал 100 трофеев — награда тебе; новичку по ссылке — подарок на старте.
// Кто чей друг, сколько у него трофеев и что уже выдано — знает сервер (POST /ref); выдаёт каждую награду один раз.
'use strict';

const Refs = (() => {
  const packName = (lv) => (lv === 4 ? 'пак «Джексон!!»' : ['обычный', 'сверхредкий', 'эпический', 'легендарный'][lv] + ' пак');
  const F = (v) => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const srv = () => typeof Eco !== 'undefined' && Eco.on();
  // монеты с сервера — в прежней шкале, на новой экономике показываем как начислим (×K)
  const parts = (r) => [r.pack !== undefined ? packName(r.pack) : '', r.coins ? `${F(r.coins * Eco.K())} монет` : '', r.lime ? `${F(r.lime)} лаймовых очков` : ''].filter(Boolean);
  const rwText = (r) => parts(r).join(', ');
  const REWARD = () => ({ pack: 4, coins: ECON.ref.coins / ECON.earn.k, lime: ECON.ref.lime });
  const plates = () => `<div class="rf-rw"><span><img src="img/packs/fp4-160.webp?v=f1" alt=""><b>Пак «Джексон!!»</b></span><span><i class="coin"></i><b>${F(REWARD().coins * Eco.K())}</b></span><span><i class="lime"></i><b>${F(REWARD().lime)}</b></span></div>`;
  let busy = false;

  async function open() {
    if (!Board.ready()) { toast('Открой игры через бота @JacksonGamesbot, чтобы звать друзей'); return; }
    Modal.open('<div class="rf"><h3 class="sk-h">Друзья</h3><p class="sk-p">Загружаем…</p></div>', [{ label: 'Закрыть', cls: 'ghost' }]);
    let r; try { r = await Board.post('/ref', {}); } catch (e) { r = null; }
    if (!r || !r.ok) { const p = $('.rf .sk-p'); if (p) p.textContent = 'Сервер не ответил. Попробуй позже.'; return; }
    render(r);
  }

  function render(r) {
    const got = r.friends.filter((f) => f.claimed).length;
    const fr = r.friends.map((f) => `<div class="rf-f ${f.claimed ? 'done' : f.ready ? 'ready' : ''}"><span class="rf-ava">${esc((f.nick || '?').slice(0, 1).toUpperCase())}</span>
      <span class="rf-nm"><b>${esc(f.nick)}</b><span class="rf-bar"><i style="width:${Math.min(100, (f.tro / r.need) * 100)}%"></i></span><small>${Math.min(f.tro, r.need)} / ${r.need} трофеев</small></span>
      ${f.claimed ? '<em class="rf-ok">✓ Получено</em>' : f.ready ? `<button class="btn gold rf-go" data-rf-claim="${f.id}">Забрать</button>` : '<em>Играет</em>'}</div>`).join('');
    const miles = r.miles.map((m) => `<div class="rf-m ${m.claimed ? 'done' : got >= m.n ? 'ready' : ''}"><b>${m.n} ${plural(m.n, 'друг', 'друга', 'друзей')}</b><small>${esc(rwText(m.reward))}</small>
      ${m.claimed ? '<em class="rf-ok">✓</em>' : got >= m.n ? `<button class="btn gold rf-go" data-rf-mile="${m.n}">Забрать</button>` : `<em>${got}/${m.n}</em>`}</div>`).join('');
    const box = $('#modal-card .rf'); if (!box) return;
    box.innerHTML = `<h3 class="sk-h">Пригласи друга</h3>${plates()}
      <p class="sk-p">Получите <b>оба</b>. Друг — сразу, как войдёт по твоей ссылке. Ты — когда он наберёт ${r.need} трофеев.</p>
      <button class="btn gold rf-inv" data-act="invite">Позвать друга</button>
      <h4 class="ss-h">Награды за друзей</h4><div class="rf-miles">${miles}</div>
      <h4 class="ss-h">Твои друзья · ${r.friends.length}</h4>
      ${fr || '<p class="sk-p">Пока никого. Отправь ссылку — друг появится здесь, как только откроет игру.</p>'}`;
  }

  async function claim(body, title) {
    if (busy) return; busy = true;
    try {
      if (srv() && body.act === 'claim') return await take({ id: body.id });
      const r = await Board.post('/ref', body);
      if (!r || !r.ok) { toast(r && r.error === 'claimed' ? 'Уже получено' : 'Пока рано — друг ещё играет'); return; }
      Modal.close(); Sound.play('coin'); haptic('ok');
      Rewards.giveReward(r.reward, title);
    } catch (e) { toast('Сервер не ответил. Попробуй ещё раз'); } finally { busy = false; }
  }

  // новая экономика: пак, монеты и лаймовые выдаёт сервер одной записью; сорвалась связь — можно нажать ещё раз
  async function take(body) {
    const r = await Eco.post('ref', body);
    if (!r || !r.ok) { toast(r && r.error === 'claimed' ? 'Уже получено' : r && r.error === 'not ready' ? 'Пока рано — друг ещё играет' : 'Сервер не ответил. Попробуй ещё раз'); return false; }
    Eco.apply(r); Modal.close(); Sound.play('coin'); haptic('ok');
    PackOpen.reveal(Cards.add(r.keys, { server: true }), () => { Rewards.refresh(); toast(`+${F(ECON.ref.coins)} монет и +${F(ECON.ref.lime)} лаймовых очков`); Eco.sync(); }, { pack: 4, name: 'Пак «ДЖЕКСОН!!»' });
    return true;
  }
  // новичок пришёл по ссылке друга: подарок один раз. Ждём конца обучения и свободной главной, чтобы окно ничего не перекрыло.
  // Новая экономика напоминает о неполученном подарке при каждом входе (Eco.sync → refgift)
  let wait = 0;
  function welcome() {
    if (wait) return;
    wait = setInterval(() => {
      if ((typeof Onboard !== 'undefined' && Onboard.active) || Modal.isOpen || document.body.dataset.scr !== 'hub' || $('.po') || document.getElementById('boot')) return;
      if (Eco.stage() && !Eco.on()) return;
      clearInterval(wait); wait = 0;
      Modal.open(`<div class="rf"><h3 class="sk-h">Подарок от друга</h3>${plates()}<p class="sk-p">Ты в игре по приглашению — забирай.</p></div>`,
        [{ label: 'Забрать', cls: 'gold', onClick: () => { if (srv()) take({ gift: 1 }); else { Modal.close(); Rewards.giveReward(REWARD(), 'ПОДАРОК ОТ ДРУГА'); } } }]);
    }, 1200);
  }

  document.addEventListener('click', (e) => {
    const c = e.target.closest('[data-rf-claim]'); if (c) { e.preventDefault(); claim({ act: 'claim', id: Number(c.dataset.rfClaim) }, 'НАГРАДА ЗА ДРУГА'); return; }
    const m = e.target.closest('[data-rf-mile]'); if (m) { e.preventDefault(); claim({ act: 'mile', n: Number(m.dataset.rfMile) }, `НАГРАДА · ${m.dataset.rfMile} ДРУЗЕЙ`); }
  });
  return { open, welcome };
})();
