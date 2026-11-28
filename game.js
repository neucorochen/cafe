(() => {
  const state = Storage.load();

  // Состояние текущего дня
  const run = {
    active: false,
    dayLengthSec: 65,
    timeLeft: 65,
    spawnTimer: 0,
    nextCustomerId: 1,
    customers: [],
    selectedCustomerId: null,
    tray: [],
    served: 0,
    lost: 0,
    earned: 0,
    tips: 0,
    drinkPrep: { itemId: null, toppingId: null, progress: 0, ready: false, working: false },
    foodPrep: { itemId: null, toppingId: null, progress: 0, ready: false, working: false }
  };

  let shopTab = 'menu';
  let lastFrame = performance.now();

  // DOM-элементы
  const el = {
    hudDay: document.getElementById('hudDay'),
    hudTimer: document.getElementById('hudTimer'),
    hudMoney: document.getElementById('hudMoney'),
    hallStatus: document.getElementById('hallStatus'),
    decorLayer: document.getElementById('decorLayer'),
    customersRow: document.getElementById('customersRow'),
    drinkMenuGrid: document.getElementById('drinkMenuGrid'),
    foodMenuGrid: document.getElementById('foodMenuGrid'),
    drinkSpeedBadge: document.getElementById('drinkSpeedBadge'),
    foodSpeedBadge: document.getElementById('foodSpeedBadge'),
    drinkPreview: document.getElementById('drinkPreview'),
    foodPreview: document.getElementById('foodPreview'),
    drinkProgress: document.getElementById('drinkProgress'),
    foodProgress: document.getElementById('foodProgress'),
    drinkToppings: document.getElementById('drinkToppings'),
    foodToppings: document.getElementById('foodToppings'),
    btnDrinkToTray: document.getElementById('btnDrinkToTray'),
    btnFoodToTray: document.getElementById('btnFoodToTray'),
    btnDrinkClear: document.getElementById('btnDrinkClear'),
    btnFoodClear: document.getElementById('btnFoodClear'),
    trayCount: document.getElementById('trayCount'),
    traySlots: document.getElementById('traySlots'),
    btnClearTray: document.getElementById('btnClearTray'),
    btnServeSelected: document.getElementById('btnServeSelected'),
    dayModal: document.getElementById('dayModal'),
    dayModalTitle: document.getElementById('dayModalTitle'),
    dayModalSubtitle: document.getElementById('dayModalSubtitle'),
    dayStatsBox: document.getElementById('dayStatsBox'),
    statServed: document.getElementById('statServed'),
    statLost: document.getElementById('statLost'),
    statEarned: document.getElementById('statEarned'),
    statTips: document.getElementById('statTips'),
    btnStartDay: document.getElementById('btnStartDay'),
    btnModalShop: document.getElementById('btnModalShop'),
    btnOpenShop: document.getElementById('btnOpenShop'),
    btnCloseShop: document.getElementById('btnCloseShop'),
    shopModal: document.getElementById('shopModal'),
    shopMoney: document.getElementById('shopMoney'),
    shopList: document.getElementById('shopList'),
    btnResetProgress: document.getElementById('btnResetProgress'),
    btnSound: document.getElementById('btnSound'),
    toastContainer: document.getElementById('toastContainer'),
    bgBubbles: document.getElementById('bgBubbles')
  };

  // --- ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ---

  function hasUpgrade(id) {
    return state.upgrades.includes(id);
  }

  function hasDecor(id) {
    return state.decor.includes(id);
  }

  function getMenuItem(id) {
    return GAME_DATA.menuItems.find(i => i.id === id);
  }

  function getTopping(category, id) {
    if (!id) return null;
    return GAME_DATA.toppings[category].find(t => t.id === id) || null;
  }

  function showToast(text) {
    const node = document.createElement('div');
    node.className = 'toast';
    node.textContent = text;
    el.toastContainer.appendChild(node);
    setTimeout(() => node.remove(), 2600);
  }

  // Генерация глянцевого человечка Frutiger Aero в нужной расцветке
  function createAeroBuddySVG(palette, uid) {
    return `
      <svg viewBox="0 0 200 200" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="headG_${uid}" cx="50%" cy="82%" r="72%">
            <stop offset="0%" stop-color="${palette.glow}"/>
            <stop offset="48%" stop-color="${palette.mid}"/>
            <stop offset="100%" stop-color="${palette.top}"/>
          </radialGradient>
          <radialGradient id="bodyG_${uid}" cx="50%" cy="88%" r="78%">
            <stop offset="0%" stop-color="${palette.glow}"/>
            <stop offset="45%" stop-color="${palette.mid}"/>
            <stop offset="100%" stop-color="${palette.top}"/>
          </radialGradient>
          <linearGradient id="gloss_${uid}" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.92"/>
            <stop offset="100%" stop-color="#ffffff" stop-opacity="0.06"/>
          </linearGradient>
        </defs>

        <!-- Тело и ручки -->
        <path d="M 70 92 C 38 98, 22 135, 22 162 C 22 174, 32 178, 39 175 C 40 183, 56 189, 100 189 C 144 189, 160 183, 161 175 C 168 178, 178 174, 178 162 C 178 135, 162 98, 130 92 Z"
              fill="url(#bodyG_${uid})" stroke="${palette.border}" stroke-width="5" stroke-linejoin="round"/>

        <!-- Блики на плечах -->
        <path d="M 62 104 C 42 114, 33 138, 34 156 C 43 142, 51 124, 66 112 Z" fill="url(#gloss_${uid})"/>
        <path d="M 138 104 C 158 114, 167 138, 166 156 C 157 142, 149 124, 134 112 Z" fill="url(#gloss_${uid})"/>

        <!-- Голова -->
        <circle cx="100" cy="54" r="42" fill="url(#headG_${uid})" stroke="${palette.border}" stroke-width="5"/>

        <!-- Глянцевый блик на голове -->
        <ellipse cx="100" cy="34" rx="25" ry="15" fill="url(#gloss_${uid})"/>
      </svg>
    `;
  }

  // Фоновые пузыри
  function initBackgroundBubbles() {
    el.bgBubbles.innerHTML = '';
    for (let i = 0; i < 16; i++) {
      const b = document.createElement('div');
      b.className = 'bg-bubble';
      const size = 18 + Math.random() * 52;
      b.style.width = `${size}px`;
      b.style.height = `${size}px`;
      b.style.left = `${Math.random() * 100}%`;
      b.style.animationDuration = `${8 + Math.random() * 11}s`;
      b.style.animationDelay = `${-Math.random() * 14}s`;
      el.bgBubbles.appendChild(b);
    }
  }

  // --- ОТРИСОВКА ИНТЕРФЕЙСА ---

  function updateHUD() {
    el.hudDay.textContent = state.day;
    el.hudMoney.textContent = state.money;
    el.shopMoney.textContent = state.money;
    const mins = Math.floor(Math.max(0, run.timeLeft) / 60);
    const secs = Math.floor(Math.max(0, run.timeLeft) % 60);
    el.hudTimer.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function renderDecor() {
    let html = '';
    if (hasDecor('aquarium')) {
      html += `<div class="decor-aquarium"><span>🐠</span><span>🐟</span></div>`;
    }
    if (hasDecor('plants')) {
      html += `<div class="decor-plants">🪴</div>`;
    }
    if (hasDecor('orbs')) {
      html += `<div class="decor-orbs">🫧✨</div>`;
    }
    if (hasDecor('chandelier')) {
      html += `<div class="decor-chandelier"></div>`;
    }
    el.decorLayer.innerHTML = html;
  }

  function renderKitchenMenus() {
    const drinks = GAME_DATA.menuItems.filter(i => i.category === 'drink' && state.unlockedMenu.includes(i.id));
    const foods = GAME_DATA.menuItems.filter(i => i.category === 'food' && state.unlockedMenu.includes(i.id));

    el.drinkSpeedBadge.textContent = hasUpgrade('auto_bar') ? '🤖 Авто' : hasUpgrade('fast_bar') ? '⚡ x2' : 'Обычный';
    el.foodSpeedBadge.textContent = hasUpgrade('auto_chef') ? '✨ Авто' : hasUpgrade('fast_oven') ? '🔥 x2' : 'Обычная';

    el.drinkMenuGrid.innerHTML = drinks.map(item => `
      <button class="menu-btn" data-start-drink="${item.id}">
        <span class="ico">${item.icon}</span>
        <span>${item.name}</span>
        <span class="price-tag">${item.price} ₽</span>
      </button>
    `).join('');

    el.foodMenuGrid.innerHTML = foods.map(item => `
      <button class="menu-btn" data-start-food="${item.id}">
        <span class="ico">${item.icon}</span>
        <span>${item.name}</span>
        <span class="price-tag">${item.price} ₽</span>
      </button>
    `).join('');

    el.drinkMenuGrid.querySelectorAll('[data-start-drink]').forEach(btn => {
      btn.onclick = () => startPrep('drink', btn.dataset.startDrink);
    });
    el.foodMenuGrid.querySelectorAll('[data-start-food]').forEach(btn => {
      btn.onclick = () => startPrep('food', btn.dataset.startFood);
    });

    renderToppings('drink');
    renderToppings('food');
  }

  function renderToppings(category) {
    const container = category === 'drink' ? el.drinkToppings : el.foodToppings;
    const prep = category === 'drink' ? run.drinkPrep : run.foodPrep;
    container.innerHTML = GAME_DATA.toppings[category].map(t => `
      <button class="topping-btn ${prep.toppingId === t.id ? 'active' : ''}" data-top="${t.id}">
        ${t.icon} ${t.name}
      </button>
    `).join('');

    container.querySelectorAll('.topping-btn').forEach(btn => {
      btn.onclick = () => {
        if (!prep.itemId) {
          showToast('Сначала выберите основу!');
          return;
        }
        AudioFX.click();
        prep.toppingId = prep.toppingId === btn.dataset.top ? null : btn.dataset.top;
        renderToppings(category);
        updatePrepUI(category);
      };
    });
  }

  function updatePrepUI(category) {
    const prep = category === 'drink' ? run.drinkPrep : run.foodPrep;
    const previewEl = category === 'drink' ? el.drinkPreview : el.foodPreview;
    const progressEl = category === 'drink' ? el.drinkProgress : el.foodProgress;
    const toTrayBtn = category === 'drink' ? el.btnDrinkToTray : el.btnFoodToTray;

    if (!prep.itemId) {
      previewEl.textContent = category === 'drink' ? 'Выберите напиток' : 'Выберите блюдо';
      progressEl.style.width = '0%';
      toTrayBtn.disabled = true;
      return;
    }

    const item = getMenuItem(prep.itemId);
    const top = getTopping(category, prep.toppingId);
    const topText = top ? ` + ${top.icon} ${top.name}` : '';
    const statusText = prep.ready ? ' — Готово!' : ' — Готовится...';
    previewEl.textContent = `${item.icon} ${item.name}${topText}${statusText}`;
    progressEl.style.width = `${Math.min(100, prep.progress * 100)}%`;
    toTrayBtn.disabled = !prep.ready || run.tray.length >= 3;
  }

  function startPrep(category, itemId) {
    if (!run.active) {
      showToast('Сначала начните день!');
      return;
    }
    const prep = category === 'drink' ? run.drinkPrep : run.foodPrep;
    prep.itemId = itemId;
    prep.toppingId = null;

    const instant = (category === 'drink' && hasUpgrade('auto_bar')) ||
                    (category === 'food' && hasUpgrade('auto_chef'));

    if (instant) {
      prep.progress = 1;
      prep.ready = true;
      prep.working = false;
      AudioFX.ding();
    } else {
      prep.progress = 0;
      prep.ready = false;
      prep.working = true;
      AudioFX.pour();
    }

    renderToppings(category);
    updatePrepUI(category);
  }

  function clearPrep(category) {
    const prep = category === 'drink' ? run.drinkPrep : run.foodPrep;
    prep.itemId = null;
    prep.toppingId = null;
    prep.progress = 0;
    prep.ready = false;
    prep.working = false;
    renderToppings(category);
    updatePrepUI(category);
  }

  function movePrepToTray(category) {
    const prep = category === 'drink' ? run.drinkPrep : run.foodPrep;
    if (!prep.ready || !prep.itemId || run.tray.length >= 3) return;
    run.tray.push({
      category,
      itemId: prep.itemId,
      toppingId: prep.toppingId
    });
    AudioFX.click();
    clearPrep(category);
    renderTray();
    renderCustomers();
  }

  function renderTray() {
    el.trayCount.textContent = run.tray.length;
    if (run.tray.length === 0) {
      el.traySlots.innerHTML = `<div class="tray-empty">Соберите заказ и нажмите на клиента</div>`;
    } else {
      el.traySlots.innerHTML = run.tray.map((entry, idx) => {
        const item = getMenuItem(entry.itemId);
        const top = getTopping(entry.category, entry.toppingId);
        return `
          <div class="tray-item">
            <span>${item.icon} ${item.name}${top ? ` + ${top.icon}` : ''}</span>
            <button class="jelly-btn btn-red btn-sm" data-remove-tray="${idx}">✕</button>
          </div>
        `;
      }).join('');

      el.traySlots.querySelectorAll('[data-remove-tray]').forEach(btn => {
        btn.onclick = () => {
          run.tray.splice(Number(btn.dataset.removeTray), 1);
          AudioFX.click();
          renderTray();
          renderCustomers();
        };
      });
    }

    const canServe = run.active && run.tray.length > 0 && run.selectedCustomerId !== null;
    el.btnServeSelected.disabled = !canServe;
    updatePrepUI('drink');
    updatePrepUI('food');
  }

  // --- КЛИЕНТЫ И ЗАКАЗЫ ---

  function generateOrder() {
    const available = GAME_DATA.menuItems.filter(i => state.unlockedMenu.includes(i.id));
    // С ростом дней клиенты чаще просят по 2-3 позиции
    const maxItems = state.day === 1 ? 2 : 3;
    const roll = Math.random();
    let count = 1;
    if (roll > 0.35) count = 2;
    if (maxItems === 3 && roll > 0.78) count = 3;

    const order = [];
    for (let i = 0; i < count; i++) {
      const item = available[Math.floor(Math.random() * available.length)];
      let toppingId = null;
      if (Math.random() < 0.55) {
        const tops = GAME_DATA.toppings[item.category];
        toppingId = tops[Math.floor(Math.random() * tops.length)].id;
      }
      order.push({ category: item.category, itemId: item.id, toppingId });
    }
    return order;
  }

  function spawnCustomer() {
    if (run.customers.length >= 3) return;
    const palette = GAME_DATA.buddyPalettes[Math.floor(Math.random() * GAME_DATA.buddyPalettes.length)];
    const order = generateOrder();

    // Базовое терпение зависит от числа позиций + бонусы от декора и улучшений
    let basePatience = 28 + order.length * 10;
    if (hasDecor('orbs')) basePatience *= 1.2;
    if (hasUpgrade('aroma_chill')) basePatience *= 1.3;

    const customer = {
      id: run.nextCustomerId++,
      palette,
      order,
      patience: basePatience,
      maxPatience: basePatience
    };
    run.customers.push(customer);
    if (run.selectedCustomerId === null) {
      run.selectedCustomerId = customer.id;
    }
    AudioFX.newCustomer();
    renderCustomers();
    renderTray();
  }

  function renderCustomers() {
    if (run.customers.length === 0) {
      el.customersRow.innerHTML = '';
      el.hallStatus.textContent = run.active
        ? (run.timeLeft > 0 ? 'Ждём новых посетителей...' : 'День почти завершён!')
        : 'Нажмите «Начать день», чтобы открыть кафе!';
      return;
    }

    el.hallStatus.textContent = 'Кликните по клиенту, чтобы выбрать его и отдать заказ';

    // Копия подноса для подсветки совпадений
    const trayKeys = run.tray.map(t => `${t.itemId}_${t.toppingId || 'none'}`);

    el.customersRow.innerHTML = run.customers.map(c => {
      const ratio = Math.max(0, c.patience / c.maxPatience);
      const color = ratio > 0.5 ? 'linear-gradient(90deg, #74f24b, #2cc41b)'
                  : ratio > 0.25 ? 'linear-gradient(90deg, #ffd43b, #ff9900)'
                  : 'linear-gradient(90deg, #ff6b6b, #e01e1e)';
      const isSelected = c.id === run.selectedCustomerId;
      const tempTray = [...trayKeys];

      const itemsHtml = c.order.map(o => {
        const item = getMenuItem(o.itemId);
        const top = getTopping(o.category, o.toppingId);
        const key = `${o.itemId}_${o.toppingId || 'none'}`;
        const matchIdx = tempTray.indexOf(key);
        const matched = matchIdx !== -1;
        if (matched) tempTray.splice(matchIdx, 1);

        return `
          <div class="order-chip ${matched ? 'matched' : ''}">
            <span>${item.icon} ${item.name}</span>
            <span>${top ? `+ ${top.icon}` : ''}</span>
          </div>
        `;
      }).join('');

      return `
        <div class="customer-card ${isSelected ? 'selected' : ''}" data-cust="${c.id}">
          <div class="order-bubble">
            <div class="order-items-list">${itemsHtml}</div>
          </div>
          <div class="buddy-wrap ${ratio < 0.25 ? 'angry' : ''}">
            ${createAeroBuddySVG(c.palette, c.id)}
          </div>
          <div class="patience-wrap">
            <div class="patience-fill" style="width:${ratio * 100}%; background:${color};"></div>
          </div>
        </div>
      `;
    }).join('');

    el.customersRow.querySelectorAll('.customer-card').forEach(card => {
      card.onclick = () => {
        const id = Number(card.dataset.cust);
        run.selectedCustomerId = id;
        AudioFX.click();
        renderCustomers();
        renderTray();
      };
    });
  }

  function orderSignature(list) {
    return list
      .map(x => `${x.itemId}_${x.toppingId || 'none'}`)
      .sort()
      .join('|');
  }

  function serveSelectedCustomer() {
    const idx = run.customers.findIndex(c => c.id === run.selectedCustomerId);
    if (idx === -1 || run.tray.length === 0) return;

    const customer = run.customers[idx];
    const exactMatch = orderSignature(customer.order) === orderSignature(run.tray);

    if (!exactMatch) {
      AudioFX.fail();
      customer.patience = Math.max(2, customer.patience - customer.maxPatience * 0.25);
      showToast('Ой! Заказ на подносе не совпадает с просьбой клиента.');
      renderCustomers();
      return;
    }

    // Расчёт оплаты и чаевых
    let basePrice = 0;
    customer.order.forEach(o => {
      const item = getMenuItem(o.itemId);
      const top = getTopping(o.category, o.toppingId);
      basePrice += item.price + (top ? top.bonus : 0);
    });

    const patienceRatio = customer.patience / customer.maxPatience;
    let tipMultiplier = 0.25;
    GAME_DATA.decor.forEach(d => {
      if (hasDecor(d.id)) tipMultiplier += d.tipBonus;
    });

    const tips = Math.round(basePrice * patienceRatio * tipMultiplier);
    const total = basePrice + tips;

    state.money += total;
    run.earned += basePrice;
    run.tips += tips;
    run.served += 1;
    Storage.save(state);

    AudioFX.cash();
    showToast(`✨ Идеально! +${basePrice} ₽ и +${tips} ₽ чаевых`);

    run.tray = [];
    run.customers.splice(idx, 1);
    run.selectedCustomerId = run.customers.length > 0 ? run.customers[0].id : null;

    updateHUD();
    renderTray();
    renderCustomers();
  }

  // --- ИГРОВОЙ ЦИКЛ ---

  function startDay() {
    run.active = true;
    run.timeLeft = run.dayLengthSec;
    run.spawnTimer = 1.2;
    run.customers = [];
    run.selectedCustomerId = null;
    run.tray = [];
    run.served = 0;
    run.lost = 0;
    run.earned = 0;
    run.tips = 0;
    clearPrep('drink');
    clearPrep('food');

    el.dayModal.classList.add('hidden');
    renderDecor();
    renderKitchenMenus();
    renderTray();
    renderCustomers();
    updateHUD();
    spawnCustomer();
  }

  function finishDay() {
    run.active = false;
    state.day += 1;
    Storage.save(state);

    el.dayModalTitle.textContent = `🌅 День ${state.day - 1} завершён!`;
    el.dayModalSubtitle.textContent = 'Отличная работа! Загляните в магазин за декором, техникой и новыми блюдами.';
    el.dayStatsBox.style.display = 'grid';
    el.statServed.textContent = run.served;
    el.statLost.textContent = run.lost;
    el.statEarned.textContent = `${run.earned} ₽`;
    el.statTips.textContent = `${run.tips} ₽`;
    el.btnStartDay.textContent = `▶ Начать день ${state.day}`;
    el.dayModal.classList.remove('hidden');
    updateHUD();
  }

  function tick(now) {
    const dt = Math.min(0.1, (now - lastFrame) / 1000);
    lastFrame = now;

    if (run.active) {
      // Таймер дня
      if (run.timeLeft > 0) {
        run.timeLeft = Math.max(0, run.timeLeft - dt);
        run.spawnTimer -= dt;
        if (run.spawnTimer <= 0 && run.customers.length < 3) {
          spawnCustomer();
          run.spawnTimer = Math.max(4.5, 9.5 - state.day * 0.45);
        }
      } else if (run.customers.length === 0) {
        finishDay();
      }

      // Прогресс готовки
      ['drink', 'food'].forEach(cat => {
        const prep = cat === 'drink' ? run.drinkPrep : run.foodPrep;
        if (prep.working && prep.itemId) {
          const item = getMenuItem(prep.itemId);
          const speedMult = (cat === 'drink' && hasUpgrade('fast_bar')) ||
                            (cat === 'food' && hasUpgrade('fast_oven')) ? 2 : 1;
          prep.progress += (dt * 1000 * speedMult) / item.prepMs;
          if (prep.progress >= 1) {
            prep.progress = 1;
            prep.working = false;
            prep.ready = true;
            AudioFX.ding();
          }
          updatePrepUI(cat);
        }
      });

      // Терпение клиентов
      let customerLeft = false;
      for (let i = run.customers.length - 1; i >= 0; i--) {
        const c = run.customers[i];
        c.patience -= dt;
        if (c.patience <= 0) {
          run.customers.splice(i, 1);
          run.lost += 1;
          customerLeft = true;
          AudioFX.fail();
          showToast('😠 Клиент не дождался заказа и ушёл!');
          if (run.selectedCustomerId === c.id) {
            run.selectedCustomerId = run.customers[0] ? run.customers[0].id : null;
          }
        }
      }

      // Плавное обновление полосок терпения без перерисовки всего DOM
      if (customerLeft) {
        renderCustomers();
        renderTray();
      } else {
        run.customers.forEach(c => {
          const card = el.customersRow.querySelector(`[data-cust="${c.id}"]`);
          if (!card) return;
          const ratio = Math.max(0, c.patience / c.maxPatience);
          const bar = card.querySelector('.patience-fill');
          const buddy = card.querySelector('.buddy-wrap');
          if (bar) {
            bar.style.width = `${ratio * 100}%`;
            bar.style.background = ratio > 0.5 ? 'linear-gradient(90deg, #74f24b, #2cc41b)'
              : ratio > 0.25 ? 'linear-gradient(90deg, #ffd43b, #ff9900)'
              : 'linear-gradient(90deg, #ff6b6b, #e01e1e)';
          }
          if (buddy) buddy.classList.toggle('angry', ratio < 0.25);
        });
      }

      updateHUD();
    }

    requestAnimationFrame(tick);
  }

  // --- МАГАЗИН ---

  function renderShop() {
    el.shopMoney.textContent = state.money;
    let items = [];

    if (shopTab === 'menu') {
      items = GAME_DATA.menuItems
        .filter(i => !i.unlockedByDefault)
        .map(i => ({
          id: i.id,
          title: `${i.icon} ${i.name}`,
          desc: `Категория: ${i.category === 'drink' ? 'Напиток' : 'Еда'}. Цена продажи: ${i.price} ₽.`,
          cost: i.unlockCost,
          bought: state.unlockedMenu.includes(i.id),
          buy: () => state.unlockedMenu.push(i.id)
        }));
    } else if (shopTab === 'upgrades') {
      items = GAME_DATA.upgrades.map(u => ({
        id: u.id,
        title: `${u.icon} ${u.name}`,
        desc: u.desc,
        cost: u.cost,
        bought: state.upgrades.includes(u.id),
        buy: () => state.upgrades.push(u.id)
      }));
    } else {
      items = GAME_DATA.decor.map(d => ({
        id: d.id,
        title: `${d.icon} ${d.name}`,
        desc: d.desc,
        cost: d.cost,
        bought: state.decor.includes(d.id),
        buy: () => state.decor.push(d.id)
      }));
    }

    el.shopList.innerHTML = items.map((it, idx) => `
      <div class="shop-item">
        <div>
          <div class="shop-item-title">${it.title}</div>
          <div class="shop-item-desc">${it.desc}</div>
        </div>
        <button class="jelly-btn ${it.bought ? 'btn-green' : 'btn-shop'}"
                data-buy-idx="${idx}"
                ${it.bought || state.money < it.cost ? 'disabled' : ''}>
          ${it.bought ? '✓ Куплено' : `Купить за ${it.cost} ₽`}
        </button>
      </div>
    `).join('');

    el.shopList.querySelectorAll('[data-buy-idx]').forEach(btn => {
      btn.onclick = () => {
        const it = items[Number(btn.dataset.buyIdx)];
        if (it.bought || state.money < it.cost) return;
        state.money -= it.cost;
        it.buy();
        Storage.save(state);
        AudioFX.cash();
        showToast(`🎉 Куплено: ${it.title}`);
        renderDecor();
        renderKitchenMenus();
        updateHUD();
        renderShop();
      };
    });
  }

  // --- ПРИВЯЗКА СОБЫТИЙ ---

  el.btnDrinkToTray.onclick = () => movePrepToTray('drink');
  el.btnFoodToTray.onclick = () => movePrepToTray('food');
  el.btnDrinkClear.onclick = () => { AudioFX.click(); clearPrep('drink'); };
  el.btnFoodClear.onclick = () => { AudioFX.click(); clearPrep('food'); };
  el.btnClearTray.onclick = () => {
    AudioFX.click();
    run.tray = [];
    renderTray();
    renderCustomers();
  };
  el.btnServeSelected.onclick = serveSelectedCustomer;
  el.btnStartDay.onclick = () => { AudioFX.click(); startDay(); };

  function openShop() {
    AudioFX.click();
    renderShop();
    el.shopModal.classList.remove('hidden');
  }

  el.btnOpenShop.onclick = openShop;
  el.btnModalShop.onclick = openShop;
  el.btnCloseShop.onclick = () => {
    AudioFX.click();
    el.shopModal.classList.add('hidden');
  };

  document.querySelectorAll('.shop-tab').forEach(tab => {
    tab.onclick = () => {
      AudioFX.click();
      shopTab = tab.dataset.tab;
      document.querySelectorAll('.shop-tab').forEach(t => t.classList.toggle('active', t === tab));
      renderShop();
    };
  });

  el.btnSound.onclick = () => {
    const muted = AudioFX.toggleMute();
    el.btnSound.textContent = muted ? '🔇' : '🔊';
  };

  el.btnResetProgress.onclick = () => {
    if (!confirm('Сбросить все деньги, декор и открытые блюда?')) return;
    Object.assign(state, Storage.reset());
    renderDecor();
    renderKitchenMenus();
    updateHUD();
    renderShop();
    showToast('Прогресс сброшен');
  };

  // --- ЗАПУСК ---
  initBackgroundBubbles();
  renderDecor();
  renderKitchenMenus();
  renderTray();
  updateHUD();
  requestAnimationFrame(tick);
})();
