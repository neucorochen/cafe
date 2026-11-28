(() => {
  const state = Storage.load();

  const run = {
    active: false,
    station: 'order',
    ordersTarget: 5,
    ordersDone: 0,
    customer: null, // Текущий клиент (идут строго по одному!)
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
    fryPalette: document.getElementById('fryPalette'),
    drinkPalette: document.getElementById('drinkPalette'),
    topPalette: document.getElementById('topPalette'),
    btnFlipPastry: document.getElementById('btnFlipPastry'),
    btnFinishFry: document.getElementById('btnFinishFry'),
    btnTrashFry: document.getElementById('btnTrashFry'),
    btnPourHold: document.getElementById('btnPourHold'),
    btnDropIce: document.getElementById('btnDropIce'),
    btnTrashDrink: document.getElementById('btnTrashDrink'),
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
      b.style.width = `${s}px`;
      b.style.height = `${s}px`;
      b.style.left = `${Math.random() * 100}%`;
      b.style.animationDuration = `${8 + Math.random() * 10}s`;
      b.style.animationDelay = `${-Math.random() * 12}s`;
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
    if (hasDecor('aquarium')) html += `<div class="decor-aquarium"><span>🐠</span><span>🐟</span></div>`;
    if (hasDecor('plants')) html += `<div class="decor-plants">🪴</div>`;
    if (hasDecor('orbs')) html += `<div class="decor-orbs">🫧✨</div>`;
    if (hasDecor('chandelier')) html += `<div class="decor-chandelier"></div>`;
    el.decorLayer.innerHTML = html;
  }

  function renderPalettes() {
    // 1. Палитра выпечки
    const pastries = GAME_DATA.pastries.filter(p => state.unlockedPastries.includes(p.id));
    el.fryPalette.innerHTML = pastries.map(p => `
      <button class="tool-chip" data-pastry="${p.id}">${p.icon} ${p.name}</button>
    `).join('');
    el.fryPalette.querySelectorAll('[data-pastry]').forEach(btn => {
      btn.onclick = () => {
        if (!run.orderTaken) return showToast('Сначала примите заказ у клиента в зале!');
        const item = GAME_DATA.pastries.find(x => x.id === btn.dataset.pastry);
        KitchenPhysics.startFry(item);
        AudioFX.click();
        updateStationButtons();
      };
    });

    // 2. Палитра напитков
    const drinks = GAME_DATA.drinks.filter(d => state.unlockedDrinks.includes(d.id));
    el.drinkPalette.innerHTML = drinks.map(d => `
      <button class="tool-chip" data-drink="${d.id}">${d.icon} ${d.name}</button>
    `).join('');
    el.drinkPalette.querySelectorAll('[data-drink]').forEach(btn => {
      btn.onclick = () => {
        if (!run.orderTaken) return showToast('Сначала примите заказ у клиента в зале!');
        const item = GAME_DATA.drinks.find(x => x.id === btn.dataset.drink);
        KitchenPhysics.selectDrink(item);
        AudioFX.click();
        updateStationButtons();
      };
    });

    // 3. Полка сиропов и посыпок
    const syrups = GAME_DATA.syrups.filter(s => state.unlockedSyrups.includes(s.id));
    const sprinkles = GAME_DATA.sprinkles.filter(s => state.unlockedSprinkles.includes(s.id));
    el.topPalette.innerHTML =
      syrups.map(s => `<button class="tool-chip" data-syrup="${s.id}">🧴 ${s.icon} ${s.name}</button>`).join('') +
      sprinkles.map(s => `<button class="tool-chip" data-sprinkle="${s.id}">🧂 ${s.icon} ${s.name}</button>`).join('');

    el.topPalette.querySelectorAll('[data-syrup]').forEach(btn => {
      btn.onclick = () => {
        const item = GAME_DATA.syrups.find(x => x.id === btn.dataset.syrup);
        KitchenPhysics.setTopTool('syrup', item);
        el.topPalette.querySelectorAll('.tool-chip').forEach(c => c.classList.remove('active'));
        btn.classList.add('active');
        AudioFX.click();
      };
    });
    el.topPalette.querySelectorAll('[data-sprinkle]').forEach(btn => {
      btn.onclick = () => {
        const item = GAME_DATA.sprinkles.find(x => x.id === btn.dataset.sprinkle);
        KitchenPhysics.setTopTool('sprinkle', item);
        el.topPalette.querySelectorAll('.tool-chip').forEach(c => c.classList.remove('active'));
        btn.classList.add('active');
        AudioFX.click();
      };
    });
  }

  function updateStationButtons() {
    const ks = KitchenPhysics.getState();
    el.btnFlipPastry.disabled = !ks.fry.onGrill;
    el.btnFinishFry.disabled = !ks.fry.onGrill;
    el.btnPourHold.disabled = !ks.drink.item;
    el.btnDropIce.disabled = !ks.drink.item;
  }

  // --- КЛИЕНТЫ (СТРОГО ПО ОДНОМУ) ---

  function spawnNextCustomer() {
    if (run.ordersDone >= run.ordersTarget) {
      finishDay();
      return;
    }

    const pastries = GAME_DATA.pastries.filter(p => state.unlockedPastries.includes(p.id));
    const drinks = GAME_DATA.drinks.filter(d => state.unlockedDrinks.includes(d.id));
    const syrups = GAME_DATA.syrups.filter(s => state.unlockedSyrups.includes(s.id));
    const sprinkles = GAME_DATA.sprinkles.filter(s => state.unlockedSprinkles.includes(s.id));

    const palette = GAME_DATA.buddyPalettes[Math.floor(Math.random() * GAME_DATA.buddyPalettes.length)];
    const order = {
      pastryId: pastries[Math.floor(Math.random() * pastries.length)].id,
      drinkId: drinks[Math.floor(Math.random() * drinks.length)].id,
      iceCount: 2 + Math.floor(Math.random() * 4), // от 2 до 5 кубиков льда
      syrupId: syrups[Math.floor(Math.random() * syrups.length)].id,
      sprinkleId: sprinkles[Math.floor(Math.random() * sprinkles.length)].id
    };

    let maxPatience = 75;
    if (hasDecor('orbs')) maxPatience *= 1.2;
    if (hasUpgrade('aroma_chill')) maxPatience *= 1.35;

    run.customer = {
      num: run.ordersDone + 1,
      palette,
      order,
      patience: maxPatience,
      maxPatience
    };
    run.orderTaken = false;
    run.showingResult = false;
    KitchenPhysics.resetAll();
    updateStationButtons();

    el.waitingBanner.classList.add('hidden');
    el.scoreBubbles.classList.add('hidden');
    el.activeCustomer.classList.remove('hidden');
    el.customerSpeech.classList.remove('hidden');
    el.customerSpeech.textContent = 'Привет! Прими мой заказ!';
    el.buddyAvatar.innerHTML = createBuddySVG(palette, run.customer.num);
    el.buddyAvatar.classList.remove('angry');
    el.customerNameTag.textContent = palette.name;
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
    const pastry = GAME_DATA.pastries.find(x => x.id === o.pastryId);
    const drink = GAME_DATA.drinks.find(x => x.id === o.drinkId);
    const syrup = GAME_DATA.syrups.find(x => x.id === o.syrupId);
    const sprinkle = GAME_DATA.sprinkles.find(x => x.id === o.sprinkleId);

    el.ticketNum.textContent = `#0${run.customer.num}`;
    el.ticketBody.innerHTML = `
      <div class="ticket-section">
        <span class="ticket-section-title">1. Жарка</span>
        <div>${pastry.icon} ${pastry.name}</div>
        <small>Обе стороны в зелёной зоне</small>
      </div>
      <div class="ticket-section">
        <span class="ticket-section-title">2. Бар и лёд</span>
        <div>${drink.icon} ${drink.name}</div>
        <div>🧊 Льда: <strong>${o.iceCount} шт.</strong></div>
      </div>
      <div class="ticket-section">
        <span class="ticket-section-title">3. Посыпка и сироп</span>
        <div>🧴 ${syrup.icon} ${syrup.name}</div>
        <div>🧂 ${sprinkle.icon} ${sprinkle.name}</div>
      </div>
    `;
  }

  function takeOrder() {
    if (!run.customer || run.orderTaken) return;
    run.orderTaken = true;
    AudioFX.click();
    el.customerSpeech.textContent = 'Жду свой заказ! 🫧';
    el.btnTakeOrder.classList.add('hidden');
    el.btnServeOrder.classList.remove('hidden');
    renderTicket();
    switchStation('fry');
  }

  function serveOrder() {
    if (!run.customer || !run.orderTaken || run.showingResult) return;

    const { fryScore, drinkScore, topScore } = KitchenPhysics.evaluateOrder(run.customer.order);
    const waitScore = Math.round(Math.max(10, (run.customer.patience / run.customer.maxPatience) * 100));
    const avg = Math.round((waitScore + fryScore + drinkScore + topScore) / 4);

    // Оплата + чаевые
    const pastry = GAME_DATA.pastries.find(x => x.id === run.customer.order.pastryId);
    const drink = GAME_DATA.drinks.find(x => x.id === run.customer.order.drinkId);
    const base = pastry.price + drink.price;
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
    el.scFry.textContent = `${fryScore}%`;
    el.scDrink.textContent = `${drinkScore}%`;
    el.scTop.textContent = `${topScore}%`;
    el.scoreBubbles.classList.remove('hidden');

    el.customerSpeech.textContent = avg >= 80
      ? `Вау! Идеально! +${earned} ₽ и +${tips} ₽ чаевых!`
      : avg >= 50
        ? `Неплохо! +${earned} ₽ и +${tips} ₽ чаевых.`
        : `Ой, что-то не так... +${earned} ₽.`;

    el.btnServeOrder.classList.add('hidden');
    el.btnNextCustomer.classList.remove('hidden');
    el.btnNextCustomer.textContent = run.ordersDone >= run.ordersTarget
      ? '🌅 Завершить день'
      : '➡ Следующий клиент';

    AudioFX.cash();
    updateHUD();
  }

  function startDay() {
    run.active = true;
    run.ordersTarget = 4 + state.day; // День 1 = 5 заказов, День 2 = 6 и т.д.
    run.ordersDone = 0;
    run.dayEarned = 0;
    run.dayTips = 0;
    run.dayScoreSum = 0;
    el.dayModal.classList.add('hidden');
    renderDecor();
    renderPalettes();
    switchStation('order');
    updateHUD();
    spawnNextCustomer();
  }

  function finishDay() {
    run.active = false;
    run.customer = null;
    const avg = run.ordersDone > 0 ? Math.round(run.dayScoreSum / run.ordersDone) : 0;
    state.day += 1;
    Storage.save(state);

    el.dayModalTitle.textContent = `🌅 День ${state.day - 1} завершён!`;
    el.dayModalSub.textContent = 'Все заказы на сегодня выполнены! Загляните в магазин перед новым днём.';
    el.dayStatsBox.classList.remove('hidden');
    el.stServed.textContent = `${run.ordersDone} / ${run.ordersTarget}`;
    el.stAvg.textContent = `${avg}%`;
    el.stEarned.textContent = `${run.dayEarned} ₽`;
    el.stTips.textContent = `${run.dayTips} ₽`;
    el.btnStartDay.textContent = `▶ Начать день ${state.day}`;
    el.dayModal.classList.remove('hidden');
    updateHUD();
  }

  // --- МАГАЗИН ---
  function renderShop() {
    el.shopMoney.textContent = state.money;
    let items = [];

    if (shopTab === 'menu') {
      const addList = (arr, unlockedArr, label) => {
        arr.filter(x => !x.unlockedByDefault).forEach(x => {
          items.push({
            title: `${x.icon} ${x.name}`,
            desc: `${label}. Откроет новые заказы и доход.`,
            cost: x.unlockCost,
            bought: unlockedArr.includes(x.id),
            buy: () => unlockedArr.push(x.id)
          });
        });
      };
      addList(GAME_DATA.pastries, state.unlockedPastries, 'Выпечка для жарки');
      addList(GAME_DATA.drinks, state.unlockedDrinks, 'Напиток в бар');
      addList(GAME_DATA.syrups, state.unlockedSyrups, 'Сироп для поливки');
      addList(GAME_DATA.sprinkles, state.unlockedSprinkles, 'Посыпка');
    } else if (shopTab === 'upgrades') {
      items = GAME_DATA.upgrades.map(u => ({
        title: `${u.icon} ${u.name}`,
        desc: u.desc,
        cost: u.cost,
        bought: state.upgrades.includes(u.id),
        buy: () => state.upgrades.push(u.id)
      }));
    } else {
      items = GAME_DATA.decor.map(d => ({
        title: `${d.icon} ${d.name}`,
        desc: d.desc,
        cost: d.cost,
        bought: state.decor.includes(d.id),
        buy: () => state.decor.push(d.id)
      }));
    }

    el.shopList.innerHTML = items.map((it, i) => `
      <div class="shop-item">
        <div>
          <strong>${it.title}</strong>
          <p style="font-size:13px;opacity:0.85;margin-top:4px;">${it.desc}</p>
        </div>
        <button class="jelly-btn ${it.bought ? 'btn-green' : 'btn-shop'}"
                data-buy="${i}" ${it.bought || state.money < it.cost ? 'disabled' : ''}>
          ${it.bought ? '✓ Куплено' : `Купить за ${it.cost} ₽`}
        </button>
      </div>
    `).join('');

    el.shopList.querySelectorAll('[data-buy]').forEach(btn => {
      btn.onclick = () => {
        const it = items[Number(btn.dataset.buy)];
        if (it.bought || state.money < it.cost) return;
        state.money -= it.cost;
        it.buy();
        Storage.save(state);
        AudioFX.cash();
        showToast(`🎉 Куплено: ${it.title}`);
        renderDecor();
        renderPalettes();
        updateHUD();
        renderShop();
      };
    });
  }

  // --- СОБЫТИЯ ---
  document.querySelectorAll('.station-tab').forEach(tab => {
    tab.onclick = () => switchStation(tab.dataset.station);
  });

  el.btnTakeOrder.onclick = takeOrder;
  el.btnServeOrder.onclick = serveOrder;
  el.btnNextCustomer.onclick = () => {
    AudioFX.click();
    spawnNextCustomer();
  };

  el.btnFlipPastry.onclick = () => KitchenPhysics.flipPastry();
  el.btnFinishFry.onclick = () => { KitchenPhysics.finishFry(); updateStationButtons(); showToast('Выпечка на тарелке!'); };
  el.btnTrashFry.onclick = () => { KitchenPhysics.trashFry(); updateStationButtons(); AudioFX.click(); };

  // Удержание кнопки налива (мышь + тач)
  el.btnPourHold.addEventListener('pointerdown', e => {
    e.preventDefault();
    KitchenPhysics.setPouring(true);
  });
  window.addEventListener('pointerup', () => KitchenPhysics.setPouring(false));
  window.addEventListener('pointercancel', () => KitchenPhysics.setPouring(false));

  el.btnDropIce.onclick = () => {
    if (hasUpgrade('auto_ice') && run.customer) {
      const need = run.customer.order.iceCount - KitchenPhysics.getState().drink.iceCubes.length;
      if (need > 0) KitchenPhysics.dropIceCube(need);
    } else {
      KitchenPhysics.dropIceCube(1);
    }
  };
  el.btnTrashDrink.onclick = () => { KitchenPhysics.trashDrink(); updateStationButtons(); AudioFX.click(); };

  el.btnGoServe.onclick = () => {
    switchStation('order');
    showToast('Нажмите «Отдать заказ» на стойке!');
  };

  el.btnStartDay.onclick = () => { AudioFX.click(); startDay(); };
  const openShop = () => { AudioFX.click(); renderShop(); el.shopModal.classList.remove('hidden'); };
  el.btnOpenShop.onclick = openShop;
  el.btnModalShop.onclick = openShop;
  el.btnCloseShop.onclick = () => { AudioFX.click(); el.shopModal.classList.add('hidden'); };

  document.querySelectorAll('.shop-tab').forEach(tab => {
    tab.onclick = () => {
      AudioFX.click();
      shopTab = tab.dataset.tab;
      document.querySelectorAll('.shop-tab').forEach(t => t.classList.toggle('active', t === tab));
      renderShop();
    };
  });

  el.btnSound.onclick = () => {
    el.btnSound.textContent = AudioFX.toggleMute() ? '🔇' : '🔊';
  };

  el.btnResetSave.onclick = () => {
    if (!confirm('Сбросить весь прогресс кафе?')) return;
    Object.assign(state, Storage.reset());
    renderDecor();
    renderPalettes();
    updateHUD();
    renderShop();
  };

  // --- ИГРОВОЙ ЦИКЛ ---
  function tick(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;

    if (run.active && run.customer && !run.showingResult) {
      run.customer.patience = Math.max(0, run.customer.patience - dt);
      const ratio = run.customer.patience / run.customer.maxPatience;
      el.patienceFill.style.width = `${ratio * 100}%`;
      el.patienceFill.style.background = ratio > 0.5
        ? 'linear-gradient(90deg, #74f24b, #2cc41b)'
        : ratio > 0.25
          ? 'linear-gradient(90deg, #ffd43b, #ff9900)'
          : 'linear-gradient(90deg, #ff6b6b, #e01e1e)';
      el.buddyAvatar.classList.toggle('angry', ratio < 0.25);

      if (run.customer.patience <= 0) {
        AudioFX.fail();
        showToast('😠 Клиент устал ждать и ушёл!');
        run.ordersDone += 1;
        updateHUD();
        switchStation('order');
        spawnNextCustomer();
      }
    }

    KitchenPhysics.update(dt, hasUpgrade);
    KitchenPhysics.renderAll();

    requestAnimationFrame(tick);
  }

  initBubbles();
  renderDecor();
  renderPalettes();
  updateHUD();
  requestAnimationFrame(tick);
})();
