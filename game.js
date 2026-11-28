(() => {
  const state = Storage.load();

  const run = {
    active: false,
    station: 'order',
    ordersTarget: 5,
    ordersDone: 0,
    customer: null,
    orderTaken: false,
    showingResult: false,
    dayEarned: 0,
    dayTips: 0,
    dayScoreSum: 0
  };

  let shopTab = 'menu';
  let lastFrame = performance.now();

  const el = {
    hudDay: document.getElementById('hudDay'),
    hudOrders: document.getElementById('hudOrders'),
    hudMoney: document.getElementById('hudMoney'),
    decorLayer: document.getElementById('decorLayer'),
    waitingBanner: document.getElementById('waitingBanner'),
    activeCustomer: document.getElementById('activeCustomer'),
    customerSpeech: document.getElementById('customerSpeech'),
    buddyAvatar: document.getElementById('buddyAvatar'),
    customerNameTag: document.getElementById('customerNameTag'),
    patienceFill: document.getElementById('patienceFill'),
    scoreBubbles: document.getElementById('scoreBubbles'),
    scWait: document.getElementById('scWait'),
    scFry: document.getElementById('scFry'),
    scDrink: document.getElementById('scDrink'),
    scTop: document.getElementById('scTop'),
    btnTakeOrder: document.getElementById('btnTakeOrder'),
    btnServeOrder: document.getElementById('btnServeOrder'),
    btnNextCustomer: document.getElementById('btnNextCustomer'),
    tipsCoins: document.getElementById('tipsCoins'),
    tipsJarSum: document.getElementById('tipsJarSum'),
    ticketNum: document.getElementById('ticketNum'),
    ticketBody: document.getElementById('ticketBody'),
    btnTrashFry: document.getElementById('btnTrashFry'),
    btnTrashDrink: document.getElementById('btnTrashDrink'),
    btnToTopStation: document.getElementById('btnToTopStation'),
    btnGoServe: document.getElementById('btnGoServe'),
    dayModal: document.getElementById('dayModal'),
    dayModalTitle: document.getElementById('dayModalTitle'),
    dayModalSub: document.getElementById('dayModalSub'),
    dayStatsBox: document.getElementById('dayStatsBox'),
    stServed: document.getElementById('stServed'),
    stAvg: document.getElementById('stAvg'),
    stEarned: document.getElementById('stEarned'),
    stTips: document.getElementById('stTips'),
    btnStartDay: document.getElementById('btnStartDay'),
    btnModalShop: document.getElementById('btnModalShop'),
    btnOpenShop: document.getElementById('btnOpenShop'),
    btnCloseShop: document.getElementById('btnCloseShop'),
    shopModal: document.getElementById('shopModal'),
    shopMoney: document.getElementById('shopMoney'),
    shopList: document.getElementById('shopList'),
    btnResetSave: document.getElementById('btnResetSave'),
    btnSound: document.getElementById('btnSound'),
    toastContainer: document.getElementById('toastContainer'),
    bgBubbles: document.getElementById('bgBubbles')
  };

  const hasUpgrade = id => state.upgrades.includes(id);
  const hasDecor = id => state.decor.includes(id);

  KitchenPhysics.setUnlockedProvider(() => ({
    pastries: GAME_DATA.pastries.filter(p => state.unlockedPastries.includes(p.id)),
    drinks: GAME_DATA.drinks.filter(d => state.unlockedDrinks.includes(d.id)),
    glazes: GAME_DATA.glazes.filter(g => state.unlockedGlazes.includes(g.id)),
    syrups: GAME_DATA.syrups.filter(s => state.unlockedSyrups.includes(s.id)),
    sprinkles: GAME_DATA.sprinkles.filter(sp => state.unlockedSprinkles.includes(sp.id)),
    orderTaken: run.orderTaken,
    showHints: state.day === 1 && run.ordersDone === 0
  }));

  KitchenPhysics.setOnFryFinished(() => {
    showToast('✅ Выпечка на тарелке! Перейдите в «Глазурь».');
  });

  function showToast(msg) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    el.toastContainer.appendChild(t);
    setTimeout(() => t.remove(), 2400);
  }

  function createBuddySVG(pal, uid) {
    return `
      <svg viewBox="0 0 200 200" width="100%" height="100%">
        <defs>
          <radialGradient id="h_${uid}" cx="50%" cy="82%" r="72%">
            <stop offset="0%" stop-color="${pal.glow}"/>
            <stop offset="48%" stop-color="${pal.mid}"/>
            <stop offset="100%" stop-color="${pal.top}"/>
          </radialGradient>
          <radialGradient id="b_${uid}" cx="50%" cy="88%" r="78%">
            <stop offset="0%" stop-color="${pal.glow}"/>
            <stop offset="45%" stop-color="${pal.mid}"/>
            <stop offset="100%" stop-color="${pal.top}"/>
          </radialGradient>
          <linearGradient id="g_${uid}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#fff" stop-opacity="0.92"/>
            <stop offset="100%" stop-color="#fff" stop-opacity="0.06"/>
          </linearGradient>
        </defs>
        <path d="M 70 92 C 38 98, 22 135, 22 162 C 22 174, 32 178, 39 175 C 40 183, 56 189, 100 189 C 144 189, 160 183, 161 175 C 168 178, 178 174, 178 162 C 178 135, 162 98, 130 92 Z"
              fill="url(#b_${uid})" stroke="${pal.border}" stroke-width="5" stroke-linejoin="round"/>
        <path d="M 62 104 C 42 114, 33 138, 34 156 C 43 142, 51 124, 66 112 Z" fill="url(#g_${uid})"/>
        <path d="M 138 104 C 158 114, 167 138, 166 156 C 157 142, 149 124, 134 112 Z" fill="url(#g_${uid})"/>
        <circle cx="100" cy="54" r="42" fill="url(#h_${uid})" stroke="${pal.border}" stroke-width="5"/>
        <ellipse cx="100" cy="34" rx="25" ry="15" fill="url(#g_${uid})"/>
      </svg>
    `;
  }

  function initBubbles() {
    el.bgBubbles.innerHTML = '';
    for (let i = 0; i < 14; i++) {
      const b = document.createElement('div');
      b.className = 'bg-bubble';
      const s = 18 + Math.random() * 48;
      b.style.width = `${s}px`; b.style.height = `${s}px`; b.style.left = `${Math.random() * 100}%`;
      b.style.animationDuration = `${8 + Math.random() * 10}s`; b.style.animationDelay = `${-Math.random() * 12}s`;
      el.bgBubbles.appendChild(b);
    }
  }

  function switchStation(name) {
    run.station = name;
    document.querySelectorAll('.station-view').forEach(v => v.classList.remove('active'));
    document.getElementById(`view-${name}`).classList.add('active');
    document.querySelectorAll('.station-tab').forEach(t => t.classList.toggle('active', t.dataset.station === name));
    AudioFX.click();
  }

  function updateHUD() {
    el.hudDay.textContent = state.day;
    el.hudOrders.textContent = `${run.ordersDone} / ${run.ordersTarget}`;
    el.hudMoney.textContent = state.money;
    el.shopMoney.textContent = state.money;
    el.tipsJarSum.textContent = `${run.dayTips} ₽`;
    el.tipsCoins.style.height = `${Math.min(82, (run.dayTips / 260) * 82)}%`;
  }

  function renderDecor() {
    let html = '';
    if (hasDecor('aquarium')) {
      html += `<div class="decor-aquarium-stand"><div class="decor-aquarium"><span>🐠</span><span>🐟</span></div><div class="aquarium-cabinet"></div></div>`;
    }
    if (hasDecor('plants')) html += `<div class="decor-plants">🪴</div>`;
    if (hasDecor('orbs')) html += `<div class="decor-orbs"><div class="decor-orb-hang"><span>🫧</span></div><div class="decor-orb-hang"><span>🫧</span></div></div>`;
    if (hasDecor('chandelier')) html += `<div class="decor-chandelier"></div>`;
    el.decorLayer.innerHTML = html;
  }

  function spawnNextCustomer() {
    if (run.ordersDone >= run.ordersTarget) { finishDay(); return; }

    const pastries = GAME_DATA.pastries.filter(p => state.unlockedPastries.includes(p.id));
    const drinks = GAME_DATA.drinks.filter(d => state.unlockedDrinks.includes(d.id));
    const glazes = GAME_DATA.glazes.filter(g => state.unlockedGlazes.includes(g.id));
    const syrups = GAME_DATA.syrups.filter(s => state.unlockedSyrups.includes(s.id));
    const sprinkles = GAME_DATA.sprinkles.filter(sp => state.unlockedSprinkles.includes(sp.id));

    const palette = GAME_DATA.buddyPalettes[Math.floor(Math.random() * GAME_DATA.buddyPalettes.length)];

    // Первый заказ в 1-й день — всегда полный (для обучения), дальше — разнообразные!
    const isFirstTutorial = state.day === 1 && run.ordersDone === 0;
    const roll = Math.random();
    const wantsPastry = isFirstTutorial ? true : roll < 0.80;
    const wantsDrink = isFirstTutorial ? true : (!wantsPastry || Math.random() < 0.72);

    const order = {
      pastryId: wantsPastry ? pastries[Math.floor(Math.random() * pastries.length)].id : null,
      glazeId: (wantsPastry && (isFirstTutorial || Math.random() < 0.75))
        ? glazes[Math.floor(Math.random() * glazes.length)].id : null,
      syrupId: (wantsPastry && (isFirstTutorial || Math.random() < 0.65))
        ? syrups[Math.floor(Math.random() * syrups.length)].id : null,
      sprinkleId: (wantsPastry && (isFirstTutorial || Math.random() < 0.70))
        ? sprinkles[Math.floor(Math.random() * sprinkles.length)].id : null,
      drinkId: wantsDrink ? drinks[Math.floor(Math.random() * drinks.length)].id : null,
      iceCount: wantsDrink
        ? (isFirstTutorial ? 3 : (Math.random() < 0.25 ? 0 : 1 + Math.floor(Math.random() * 4)))
        : 0
    };

    let maxPatience = 85;
    if (hasDecor('orbs')) maxPatience *= 1.2;
    if (hasUpgrade('aroma_chill')) maxPatience *= 1.35;

    run.customer = { num: run.ordersDone + 1, palette, order, patience: maxPatience, maxPatience };
    run.orderTaken = false;
    run.showingResult = false;
    KitchenPhysics.resetAll();

    el.waitingBanner.classList.add('hidden');
    el.scoreBubbles.classList.add('hidden');
    el.activeCustomer.classList.remove('hidden');
    el.customerSpeech.classList.remove('hidden');
    el.customerSpeech.textContent = 'Привет! Прими мой заказ!';
    el.buddyAvatar.innerHTML = createBuddySVG(palette, run.customer.num);
    el.buddyAvatar.classList.remove('angry');
    el.customerNameTag.textContent = palette.name;
    el.customerNameTag.classList.remove('hidden');
    el.btnTakeOrder.classList.remove('hidden');
    el.btnServeOrder.classList.add('hidden');
    el.btnNextCustomer.classList.add('hidden');

    renderTicket();
    AudioFX.bell();
  }

  function renderTicket() {
    if (!run.customer || !run.orderTaken) {
      el.ticketNum.textContent = '#--';
      el.ticketBody.innerHTML = `<div class="ticket-empty">Примите заказ у клиента в зале</div>`;
      return;
    }
    const o = run.customer.order;
    const pastry = o.pastryId ? GAME_DATA.pastries.find(x => x.id === o.pastryId) : null;
    const drink = o.drinkId ? GAME_DATA.drinks.find(x => x.id === o.drinkId) : null;
    const glaze = o.glazeId ? GAME_DATA.glazes.find(x => x.id === o.glazeId) : null;
    const syrup = o.syrupId ? GAME_DATA.syrups.find(x => x.id === o.syrupId) : null;
    const sprinkle = o.sprinkleId ? GAME_DATA.sprinkles.find(x => x.id === o.sprinkleId) : null;

    let html = '';
    if (pastry) {
      html += `
        <div class="ticket-section">
          <span class="ticket-section-title">1. Фритюр</span>
          <div>${pastry.icon} ${pastry.name}</div>
        </div>
        <div class="ticket-section">
          <span class="ticket-section-title">2. Глазурь и посыпка</span>
          <div>🥣 Глазурь: ${glaze ? `${glaze.icon} ${glaze.name}` : '<i>Без глазури</i>'}</div>
          <div>🧴 Сироп: ${syrup ? `${syrup.icon} ${syrup.name}` : '<i>Без сиропа</i>'}</div>
          <div>🧂 Посыпка: ${sprinkle ? `${sprinkle.icon} ${sprinkle.name}` : '<i>Без посыпки</i>'}</div>
        </div>
      `;
    } else {
      html += `
        <div class="ticket-section">
          <span class="ticket-section-title">Выпечка</span>
          <div><i>Не нужна</i></div>
        </div>
      `;
    }

    if (drink) {
      html += `
        <div class="ticket-section">
          <span class="ticket-section-title">Бар и лёд</span>
          <div>${drink.icon} ${drink.name}</div>
          <div>🧊 Лёд: <strong>${o.iceCount === 0 ? 'Без льда' : `${o.iceCount} шт.`}</strong></div>
        </div>
      `;
    } else {
      html += `
        <div class="ticket-section">
          <span class="ticket-section-title">Напиток</span>
          <div><i>Не нужен</i></div>
        </div>
      `;
    }

    el.ticketNum.textContent = `#0${run.customer.num}`;
    el.ticketBody.innerHTML = html;
  }

  function takeOrder() {
    if (!run.customer || run.orderTaken) return;
    run.orderTaken = true;
    AudioFX.click();
    el.customerSpeech.textContent = 'Жду свой заказ! 🫧';
    el.btnTakeOrder.classList.add('hidden');
    el.btnServeOrder.classList.remove('hidden');
    renderTicket();
    // Сразу открываем нужную станцию (если нет выпечки — сразу в Бар!)
    switchStation(run.customer.order.pastryId ? 'fry' : 'drink');
  }

  function serveOrder() {
    if (!run.customer || !run.orderTaken || run.showingResult) return;

    const o = run.customer.order;
    const { fryScore, drinkScore, topScore } = KitchenPhysics.evaluateOrder(o);
    const waitScore = Math.round(Math.max(10, (run.customer.patience / run.customer.maxPatience) * 100));
    const avg = Math.round((waitScore + fryScore + drinkScore + topScore) / 4);

    const pastry = o.pastryId ? GAME_DATA.pastries.find(x => x.id === o.pastryId) : null;
    const drink = o.drinkId ? GAME_DATA.drinks.find(x => x.id === o.drinkId) : null;
    const base = (pastry ? pastry.price : 0) + (drink ? drink.price : 0);
    const earned = Math.round(base * (0.4 + (avg / 100) * 0.6));

    let tipMult = 0.35;
    GAME_DATA.decor.forEach(d => { if (hasDecor(d.id)) tipMult += d.tipBonus; });
    const tips = Math.round(earned * (avg / 100) * tipMult);

    state.money += earned + tips;
    run.dayEarned += earned;
    run.dayTips += tips;
    run.dayScoreSum += avg;
    run.ordersDone += 1;
    run.showingResult = true;
    Storage.save(state);

    el.scWait.textContent = `${waitScore}%`;
    el.scFry.textContent = o.pastryId ? `${fryScore}%` : '—';
    el.scDrink.textContent = o.drinkId ? `${drinkScore}%` : '—';
    el.scTop.textContent = o.pastryId ? `${topScore}%` : '—';
    el.scoreBubbles.classList.remove('hidden');

    el.customerSpeech.textContent = avg >= 80
      ? `Вау! Идеально! +${earned} ₽ и +${tips} ₽ чаевых!`
      : avg >= 50 ? `Неплохо! +${earned} ₽ и +${tips} ₽ чаевых.` : `Ой, что-то не так... +${earned} ₽.`;

    el.btnServeOrder.classList.add('hidden');
    el.btnNextCustomer.classList.remove('hidden');
    el.btnNextCustomer.textContent = run.ordersDone >= run.ordersTarget ? '🌅 Завершить день' : '➡ Следующий клиент';

    AudioFX.cash();
    updateHUD();
  }

  function startDay() {
    run.active = true;
    run.ordersTarget = 4 + state.day;
    run.ordersDone = 0; run.dayEarned = 0; run.dayTips = 0; run.dayScoreSum = 0;
    el.dayModal.classList.add('hidden');
    renderDecor();
    switchStation('order');
    updateHUD();
    spawnNextCustomer();
  }

  function finishDay() {
    run.active = false; run.customer = null;
    const avg = run.ordersDone > 0 ? Math.round(run.dayScoreSum / run.ordersDone) : 0;
    state.day += 1; Storage.save(state);

    el.dayModalTitle.textContent = `🌅 День ${state.day - 1} завершён!`;
    el.dayModalSub.textContent = 'Все заказы выполнены! Загляните в магазин перед новым днём.';
    el.dayStatsBox.classList.remove('hidden');
    el.stServed.textContent = `${run.ordersDone} / ${run.ordersTarget}`;
    el.stAvg.textContent = `${avg}%`;
    el.stEarned.textContent = `${run.dayEarned} ₽`;
    el.stTips.textContent = `${run.dayTips} ₽`;
    el.btnStartDay.textContent = `▶ Начать день ${state.day}`;
    el.dayModal.classList.remove('hidden');
    updateHUD();
  }

  function renderShop() {
    el.shopMoney.textContent = state.money;
    let items = [];

    if (shopTab === 'menu') {
      const addList = (arr, unlockedArr, label) => {
        arr.filter(x => !x.unlockedByDefault).forEach(x => {
          items.push({
            title: `${x.icon} ${x.name}`, desc: `${label}. Откроет новые заказы и доход.`,
            cost: x.unlockCost, bought: unlockedArr.includes(x.id), buy: () => unlockedArr.push(x.id)
          });
        });
      };
      addList(GAME_DATA.pastries, state.unlockedPastries, 'Заготовка для фритюра');
      addList(GAME_DATA.drinks, state.unlockedDrinks, 'Краник в диспенсер');
      addList(GAME_DATA.glazes, state.unlockedGlazes, 'Миска с глазурью');
      addList(GAME_DATA.syrups, state.unlockedSyrups, 'Бутылочка сиропа на полку');
      addList(GAME_DATA.sprinkles, state.unlockedSprinkles, 'Посыпка на полку');
    } else if (shopTab === 'upgrades') {
      items = GAME_DATA.upgrades.map(u => ({
        title: `${u.icon} ${u.name}`, desc: u.desc, cost: u.cost,
        bought: state.upgrades.includes(u.id), buy: () => state.upgrades.push(u.id)
      }));
    } else {
      items = GAME_DATA.decor.map(d => ({
        title: `${d.icon} ${d.name}`, desc: d.desc, cost: d.cost,
        bought: state.decor.includes(d.id), buy: () => state.decor.push(d.id)
      }));
    }

    el.shopList.innerHTML = items.map((it, i) => `
      <div class="shop-item">
        <div><strong>${it.title}</strong><p style="font-size:13px;opacity:0.85;margin-top:4px;">${it.desc}</p></div>
        <button class="jelly-btn ${it.bought ? 'btn-green' : 'btn-shop'}" data-buy="${i}" ${it.bought || state.money < it.cost ? 'disabled' : ''}>
          ${it.bought ? '✓ Куплено' : `Купить за ${it.cost} ₽`}
        </button>
      </div>
    `).join('');

    el.shopList.querySelectorAll('[data-buy]').forEach(btn => {
      btn.onclick = () => {
        const it = items[Number(btn.dataset.buy)];
        if (it.bought || state.money < it.cost) return;
        state.money -= it.cost; it.buy(); Storage.save(state);
        AudioFX.cash(); showToast(`🎉 Куплено: ${it.title}`);
        renderDecor(); updateHUD(); renderShop();
      };
    });
  }

  document.querySelectorAll('.station-tab').forEach(tab => { tab.onclick = () => switchStation(tab.dataset.station); });
  el.btnTakeOrder.onclick = takeOrder;
  el.btnServeOrder.onclick = serveOrder;
  el.btnNextCustomer.onclick = () => { AudioFX.click(); spawnNextCustomer(); };
  el.btnTrashFry.onclick = () => { KitchenPhysics.trashFry(); AudioFX.click(); };
  el.btnTrashDrink.onclick = () => { KitchenPhysics.trashDrink(); AudioFX.click(); };
  el.btnToTopStation.onclick = () => switchStation('top');
  el.btnGoServe.onclick = () => { switchStation('order'); showToast('Нажмите «Отдать заказ» на стойке!'); };

  el.btnStartDay.onclick = () => { AudioFX.click(); startDay(); };
  const openShop = () => { AudioFX.click(); renderShop(); el.shopModal.classList.remove('hidden'); };
  el.btnOpenShop.onclick = openShop; el.btnModalShop.onclick = openShop;
  el.btnCloseShop.onclick = () => { AudioFX.click(); el.shopModal.classList.add('hidden'); };

  document.querySelectorAll('.shop-tab').forEach(tab => {
    tab.onclick = () => {
      AudioFX.click(); shopTab = tab.dataset.tab;
      document.querySelectorAll('.shop-tab').forEach(t => t.classList.toggle('active', t === tab));
      renderShop();
    };
  });

  el.btnSound.onclick = () => { el.btnSound.textContent = AudioFX.toggleMute() ? '🔇' : '🔊'; };
  el.btnResetSave.onclick = () => {
    if (!confirm('Сбросить весь прогресс кафе?')) return;
    Object.assign(state, Storage.reset());
    renderDecor(); updateHUD(); renderShop();
  };

  function tick(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;

    if (run.active && run.customer && !run.showingResult) {
      run.customer.patience = Math.max(0, run.customer.patience - dt);
      const ratio = run.customer.patience / run.customer.maxPatience;
      el.patienceFill.style.width = `${ratio * 100}%`;
      el.patienceFill.style.background = ratio > 0.5
        ? 'linear-gradient(90deg, #74f24b, #2cc41b)'
        : ratio > 0.25 ? 'linear-gradient(90deg, #ffd43b, #ff9900)' : 'linear-gradient(90deg, #ff6b6b, #e01e1e)';
      el.buddyAvatar.classList.toggle('angry', ratio < 0.25);

      if (run.customer.patience <= 0) {
        AudioFX.fail(); showToast('😠 Клиент устал ждать и ушёл!');
        run.ordersDone += 1; updateHUD(); switchStation('order'); spawnNextCustomer();
      }
    }

    KitchenPhysics.update(dt, hasUpgrade);
    KitchenPhysics.renderAll();
    requestAnimationFrame(tick);
  }

  initBubbles();
  renderDecor();
  updateHUD();
  requestAnimationFrame(tick);
})();
