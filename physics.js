const KitchenPhysics = (() => {
  const W = 760;
  const H = 390;

  const fryCanvas = document.getElementById('fryCanvas');
  const fryCtx = fryCanvas.getContext('2d');
  const drinkCtx = document.getElementById('drinkCanvas').getContext('2d');
  const topCanvas = document.getElementById('topCanvas');
  const topCtx = topCanvas.getContext('2d');

  let onFryFinishedCb = null;

  // Координаты фритюрницы и тарелки на станции жарки
  const FRYER = { x: 48, y: 142, w: 390, h: 215, cx: 243, cy: 252 };
  const PLATE = { cx: 605, cy: 255, rx: 112, ry: 72 };
  const CUP = { x: 280, y: 128, w: 200, h: 222 };
  const DISH = { cx: 380, cy: 252, rx: 128, ry: 82 };

  // --- СОСТОЯНИЕ ФРИТЮРА ---
  const fry = {
    pastry: null,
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
    dragStartX: 0,
    dragStartY: 0,
    movedDuringDrag: false,
    particles: [],
    sizzleTick: 0
  };

  // --- СОСТОЯНИЕ БАРА И ЛЬДА ---
  const drink = {
    item: null,
    pouring: false,
    level: 0,
    wavePhase: 0,
    waveAmp: 0,
    iceCubes: [],
    splashes: [],
    pourTick: 0
  };

  // --- СОСТОЯНИЕ ПОСЫПКИ ---
  const top = {
    toolType: null,
    toolItem: null,
    pointerX: W / 2,
    pointerY: 90,
    pointerDown: false,
    falling: [],
    stuckSyrup: [],
    stuckSprinkles: [],
    emitTick: 0
  };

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

  // Общий кухонный фон: плиточный фартук + металлическая столешница
  function drawKitchenBackdrop(ctx, counterY = 135) {
    // Плиточный фартук
    ctx.fillStyle = '#dff7ff';
    ctx.fillRect(0, 0, W, counterY);
    ctx.strokeStyle = 'rgba(130, 210, 240, 0.55)';
    ctx.lineWidth = 2;
    for (let x = 0; x <= W; x += 44) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, counterY); ctx.stroke();
    }
    for (let y = 0; y <= counterY; y += 34) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    // Столешница из глянцевого металла/стекла
    const cGrad = ctx.createLinearGradient(0, counterY, 0, H);
    cGrad.addColorStop(0, '#ffffff');
    cGrad.addColorStop(0.08, '#c9e8f5');
    cGrad.addColorStop(1, '#8fbcd4');
    ctx.fillStyle = cGrad;
    ctx.fillRect(0, counterY, W, H - counterY);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, counterY); ctx.lineTo(W, counterY); ctx.stroke();
  }

  // Детализированная объёмная выпечка с чётким контуром (как на референсе)
  function drawPastryShape(ctx, pastry, cookVal, cx, cy, sx = 1, sy = 1, rot = 0) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.scale(sx, sy);

    const topCol = getCookedColor(pastry, cookVal);
    const sideCol = getCookedColor(pastry, Math.min(1, cookVal + 0.16));
    const outline = '#2b1407';

    // Мягкая тень под выпечкой
    ctx.fillStyle = 'rgba(18, 45, 70, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 18, 108, 62, 0, 0, Math.PI * 2);
    ctx.fill();

    if (pastry.shape === 'donut') {
      // Нижняя объёмная кромка пончика
      ctx.fillStyle = sideCol;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.ellipse(0, 10, 96, 62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Основное пышное тело
      const g = ctx.createRadialGradient(-20, -18, 12, 0, 0, 100);
      g.addColorStop(0, '#fff2cc');
      g.addColorStop(0.32, topCol);
      g.addColorStop(1, sideCol);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, 96, 62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Отверстие в центре с внутренней тенью
      ctx.fillStyle = '#c9e8f5';
      ctx.beginPath();
      ctx.ellipse(0, 2, 31, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = outline;
      ctx.lineWidth = 5;
      ctx.stroke();

      // Блики на верхушке
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      ctx.beginPath();
      ctx.ellipse(-36, -26, 26, 10, -0.35, 0, Math.PI * 2);
      ctx.fill();
    } else if (pastry.shape === 'waffle') {
      // Объёмный низ
      ctx.fillStyle = sideCol;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.roundRect(-94, -46, 188, 112, 22);
      ctx.fill();
      ctx.stroke();

      // Верх вафли
      ctx.fillStyle = topCol;
      ctx.beginPath();
      ctx.roundRect(-94, -56, 188, 112, 22);
      ctx.fill();
      ctx.stroke();

      // Глубокие ячейки вафли
      ctx.fillStyle = 'rgba(110, 48, 12, 0.28)';
      ctx.strokeStyle = 'rgba(65, 28, 6, 0.45)';
      ctx.lineWidth = 2;
      for (let x = -72; x <= 44; x += 38) {
        for (let y = -38; y <= 14; y += 32) {
          ctx.beginPath();
          ctx.roundRect(x, y, 28, 22, 6);
          ctx.fill();
          ctx.stroke();
        }
      }
    } else if (pastry.shape === 'eclair') {
      ctx.fillStyle = sideCol;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.roundRect(-108, -32, 216, 82, 41);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = topCol;
      ctx.beginPath();
      ctx.roundRect(-108, -42, 216, 82, 41);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.beginPath();
      ctx.ellipse(-18, -18, 64, 11, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Пышный панкейк (2 слоя)
      ctx.fillStyle = sideCol;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.ellipse(0, 12, 98, 58, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const g = ctx.createRadialGradient(-18, -18, 10, 0, 0, 98);
      g.addColorStop(0, '#fff3cf');
      g.addColorStop(0.4, topCol);
      g.addColorStop(1, sideCol);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, 98, 58, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  // --- УПРАВЛЕНИЕ ФРИТЮРОМ (ПЕРЕВОРОТ И ПЕРЕТАСКИВАНИЕ НА ТАРЕЛКУ) ---
  function getCanvasCoords(canvas, e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H
    };
  }

  fryCanvas.addEventListener('pointerdown', e => {
    if (!fry.onGrill || !fry.pastry) return;
    const pt = getCanvasCoords(fryCanvas, e);
    const dist = Math.hypot(pt.x - fry.x, pt.y - fry.y);
    if (dist <= 105) {
      fryCanvas.setPointerCapture(e.pointerId);
      fry.dragging = true;
      fry.dragStartX = pt.x;
      fry.dragStartY = pt.y;
      fry.movedDuringDrag = false;
    }
  });

  fryCanvas.addEventListener('pointermove', e => {
    if (!fry.dragging) return;
    const pt = getCanvasCoords(fryCanvas, e);
    if (Math.hypot(pt.x - fry.dragStartX, pt.y - fry.dragStartY) > 12) {
      fry.movedDuringDrag = true;
    }
    if (fry.movedDuringDrag) {
      fry.x = Math.max(70, Math.min(W - 70, pt.x));
      fry.y = Math.max(70, Math.min(H - 60, pt.y));
      fry.vy = 0;
      fry.rot = 0;
    }
  });

  function endFryDrag() {
    if (!fry.dragging) return;
    fry.dragging = false;

    if (!fry.movedDuringDrag) {
      // Короткий клик — переворачиваем выпечку
      flipPastry();
      return;
    }

    // Проверяем, донесли ли до тарелки справа
    const onPlate = Math.hypot(fry.x - PLATE.cx, fry.y - PLATE.cy) < 130;
    if (onPlate) {
      fry.onGrill = false;
      fry.finished = true;
      fry.x = PLATE.cx;
      fry.y = PLATE.cy;
      AudioFX.bell();
      if (onFryFinishedCb) onFryFinishedCb();
    } else {
      // Возвращаем обратно во фритюр с лёгким всплеском
      fry.x = FRYER.cx;
      fry.y = FRYER.cy - 40;
      fry.vy = 120;
    }
  }

  fryCanvas.addEventListener('pointerup', endFryDrag);
  fryCanvas.addEventListener('pointercancel', endFryDrag);

  // --- ПОИНТЕР ДЛЯ СТАНЦИИ ПОСЫПКИ ---
  function updateTopPointer(e) {
    const pt = getCanvasCoords(topCanvas, e);
    top.pointerX = pt.x;
    top.pointerY = pt.y;
  }
  topCanvas.addEventListener('pointerdown', e => {
    topCanvas.setPointerCapture(e.pointerId);
    updateTopPointer(e);
    top.pointerDown = true;
  });
  topCanvas.addEventListener('pointermove', updateTopPointer);
  topCanvas.addEventListener('pointerup', () => { top.pointerDown = false; });
  topCanvas.addEventListener('pointercancel', () => { top.pointerDown = false; });

  // --- ПУБЛИЧНЫЕ МЕТОДЫ ---
  function resetAll() {
    fry.pastry = null;
    fry.onGrill = false;
    fry.finished = false;
    fry.dragging = false;
    fry.side = 0;
    fry.cook = [0, 0];
    fry.alarmRang = [false, false];
    fry.particles = [];

    drink.item = null;
    drink.pouring = false;
    drink.level = 0;
    drink.iceCubes = [];
    drink.splashes = [];

    top.falling = [];
    top.stuckSyrup = [];
    top.stuckSprinkles = [];
    top.pointerDown = false;
  }

  function startFry(pastry) {
    fry.pastry = pastry;
    fry.onGrill = true;
    fry.finished = false;
    fry.dragging = false;
    fry.side = 0;
    fry.cook = [0, 0];
    fry.alarmRang = [false, false];
    fry.x = FRYER.cx;
    fry.y = 110;
    fry.vy = 0;
    fry.rot = 0;
    fry.vrot = 0;
    fry.scaleX = 1;
    fry.scaleY = 1;
    top.stuckSyrup = [];
    top.stuckSprinkles = [];
  }

  function flipPastry() {
    if (!fry.onGrill || fry.dragging || fry.y < FRYER.cy - 10) return;
    fry.side = fry.side === 0 ? 1 : 0;
    fry.vy = -510;
    fry.vrot = 11.5;
    fry.scaleX = 0.84;
    fry.scaleY = 1.2;
    AudioFX.flip();
  }

  function trashFry() {
    fry.pastry = null;
    fry.onGrill = false;
    fry.finished = false;
    fry.dragging = false;
    fry.cook = [0, 0];
    top.stuckSyrup = [];
    top.stuckSprinkles = [];
  }

  function selectDrink(drinkObj) {
    drink.item = drinkObj;
    drink.level = 0;
    drink.iceCubes = [];
    drink.splashes = [];
    drink.pouring = false;
  }

  function setPouring(active) {
    drink.pouring = active && !!drink.item;
  }

  function dropIceCube(count = 1) {
    if (!drink.item) return;
    for (let i = 0; i < count; i++) {
      if (drink.iceCubes.length >= 10) break;
      drink.iceCubes.push({
        x: CUP.x + 48 + Math.random() * (CUP.w - 96),
        y: 45 - i * 34,
        vx: (Math.random() - 0.5) * 70,
        vy: 40,
        size: 32,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 4,
        splashed: false
      });
    }
    AudioFX.iceDrop();
  }

  function trashDrink() {
    drink.item = null;
    drink.level = 0;
    drink.iceCubes = [];
    drink.splashes = [];
    drink.pouring = false;
  }

  function setTopTool(type, item) {
    top.toolType = type;
    top.toolItem = item;
  }

  // --- ОБНОВЛЕНИЕ ФИЗИКИ ---
  function update(dt, hasUpgrade) {
    // 1. ФРИТЮР
    if (fry.pastry && fry.onGrill && !fry.dragging) {
      fry.vy += 1550 * dt;
      fry.y += fry.vy * dt;
      fry.rot += fry.vrot * dt;

      if (fry.y >= FRYER.cy) {
        if (fry.vy > 120) {
          fry.scaleX = 1.16;
          fry.scaleY = 0.84;
          for (let i = 0; i < 10; i++) {
            fry.particles.push({
              x: FRYER.cx + (Math.random() - 0.5) * 150,
              y: FRYER.cy + 20,
              vx: (Math.random() - 0.5) * 140,
              vy: -60 - Math.random() * 110,
              r: 4 + Math.random() * 5,
              life: 0.55,
              color: 'rgba(255, 224, 110, 0.9)'
            });
          }
        }
        fry.y = FRYER.cy;
        fry.vy = 0;
        fry.rot = 0;
        fry.vrot = 0;

        fry.cook[fry.side] = Math.min(1, fry.cook[fry.side] + dt * 0.145);

        if (hasUpgrade('grill_alarm') && fry.cook[fry.side] >= 0.65 && !fry.alarmRang[fry.side]) {
          fry.alarmRang[fry.side] = true;
          AudioFX.bell();
        }
        if (hasUpgrade('auto_flip') && fry.side === 0 && fry.cook[0] >= 0.70) {
          flipPastry();
        }

        // Кипящие пузырьки масла во фритюре
        fry.sizzleTick += dt;
        if (fry.sizzleTick > 0.08) {
          fry.sizzleTick = 0;
          if (Math.random() < 0.35) AudioFX.sizzle();
          fry.particles.push({
            x: FRYER.cx + (Math.random() - 0.5) * 240,
            y: FRYER.cy + (Math.random() - 0.5) * 90,
            vx: (Math.random() - 0.5) * 20,
            vy: -35 - Math.random() * 45,
            r: 4 + Math.random() * 6,
            life: 0.75,
            color: fry.cook[fry.side] > 0.85 ? 'rgba(80,80,80,0.45)' : 'rgba(255, 248, 200, 0.75)'
          });
        }
      }
      fry.scaleX += (1 - fry.scaleX) * Math.min(1, dt * 12);
      fry.scaleY += (1 - fry.scaleY) * Math.min(1, dt * 12);
    }

    for (let i = fry.particles.length - 1; i >= 0; i--) {
      const p = fry.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) fry.particles.splice(i, 1);
    }

    // 2. БАР И ЛЁД
    drink.wavePhase += dt * 5.2;
    drink.waveAmp = Math.max(0, drink.waveAmp - dt * 12);

    if (drink.pouring && drink.item && drink.level < 1) {
      const speed = hasUpgrade('fast_pour') ? 0.42 : 0.27;
      drink.level = Math.min(1, drink.level + dt * speed);
      drink.waveAmp = Math.min(9, drink.waveAmp + dt * 28);
      drink.pourTick += dt;
      if (drink.pourTick > 0.08) {
        drink.pourTick = 0;
        AudioFX.pour();
        const surfY = CUP.y + CUP.h - drink.level * (CUP.h - 14);
        drink.splashes.push({
          x: CUP.x + CUP.w / 2 + (Math.random() - 0.5) * 14,
          y: surfY,
          vx: (Math.random() - 0.5) * 110,
          vy: -50 - Math.random() * 80,
          r: 4 + Math.random() * 4,
          life: 0.45
        });
      }
    }

    const liquidTopY = CUP.y + CUP.h - drink.level * (CUP.h - 14);
    for (const c of drink.iceCubes) {
      c.vy += 980 * dt;
      if (drink.level > 0.05 && c.y + c.size / 2 > liquidTopY) {
        if (!c.splashed) {
          c.splashed = true;
          drink.waveAmp = Math.min(13, drink.waveAmp + 7);
          for (let k = 0; k < 6; k++) {
            drink.splashes.push({
              x: c.x, y: liquidTopY,
              vx: (Math.random() - 0.5) * 150, vy: -90 - Math.random() * 110,
              r: 4 + Math.random() * 4, life: 0.55
            });
          }
        }
        const sub = Math.min(1, (c.y + c.size / 2 - liquidTopY) / c.size);
        c.vy -= 1350 * sub * dt;
        c.vx *= 0.94; c.vy *= 0.90; c.vrot *= 0.92;
      }
      c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vrot * dt;

      const minX = CUP.x + 22, maxX = CUP.x + CUP.w - 22, maxY = CUP.y + CUP.h - 20;
      if (c.x < minX) { c.x = minX; c.vx = Math.abs(c.vx) * 0.5; }
      if (c.x > maxX) { c.x = maxX; c.vx = -Math.abs(c.vx) * 0.5; }
      if (c.y > maxY) { c.y = maxY; c.vy = -Math.abs(c.vy) * 0.35; c.vx *= 0.85; }
    }

    for (let i = 0; i < drink.iceCubes.length; i++) {
      for (let j = i + 1; j < drink.iceCubes.length; j++) {
        const a = drink.iceCubes[i], b = drink.iceCubes[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < 30) {
          const push = (30 - dist) * 0.5;
          a.x -= (dx / dist) * push; a.y -= (dy / dist) * push;
          b.x += (dx / dist) * push; b.y += (dy / dist) * push;
        }
      }
    }

    for (let i = drink.splashes.length - 1; i >= 0; i--) {
      const s = drink.splashes[i];
      s.vy += 600 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      if (s.life <= 0) drink.splashes.splice(i, 1);
    }

    // 3. ПОСЫПКА И СИРОП
    if (top.pointerDown && top.toolItem && fry.finished) {
      top.emitTick += dt;
      const interval = top.toolType === 'syrup' ? 0.03 : 0.045;
      if (top.emitTick >= interval) {
        top.emitTick = 0;
        if (top.toolType === 'syrup') {
          top.falling.push({
            type: 'syrup', id: top.toolItem.id, color: top.toolItem.color,
            x: top.pointerX + (Math.random() - 0.5) * 6,
            y: Math.min(130, top.pointerY + 34),
            vx: (Math.random() - 0.5) * 22, vy: 160, r: 7
          });
          if (Math.random() < 0.35) AudioFX.pour();
        } else {
          const cols = top.toolItem.colors;
          for (let k = 0; k < 2; k++) {
            top.falling.push({
              type: 'sprinkle', id: top.toolItem.id,
              color: cols[Math.floor(Math.random() * cols.length)],
              x: top.pointerX + (Math.random() - 0.5) * 32,
              y: Math.min(130, top.pointerY + 30),
              vx: (Math.random() - 0.5) * 65, vy: 90 + Math.random() * 60,
              rot: Math.random() * Math.PI, vrot: (Math.random() - 0.5) * 9, r: 4.5
            });
          }
          AudioFX.sprinkle();
        }
      }
    }

    for (let i = top.falling.length - 1; i >= 0; i--) {
      const p = top.falling[i];
      p.vy += 880 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.rot !== undefined) p.rot += p.vrot * dt;

      const normX = (p.x - DISH.cx) / (DISH.rx - 14);
      const normY = (p.y - DISH.cy) / (DISH.ry - 12);
      if (normX * normX + normY * normY <= 1 && p.y >= DISH.cy - DISH.ry + 16 && Math.random() < 0.42) {
        if (p.type === 'syrup') {
          if (top.stuckSyrup.length < 180) top.stuckSyrup.push(p);
        } else {
          if (top.stuckSprinkles.length < 220) top.stuckSprinkles.push(p);
        }
        top.falling.splice(i, 1);
        continue;
      }
      if (p.y > H + 20) top.falling.splice(i, 1);
    }
  }

  // --- ОТРИСОВКА СТАНЦИЙ ---
  function renderFry() {
    const ctx = fryCtx;
    ctx.clearRect(0, 0, W, H);
    drawKitchenBackdrop(ctx, 118);

    // 1. ВАННА ФРИТЮРА (СЛЕВА)
    ctx.fillStyle = '#5e849c';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(FRYER.x, FRYER.y, FRYER.w, FRYER.h, 22);
    ctx.fill();
    ctx.stroke();

    // Кипящее золотистое масло внутри фритюрницы
    const oilGrad = ctx.createLinearGradient(0, FRYER.y + 14, 0, FRYER.y + FRYER.h - 14);
    oilGrad.addColorStop(0, '#ffd859');
    oilGrad.addColorStop(0.5, '#f5a927');
    oilGrad.addColorStop(1, '#d97b16');
    ctx.fillStyle = oilGrad;
    ctx.beginPath();
    ctx.roundRect(FRYER.x + 16, FRYER.y + 16, FRYER.w - 32, FRYER.h - 32, 16);
    ctx.fill();

    // Решётка корзины фритюра
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 2;
    for (let x = FRYER.x + 36; x < FRYER.x + FRYER.w - 20; x += 28) {
      ctx.beginPath(); ctx.moveTo(x, FRYER.y + 20); ctx.lineTo(x, FRYER.y + FRYER.h - 20); ctx.stroke();
    }

    // 2. ТАРЕЛКА С САЛФЕТКОЙ (СПРАВА — СЮДА ПЕРЕТАСКИВАТЬ ВЫПЕЧКУ)
    ctx.fillStyle = fry.dragging ? 'rgba(130, 245, 130, 0.92)' : 'rgba(255, 255, 255, 0.94)';
    ctx.strokeStyle = fry.dragging ? '#25b81a' : '#70c8eb';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(PLATE.cx, PLATE.cy, PLATE.rx, PLATE.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0c5c8a';
    ctx.font = '900 14px Nunito, sans-serif';
    ctx.textAlign = 'center';
    if (!fry.finished) {
      ctx.fillText(fry.dragging ? '⬇ Отпусти сюда!' : 'Тарелка', PLATE.cx, PLATE.cy + 5);
    }

    // 3. ВЫПЕЧКА (во фритюре, в руках или уже на тарелке)
    if (fry.pastry && fry.onGrill) {
      drawPastryShape(ctx, fry.pastry, fry.cook[fry.side], fry.x, fry.y, fry.scaleX, fry.scaleY, fry.rot);
    } else if (fry.pastry && fry.finished) {
      const avg = (fry.cook[0] + fry.cook[1]) / 2;
      drawPastryShape(ctx, fry.pastry, avg, PLATE.cx, PLATE.cy - 4, 0.78, 0.78, 0);
      ctx.fillStyle = '#127a1d';
      ctx.font = '900 15px Nunito, sans-serif';
      ctx.fillText('✅ Готово! Иди в «Посыпку»', PLATE.cx, PLATE.cy + 92);
    } else {
      ctx.fillStyle = '#753f06';
      ctx.font = '900 18px Nunito, sans-serif';
      ctx.fillText('Выберите выпечку сверху,', FRYER.cx, FRYER.cy - 6);
      ctx.fillText('чтобы опустить во фритюр', FRYER.cx, FRYER.cy + 18);
    }

    // Пузырьки масла
    for (const p of fry.particles) {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Две шкалы прожарки на фартуке сверху
    drawCookMeter(ctx, 110, 38, 'Сторона 1', fry.cook[0], fry.side === 0 && fry.onGrill);
    drawCookMeter(ctx, 430, 38, 'Сторона 2', fry.cook[1], fry.side === 1 && fry.onGrill);
  }

  function drawCookMeter(ctx, x, y, label, val, isActive) {
    ctx.save();
    ctx.fillStyle = isActive ? '#0a65a6' : '#4a7a96';
    ctx.font = '900 14px Nunito, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label + (isActive ? ' 🔥' : ''), x, y - 8);

    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath(); ctx.roundRect(x, y, 200, 24, 12); ctx.fill();
    ctx.strokeStyle = '#7ec8e8'; ctx.lineWidth = 2.5; ctx.stroke();

    ctx.fillStyle = 'rgba(72, 224, 60, 0.45)';
    ctx.fillRect(x + 200 * 0.58, y + 2, 200 * 0.24, 20);

    const col = val < 0.58 ? '#ffbe3d' : val <= 0.82 ? '#34d126' : '#e02f1f';
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.roundRect(x + 2, y + 2, Math.max(0, 196 * val), 20, 10); ctx.fill();
    ctx.restore();
  }

  function renderDrink() {
    const ctx = drinkCtx;
    ctx.clearRect(0, 0, W, H);
    drawKitchenBackdrop(ctx, 165);

    // Аппарат-диспенсер напитков
    ctx.fillStyle = '#eaf9ff';
    ctx.strokeStyle = '#5ab8e0';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(W / 2 - 75, 0, 150, 52, 14); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#9ecae0';
    ctx.fillRect(W / 2 - 14, 52, 28, 16);

    // Подставка под стакан
    ctx.fillStyle = '#739bb3';
    ctx.beginPath(); ctx.ellipse(W / 2, CUP.y + CUP.h + 2, 118, 16, 0, 0, Math.PI * 2); ctx.fill();

    if (drink.pouring && drink.item) {
      const surfY = CUP.y + CUP.h - drink.level * (CUP.h - 14);
      ctx.fillStyle = drink.item.color;
      ctx.fillRect(W / 2 - 9, 66, 18, Math.max(0, surfY - 66));
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(W / 2 - 4, 66, 4, Math.max(0, surfY - 66));
    }

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(CUP.x, CUP.y); ctx.lineTo(CUP.x + CUP.w, CUP.y);
    ctx.lineTo(CUP.x + CUP.w - 18, CUP.y + CUP.h); ctx.lineTo(CUP.x + 18, CUP.y + CUP.h);
    ctx.closePath(); ctx.clip();

    if (drink.item && drink.level > 0) {
      const surfY = CUP.y + CUP.h - drink.level * (CUP.h - 14);
      const liqGrad = ctx.createLinearGradient(0, surfY, 0, CUP.y + CUP.h);
      liqGrad.addColorStop(0, drink.item.lightColor);
      liqGrad.addColorStop(1, drink.item.color);
      ctx.fillStyle = liqGrad;
      ctx.beginPath();
      ctx.moveTo(CUP.x - 10, CUP.y + CUP.h + 10);
      for (let x = CUP.x; x <= CUP.x + CUP.w; x += 10) {
        ctx.lineTo(x, surfY + Math.sin(drink.wavePhase + x * 0.05) * drink.waveAmp);
      }
      ctx.lineTo(CUP.x + CUP.w + 10, CUP.y + CUP.h + 10);
      ctx.closePath(); ctx.fill();
    }

    for (const c of drink.iceCubes) {
      ctx.save();
      ctx.translate(c.x, c.y); ctx.rotate(c.rot);
      ctx.fillStyle = 'rgba(225, 252, 255, 0.8)';
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect(-c.size / 2, -c.size / 2, c.size, c.size, 7); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(CUP.x, CUP.y); ctx.lineTo(CUP.x + CUP.w, CUP.y);
    ctx.lineTo(CUP.x + CUP.w - 18, CUP.y + CUP.h); ctx.lineTo(CUP.x + 18, CUP.y + CUP.h);
    ctx.closePath(); ctx.stroke();

    const targetY = CUP.y + CUP.h - 0.78 * (CUP.h - 14);
    ctx.strokeStyle = '#25c91e'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(CUP.x - 16, targetY); ctx.lineTo(CUP.x + CUP.w + 16, targetY); ctx.stroke();
    ctx.setLineDash([]);

    for (const s of drink.splashes) {
      ctx.fillStyle = drink.item ? drink.item.lightColor : '#fff';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }

    ctx.fillStyle = '#085b91'; ctx.font = '900 16px Nunito, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`Наполнено: ${Math.round(drink.level * 100)}% (цель ~78%)`, 20, 38);
    ctx.fillText(`Кубиков льда: ${drink.iceCubes.length}`, 20, 64);
  }

  function renderTop() {
    const ctx = topCtx;
    ctx.clearRect(0, 0, W, H);
    drawKitchenBackdrop(ctx, 130);

    // Поднос с пергаментом для украшения десерта
    ctx.fillStyle = '#4e7894';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(140, 152, 480, 206, 20); ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#f8fdff';
    ctx.beginPath(); ctx.roundRect(158, 168, 444, 174, 12); ctx.fill();

    if (!fry.finished || !fry.pastry) {
      ctx.fillStyle = '#0b5e94'; ctx.font = '900 19px Nunito, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('Сначала пожарьте выпечку во фритюре', W / 2, 244);
      ctx.fillText('и перетащите её на тарелку!', W / 2, 270);
      return;
    }

    const avgCook = (fry.cook[0] + fry.cook[1]) / 2;
    drawPastryShape(ctx, fry.pastry, avgCook, DISH.cx, DISH.cy, 1.15, 1.15, 0);

    for (const s of top.stuckSyrup) {
      ctx.fillStyle = s.color;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    for (const sp of top.stuckSprinkles) {
      ctx.save();
      ctx.translate(sp.x, sp.y); ctx.rotate(sp.rot);
      ctx.fillStyle = sp.color;
      ctx.beginPath(); ctx.roundRect(-6, -2.5, 12, 5, 2.5); ctx.fill();
      ctx.restore();
    }
    for (const p of top.falling) {
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }

    if (top.toolItem) {
      const bx = top.pointerX;
      const by = Math.min(110, Math.max(48, top.pointerY));
      ctx.save();
      ctx.translate(bx, by);
      if (top.pointerDown) ctx.rotate(Math.sin(performance.now() * 0.04) * 0.14);
      ctx.fillStyle = top.toolType === 'syrup' ? top.toolItem.color : '#ffffff';
      ctx.strokeStyle = '#0a5e96'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(-20, -34, 40, 56, 12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e3f8ff';
      ctx.beginPath(); ctx.moveTo(-10, 22); ctx.lineTo(10, 22); ctx.lineTo(3, 36); ctx.lineTo(-3, 36); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.font = '20px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(top.toolItem.icon, 0, 2);
      ctx.restore();
    }
  }

  function evaluateOrder(order) {
    let fryScore = 0;
    if (fry.finished && fry.pastry && fry.pastry.id === order.pastryId) {
      const err0 = Math.abs(fry.cook[0] - 0.70);
      const err1 = Math.abs(fry.cook[1] - 0.70);
      fryScore = Math.round(Math.max(15, 100 - (err0 + err1) * 145));
    }

    let drinkScore = 0;
    if (drink.item && drink.item.id === order.drinkId && drink.level > 0.1) {
      const levelErr = Math.abs(drink.level - 0.78);
      const iceErr = Math.abs(drink.iceCubes.length - order.iceCount);
      drinkScore = Math.round(Math.max(15, 100 - levelErr * 120 - iceErr * 16));
    }

    const rightSyrup = top.stuckSyrup.filter(s => s.id === order.syrupId).length;
    const wrongSyrup = top.stuckSyrup.length - rightSyrup;
    const rightSpr = top.stuckSprinkles.filter(s => s.id === order.sprinkleId).length;
    const wrongSpr = top.stuckSprinkles.length - rightSpr;

    const syrupPart = Math.min(50, (rightSyrup / 18) * 50) - wrongSyrup * 2;
    const sprPart = Math.min(50, (rightSpr / 20) * 50) - wrongSpr * 2;
    const topScore = Math.round(Math.max(0, Math.min(100, syrupPart + sprPart)));

    return { fryScore, drinkScore, topScore };
  }

  return {
    resetAll,
    startFry,
    flipPastry,
    trashFry,
    selectDrink,
    setPouring,
    dropIceCube,
    trashDrink,
    setTopTool,
    evaluateOrder,
    setOnFryFinished(cb) { onFryFinishedCb = cb; },
    getState: () => ({ fry, drink, top }),
    update,
    renderAll() { renderFry(); renderDrink(); renderTop(); }
  };
})();
