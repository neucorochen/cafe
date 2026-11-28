(() => {
  const state = Storage.load();

  const run = {
    active: false, station: 'order', ordersTarget: 5, ordersDone: 0,
    customer: null, orderTaken: false, showingResult: false,
    dayEarned: 0, dayTips: 0, dayScoreSum: 0
  };

  let shopTab = 'menu';
  let lastFrame = performance.now();

  const el = {
    hudDay: document.getElementById('hudDay'), hudOrders: document.getElementById('hudOrders'), hudMoney: document.getElementById('hudMoney'),
    decorLayer: document.getElementById('decorLayer'), waitingBanner: document.getElementById('waitingBanner'),
    activeCustomer: document.getElementById('activeCustomer'), customerSpeech: document.getElementById('customerSpeech'),
    buddyAvatar: document.getElementById('buddyAvatar'), customerNameTag: document.getElementById('customerNameTag'),
    patienceFill: document.getElementById('patienceFill'), scoreBubbles: document.getElementById('scoreBubbles'),
    scWait: document.getElementById('scWait'), scFry: document.getElementById('scFry'), scBurger: document.getElementById('scBurger'), scDrink: document.getElementById('scDrink'),
    btnTakeOrder: document.getElementById('btnTakeOrder'), btnServeOrder: document.getElementById('btnServeOrder'), btnNextCustomer: document.getElementById('btnNextCustomer'),
    tipsCoins: document.getElementById('tipsCoins'), tipsJarSum: document.getElementById('tipsJarSum'),
    ticketNum: document.getElementById('ticketNum'), ticketBody: document.getElementById('ticketBody'),
    btnTrashFry: document.getElementById('btnTrashFry'), btnTrashBurger: document.getElementById('btnTrashBurger'),
    btnTrashTop: document.getElementById('btnTrashTop'), btnTrashDrink: document.getElementById('btnTrashDrink'),
    btnToTopStation: document.getElementById('btnToTopStation'),
    dayModal: document.getElementById('dayModal'), dayModalTitle: document.getElementById('dayModalTitle'), dayModalSub: document.getElementById('dayModalSub'),
    dayStatsBox: document.getElementById('dayStatsBox'), stServed: document.getElementById('stServed'), stAvg: document.getElementById('stAvg'), stEarned: document.getElementById('stEarned'), stTips: document.getElementById('stTips'),
    btnStartDay: document.getElementById('btnStartDay'), btnModalShop: document.getElementById('btnModalShop'), btnOpenShop: document.getElementById('btnOpenShop'), btnCloseShop: document.getElementById('btnCloseShop'),
    shopModal: document.getElementById('shopModal'), shopMoney: document.getElementById('shopMoney'), shopList: document.getElementById('shopList'),
    btnResetSave: document.getElementById('btnResetSave'), btnSound: document.getElementById('btnSound'),
    toastContainer: document.getElementById('toastContainer'), bgBubbles: document.getElementById('bgBubbles')
  };

  const hasUpgrade = id => state.upgrades.includes(id);
  const hasDecor = id => state.decor.includes(id);

  KitchenPhysics.setUnlockedProvider(() => ({
    pastries: GAME_DATA.pastries.filter(p => state.unlockedPastries.includes(p.id)),
    drinks: GAME_DATA.drinks.filter(d => state.unlockedDrinks.includes(d.id)),
    glazes: GAME_DATA.glazes.filter(g => state.unlockedGlazes.includes(g.id)),
    syrups: GAME_DATA.syrups.filter(s => state.unlockedSyrups.includes(s.id)),
    sprinkles: GAME_DATA.sprinkles.filter(sp => state.unlockedSprinkles.includes(sp.id)),
    burgerSauces: GAME_DATA.burgerSauces.filter(bs => state.unlockedBurgerSauces.includes(bs.id)),
    orderTaken: run.orderTaken,
    showHints: state.day === 1 && run.ordersDone === 0
    currentOrder: run.customer ? run.customer.order : null
  }));

  KitchenPhysics.setOnFryFinished(pastry => {
    showToast(pastry.type === 'sweet' ? '✅ Выпечка готова! Перейдите в «Глазурь».' : '✅ Закуска готова на тарелке!');
  });

  function showToast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    el.toastContainer.appendChild(t); setTimeout(() => t.remove(), 2400);
  }

  function createBuddySVG(pal, uid) {
    return `<svg viewBox="0 0 200 200" width="100%" height="100%"><defs>
      <radialGradient id="h_${uid}" cx="50%" cy="82%" r="72%"><stop offset="0%" stop-color="${pal.glow}"/><stop offset="48%" stop-color="${pal.mid}"/><stop offset="100%" stop-color="${pal.top}"/></radialGradient>
      <radialGradient id="b_${uid}" cx="50%" cy="88%" r="78%"><stop offset="0%" stop-color="${pal.glow}"/><stop offset="45%" stop-color="${pal.mid}"/><stop offset="100%" stop-color="${pal.top}"/></radialGradient>
      <linearGradient id="g_${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fff" stop-opacity="0.92"/><stop offset="100%" stop-color="#fff" stop-opacity="0.06"/></linearGradient>
    </defs>
    <path d="M 70 92 C 38 98, 22 135, 22 162 C 22 174, 32 178, 39 175 C 40 183, 56 189, 100 189 C 144 189, 160 183, 161 175 C 168 178, 178 174, 178 162 C 178 135, 162 98, 130 92 Z" fill="url(#b_${uid})" stroke="${pal.border}" stroke-width="5" stroke-linejoin="round"/>
    <path d="M 62 104 C 42 114, 33 138, 34 156 C 43 142, 51 124, 66 112 Z" fill="url(#g_${uid})"/><path d="M 138 104 C 158 114, 167 138, 166 156 C 157 142, 149 124, 134 112 Z" fill="url(#g_${uid})"/>
    <circle cx="100" cy="54" r="42" fill="url(#h_${uid})" stroke="${pal.border}" stroke-width="5"/><ellipse cx="100" cy="34" rx="25" ry="15" fill="url(#g_${uid})"/></svg>`;
  }

  // --- ГРАФИЧЕСКИЙ ЧЕК (SVG БЕЗ ТЕКСТА) ---
  function renderPastryTicketSVG(pastry, glaze, syrup, sprinkle) {
    let baseSvg = '';
    if (pastry.shape === 'donut') {
      baseSvg = `<ellipse cx="44" cy="30" rx="30" ry="20" fill="#e59a3c" stroke="#361a08" stroke-width="3"/>` +
        (glaze ? `<ellipse cx="44" cy="28" rx="26" ry="16" fill="${glaze.color}"/>` : '') +
        `<ellipse cx="44" cy="30" rx="9" ry="6" fill="#fff" stroke="#361a08" stroke-width="2.5"/>`;
    } else if (pastry.shape === 'waffle') {
      baseSvg = `<rect x="14" y="10" width="60" height="38" rx="8" fill="#de9435" stroke="#361a08" stroke-width="3"/>` +
        (glaze ? `<rect x="18" y="14" width="52" height="30" rx="6" fill="${glaze.color}" opacity="0.9"/>` : '');
    } else if (pastry.shape === 'fries') {
      baseSvg = `<rect x="22" y="10" width="8" height="38" rx="3" fill="#f2b824" stroke="#361a08" stroke-width="2"/><rect x="34" y="6" width="8" height="42" rx="3" fill="#f2b824" stroke="#361a08" stroke-width="2"/><rect x="46" y="8" width="8" height="40" rx="3" fill="#f2b824" stroke="#361a08" stroke-width="2"/><rect x="58" y="12" width="8" height="36" rx="3" fill="#f2b824" stroke="#361a08" stroke-width="2"/>`;
    } else if (pastry.shape === 'shrimp') {
      baseSvg = `<path d="M 24 36 A 18 18 0 1 1 56 26" fill="none" stroke="#eb8328" stroke-width="12" stroke-linecap="round"/><polygon points="56,28 70,20 68,36" fill="#e63322"/>`;
    } else {
      baseSvg = `<ellipse cx="44" cy="30" rx="30" ry="18" fill="#d9892e" stroke="#361a08" stroke-width="3"/>` +
        (glaze ? `<ellipse cx="44" cy="28" rx="24" ry="14" fill="${glaze.color}"/>` : '');
    }

    let bottles = '';
    if (syrup) {
      bottles += `<svg width="26" height="38" viewBox="0 0 26 38"><polygon points="10,8 16,8 14,1 12,1" fill="#dff6ff" stroke="#0b5a8f" stroke-width="1.5"/><rect x="4" y="8" width="18" height="28" rx="5" fill="${syrup.color}" stroke="#0b5a8f" stroke-width="2"/></svg>`;
    }
    if (sprinkle) {
      bottles += `<svg width="28" height="36" viewBox="0 0 28 36"><rect x="6" y="2" width="16" height="7" rx="3" fill="#9ecae0" stroke="#0b5a8f" stroke-width="1.5"/><rect x="4" y="9" width="20" height="25" rx="5" fill="#fff" stroke="#0b5a8f" stroke-width="2"/><circle cx="10" cy="22" r="2.5" fill="${sprinkle.colors[0]}"/><circle cx="18" cy="20" r="2.5" fill="${sprinkle.colors[1] || '#ff0'}"/><circle cx="14" cy="27" r="2.5" fill="${sprinkle.colors[2] || '#0f0'}"/></svg>`;
    }

    return `<div class="ticket-visual-block">
      <svg width="88" height="56" viewBox="0 0 88 56">${baseSvg}</svg>
      ${bottles ? `<div class="ticket-row">${bottles}</div>` : ''}
    </div>`;
  }

  function renderBurgerTicketSVG(layers) {
    const h = 44 + layers.length * 16;
    let y = h - 18;
    let svg = `<rect x="14" y="${y}" width="72" height="12" rx="5" fill="#e6a045" stroke="#381a08" stroke-width="2"/>`;
    y -= 2;
    for (const id of layers) {
      let label = '';
      if (id === 'patty') {
        y -= 14; svg += `<rect x="16" y="${y}" width="68" height="13" rx="5" fill="#6b361a" stroke="#381a08" stroke-width="2"/>`;
        label = 'Котл.';
      } else if (id === 'bacon') {
        y -= 10; svg += `<rect x="18" y="${y}" width="64" height="9" rx="4" fill="#9c2d19" stroke="#381a08" stroke-width="1.5"/><line x1="22" y1="${y + 4.5}" x2="78" y2="${y + 4.5}" stroke="#ffd9cc" stroke-width="2"/>`;
        label = 'Бекон';
      } else if (id === 'cheddar' || id === 'mozzarella') {
        const col = id === 'cheddar' ? '#ffb31a' : '#fff4cc';
        y -= 9; svg += `<polygon points="12,${y} 88,${y} 82,${y + 8} 18,${y + 8}" fill="${col}" stroke="#7a4b08" stroke-width="1.5"/>`;
        label = id === 'cheddar' ? 'Чеддер' : 'Моцар.';
      } else {
        const s = GAME_DATA.burgerSauces.find(x => x.id === id);
        y -= 8; svg += `<rect x="20" y="${y}" width="60" height="7" rx="3.5" fill="${s ? s.color : '#f00'}"/>`;
        label = s ? s.name : 'Соус';
      }
      svg += `<text x="94" y="${y + 8}" font-size="9" font-weight="900" fill="#0b5587" font-family="Nunito,sans-serif">${label}</text>`;
    }
    svg += `<path d="M 14 ${y} A 36 22 0 0 1 86 ${y} Z" fill="#e6a045" stroke="#381a08" stroke-width="2"/>`;
    return `<div class="ticket-visual-block"><svg width="142" height="${h}" viewBox="0 0 142 ${h}">${svg}</svg></div>`;
  }

  function renderDrinkTicketSVG(drink, iceCount) {
    let iceSvg = '';
    if (iceCount > 0) {
      for (let i = 0; i < iceCount; i++) {
        iceSvg += `<rect x="${20 + (i % 2) * 14}" y="${22 + Math.floor(i / 2) * 11}" width="11" height="11" rx="2.5" fill="rgba(255,255,255,0.88)" stroke="#38b6ff" stroke-width="1.5"/>`;
      }
    }
    const iceBadge = iceCount > 0 ? `🧊 ×${iceCount}` : '🚫 Без льда';
    return `<div class="ticket-visual-block">
      <div class="ticket-row" style="gap:8px;">
        <svg width="64" height="64" viewBox="0 0 64 64">
          <polygon points="10,6 54,6 48,58 16,58" fill="#e8fbff" stroke="#5da4c7" stroke-width="2.5"/>
          <polygon points="13,18 51,18 46,56 18,56" fill="${drink.color}"/>
          <rect x="16" y="10" width="5" height="44" rx="2" fill="rgba(255,255,255,0.45)"/>
          ${iceSvg}
        </svg>
        <div style="text-align:left;font-size:11px;line-height:1.35;">
          <div>${drink.icon} ${drink.name}</div>
          <div style="color:#0b73b8;">${iceBadge}</div>
        </div>
      </div>
    </div>`;
  }

  function renderTicket() {
    if (!run.customer || !run.orderTaken) {
      el.ticketNum.textContent = '#--';
      el.ticketBody.innerHTML = `<div class="ticket-empty">Примите заказ у клиента в зале</div>`;
      return;
    }
    const o = run.customer.order;
    let html = '';
    if (o.pastryId) {
      const p = GAME_DATA.pastries.find(x => x.id === o.pastryId);
      const g = o.glazeId ? GAME_DATA.glazes.find(x => x.id === o.glazeId) : null;
      const s = o.syrupId ? GAME_DATA.syrups.find(x => x.id === o.syrupId) : null;
      const sp = o.sprinkleId ? GAME_DATA.sprinkles.find(x => x.id === o.sprinkleId) : null;
      html += renderPastryTicketSVG(p, g, s, sp);
    }
    if (o.burgerLayers) html += renderBurgerTicketSVG(o.burgerLayers);
    if (o.drinkId) {
      const d = GAME_DATA.drinks.find(x => x.id === o.drinkId);
      html += renderDrinkTicketSVG(d, o.iceCount);
    }
    el.ticketNum.textContent = `#0${run.customer.num}`;
    el.ticketBody.innerHTML = html;
  }

  function spawnNextCustomer() {
    if (run.ordersDone >= run.ordersTarget) { finishDay(); return; }

    const pastries = GAME_DATA.pastries.filter(p => state.unlockedPastries.includes(p.id));
    const drinks = GAME_DATA.drinks.filter(d => state.unlockedDrinks.includes(d.id));
    const glazes = GAME_DATA.glazes.filter(g => state.unlockedGlazes.includes(g.id));
    const syrups = GAME_DATA.syrups.filter(s => state.unlockedSyrups.includes(s.id));
    const sprinkles = GAME_DATA.sprinkles.filter(sp => state.unlockedSprinkles.includes(sp.id));
    const bSauces = GAME_DATA.burgerSauces.filter(bs => state.unlockedBurgerSauces.includes(bs.id));

    const palette = GAME_DATA.buddyPalettes[Math.floor(Math.random() * GAME_DATA.buddyPalettes.length)];

    const isTut = state.day === 1 && run.ordersDone === 0;
    let order;
    if (isTut) {
      order = {
        pastryId: 'donut',
        glazeId: 'strawberry_glaze',
        syrupId: 'vanilla',
        sprinkleId: 'rainbow',
        burgerLayers: null,
        drinkId: 'aqua_soda',
        iceCount: 2
      };
    } else {
      // ... ваш существующий код генерации случайного order ...
    }

    const wantsPastry = Math.random() < 0.65;
    const wantsBurger = !wantsPastry || Math.random() < 0.55;
    const wantsDrink = Math.random() < 0.72;

    const chosenPastry = wantsPastry ? pastries[Math.floor(Math.random() * pastries.length)] : null;
    const isSweet = chosenPastry && chosenPastry.type === 'sweet';

    // Генерация слоёв бургера (1 или 2 котлеты, бекон, сыр, соус)
    let burgerLayers = null;
    if (wantsBurger) {
      burgerLayers = ['patty'];
      burgerLayers.push(GAME_DATA.burgerCheeses[Math.floor(Math.random() * GAME_DATA.burgerCheeses.length)].id);
      if (Math.random() < 0.45) burgerLayers.push('patty'); // Двойная котлета!
      if (Math.random() < 0.5) burgerLayers.push('bacon'); // Бекон!
      if (Math.random() < 0.8) burgerLayers.push(bSauces[Math.floor(Math.random() * bSauces.length)].id);
    }

    const order = {
      pastryId: chosenPastry ? chosenPastry.id : null,
      glazeId: (isSweet && Math.random() < 0.75) ? glazes[Math.floor(Math.random() * glazes.length)].id : null,
      syrupId: (isSweet && Math.random() < 0.65) ? syrups[Math.floor(Math.random() * syrups.length)].id : null,
      sprinkleId: (isSweet && Math.random() < 0.70) ? sprinkles[Math.floor(Math.random() * sprinkles.length)].id : null,
      burgerLayers,
      drinkId: wantsDrink ? drinks[Math.floor(Math.random() * drinks.length)].id : null,
      iceCount: wantsDrink ? (Math.random() < 0.25 ? 0 : 1 + Math.floor(Math.random() * 4)) : 0
    };

    let maxPatience = 95;
    if (hasDecor('orbs')) maxPatience *= 1.2;
    if (hasUpgrade('aroma_chill')) maxPatience *= 1.35;

    run.customer = { num: run.ordersDone + 1, palette, order, patience: maxPatience, maxPatience };
    run.orderTaken = false; run.showingResult = false;
    KitchenPhysics.resetAll();

    el.waitingBanner.classList.add('hidden'); el.scoreBubbles.classList.add('hidden');
    el.activeCustomer.classList.remove('hidden'); el.customerSpeech.classList.remove('hidden');
    el.customerSpeech.textContent = 'Привет! Прими мой заказ!';
    el.buddyAvatar.innerHTML = createBuddySVG(palette, run.customer.num); el.buddyAvatar.classList.remove('angry');
    el.customerNameTag.textContent = palette.name; el.customerNameTag.classList.remove('hidden');
    el.btnTakeOrder.classList.remove('hidden'); el.btnServeOrder.classList.add('hidden'); el.btnNextCustomer.classList.add('hidden');

    renderTicket();
    AudioFX.bell();
  }

  function takeOrder() {
    if (!run.customer || run.orderTaken) return;
    run.orderTaken = true; AudioFX.click();
    el.customerSpeech.textContent = 'Жду свой заказ! 🫧';
    el.btnTakeOrder.classList.add('hidden'); el.btnServeOrder.classList.remove('hidden');
    renderTicket();
    switchStation(run.customer.order.pastryId ? 'fry' : run.customer.order.burgerLayers ? 'burger' : 'drink');
  }

  function serveOrder() {
    if (!run.customer || !run.orderTaken || run.showingResult) return;
    const o = run.customer.order;
    const { fryScore, burgerScore, drinkScore } = KitchenPhysics.evaluateOrder(o);
    const waitScore = Math.round(Math.max(10, (run.customer.patience / run.customer.maxPatience) * 100));
    const avg = Math.round((waitScore + fryScore + burgerScore + drinkScore) / 4);

    const pPrice = o.pastryId ? GAME_DATA.pastries.find(x => x.id === o.pastryId).price : 0;
    const bPrice = o.burgerLayers ? 110 : 0;
    const dPrice = o.drinkId ? GAME_DATA.drinks.find(x => x.id === o.drinkId).price : 0;
    const earned = Math.round((pPrice + bPrice + dPrice) * (0.4 + (avg / 100) * 0.6));

    let tipMult = 0.35;
    GAME_DATA.decor.forEach(d => { if (hasDecor(d.id)) tipMult += d.tipBonus; });
    const tips = Math.round(earned * (avg / 100) * tipMult);

    state.money += earned + tips; run.dayEarned += earned; run.dayTips += tips;
    run.dayScoreSum += avg; run.ordersDone += 1; run.showingResult = true;
    Storage.save(state);

    el.scWait.textContent = `${waitScore}%`;
    el.scFry.textContent = o.pastryId ? `${fryScore}%` : '—';
    el.scBurger.textContent = o.burgerLayers ? `${burgerScore}%` : '—';
    el.scDrink.textContent = o.drinkId ? `${drinkScore}%` : '—';
    el.scoreBubbles.classList.remove('hidden');
    el.customerSpeech.textContent = avg >= 80 ? `Вау! Идеально! +${earned} ₽ и +${tips} ₽ чаевых!` : `Спасибо! +${earned} ₽ и +${tips} ₽ чаевых.`;
    el.btnServeOrder.classList.add('hidden'); el.btnNextCustomer.classList.remove('hidden');
    el.btnNextCustomer.textContent = run.ordersDone >= run.ordersTarget ? '🌅 Завершить день' : '➡ Следующий клиент';
    AudioFX.cash(); updateHUD();
  }

  function initBubbles() {
    el.bgBubbles.innerHTML = '';
    for (let i = 0; i < 14; i++) {
      const b = document.createElement('div'); b.className = 'bg-bubble';
      const s = 18 + Math.random() * 48; b.style.width = `${s}px`; b.style.height = `${s}px`;
      b.style.left = `${Math.random() * 100}%`; b.style.animationDuration = `${8 + Math.random() * 10}s`; b.style.animationDelay = `${-Math.random() * 12}s`;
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
    el.hudDay.textContent = state.day; el.hudOrders.textContent = `${run.ordersDone} / ${run.ordersTarget}`;
    el.hudMoney.textContent = state.money; el.shopMoney.textContent = state.money;
    el.tipsJarSum.textContent = `${run.dayTips} ₽`; el.tipsCoins.style.height = `${Math.min(82, (run.dayTips / 260) * 82)}%`;
  }

  function renderDecor() {
    let html = '';
    if (hasDecor('aquarium')) html += `<div class="decor-aquarium-stand"><div class="decor-aquarium"><span>🐠</span><span>🐟</span></div><div class="aquarium-cabinet"></div></div>`;
    if (hasDecor('plants')) html += `<div class="decor-plants">🪴</div>`;
    if (hasDecor('orbs')) html += `<div class="decor-orbs"><div class="decor-orb-hang"><span>🫧</span></div><div class="decor-orb-hang"><span>🫧</span></div></div>`;
    if (hasDecor('chandelier')) html += `<div class="decor-chandelier"></div>`;
    el.decorLayer.innerHTML = html;
  }

  function startDay() {
    run.active = true; run.ordersTarget = 4 + state.day; run.ordersDone = 0; run.dayEarned = 0; run.dayTips = 0; run.dayScoreSum = 0;
    el.dayModal.classList.add('hidden'); renderDecor(); switchStation('order'); updateHUD(); spawnNextCustomer();
  }

  function finishDay() {
    run.active = false; run.customer = null;
    const avg = run.ordersDone > 0 ? Math.round(run.dayScoreSum / run.ordersDone) : 0;
    state.day += 1; Storage.save(state);
    el.dayModalTitle.textContent = `🌅 День ${state.day - 1} завершён!`;
    el.dayModalSub.textContent = 'Все заказы выполнены! Загляните в магазин перед новым днём.';
    el.dayStatsBox.classList.remove('hidden');
    el.stServed.textContent = `${run.ordersDone} / ${run.ordersTarget}`; el.stAvg.textContent = `${avg}%`;
    el.stEarned.textContent = `${run.dayEarned} ₽`; el.stTips.textContent = `${run.dayTips} ₽`;
    el.btnStartDay.textContent = `▶ Начать день ${state.day}`; el.dayModal.classList.remove('hidden'); updateHUD();
  }

  function renderShop() {
    el.shopMoney.textContent = state.money;
    let items = [];
    if (shopTab === 'menu') {
      const addList = (arr, unlockedArr, label) => arr.filter(x => !x.unlockedByDefault).forEach(x => {
        items.push({ title: `${x.icon || '🍽'} ${x.name}`, desc: `${label}. Откроет новые заказы.`, cost: x.unlockCost, bought: unlockedArr.includes(x.id), buy: () => unlockedArr.push(x.id) });
      });
      addList(GAME_DATA.pastries, state.unlockedPastries, 'Во фритюр');
      addList(GAME_DATA.burgerSauces, state.unlockedBurgerSauces, 'Соус для бургера');
      addList(GAME_DATA.drinks, state.unlockedDrinks, 'Краник в диспенсер');
      addList(GAME_DATA.glazes, state.unlockedGlazes, 'Миска с глазурью');
      addList(GAME_DATA.syrups, state.unlockedSyrups, 'Бутылочка сиропа');
      addList(GAME_DATA.sprinkles, state.unlockedSprinkles, 'Посыпка');
    } else if (shopTab === 'upgrades') {
      items = GAME_DATA.upgrades.map(u => ({ title: `${u.icon} ${u.name}`, desc: u.desc, cost: u.cost, bought: state.upgrades.includes(u.id), buy: () => state.upgrades.push(u.id) }));
    } else {
      items = GAME_DATA.decor.map(d => ({ title: `${d.icon} ${d.name}`, desc: d.desc, cost: d.cost, bought: state.decor.includes(d.id), buy: () => state.decor.push(d.id) }));
    }

    el.shopList.innerHTML = items.map((it, i) => `
      <div class="shop-item">
        <div><strong>${it.title}</strong><p style="font-size:13px;opacity:0.85;margin-top:4px;">${it.desc}</p></div>
        <button class="jelly-btn ${it.bought ? 'btn-green' : 'btn-shop'}" data-buy="${i}" ${it.bought || state.money < it.cost ? 'disabled' : ''}>${it.bought ? '✓ Куплено' : `Купить за ${it.cost} ₽`}</button>
      </div>`).join('');

    el.shopList.querySelectorAll('[data-buy]').forEach(btn => {
      btn.onclick = () => {
        const it = items[Number(btn.dataset.buy)];
        if (it.bought || state.money < it.cost) return;
        state.money -= it.cost; it.buy(); Storage.save(state);
        AudioFX.cash(); showToast(`🎉 Куплено: ${it.title}`); renderDecor(); updateHUD(); renderShop();
      };
    });
  }

  document.querySelectorAll('.station-tab').forEach(tab => { tab.onclick = () => switchStation(tab.dataset.station); });
  el.btnTakeOrder.onclick = takeOrder; el.btnServeOrder.onclick = serveOrder;
  el.btnNextCustomer.onclick = () => { AudioFX.click(); spawnNextCustomer(); };
  el.btnTrashFry.onclick = () => { KitchenPhysics.trashFry(); AudioFX.click(); };
  el.btnTrashTop.onclick = () => { KitchenPhysics.trashFry(); AudioFX.click(); showToast('🗑 Выпечка выброшена'); };
  el.btnTrashBurger.onclick = () => { KitchenPhysics.trashBurger(); AudioFX.click(); };
  el.btnTrashDrink.onclick = () => { KitchenPhysics.trashDrink(); AudioFX.click(); };
  el.btnToTopStation.onclick = () => switchStation('top');

  el.btnStartDay.onclick = () => { AudioFX.click(); startDay(); };
  const openShop = () => { AudioFX.click(); renderShop(); el.shopModal.classList.remove('hidden'); };
  el.btnOpenShop.onclick = openShop; el.btnModalShop.onclick = openShop;
  el.btnCloseShop.onclick = () => { AudioFX.click(); el.shopModal.classList.add('hidden'); };

  document.querySelectorAll('.shop-tab').forEach(tab => {
    tab.onclick = () => {
      AudioFX.click(); shopTab = tab.dataset.tab;
      document.querySelectorAll('.shop-tab').forEach(t => t.classList.toggle('active', t === tab)); renderShop();
    };
  });

  el.btnSound.onclick = () => { el.btnSound.textContent = AudioFX.toggleMute() ? '🔇' : '🔊'; };
  el.btnResetSave.onclick = () => { if (!confirm('Сбросить весь прогресс кафе?')) return; Object.assign(state, Storage.reset()); renderDecor(); updateHUD(); renderShop(); };

  function tick(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000); lastFrame = now;
    if (run.active && run.customer && !run.showingResult) {
      run.customer.patience = Math.max(0, run.customer.patience - dt);
      const ratio = run.customer.patience / run.customer.maxPatience;
      el.patienceFill.style.width = `${ratio * 100}%`;
      el.patienceFill.style.background = ratio > 0.5 ? 'linear-gradient(90deg, #74f24b, #2cc41b)' : ratio > 0.25 ? 'linear-gradient(90deg, #ffd43b, #ff9900)' : 'linear-gradient(90deg, #ff6b6b, #e01e1e)';
      el.buddyAvatar.classList.toggle('angry', ratio < 0.25);
      if (run.customer.patience <= 0) {
        AudioFX.fail(); showToast('😠 Клиент устал ждать и ушёл!');
        run.ordersDone += 1; updateHUD(); switchStation('order'); spawnNextCustomer();
      }
    }
    KitchenPhysics.update(dt, hasUpgrade);
    KitchenPhysics.renderAll();
    if (run.active && state.day === 1 && run.ordersDone === 0 && run.customer && !run.showingResult) {
      tutBanner.textContent = KitchenPhysics.getTutorialText(run.station, run.customer.order);
      tutBanner.classList.remove('hidden');
    } else {
      tutBanner.classList.add('hidden');
    }
    requestAnimationFrame(tick);
  }

const tutBanner = document.createElement('div');
  tutBanner.className = 'tutorial-banner hidden';
  document.querySelector('.stage-container').appendChild(tutBanner);

  initBubbles(); renderDecor(); updateHUD(); requestAnimationFrame(tick);
})();
