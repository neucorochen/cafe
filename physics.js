const KitchenPhysics = (() => {
  const W = 760;
  const H = 390;

  // Ссылки на канвасы
  const fryCtx = document.getElementById('fryCanvas').getContext('2d');
  const drinkCtx = document.getElementById('drinkCanvas').getContext('2d');
  const topCtx = document.getElementById('topCanvas').getContext('2d');

  // --- СОСТОЯНИЕ ЖАРКИ ---
  const fry = {
    pastry: null,
    onGrill: false,
    finished: false,
    side: 0, // 0 = сторона 1, 1 = сторона 2
    cook: [0, 0], // 0..1 (0.58..0.82 — идеальная зелёная зона!)
    alarmRang: [false, false],
    y: 120,
    vy: 0,
    rot: 0,
    vrot: 0,
    scaleX: 1,
    scaleY: 1,
    particles: [],
    sizzleTick: 0
  };

  // --- СОСТОЯНИЕ БАРА И ЛЬДА ---
  const drink = {
    item: null,
    pouring: false,
    level: 0, // 0..1 (цель ~0.78)
    wavePhase: 0,
    waveAmp: 0,
    iceCubes: [],
    splashes: [],
    pourTick: 0
  };

  // --- СОСТОЯНИЕ ПОСЫПКИ И СИРОПА ---
  const top = {
    toolType: null, // 'syrup' | 'sprinkle'
    toolItem: null,
    pointerX: W / 2,
    pointerY: 90,
    pointerDown: false,
    falling: [],
    stuckSyrup: [],
    stuckSprinkles: [],
    missedCount: 0,
    emitTick: 0
  };

  // Координаты стакана в баре
  const CUP = { x: 280, y: 125, w: 200, h: 225 };
  // Координаты выпечки на станции посыпки
  const DISH = { cx: 380, cy: 255, rx: 125, ry: 78 };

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

  // Рисование формы выпечки
  function drawPastryShape(ctx, pastry, cookVal, cx, cy, sx = 1, sy = 1, rot = 0) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.scale(sx, sy);

    const fill = getCookedColor(pastry, cookVal);
    ctx.fillStyle = fill;
    ctx.strokeStyle = 'rgba(110, 55, 18, 0.55)';
    ctx.lineWidth = 4;

    if (pastry.shape === 'donut') {
      ctx.beginPath();
      ctx.ellipse(0, 0, 112, 68, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Отверстие пончика
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.ellipse(0, 0, 34, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.beginPath();
      ctx.ellipse(0, 0, 34, 20, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (pastry.shape === 'waffle') {
      ctx.beginPath();
      ctx.roundRect(-105, -62, 210, 124, 22);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(120,60,15,0.28)';
      ctx.lineWidth = 3;
      for (let x = -75; x <= 75; x += 30) {
        ctx.beginPath(); ctx.moveTo(x, -56); ctx.lineTo(x, 56); ctx.stroke();
      }
      for (let y = -35; y <= 35; y += 28) {
        ctx.beginPath(); ctx.moveTo(-98, y); ctx.lineTo(98, y); ctx.stroke();
      }
    } else if (pastry.shape === 'eclair') {
      ctx.beginPath();
      ctx.roundRect(-122, -46, 244, 92, 46);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(0, 0, 114, 66, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Глянцевый блик Frutiger Aero
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.ellipse(-24, -26, 56, 16, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // --- ПУБЛИЧНЫЕ МЕТОДЫ УПРАВЛЕНИЯ ---

  function resetAll() {
    fry.pastry = null;
    fry.onGrill = false;
    fry.finished = false;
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
    top.missedCount = 0;
    top.pointerDown = false;
  }

  function startFry(pastry) {
    fry.pastry = pastry;
    fry.onGrill = true;
    fry.finished = false;
    fry.side = 0;
    fry.cook = [0, 0];
    fry.alarmRang = [false, false];
    fry.y = 95;
    fry.vy = 0;
    fry.rot = 0;
    fry.vrot = 0;
    fry.scaleX = 1;
    fry.scaleY = 1;
    // Сбрасываем старые посыпки при новой выпечке
    top.stuckSyrup = [];
    top.stuckSprinkles = [];
    top.missedCount = 0;
  }

  function flipPastry() {
    if (!fry.onGrill || fry.y < 230) return;
    fry.side = fry.side === 0 ? 1 : 0;
    fry.vy = -520;
    fry.vrot = 11.5;
    fry.scaleX = 0.82;
    fry.scaleY = 1.22;
    AudioFX.flip();
  }

  function finishFry() {
    if (!fry.onGrill) return;
    fry.onGrill = false;
    fry.finished = true;
    AudioFX.bell();
  }

  function trashFry() {
    fry.pastry = null;
    fry.onGrill = false;
    fry.finished = false;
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

  // --- ПОИНТЕР ДЛЯ СТАНЦИИ ПОСЫПКИ ---
  const topCanvas = document.getElementById('topCanvas');
  function updateTopPointer(e) {
    const rect = topCanvas.getBoundingClientRect();
    top.pointerX = ((e.clientX - rect.left) / rect.width) * W;
    top.pointerY = ((e.clientY - rect.top) / rect.height) * H;
  }

  topCanvas.addEventListener('pointerdown', e => {
    topCanvas.setPointerCapture(e.pointerId);
    updateTopPointer(e);
    top.pointerDown = true;
  });
  topCanvas.addEventListener('pointermove', updateTopPointer);
  topCanvas.addEventListener('pointerup', () => { top.pointerDown = false; });
  topCanvas.addEventListener('pointercancel', () => { top.pointerDown = false; });

  // Клик прямо по сковороде переворачивает выпечку
  document.getElementById('fryCanvas').addEventListener('pointerdown', () => {
    if (fry.onGrill) flipPastry();
  });

  // --- ОБНОВЛЕНИЕ ФИЗИКИ ---

  function update(dt, hasUpgrade) {
    // 1. ФИЗИКА ЖАРКИ
    if (fry.pastry && fry.onGrill) {
      const grillY = 238;
      fry.vy += 1550 * dt;
      fry.y += fry.vy * dt;
      fry.rot += fry.vrot * dt;

      if (fry.y >= grillY) {
        if (fry.vy > 140) {
          fry.scaleX = 1.18;
          fry.scaleY = 0.82;
          // Брызги масла при приземлении
          for (let i = 0; i < 8; i++) {
            fry.particles.push({
              x: W / 2 + (Math.random() - 0.5) * 140,
              y: grillY + 30,
              vx: (Math.random() - 0.5) * 130,
              vy: -60 - Math.random() * 110,
              r: 3 + Math.random() * 4,
              life: 0.5,
              color: 'rgba(255, 226, 120, 0.85)'
            });
          }
        }
        fry.y = grillY;
        fry.vy = 0;
        fry.rot = 0;
        fry.vrot = 0;

        // Прожарка текущей стороны
        fry.cook[fry.side] = Math.min(1, fry.cook[fry.side] + dt * 0.145);

        // Звонок таймера (апгрейд)
        if (hasUpgrade('grill_alarm') && fry.cook[fry.side] >= 0.65 && !fry.alarmRang[fry.side]) {
          fry.alarmRang[fry.side] = true;
          AudioFX.bell();
        }

        // Авто-переворот (апгрейд)
        if (hasUpgrade('auto_flip') && fry.side === 0 && fry.cook[0] >= 0.70) {
          flipPastry();
        }

        // Пар и шипение
        fry.sizzleTick += dt;
        if (fry.sizzleTick > 0.12) {
          fry.sizzleTick = 0;
          if (Math.random() < 0.45) AudioFX.sizzle();
          fry.particles.push({
            x: W / 2 + (Math.random() - 0.5) * 160,
            y: grillY + 10,
            vx: (Math.random() - 0.5) * 28,
            vy: -45 - Math.random() * 55,
            r: 5 + Math.random() * 7,
            life: 0.9,
            color: fry.cook[fry.side] > 0.85 ? 'rgba(90,90,90,0.45)' : 'rgba(255,255,255,0.55)'
          });
        }
      }

      // Пружинистое восстановление формы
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

    // 2. ФИЗИКА НАПИТКА И ЛЬДА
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
      c.vy += 980 * dt; // гравитация

      // Если кубик в жидкости — работает выталкивающая сила (архимедова сила)
      if (drink.level > 0.05 && c.y + c.size / 2 > liquidTopY) {
        if (!c.splashed) {
          c.splashed = true;
          drink.waveAmp = Math.min(13, drink.waveAmp + 7);
          for (let k = 0; k < 6; k++) {
            drink.splashes.push({
              x: c.x,
              y: liquidTopY,
              vx: (Math.random() - 0.5) * 150,
              vy: -90 - Math.random() * 110,
              r: 4 + Math.random() * 4,
              life: 0.55
            });
          }
        }
        const sub = Math.min(1, (c.y + c.size / 2 - liquidTopY) / c.size);
        c.vy -= 1350 * sub * dt; // всплытие
        c.vx *= 0.94;
        c.vy *= 0.90;
        c.vrot *= 0.92;
      }

      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vrot * dt;

      // Столкновение со стенками и дном стакана
      const minX = CUP.x + 22;
      const maxX = CUP.x + CUP.w - 22;
      const maxY = CUP.y + CUP.h - 20;
      if (c.x < minX) { c.x = minX; c.vx = Math.abs(c.vx) * 0.5; }
      if (c.x > maxX) { c.x = maxX; c.vx = -Math.abs(c.vx) * 0.5; }
      if (c.y > maxY) { c.y = maxY; c.vy = -Math.abs(c.vy) * 0.35; c.vx *= 0.85; }
    }

    // Отталкивание кубиков льда друг от друга
    for (let i = 0; i < drink.iceCubes.length; i++) {
      for (let j = i + 1; j < drink.iceCubes.length; j++) {
        const a = drink.iceCubes[i];
        const b = drink.iceCubes[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 1;
        const minDist = 30;
        if (dist < minDist) {
          const push = (minDist - dist) * 0.5;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
        }
      }
    }

    for (let i = drink.splashes.length - 1; i >= 0; i--) {
      const s = drink.splashes[i];
      s.vy += 600 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      if (s.life <= 0) drink.splashes.splice(i, 1);
    }

    // 3. ФИЗИКА ПОСЫПКИ И СИРОПА
    if (top.pointerDown && top.toolItem && fry.finished) {
      top.emitTick += dt;
      const interval = top.toolType === 'syrup' ? 0.032 : 0.045;
      if (top.emitTick >= interval) {
        top.emitTick = 0;
        if (top.toolType === 'syrup') {
          top.falling.push({
            type: 'syrup',
            id: top.toolItem.id,
            color: top.toolItem.color,
            x: top.pointerX + (Math.random() - 0.5) * 8,
            y: Math.min(130, top.pointerY + 34),
            vx: (Math.random() - 0.5) * 24,
            vy: 150,
            r: 6.5
          });
          if (Math.random() < 0.35) AudioFX.pour();
        } else {
          const cols = top.toolItem.colors;
          for (let k = 0; k < 2; k++) {
            top.falling.push({
              type: 'sprinkle',
              id: top.toolItem.id,
              color: cols[Math.floor(Math.random() * cols.length)],
              x: top.pointerX + (Math.random() - 0.5) * 32,
              y: Math.min(130, top.pointerY + 30),
              vx: (Math.random() - 0.5) * 65,
              vy: 90 + Math.random() * 60,
              rot: Math.random() * Math.PI,
              vrot: (Math.random() - 0.5) * 9,
              r: 4.5
            });
          }
          AudioFX.sprinkle();
        }
      }
    }

    for (let i = top.falling.length - 1; i >= 0; i--) {
      const p = top.falling[i];
      p.vy += 880 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.rot !== undefined) p.rot += p.vrot * dt;

      // Проверяем попадание на поверхность выпечки
      const targetY = DISH.cy + (Math.random() - 0.5) * 14;
      const normX = (p.x - DISH.cx) / (DISH.rx - 12);
      const normY = (p.y - DISH.cy) / (DISH.ry - 10);
      const insideEllipse = (normX * normX + normY * normY) <= 1;

      if (insideEllipse && p.y >= DISH.cy - DISH.ry + 18 && Math.random() < 0.38) {
        if (p.type === 'syrup') {
          if (top.stuckSyrup.length < 180) top.stuckSyrup.push(p);
        } else {
          if (top.stuckSprinkles.length < 220) top.stuckSprinkles.push(p);
        }
        top.falling.splice(i, 1);
        continue;
      }

      if (p.y > H + 20) {
        top.missedCount += 1;
        top.falling.splice(i, 1);
      }
    }
  }

  // --- ОТРИСОВКА 3 СТАНЦИЙ ---

  function renderFry() {
    const ctx = fryCtx;
    ctx.clearRect(0, 0, W, H);

    // Фон кухни
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#c8f4ff');
    bg.addColorStop(1, '#79d6f5');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Глянцевая панель-гриль
    const grillGrad = ctx.createLinearGradient(0, 175, 0, 355);
    grillGrad.addColorStop(0, '#eefaff');
    grillGrad.addColorStop(0.25, '#9ec3d6');
    grillGrad.addColorStop(1, '#587d94');
    ctx.fillStyle = grillGrad;
    ctx.beginPath();
    ctx.roundRect(110, 175, 540, 175, 28);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Зона нагрева
    ctx.fillStyle = fry.onGrill ? 'rgba(255, 130, 40, 0.25)' : 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.ellipse(W / 2, 265, 185, 68, 0, 0, Math.PI * 2);
    ctx.fill();

    // Выпечка
    if (fry.pastry && fry.onGrill) {
      drawPastryShape(ctx, fry.pastry, fry.cook[fry.side], W / 2, fry.y, fry.scaleX, fry.scaleY, fry.rot);
    } else if (fry.pastry && fry.finished) {
      ctx.fillStyle = '#0c5c8a';
      ctx.font = '900 22px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✅ Выпечка готова! Перейдите в «Посыпку» или «Бар»', W / 2, 265);
    } else {
      ctx.fillStyle = '#0c5c8a';
      ctx.font = '900 20px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Выберите выпечку сверху, чтобы положить на гриль', W / 2, 265);
    }

    // Пар и брызги
    for (const p of fry.particles) {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Две шкалы прожарки (Сторона 1 и Сторона 2) как в Папе Луи
    drawCookMeter(ctx, 130, 34, 'Сторона 1', fry.cook[0], fry.side === 0 && fry.onGrill);
    drawCookMeter(ctx, 430, 34, 'Сторона 2', fry.cook[1], fry.side === 1 && fry.onGrill);
  }

  function drawCookMeter(ctx, x, y, label, val, isActive) {
    ctx.save();
    ctx.fillStyle = isActive ? '#0a65a6' : '#4a7a96';
    ctx.font = '900 14px Nunito, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label + (isActive ? ' 🔥' : ''), x, y - 8);

    // Подложка
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.roundRect(x, y, 200, 24, 12);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Зелёная идеальная зона (58%..82%)
    ctx.fillStyle = 'rgba(72, 224, 60, 0.45)';
    ctx.fillRect(x + 200 * 0.58, y + 2, 200 * 0.24, 20);

    // Заполнение
    const col = val < 0.58 ? '#ffbe3d' : val <= 0.82 ? '#34d126' : '#e02f1f';
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, Math.max(0, 196 * val), 20, 10);
    ctx.fill();
    ctx.restore();
  }

  function renderDrink() {
    const ctx = drinkCtx;
    ctx.clearRect(0, 0, W, H);

    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#d8f9ff');
    bg.addColorStop(1, '#85e0ff');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Кран сверху
    ctx.fillStyle = '#eaf9ff';
    ctx.strokeStyle = '#5ab8e0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(W / 2 - 42, 0, 84, 44, 12);
    ctx.fill();
    ctx.stroke();

    // Струя напитка при зажатии
    if (drink.pouring && drink.item) {
      const surfY = CUP.y + CUP.h - drink.level * (CUP.h - 14);
      ctx.fillStyle = drink.item.color;
      ctx.fillRect(W / 2 - 9, 42, 18, Math.max(0, surfY - 42));
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(W / 2 - 4, 42, 4, Math.max(0, surfY - 42));
    }

    // Стакан (маска для жидкости)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(CUP.x, CUP.y);
    ctx.lineTo(CUP.x + CUP.w, CUP.y);
    ctx.lineTo(CUP.x + CUP.w - 18, CUP.y + CUP.h);
    ctx.lineTo(CUP.x + 18, CUP.y + CUP.h);
    ctx.closePath();
    ctx.clip();

    // Жидкость с волной
    if (drink.item && drink.level > 0) {
      const surfY = CUP.y + CUP.h - drink.level * (CUP.h - 14);
      const liqGrad = ctx.createLinearGradient(0, surfY, 0, CUP.y + CUP.h);
      liqGrad.addColorStop(0, drink.item.lightColor);
      liqGrad.addColorStop(1, drink.item.color);
      ctx.fillStyle = liqGrad;
      ctx.beginPath();
      ctx.moveTo(CUP.x - 10, CUP.y + CUP.h + 10);
      for (let x = CUP.x; x <= CUP.x + CUP.w; x += 10) {
        const wy = surfY + Math.sin(drink.wavePhase + x * 0.05) * drink.waveAmp;
        ctx.lineTo(x, wy);
      }
      ctx.lineTo(CUP.x + CUP.w + 10, CUP.y + CUP.h + 10);
      ctx.closePath();
      ctx.fill();
    }

    // Кубики льда
    for (const c of drink.iceCubes) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = 'rgba(225, 252, 255, 0.78)';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-c.size / 2, -c.size / 2, c.size, c.size, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fillRect(-c.size / 2 + 4, -c.size / 2 + 4, c.size * 0.45, 6);
      ctx.restore();
    }
    ctx.restore();

    // Контур и глянец стакана
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(CUP.x, CUP.y);
    ctx.lineTo(CUP.x + CUP.w, CUP.y);
    ctx.lineTo(CUP.x + CUP.w - 18, CUP.y + CUP.h);
    ctx.lineTo(CUP.x + 18, CUP.y + CUP.h);
    ctx.closePath();
    ctx.stroke();

    // Зелёная линия идеального уровня (78%)
    const targetY = CUP.y + CUP.h - 0.78 * (CUP.h - 14);
    ctx.strokeStyle = '#25c91e';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(CUP.x - 16, targetY);
    ctx.lineTo(CUP.x + CUP.w + 16, targetY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Брызги
    for (const s of drink.splashes) {
      ctx.fillStyle = drink.item ? drink.item.lightColor : '#fff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Инфо-бейдж
    ctx.fillStyle = '#085b91';
    ctx.font = '900 16px Nunito, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Наполнено: ${Math.round(drink.level * 100)}% (цель ~78%)`, 24, 40);
    ctx.fillText(`Кубиков льда: ${drink.iceCubes.length}`, 24, 66);
  }

  function renderTop() {
    const ctx = topCtx;
    ctx.clearRect(0, 0, W, H);

    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#e3f9ff');
    bg.addColorStop(1, '#a9e6ff');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Глянцевая тарелка
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.strokeStyle = '#7cd7ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(DISH.cx, DISH.cy + 14, 175, 102, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (!fry.finished || !fry.pastry) {
      ctx.fillStyle = '#0b5e94';
      ctx.font = '900 20px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Сначала пожарьте и снимите выпечку на станции «Жарка»!', W / 2, DISH.cy + 10);
      return;
    }

    const avgCook = (fry.cook[0] + fry.cook[1]) / 2;
    drawPastryShape(ctx, fry.pastry, avgCook, DISH.cx, DISH.cy, 1.08, 1.08, 0);

    // Прилипший сироп
    for (const s of top.stuckSyrup) {
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Прилипшая посыпка
    for (const sp of top.stuckSprinkles) {
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(sp.rot);
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.roundRect(-6, -2.5, 12, 5, 2.5);
      ctx.fill();
      ctx.restore();
    }

    // Падающие частицы
    for (const p of top.falling) {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Бутылочка / баночка, следующая за курсором (как в Papa's Donuteria)
    if (top.toolItem) {
      const bx = top.pointerX;
      const by = Math.min(110, Math.max(48, top.pointerY));
      ctx.save();
      ctx.translate(bx, by);
      if (top.pointerDown) ctx.rotate(Math.sin(performance.now() * 0.04) * 0.14);
      ctx.fillStyle = top.toolType === 'syrup' ? top.toolItem.color : '#ffffff';
      ctx.strokeStyle = '#0a5e96';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-20, -34, 40, 56, 12);
      ctx.fill();
      ctx.stroke();
      // Носик
      ctx.fillStyle = '#e3f8ff';
      ctx.beginPath();
      ctx.moveTo(-10, 22); ctx.lineTo(10, 22); ctx.lineTo(3, 36); ctx.lineTo(-3, 36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(top.toolItem.icon, 0, 2);
      ctx.restore();
    }
  }

  // --- ОЦЕНКА КАЧЕСТВА ЗАКАЗА (В %) ---
  function evaluateOrder(order) {
    // 1. Жарка
    let fryScore = 0;
    if (fry.finished && fry.pastry && fry.pastry.id === order.pastryId) {
      const err0 = Math.abs(fry.cook[0] - 0.70);
      const err1 = Math.abs(fry.cook[1] - 0.70);
      fryScore = Math.round(Math.max(15, 100 - (err0 + err1) * 145));
    }

    // 2. Бар и лёд
    let drinkScore = 0;
    if (drink.item && drink.item.id === order.drinkId && drink.level > 0.1) {
      const levelErr = Math.abs(drink.level - 0.78);
      const iceErr = Math.abs(drink.iceCubes.length - order.iceCount);
      drinkScore = Math.round(Math.max(15, 100 - levelErr * 120 - iceErr * 16));
    }

    // 3. Посыпка и сироп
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
    finishFry,
    trashFry,
    selectDrink,
    setPouring,
    dropIceCube,
    trashDrink,
    setTopTool,
    evaluateOrder,
    getState: () => ({ fry, drink, top }),
    update,
    renderAll() {
      renderFry();
      renderDrink();
      renderTop();
    }
  };
})();
