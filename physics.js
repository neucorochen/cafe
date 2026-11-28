const KitchenPhysics = (() => {
  const W = 760;
  const H = 440;

  const fryCanvas = document.getElementById('fryCanvas');
  const fryCtx = fryCanvas.getContext('2d');
  const drinkCanvas = document.getElementById('drinkCanvas');
  const drinkCtx = drinkCanvas.getContext('2d');
  const topCanvas = document.getElementById('topCanvas');
  const topCtx = topCanvas.getContext('2d');

  let unlockedProvider = () => ({ pastries: [], drinks: [], glazes: [], syrups: [], sprinkles: [], orderTaken: false });
  let onFryFinishedCb = null;

  const FRYER = { x: 42, y: 192, w: 396, h: 214, cx: 240, cy: 300 };
  const PLATE = { cx: 610, cy: 302, rx: 112, ry: 72 };
  const DISH = { cx: 475, cy: 325, rx: 112, ry: 70 };

  // --- СОСТОЯНИЕ ФРИТЮРА ---
  const fry = {
    pastry: null,
    glaze: null,
    onGrill: false,
    finished: false,
    side: 0,
    cook: [0, 0],
    alarmRang: [false, false],
    x: FRYER.cx,
    y: FRYER.cy,
    vy: 0,
    rot: 0,
    vrot: 0,
    scaleX: 1,
    scaleY: 1,
    dragging: false,
    draggingFromBin: null,
    dragStartX: 0,
    dragStartY: 0,
    movedDuringDrag: false,
    particles: [],
    sizzleTick: 0
  };

  // --- СОСТОЯНИЕ БАРА И ДИСПЕНСЕРА ---
  const drink = {
    cupX: 140,
    cupY: 222,
    cupW: 112,
    cupH: 158,
    draggingCup: false,
    dragOffsetX: 0,
    item: null,
    level: 0,
    wavePhase: 0,
    waveAmp: 0,
    activeNozzleIdx: -1,
    iceCubes: [],
    looseIce: [],
    splashes: [],
    pourTick: 0
  };

  // --- СОСТОЯНИЕ ГЛАЗУРИ И ПОСЫПКИ ---
  const top = {
    toolType: null, // null (рука для макания) | 'syrup' | 'sprinkle'
    toolItem: null,
    pointerX: W / 2,
    pointerY: 150,
    pointerDown: false,
    draggingPastry: false,
    pastryX: DISH.cx,
    pastryY: DISH.cy,
    falling: [],
    stuckSyrup: [],
    stuckSprinkles: [],
    glazeSplash: [],
    emitTick: 0
  };

  function getCanvasCoords(canvas, e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H
    };
  }

  function lerpHex(hexA, hexB, t) {
    const c = Math.max(0, Math.min(1, t));
    const a = parseInt(hexA.slice(1), 16);
    const b = parseInt(hexB.slice(1), 16);
    const r = Math.round(((a >> 16) & 255) * (1 - c) + ((b >> 16) & 255) * c);
    const g = Math.round(((a >> 8) & 255) * (1 - c) + ((b >> 8) & 255) * c);
    const bl = Math.round((a & 255) * (1 - c) + (b & 255) * c);
    return `rgb(${r},${g},${bl})`;
  }

  function getCookedColor(pastry, val) {
    if (val <= 0.72) return lerpHex(pastry.rawColor, pastry.cookedColor, val / 0.72);
    return lerpHex(pastry.cookedColor, pastry.burntColor, (val - 0.72) / 0.28);
  }

  // Детализированный кухонный фон
  function drawKitchenBackdrop(ctx, counterY = 175) {
    // Плитка с глянцевым отблеском
    const wallGrad = ctx.createLinearGradient(0, 0, 0, counterY);
    wallGrad.addColorStop(0, '#c2eeff');
    wallGrad.addColorStop(1, '#e8fbff');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, W, counterY);

    ctx.strokeStyle = 'rgba(115, 200, 235, 0.45)';
    ctx.lineWidth = 2;
    for (let x = 0; x <= W; x += 42) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, counterY); ctx.stroke(); }
    for (let y = 0; y <= counterY; y += 34) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    // Подсветка под шкафами
    const glow = ctx.createLinearGradient(0, counterY - 24, 0, counterY);
    glow.addColorStop(0, 'rgba(255,255,255,0)');
    glow.addColorStop(1, 'rgba(255,255,255,0.7)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, counterY - 24, W, 24);

    // Стальная глянцевая столешница
    const cGrad = ctx.createLinearGradient(0, counterY, 0, H);
    cGrad.addColorStop(0, '#ffffff');
    cGrad.addColorStop(0.06, '#cdeaf7');
    cGrad.addColorStop(0.75, '#8ec0d9');
    cGrad.addColorStop(1, '#6c9cb8');
    ctx.fillStyle = cGrad;
    ctx.fillRect(0, counterY, W, H - counterY);

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, counterY); ctx.lineTo(W, counterY); ctx.stroke();
  }

  // Детализированная выпечка + глянцевая глазурь с волнистым краем
  function drawPastryShape(ctx, pastry, cookVal, cx, cy, sx = 1, sy = 1, rot = 0, glaze = null) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.scale(sx, sy);

    const topCol = getCookedColor(pastry, cookVal);
    const sideCol = getCookedColor(pastry, Math.min(1, cookVal + 0.16));
    const outline = '#2b1407';

    ctx.fillStyle = 'rgba(15, 45, 70, 0.22)';
    ctx.beginPath(); ctx.ellipse(0, 18, 96, 56, 0, 0, Math.PI * 2); ctx.fill();

    if (pastry.shape === 'donut') {
      ctx.fillStyle = sideCol; ctx.strokeStyle = outline; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(0, 10, 90, 58, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      const g = ctx.createRadialGradient(-18, -16, 10, 0, 0, 92);
      g.addColorStop(0, '#fff2cc'); g.addColorStop(0.35, topCol); g.addColorStop(1, sideCol);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(0, 0, 90, 58, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // Слой глазури сверху
      if (glaze) {
        const gg = ctx.createRadialGradient(-18, -18, 12, 0, 0, 86);
        gg.addColorStop(0, glaze.lightColor);
        gg.addColorStop(0.55, glaze.color);
        gg.addColorStop(1, glaze.color);
        ctx.fillStyle = gg;
        ctx.beginPath(); ctx.ellipse(0, -2, 82, 50, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = outline; ctx.lineWidth = 3; ctx.stroke();
      }

      // Отверстие пончика
      ctx.fillStyle = '#dff5ff';
      ctx.beginPath(); ctx.ellipse(0, 2, 28, 18, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = outline; ctx.lineWidth = 4.5; ctx.stroke();

      // Глянцевые блики
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      ctx.beginPath(); ctx.ellipse(-34, -24, 24, 9, -0.35, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(38, -16, 14, 6, 0.4, 0, Math.PI * 2); ctx.fill();
    } else if (pastry.shape === 'waffle') {
      ctx.fillStyle = sideCol; ctx.strokeStyle = outline; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.roundRect(-88, -42, 176, 104, 20); ctx.fill(); ctx.stroke();

      ctx.fillStyle = topCol;
      ctx.beginPath(); ctx.roundRect(-88, -52, 176, 104, 20); ctx.fill(); ctx.stroke();

      ctx.fillStyle = 'rgba(110, 48, 12, 0.28)';
      ctx.strokeStyle = 'rgba(65, 28, 6, 0.45)'; ctx.lineWidth = 2;
      for (let x = -68; x <= 44; x += 36) {
        for (let y = -36; y <= 14; y += 30) {
          ctx.beginPath(); ctx.roundRect(x, y, 26, 20, 5); ctx.fill(); ctx.stroke();
        }
      }

      if (glaze) {
        ctx.fillStyle = glaze.color;
        ctx.globalAlpha = 0.88;
        ctx.beginPath(); ctx.roundRect(-78, -44, 156, 86, 18); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath(); ctx.ellipse(-28, -24, 34, 10, -0.15, 0, Math.PI * 2); ctx.fill();
      }
    } else if (pastry.shape === 'eclair') {
      ctx.fillStyle = sideCol; ctx.strokeStyle = outline; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.roundRect(-100, -28, 200, 76, 38); ctx.fill(); ctx.stroke();

      ctx.fillStyle = topCol;
      ctx.beginPath(); ctx.roundRect(-100, -38, 200, 76, 38); ctx.fill(); ctx.stroke();

      if (glaze) {
        ctx.fillStyle = glaze.color;
        ctx.beginPath(); ctx.roundRect(-92, -34, 184, 58, 30); ctx.fill();
        ctx.strokeStyle = outline; ctx.lineWidth = 2.5; ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.38)';
      ctx.beginPath(); ctx.ellipse(-18, -18, 56, 9, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = sideCol; ctx.strokeStyle = outline; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(0, 12, 92, 54, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      const g = ctx.createRadialGradient(-16, -16, 10, 0, 0, 92);
      g.addColorStop(0, '#fff3cf'); g.addColorStop(0.4, topCol); g.addColorStop(1, sideCol);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(0, 0, 92, 54, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      if (glaze) {
        ctx.fillStyle = glaze.color;
        ctx.beginPath(); ctx.ellipse(0, -4, 80, 44, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = outline; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath(); ctx.ellipse(-26, -20, 26, 9, -0.2, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  // --- РАСЧЁТ КООРДИНАТ ЯЩИКОВ, КРАНИКОВ, МИСОК И ПОЛОК ---
  function getFryBins() {
    const list = unlockedProvider().pastries;
    const binW = 152, gap = 16;
    const totalW = list.length * binW + (list.length - 1) * gap;
    const startX = (W - totalW) / 2;
    return list.map((p, i) => ({ pastry: p, x: startX + i * (binW + gap), y: 12, w: binW, h: 86 }));
  }

  function getDrinkSlots() {
    const drinks = unlockedProvider().drinks;
    const count = drinks.length + 1; // +1 слот под лёд
    const slotW = Math.min(130, (W - 80) / count);
    const startX = (W - slotW * count) / 2;
    const slots = drinks.map((d, i) => ({
      type: 'drink', item: d, x: startX + i * slotW, y: 14, w: slotW - 10,
      cx: startX + i * slotW + (slotW - 10) / 2,
      btnY: 128, btnR: 20
    }));
    slots.push({
      type: 'ice', item: { name: 'Лёд', icon: '🧊', color: '#7ef2ff' },
      x: startX + drinks.length * slotW, y: 14, w: slotW - 10,
      cx: startX + drinks.length * slotW + (slotW - 10) / 2,
      btnY: 128, btnR: 20
    });
    return slots;
  }

  function getGlazeBowls() {
    const glazes = unlockedProvider().glazes;
    return glazes.map((g, i) => ({
      glaze: g,
      cx: 120 + (i % 2) * 124,
      cy: 245 + Math.floor(i / 2) * 105,
      rx: 52, ry: 34
    }));
  }

  function getTopShelfItems() {
    const { syrups, sprinkles } = unlockedProvider();
    const items = [];
    syrups.forEach((s, i) => items.push({ type: 'syrup', item: s, x: 55 + i * 74, y: 26, w: 50, h: 78 }));
    sprinkles.forEach((sp, i) => items.push({ type: 'sprinkle', item: sp, x: 420 + i * 86, y: 34, w: 62, h: 70 }));
    return items;
  }

  // --- СОБЫТИЯ 1: ФРИТЮР (ЯЩИКИ -> ФРИТЮР -> ТАРЕЛКА) ---
  fryCanvas.addEventListener('pointerdown', e => {
    const pt = getCanvasCoords(fryCanvas, e);
    const { orderTaken } = unlockedProvider();

    // 1. Проверяем клик по ящику с заготовкой сверху
    if (!fry.onGrill && !fry.finished) {
      const bins = getFryBins();
      for (const b of bins) {
        if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
          if (!orderTaken) return;
          fryCanvas.setPointerCapture(e.pointerId);
          fry.draggingFromBin = b.pastry;
          fry.x = pt.x;
          fry.y = pt.y;
          AudioFX.click();
          return;
        }
      }
    }

    // 2. Клик по выпечке во фритюре
    if (fry.onGrill && fry.pastry) {
      if (Math.hypot(pt.x - fry.x, pt.y - fry.y) <= 100) {
        fryCanvas.setPointerCapture(e.pointerId);
        fry.dragging = true;
        fry.dragStartX = pt.x;
        fry.dragStartY = pt.y;
        fry.movedDuringDrag = false;
      }
    }
  });

  fryCanvas.addEventListener('pointermove', e => {
    const pt = getCanvasCoords(fryCanvas, e);
    if (fry.draggingFromBin) {
      fry.x = pt.x; fry.y = pt.y;
      return;
    }
    if (!fry.dragging) return;
    if (Math.hypot(pt.x - fry.dragStartX, pt.y - fry.dragStartY) > 12) fry.movedDuringDrag = true;
    if (fry.movedDuringDrag) {
      fry.x = Math.max(60, Math.min(W - 60, pt.x));
      fry.y = Math.max(60, Math.min(H - 50, pt.y));
      fry.vy = 0; fry.rot = 0;
    }
  });

  function endFryPointer() {
    if (fry.draggingFromBin) {
      const inFryer = fry.x >= FRYER.x && fry.x <= FRYER.x + FRYER.w && fry.y >= FRYER.y - 30 && fry.y <= FRYER.y + FRYER.h;
      if (inFryer) {
        startFry(fry.draggingFromBin);
      }
      fry.draggingFromBin = null;
      return;
    }
    if (!fry.dragging) return;
    fry.dragging = false;

    if (!fry.movedDuringDrag) {
      flipPastry();
      return;
    }
    if (Math.hypot(fry.x - PLATE.cx, fry.y - PLATE.cy) < 130) {
      fry.onGrill = false;
      fry.finished = true;
      fry.x = PLATE.cx; fry.y = PLATE.cy;
      top.pastryX = DISH.cx; top.pastryY = DISH.cy;
      AudioFX.bell();
      if (onFryFinishedCb) onFryFinishedCb();
    } else {
      fry.x = FRYER.cx; fry.y = FRYER.cy - 35; fry.vy = 110;
    }
  }
  fryCanvas.addEventListener('pointerup', endFryPointer);
  fryCanvas.addEventListener('pointercancel', endFryPointer);

  // --- СОБЫТИЯ 2: БАР И ДИСПЕНСЕР (ДВИГАЕМ СТАКАН + ЖМЁМ КРАНИКИ) ---
  drinkCanvas.addEventListener('pointerdown', e => {
    const pt = getCanvasCoords(drinkCanvas, e);
    if (!unlockedProvider().orderTaken) return;

    // 1. Проверяем кнопки на диспенсере
    const slots = getDrinkSlots();
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (Math.hypot(pt.x - s.cx, pt.y - s.btnY) <= s.btnR + 8) {
        drinkCanvas.setPointerCapture(e.pointerId);
        if (s.type === 'ice') {
          dropIceFromChute(s.cx);
        } else {
          drink.activeNozzleIdx = i;
        }
        return;
      }
    }

    // 2. Захват стакана для перетаскивания по стойке
    if (pt.x >= drink.cupX - 10 && pt.x <= drink.cupX + drink.cupW + 10 && pt.y >= drink.cupY - 10 && pt.y <= drink.cupY + drink.cupH + 15) {
      drinkCanvas.setPointerCapture(e.pointerId);
      drink.draggingCup = true;
      drink.dragOffsetX = pt.x - drink.cupX;
    }
  });

  drinkCanvas.addEventListener('pointermove', e => {
    if (!drink.draggingCup) return;
    const pt = getCanvasCoords(drinkCanvas, e);
    drink.cupX = Math.max(30, Math.min(W - drink.cupW - 30, pt.x - drink.dragOffsetX));
  });

  function endDrinkPointer() {
    drink.draggingCup = false;
    drink.activeNozzleIdx = -1;
  }
  drinkCanvas.addEventListener('pointerup', endDrinkPointer);
  drinkCanvas.addEventListener('pointercancel', endDrinkPointer);

  function dropIceFromChute(chuteX) {
    AudioFX.iceDrop();
    const cupCenter = drink.cupX + drink.cupW / 2;
    const hitsCup = Math.abs(chuteX - cupCenter) < drink.cupW * 0.45;
    if (hitsCup && drink.iceCubes.length < 10) {
      drink.iceCubes.push({
        relX: (chuteX - drink.cupX) + (Math.random() - 0.5) * 16,
        y: 165, vx: (Math.random() - 0.5) * 55, vy: 50,
        size: 24, rot: Math.random() * Math.PI, vrot: (Math.random() - 0.5) * 4, splashed: false
      });
    } else {
      drink.looseIce.push({ x: chuteX, y: 165, vx: (Math.random() - 0.5) * 90, vy: 60, rot: 0, life: 0.9 });
    }
  }

  // --- СОБЫТИЯ 3: ГЛАЗУРЬ (МАКАНИЕ) И ПОЛКИ С ПОСЫПКАМИ ---
  topCanvas.addEventListener('pointerdown', e => {
    const pt = getCanvasCoords(topCanvas, e);
    top.pointerX = pt.x; top.pointerY = pt.y;

    // 1. Клик по бутылочке или посыпке на полке сверху
    const shelfItems = getTopShelfItems();
    for (const si of shelfItems) {
      if (pt.x >= si.x - 6 && pt.x <= si.x + si.w + 6 && pt.y >= si.y - 6 && pt.y <= si.y + si.h + 6) {
        if (top.toolItem && top.toolItem.id === si.item.id) {
          top.toolType = null; top.toolItem = null; // Положить обратно на полку
        } else {
          top.toolType = si.type; top.toolItem = si.item;
        }
        AudioFX.click();
        return;
      }
    }

    if (!fry.finished || !fry.pastry) return;

    // 2. Если в руках нет бутылочки — можно схватить выпечку и макнуть в глазурь!
    if (!top.toolItem) {
      if (Math.hypot(pt.x - top.pastryX, pt.y - top.pastryY) <= 105) {
        topCanvas.setPointerCapture(e.pointerId);
        top.draggingPastry = true;
      }
      return;
    }

    // 3. Если выбрана бутылочка/посыпка — льём/сыпем
    topCanvas.setPointerCapture(e.pointerId);
    top.pointerDown = true;
  });

  topCanvas.addEventListener('pointermove', e => {
    const pt = getCanvasCoords(topCanvas, e);
    top.pointerX = pt.x; top.pointerY = pt.y;
    if (top.draggingPastry) {
      top.pastryX = Math.max(70, Math.min(W - 70, pt.x));
      top.pastryY = Math.max(140, Math.min(H - 50, pt.y));

      // Проверяем касание миски с глазурью (макание!)
      for (const b of getGlazeBowls()) {
        if (Math.hypot(top.pastryX - b.cx, top.pastryY - b.cy) < 62) {
          if (!fry.glaze || fry.glaze.id !== b.glaze.id) {
            fry.glaze = b.glaze;
            AudioFX.pour();
            for (let k = 0; k < 10; k++) {
              top.glazeSplash.push({
                x: b.cx + (Math.random() - 0.5) * 40, y: b.cy,
                vx: (Math.random() - 0.5) * 130, vy: -60 - Math.random() * 90,
                r: 5 + Math.random() * 4, color: b.glaze.color, life: 0.5
              });
            }
          }
        }
      }
    }
  });

  function endTopPointer() {
    top.pointerDown = false;
    if (top.draggingPastry) {
      top.draggingPastry = false;
      top.pastryX = DISH.cx;
      top.pastryY = DISH.cy;
      AudioFX.click();
    }
  }
  topCanvas.addEventListener('pointerup', endTopPointer);
  topCanvas.addEventListener('pointercancel', endTopPointer);

  // --- ПУБЛИЧНЫЕ МЕТОДЫ ---
  function startFry(pastry) {
    fry.pastry = pastry;
    fry.glaze = null;
    fry.onGrill = true;
    fry.finished = false;
    fry.dragging = false;
    fry.side = 0;
    fry.cook = [0, 0];
    fry.alarmRang = [false, false];
    fry.x = FRYER.cx; fry.y = FRYER.y + 10; fry.vy = 140;
    top.stuckSyrup = []; top.stuckSprinkles = [];
  }

  function flipPastry() {
    if (!fry.onGrill || fry.dragging || fry.y < FRYER.cy - 10) return;
    fry.side = fry.side === 0 ? 1 : 0;
    fry.vy = -510; fry.vrot = 11.5; fry.scaleX = 0.84; fry.scaleY = 1.2;
    AudioFX.flip();
  }

  function resetAll() {
    fry.pastry = null; fry.glaze = null; fry.onGrill = false; fry.finished = false;
    fry.dragging = false; fry.draggingFromBin = null; fry.cook = [0, 0]; fry.particles = [];
    drink.item = null; drink.level = 0; drink.iceCubes = []; drink.looseIce = []; drink.splashes = []; drink.activeNozzleIdx = -1;
    top.toolType = null; top.toolItem = null; top.falling = []; top.stuckSyrup = []; top.stuckSprinkles = []; top.pointerDown = false;
    top.pastryX = DISH.cx; top.pastryY = DISH.cy;
  }

  // --- ОБНОВЛЕНИЕ ФИЗИКИ ---
  function update(dt, hasUpgrade) {
    // 1. ФРИТЮР
    if (fry.pastry && fry.onGrill && !fry.dragging) {
      fry.vy += 1550 * dt;
      fry.y += fry.vy * dt;
      fry.rot += fry.vrot * dt;

      if (fry.y >= FRYER.cy) {
        if (fry.vy > 110) {
          fry.scaleX = 1.15; fry.scaleY = 0.85;
          for (let i = 0; i < 10; i++) {
            fry.particles.push({
              x: FRYER.cx + (Math.random() - 0.5) * 140, y: FRYER.cy + 18,
              vx: (Math.random() - 0.5) * 140, vy: -60 - Math.random() * 110,
              r: 4 + Math.random() * 5, life: 0.55, color: 'rgba(255, 224, 110, 0.9)'
            });
          }
        }
        fry.y = FRYER.cy; fry.vy = 0; fry.rot = 0; fry.vrot = 0;
        fry.cook[fry.side] = Math.min(1, fry.cook[fry.side] + dt * 0.145);

        if (hasUpgrade('grill_alarm') && fry.cook[fry.side] >= 0.65 && !fry.alarmRang[fry.side]) {
          fry.alarmRang[fry.side] = true; AudioFX.bell();
        }
        if (hasUpgrade('auto_flip') && fry.side === 0 && fry.cook[0] >= 0.70) flipPastry();

        fry.sizzleTick += dt;
        if (fry.sizzleTick > 0.08) {
          fry.sizzleTick = 0;
          if (Math.random() < 0.3) AudioFX.sizzle();
          fry.particles.push({
            x: FRYER.cx + (Math.random() - 0.5) * 240, y: FRYER.cy + (Math.random() - 0.5) * 90,
            vx: (Math.random() - 0.5) * 20, vy: -35 - Math.random() * 45,
            r: 4 + Math.random() * 6, life: 0.75,
            color: fry.cook[fry.side] > 0.85 ? 'rgba(80,80,80,0.45)' : 'rgba(255, 248, 200, 0.75)'
          });
        }
      }
      fry.scaleX += (1 - fry.scaleX) * Math.min(1, dt * 12);
      fry.scaleY += (1 - fry.scaleY) * Math.min(1, dt * 12);
    }
    for (let i = fry.particles.length - 1; i >= 0; i--) {
      const p = fry.particles[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (p.life <= 0) fry.particles.splice(i, 1);
    }

    // 2. БАР И ДИСПЕНСЕР
    drink.wavePhase += dt * 5.2;
    drink.waveAmp = Math.max(0, drink.waveAmp - dt * 12);

    if (drink.activeNozzleIdx >= 0) {
      const slots = getDrinkSlots();
      const s = slots[drink.activeNozzleIdx];
      if (s && s.type === 'drink') {
        const cupCenter = drink.cupX + drink.cupW / 2;
        const underNozzle = Math.abs(s.cx - cupCenter) < drink.cupW * 0.44;
        if (underNozzle && drink.level < 1) {
          drink.item = s.item;
          const speed = hasUpgrade('fast_pour') ? 0.42 : 0.27;
          drink.level = Math.min(1, drink.level + dt * speed);
          drink.waveAmp = Math.min(8, drink.waveAmp + dt * 26);
          drink.pourTick += dt;
          if (drink.pourTick > 0.08) {
            drink.pourTick = 0;
            AudioFX.pour();
            const surfY = drink.cupY + drink.cupH - drink.level * (drink.cupH - 12);
            drink.splashes.push({
              x: s.cx + (Math.random() - 0.5) * 10, y: surfY,
              vx: (Math.random() - 0.5) * 90, vy: -45 - Math.random() * 65,
              r: 3.5 + Math.random() * 3, color: s.item.lightColor, life: 0.4
            });
          }
        }
      }
    }

    const liquidTopY = drink.cupY + drink.cupH - drink.level * (drink.cupH - 12);
    for (const c of drink.iceCubes) {
      c.vy += 950 * dt;
      if (drink.level > 0.05 && c.y + c.size / 2 > liquidTopY) {
        if (!c.splashed) { c.splashed = true; drink.waveAmp = Math.min(12, drink.waveAmp + 6); }
        const sub = Math.min(1, (c.y + c.size / 2 - liquidTopY) / c.size);
        c.vy -= 1300 * sub * dt; c.vx *= 0.92; c.vy *= 0.89; c.vrot *= 0.9;
      }
      c.relX += c.vx * dt; c.y += c.vy * dt; c.rot += c.vrot * dt;
      if (c.relX < 18) { c.relX = 18; c.vx = Math.abs(c.vx) * 0.4; }
      if (c.relX > drink.cupW - 18) { c.relX = drink.cupW - 18; c.vx = -Math.abs(c.vx) * 0.4; }
      if (c.y > drink.cupY + drink.cupH - 16) { c.y = drink.cupY + drink.cupH - 16; c.vy = -Math.abs(c.vy) * 0.3; c.vx *= 0.8; }
    }
    for (let i = drink.looseIce.length - 1; i >= 0; i--) {
      const l = drink.looseIce[i]; l.vy += 900 * dt; l.x += l.vx * dt; l.y += l.vy * dt; l.life -= dt;
      if (l.y > 380) { l.y = 380; l.vy = -Math.abs(l.vy) * 0.4; }
      if (l.life <= 0) drink.looseIce.splice(i, 1);
    }
    for (let i = drink.splashes.length - 1; i >= 0; i--) {
      const s = drink.splashes[i]; s.vy += 580 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      if (s.life <= 0) drink.splashes.splice(i, 1);
    }

    // 3. ПОСЫПКА И СИРОП
    if (top.pointerDown && top.toolItem && fry.finished) {
      top.emitTick += dt;
      if (top.emitTick >= (top.toolType === 'syrup' ? 0.03 : 0.045)) {
        top.emitTick = 0;
        if (top.toolType === 'syrup') {
          top.falling.push({
            type: 'syrup', id: top.toolItem.id, color: top.toolItem.color,
            x: top.pointerX + (Math.random() - 0.5) * 6, y: Math.min(200, top.pointerY + 32),
            vx: (Math.random() - 0.5) * 20, vy: 160, r: 5.5
          });
          if (Math.random() < 0.35) AudioFX.pour();
        } else {
          const cols = top.toolItem.colors;
          for (let k = 0; k < 2; k++) {
            top.falling.push({
              type: 'sprinkle', id: top.toolItem.id, color: cols[Math.floor(Math.random() * cols.length)],
              x: top.pointerX + (Math.random() - 0.5) * 28, y: Math.min(200, top.pointerY + 28),
              vx: (Math.random() - 0.5) * 60, vy: 90 + Math.random() * 50,
              rot: Math.random() * Math.PI, vrot: (Math.random() - 0.5) * 8, r: 4
            });
          }
          AudioFX.sprinkle();
        }
      }
    }
    for (let i = top.falling.length - 1; i >= 0; i--) {
      const p = top.falling[i]; p.vy += 860 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.rot !== undefined) p.rot += p.vrot * dt;
      const nx = (p.x - DISH.cx) / (DISH.rx - 14), ny = (p.y - DISH.cy) / (DISH.ry - 12);
      if (nx * nx + ny * ny <= 1 && p.y >= DISH.cy - DISH.ry + 14 && Math.random() < 0.42) {
        if (p.type === 'syrup') { if (top.stuckSyrup.length < 180) top.stuckSyrup.push(p); }
        else { if (top.stuckSprinkles.length < 220) top.stuckSprinkles.push(p); }
        top.falling.splice(i, 1); continue;
      }
      if (p.y > H + 20) top.falling.splice(i, 1);
    }
    for (let i = top.glazeSplash.length - 1; i >= 0; i--) {
      const g = top.glazeSplash[i]; g.vy += 600 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.life -= dt;
      if (g.life <= 0) top.glazeSplash.splice(i, 1);
    }
  }

  // --- ОТРИСОВКА 1: ФРИТЮР ---
  function renderFry() {
    const ctx = fryCtx;
    ctx.clearRect(0, 0, W, H);
    drawKitchenBackdrop(ctx, 174);

    // Верхние ящики-хранилища с заготовками
    for (const b of getFryBins()) {
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.strokeStyle = '#5ab8e0'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 14); ctx.fill(); ctx.stroke();

      // Мини-заготовка внутри ящика
      drawPastryShape(ctx, b.pastry, 0, b.x + b.w / 2, b.y + 34, 0.34, 0.34, 0);

      ctx.fillStyle = '#095587'; ctx.font = '900 13px Nunito, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(b.pastry.name, b.x + b.w / 2, b.y + b.h - 10);
    }

    // Две шкалы прожарки под ящиками
    drawCookMeter(ctx, 110, 130, 'Сторона 1', fry.cook[0], fry.side === 0 && fry.onGrill);
    drawCookMeter(ctx, 430, 130, 'Сторона 2', fry.cook[1], fry.side === 1 && fry.onGrill);

    // Ванна фритюра
    ctx.fillStyle = '#5e849c'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(FRYER.x, FRYER.y, FRYER.w, FRYER.h, 22); ctx.fill(); ctx.stroke();

    const oilGrad = ctx.createLinearGradient(0, FRYER.y + 14, 0, FRYER.y + FRYER.h - 14);
    oilGrad.addColorStop(0, '#ffd859'); oilGrad.addColorStop(0.5, '#f5a927'); oilGrad.addColorStop(1, '#d97b16');
    ctx.fillStyle = oilGrad;
    ctx.beginPath(); ctx.roundRect(FRYER.x + 16, FRYER.y + 16, FRYER.w - 32, FRYER.h - 32, 16); ctx.fill();

    // Тарелка справа
    ctx.fillStyle = fry.dragging ? 'rgba(130, 245, 130, 0.92)' : 'rgba(255, 255, 255, 0.94)';
    ctx.strokeStyle = fry.dragging ? '#25b81a' : '#70c8eb'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(PLATE.cx, PLATE.cy, PLATE.rx, PLATE.ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#0c5c8a'; ctx.font = '900 14px Nunito, sans-serif'; ctx.textAlign = 'center';
    if (!fry.finished) ctx.fillText(fry.dragging ? '⬇ Отпусти сюда!' : 'Тарелка', PLATE.cx, PLATE.cy + 5);

    if (fry.pastry && fry.onGrill) {
      drawPastryShape(ctx, fry.pastry, fry.cook[fry.side], fry.x, fry.y, fry.scaleX, fry.scaleY, fry.rot);
    } else if (fry.pastry && fry.finished) {
      drawPastryShape(ctx, fry.pastry, (fry.cook[0] + fry.cook[1]) / 2, PLATE.cx, PLATE.cy - 4, 0.78, 0.78, 0);
      ctx.fillStyle = '#127a1d'; ctx.fillText('✅ Готово! Иди в «Глазурь»', PLATE.cx, PLATE.cy + 94);
    } else if (!fry.draggingFromBin) {
      ctx.fillStyle = '#753f06'; ctx.font = '900 16px Nunito, sans-serif';
      ctx.fillText('Перетащи заготовку сверху сюда', FRYER.cx, FRYER.cy + 5);
    }

    // Если тянем заготовку из ящика
    if (fry.draggingFromBin) {
      drawPastryShape(ctx, fry.draggingFromBin, 0, fry.x, fry.y, 0.85, 0.85, 0);
    }

    for (const p of fry.particles) {
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawCookMeter(ctx, x, y, label, val, isActive) {
    ctx.save();
    ctx.fillStyle = isActive ? '#0a65a6' : '#4a7a96';
    ctx.font = '900 13px Nunito, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(label + (isActive ? ' 🔥' : ''), x, y - 6);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath(); ctx.roundRect(x, y, 200, 22, 11); ctx.fill();
    ctx.strokeStyle = '#7ec8e8'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = 'rgba(72, 224, 60, 0.45)';
    ctx.fillRect(x + 200 * 0.58, y + 2, 200 * 0.24, 18);
    ctx.fillStyle = val < 0.58 ? '#ffbe3d' : val <= 0.82 ? '#34d126' : '#e02f1f';
    ctx.beginPath(); ctx.roundRect(x + 2, y + 2, Math.max(0, 196 * val), 18, 9); ctx.fill();
    ctx.restore();
  }

  // --- ОТРИСОВКА 2: БАР И ДИСПЕНСЕР ---
  function renderDrink() {
    const ctx = drinkCtx;
    ctx.clearRect(0, 0, W, H);
    drawKitchenBackdrop(ctx, 210);

    // Корпус диспенсера
    ctx.fillStyle = '#eaf8ff'; ctx.strokeStyle = '#5ab8e0'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(26, 8, W - 52, 152, 18); ctx.fill(); ctx.stroke();

    const slots = getDrinkSlots();
    slots.forEach((s, i) => {
      // Резервуар с напитком или льдом
      ctx.fillStyle = s.item.color;
      ctx.beginPath(); ctx.roundRect(s.x + 8, s.y + 8, s.w - 16, 76, 10); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(s.x + 14, s.y + 12, 12, 66);

      ctx.fillStyle = '#084e7d'; ctx.font = '900 12px Nunito, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`${s.item.icon} ${s.item.name}`, s.cx, s.y + 100);

      // Краник
      ctx.fillStyle = '#6f9cb8';
      ctx.fillRect(s.cx - 8, 158, 16, 16);

      // Кнопка на кранике
      const pressed = drink.activeNozzleIdx === i;
      ctx.fillStyle = pressed ? '#35d124' : (s.type === 'ice' ? '#24c4f0' : '#ff9924');
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(s.cx, s.btnY, s.btnR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '900 11px Nunito, sans-serif';
      ctx.fillText(s.type === 'ice' ? 'ЛЁД' : 'ЛИТЬ', s.cx, s.btnY + 4);

      // Струя напитка при удержании
      if (pressed && s.type === 'drink') {
        const cupCenter = drink.cupX + drink.cupW / 2;
        const hitsCup = Math.abs(s.cx - cupCenter) < drink.cupW * 0.44;
        const endY = hitsCup ? (drink.cupY + drink.cupH - drink.level * (drink.cupH - 12)) : 382;
        ctx.fillStyle = s.item.color;
        ctx.fillRect(s.cx - 6, 174, 12, Math.max(0, endY - 174));
      }
    });

    // Решётка слива на столешнице
    ctx.fillStyle = '#678da3';
    ctx.beginPath(); ctx.roundRect(30, 380, W - 60, 24, 8); ctx.fill();

    // Стакан (перетаскивается по горизонтали!)
    const cx = drink.cupX, cy = drink.cupY, cw = drink.cupW, ch = drink.cupH;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy); ctx.lineTo(cx + cw, cy);
    ctx.lineTo(cx + cw - 12, cy + ch); ctx.lineTo(cx + 12, cy + ch);
    ctx.closePath(); ctx.clip();

    if (drink.item && drink.level > 0) {
      const surfY = cy + ch - drink.level * (ch - 12);
      const liqGrad = ctx.createLinearGradient(0, surfY, 0, cy + ch);
      liqGrad.addColorStop(0, drink.item.lightColor); liqGrad.addColorStop(1, drink.item.color);
      ctx.fillStyle = liqGrad;
      ctx.beginPath(); ctx.moveTo(cx - 8, cy + ch + 8);
      for (let x = cx; x <= cx + cw; x += 8) {
        ctx.lineTo(x, surfY + Math.sin(drink.wavePhase + x * 0.06) * drink.waveAmp);
      }
      ctx.lineTo(cx + cw + 8, cy + ch + 8); ctx.closePath(); ctx.fill();
    }

    for (const c of drink.iceCubes) {
      ctx.save(); ctx.translate(cx + c.relX, c.y); ctx.rotate(c.rot);
      ctx.fillStyle = 'rgba(225, 252, 255, 0.85)'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(-c.size / 2, -c.size / 2, c.size, c.size, 5); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy); ctx.lineTo(cx + cw, cy);
    ctx.lineTo(cx + cw - 12, cy + ch); ctx.lineTo(cx + 12, cy + ch);
    ctx.closePath(); ctx.stroke();

    // Зелёная отметка 78% на стакане
    const targetY = cy + ch - 0.78 * (ch - 12);
    ctx.strokeStyle = '#25c91e'; ctx.lineWidth = 3; ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.moveTo(cx - 8, targetY); ctx.lineTo(cx + cw + 8, targetY); ctx.stroke();
    ctx.setLineDash([]);

    for (const l of drink.looseIce) {
      ctx.fillStyle = 'rgba(225,252,255,0.85)'; ctx.fillRect(l.x - 10, l.y - 10, 20, 20);
    }
    for (const s of drink.splashes) {
      ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }

    ctx.fillStyle = '#085080'; ctx.font = '900 14px Nunito, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`Наполнено: ${Math.round(drink.level * 100)}% (цель ~78%) • Льда: ${drink.iceCubes.length}`, 30, 428);
  }

  // --- ОТРИСОВКА 3: ГЛАЗУРЬ И ПОЛКИ ---
  function renderTop() {
    const ctx = topCtx;
    ctx.clearRect(0, 0, W, H);
    drawKitchenBackdrop(ctx, 145);

    // Полка для сиропов (слева) и посыпок (справа)
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#6ec4e8'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(34, 102, 260, 14, 6); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(400, 102, 326, 14, 6); ctx.fill(); ctx.stroke();

    for (const si of getTopShelfItems()) {
      const selected = top.toolItem && top.toolItem.id === si.item.id;
      ctx.save();
      if (selected) ctx.globalAlpha = 0.35;
      ctx.fillStyle = si.type === 'syrup' ? si.item.color : '#ffffff';
      ctx.strokeStyle = selected ? '#18a8f0' : '#0b5a8f'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(si.x, si.y, si.w, si.h, 12); ctx.fill(); ctx.stroke();
      ctx.font = '20px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(si.item.icon, si.x + si.w / 2, si.y + si.h / 2 + 4);
      ctx.fillStyle = '#094e7a'; ctx.font = '900 11px Nunito, sans-serif';
      ctx.fillText(si.item.name, si.x + si.w / 2, si.y + si.h + 24);
      ctx.restore();
    }

    // Миски с глазурью слева на столешнице
    for (const b of getGlazeBowls()) {
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#6bbce0'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(b.cx, b.cy, b.rx, b.ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = b.glaze.color;
      ctx.beginPath(); ctx.ellipse(b.cx, b.cy - 2, b.rx - 8, b.ry - 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.ellipse(b.cx - 14, b.cy - 10, 18, 6, -0.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#094e7a'; ctx.font = '900 12px Nunito, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(b.glaze.name, b.cx, b.cy + b.ry + 16);
    }

    // Поднос с пергаментом справа
    ctx.fillStyle = '#4e7894'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(330, 215, 290, 200, 18); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f8fdff';
    ctx.beginPath(); ctx.roundRect(344, 228, 262, 174, 10); ctx.fill();

    if (!fry.finished || !fry.pastry) {
      ctx.fillStyle = '#0b5e94'; ctx.font = '900 16px Nunito, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('Сначала пожарьте выпечку', DISH.cx, DISH.cy - 6);
      ctx.fillText('и перетащите на тарелку!', DISH.cx, DISH.cy + 18);
      return;
    }

    const avgCook = (fry.cook[0] + fry.cook[1]) / 2;
    drawPastryShape(ctx, fry.pastry, avgCook, top.pastryX, top.pastryY, 1.05, 1.05, 0, fry.glaze);

    // Если выпечку не тащат — рисуем прилипший сироп и посыпку
    if (!top.draggingPastry) {
      for (const s of top.stuckSyrup) {
        ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
      }
      for (const sp of top.stuckSprinkles) {
        ctx.save(); ctx.translate(sp.x, sp.y); ctx.rotate(sp.rot);
        ctx.fillStyle = sp.color; ctx.beginPath(); ctx.roundRect(-6, -2.5, 12, 5, 2.5); ctx.fill();
        ctx.restore();
      }
    }

    for (const p of top.falling) {
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    for (const g of top.glazeSplash) {
      ctx.fillStyle = g.color; ctx.beginPath(); ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2); ctx.fill();
    }

    // Выбранная бутылочка следует за курсором
    if (top.toolItem) {
      const bx = top.pointerX, by = Math.min(200, Math.max(85, top.pointerY));
      ctx.save(); ctx.translate(bx, by);
      if (top.pointerDown) ctx.rotate(Math.sin(performance.now() * 0.04) * 0.14);
      ctx.fillStyle = top.toolType === 'syrup' ? top.toolItem.color : '#ffffff';
      ctx.strokeStyle = '#0a5e96'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(-18, -30, 36, 52, 10); ctx.fill(); ctx.stroke();
      ctx.font = '18px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(top.toolItem.icon, 0, 2);
      ctx.restore();
    }
  }

  function evaluateOrder(order) {
    let fryScore = 0;
    if (fry.finished && fry.pastry && fry.pastry.id === order.pastryId) {
      fryScore = Math.round(Math.max(15, 100 - (Math.abs(fry.cook[0] - 0.70) + Math.abs(fry.cook[1] - 0.70)) * 145));
    }

    let drinkScore = 0;
    if (drink.item && drink.item.id === order.drinkId && drink.level > 0.1) {
      drinkScore = Math.round(Math.max(15, 100 - Math.abs(drink.level - 0.78) * 120 - Math.abs(drink.iceCubes.length - order.iceCount) * 16));
    }

    const glazePart = (fry.glaze && fry.glaze.id === order.glazeId) ? 40 : 0;
    const rightSyrup = top.stuckSyrup.filter(s => s.id === order.syrupId).length;
    const rightSpr = top.stuckSprinkles.filter(s => s.id === order.sprinkleId).length;
    const syrupPart = Math.min(30, (rightSyrup / 14) * 30);
    const sprPart = Math.min(30, (rightSpr / 16) * 30);
    const topScore = Math.round(Math.min(100, glazePart + syrupPart + sprPart));

    return { fryScore, drinkScore, topScore };
  }

  return {
    resetAll,
    trashFry() { fry.pastry = null; fry.glaze = null; fry.onGrill = false; fry.finished = false; fry.cook = [0, 0]; top.stuckSyrup = []; top.stuckSprinkles = []; },
    trashDrink() { drink.item = null; drink.level = 0; drink.iceCubes = []; drink.splashes = []; },
    setHandMode() { top.toolType = null; top.toolItem = null; },
    setUnlockedProvider(fn) { unlockedProvider = fn; },
    setOnFryFinished(cb) { onFryFinishedCb = cb; },
    evaluateOrder,
    update,
    renderAll() { renderFry(); renderDrink(); renderTop(); }
  };
})();
