const KitchenPhysics = (() => {
  const W = 760;
  const H = 440;

  const fryCanvas = document.getElementById('fryCanvas');
  const fryCtx = fryCanvas.getContext('2d');
  const burgerCanvas = document.getElementById('burgerCanvas');
  const burgerCtx = burgerCanvas.getContext('2d');
  const glazeCanvas = document.getElementById('glazeCanvas');
  const glazeCtx = glazeCanvas.getContext('2d');
  const topCanvas = document.getElementById('topCanvas');
  const topCtx = topCanvas.getContext('2d');
  const drinkCanvas = document.getElementById('drinkCanvas');
  const drinkCtx = drinkCanvas.getContext('2d');

  let unlockedProvider = () => ({
    pastries: [], drinks: [], glazes: [], syrups: [], sprinkles: [], burgerSauces: [],
    orderTaken: false, showHints: false, currentOrder: null
  });
  let onFryFinishedCb = null;

  const FRYER = { x: 42, y: 196, w: 396, h: 210, cx: 240, cy: 302 };
  const PLATE = { cx: 610, cy: 304, rx: 112, ry: 72 };
  const DISH = { cx: 380, cy: 332, rx: 126, ry: 76 };

  // Координаты Гриля (скриншот 1)
  const GRILL = { x: 205, y: 34, w: 390, h: 280 };
  const PIT_TRASH = { cx: 295, cy: 374, rx: 72, ry: 30 };
  const PIT_DONE = { cx: 515, cy: 374, rx: 72, ry: 30 };

  // --- 1. ФРИТЮР ---
  const fry = {
    pastry: null, glaze: null, onGrill: false, finished: false,
    side: 0, cook: [0, 0], alarmRang: [false, false],
    x: FRYER.cx, y: FRYER.cy, vy: 0, rot: 0, vrot: 0, scaleX: 1, scaleY: 1,
    dragging: false, draggingFromBin: null, dragStartX: 0, dragStartY: 0, movedDuringDrag: false,
    particles: [], sizzleTick: 0
  };

  // --- 2. БУРГЕР: ГРИЛЬ + СБОРКА (КАК НА СКРИНШОТАХ 1 И 2) ---
  const burger = {
    mode: 'grill', // 'grill' | 'build'
    grillItems: [], // до 4 котлет/бекона одновременно на гриле
    readyMeats: [], // пожаренные котлеты/бекон, перенесённые на сборку
    draggingNew: null, // 'patty' | 'bacon'
    draggingGrillIdx: -1,
    dragStartX: 0, dragStartY: 0, dragX: 0, dragY: 0, moved: false,
    stack: [],
    closed: false,
    particles: [],
    sizzleTick: 0
  };

  // --- 3. ГЛАЗУРЬ ---
  const dip = { dragging: false, x: W / 2, y: 118, scale: 0.95, lastDippedId: null, ripples: [], drips: [] };

  // --- 4. ПОСЫПКА ---
  const top = {
    toolType: null, toolItem: null, pointerX: W / 2, pointerY: 150, pointerDown: false,
    falling: [], stuckSyrup: [], stuckSprinkles: [], actionOrder: [], emitTick: 0
  };

  // --- 5. БАР (КАК НА СКРИНШОТЕ 3) ---
  const drink = {
    cupX: 325, targetCupX: 325, cupY: 188, cupW: 110, cupH: 182,
    draggingCup: false, dragOffsetX: 0,
    item: null, level: 0, wavePhase: 0, waveAmp: 0,
    pouringBtn: false,
    iceCubes: [], looseIce: [], splashes: [], pourTick: 0
  };

  function getCanvasCoords(canvas, e) {
    const rect = canvas.getBoundingClientRect();
    return { x: ((e.clientX - rect.left) / rect.width) * W, y: ((e.clientY - rect.top) / rect.height) * H };
  }

  function lerpHex(hexA, hexB, t) {
    const c = Math.max(0, Math.min(1, t));
    const a = parseInt(hexA.slice(1), 16), b = parseInt(hexB.slice(1), 16);
    const r = Math.round(((a >> 16) & 255) * (1 - c) + ((b >> 16) & 255) * c);
    const g = Math.round(((a >> 8) & 255) * (1 - c) + ((b >> 8) & 255) * c);
    const bl = Math.round((a & 255) * (1 - c) + (b & 255) * c);
    return `rgb(${r},${g},${bl})`;
  }

  function getCookedColor(pastry, val) {
    if (val <= 0.72) return lerpHex(pastry.rawColor, pastry.cookedColor, val / 0.72);
    return lerpHex(pastry.cookedColor, pastry.burntColor, (val - 0.72) / 0.28);
  }

  function drawKitchenBackdrop(ctx, counterY = 178) {
    const wallGrad = ctx.createLinearGradient(0, 0, 0, counterY);
    wallGrad.addColorStop(0, '#baeaff'); wallGrad.addColorStop(1, '#e8fbff');
    ctx.fillStyle = wallGrad; ctx.fillRect(0, 0, W, counterY);
    ctx.strokeStyle = 'rgba(110, 198, 232, 0.42)'; ctx.lineWidth = 2;
    for (let x = 0; x <= W; x += 42) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, counterY); ctx.stroke(); }
    for (let y = 0; y <= counterY; y += 34) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    const cGrad = ctx.createLinearGradient(0, counterY, 0, H);
    cGrad.addColorStop(0, '#ffffff'); cGrad.addColorStop(0.06, '#cdeaf7');
    cGrad.addColorStop(0.75, '#8bbdd6'); cGrad.addColorStop(1, '#6899b5');
    ctx.fillStyle = cGrad; ctx.fillRect(0, counterY, W, H - counterY);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, counterY); ctx.lineTo(W, counterY); ctx.stroke();
  }

  function drawGuideArrow(ctx, x1, y1, x2, y2) {
    const pulse = Math.sin(performance.now() * 0.008) * 6;
    ctx.save();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.setLineDash([10, 9]);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2 + pulse); ctx.stroke();
    ctx.strokeStyle = '#29d921'; ctx.fillStyle = '#29d921'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2 + pulse); ctx.stroke();
    ctx.setLineDash([]);
    const ang = Math.atan2(y2 - y1, x2 - x1);
    ctx.translate(x2, y2 + pulse); ctx.rotate(ang);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(-14, -10); ctx.lineTo(-14, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function drawHighlightRing(ctx, x, y, r) {
    const p = 1 + Math.sin(performance.now() * 0.009) * 0.1;
    ctx.save(); ctx.strokeStyle = '#3ef536'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(x, y, r * p, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }

  // --- КРУГЛЫЙ ДВОЙНОЙ ТАЙМЕР НА КОТЛЕТЕ (КАК НА СКРИНШОТЕ 1) ---
  function drawCircularGauge(ctx, x, y, cook0, cook1, activeSide) {
    ctx.save();
    ctx.translate(x, y);

    // Внешнее чёрное кольцо
    ctx.fillStyle = '#262626'; ctx.strokeStyle = '#111'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Внутренний круг (серый фон)
    ctx.fillStyle = '#999999';
    ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();

    const colorFor = v => v < 0.35 ? '#ffd829' : v < 0.62 ? '#ff8c1a' : v <= 0.85 ? '#e62e19' : '#4a1808';

    // Верхняя половина (Сторона 1)
    if (cook0 > 0.02) {
      ctx.save();
      ctx.beginPath(); ctx.arc(0, 0, 14, Math.PI, 0); ctx.closePath(); ctx.clip();
      ctx.fillStyle = colorFor(cook0);
      ctx.fillRect(-14, -14, 28 * Math.min(1, cook0), 14);
      ctx.restore();
    }
    // Нижняя половина (Сторона 2)
    if (cook1 > 0.02) {
      ctx.save();
      ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI); ctx.closePath(); ctx.clip();
      ctx.fillStyle = colorFor(cook1);
      ctx.fillRect(-14, 0, 28 * Math.min(1, cook1), 14);
      ctx.restore();
    }

    // Разделительная линия по центру
    ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(14, 0); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.stroke();

    // Маленькая белая стрелка-указатель активной стороны
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, activeSide === 0 ? -17 : 17, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // --- ОБЪЁМНАЯ КОТЛЕТА И БЕКОН (КАК НА СКРИНШОТЕ 1) ---
  function drawGrillMeat(ctx, type, cookVal, cx, cy, scale = 1, rot = 0) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(scale, scale);

    if (type === 'patty') {
      const topC = lerpHex('#e38b8b', '#754c33', Math.min(1, cookVal / 0.72));
      const sideC = lerpHex('#c46868', '#4a2b18', Math.min(1, cookVal / 0.72));
      const burntC = cookVal > 0.8 ? lerpHex(topC, '#26140a', (cookVal - 0.8) / 0.2) : topC;

      // Тень и брызги жира на гриле
      ctx.fillStyle = 'rgba(80, 50, 30, 0.22)';
      ctx.beginPath(); ctx.ellipse(0, 16, 62, 26, 0, 0, Math.PI * 2); ctx.fill();

      // Боковая цилиндрическая стенка (толщина котлеты)
      ctx.fillStyle = sideC; ctx.strokeStyle = '#241208'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 10, 54, 24, 0, 0, Math.PI);
      ctx.lineTo(-54, -4);
      ctx.ellipse(0, -4, 54, 24, 0, Math.PI, 0, true);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      // Верхняя грань котлеты
      ctx.fillStyle = burntC;
      ctx.beginPath(); ctx.ellipse(0, -4, 54, 24, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // Полоски гриля (проявляются при жарке!)
      if (cookVal > 0.15) {
        ctx.save();
        ctx.beginPath(); ctx.ellipse(0, -4, 51, 21, 0, 0, Math.PI * 2); ctx.clip();
        ctx.strokeStyle = `rgba(38, 18, 6, ${Math.min(0.75, cookVal)})`;
        ctx.lineWidth = 6; ctx.lineCap = 'round';
        for (let x = -42; x <= 42; x += 18) {
          ctx.beginPath(); ctx.moveTo(x - 10, -26); ctx.lineTo(x + 12, 20); ctx.stroke();
        }
        ctx.restore();
      }
      // Текстурные точки фарша
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      [[-24, -10], [18, -12], [6, 4], [-14, 6]].forEach(([dx, dy]) => { ctx.beginPath(); ctx.arc(dx, dy, 2.2, 0, Math.PI * 2); ctx.fill(); });
    } else {
      // Бекон
      const col = lerpHex('#e86d5f', '#9c2c16', Math.min(1, cookVal / 0.72));
      ctx.fillStyle = col; ctx.strokeStyle = '#2b0d07'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-48, -10); ctx.quadraticCurveTo(-24, -20, 0, -10); ctx.quadraticCurveTo(24, 0, 48, -10);
      ctx.lineTo(48, 10); ctx.quadraticCurveTo(24, 20, 0, 10); ctx.quadraticCurveTo(-24, 0, -48, 10);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#ffe0d4'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-42, -2); ctx.quadraticCurveTo(-20, -10, 0, -2); ctx.quadraticCurveTo(20, 6, 42, -2); ctx.stroke();
    }
    ctx.restore();
  }

  // --- БУТЫЛОЧКА И ШЕЙКЕР (КАК В PAPA'S DONUTERIA) ---
  function drawPapaBottle(ctx, x, y, w, h, item, inverted = false) {
    ctx.save(); ctx.translate(x + w / 2, y + h / 2); if (inverted) ctx.rotate(Math.PI);
    const bw = w * 0.78, bh = h * 0.68, outline = '#1b1b1b';
    ctx.fillStyle = item.color; ctx.strokeStyle = outline; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(-7, -bh / 2 + 2); ctx.lineTo(-3, -h / 2); ctx.lineTo(3, -h / 2); ctx.lineTo(7, -bh / 2 + 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(-bw * 0.48, -bh / 2 - 4, bw * 0.96, 10, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = item.color; ctx.beginPath(); ctx.roundRect(-bw / 2, -bh / 2 + 4, bw, bh, 9); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.roundRect(-bw / 2 + 4, -bh / 2 + 8, bw * 0.24, bh - 10, 4); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = outline; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 6, bw * 0.36, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.font = '15px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(item.icon, 0, 7);
    ctx.restore();
  }

  function drawPapaShaker(ctx, x, y, w, h, item, inverted = false) {
    ctx.save(); ctx.translate(x + w / 2, y + h / 2); if (inverted) ctx.rotate(Math.PI);
    const bw = w * 0.78, bh = h * 0.62, outline = '#1b1b1b';
    const lidG = ctx.createLinearGradient(-bw / 2, 0, bw / 2, 0);
    lidG.addColorStop(0, '#c2d4e0'); lidG.addColorStop(0.45, '#ffffff'); lidG.addColorStop(1, '#8ea4b5');
    ctx.fillStyle = lidG; ctx.strokeStyle = outline; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(0, -bh / 2 + 2, bw * 0.46, 13, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1b1b1b';
    [[-8, -bh / 2 - 4], [0, -bh / 2 - 6], [8, -bh / 2 - 4]].forEach(([dx, dy]) => { ctx.beginPath(); ctx.arc(dx, dy, 1.7, 0, Math.PI * 2); ctx.fill(); });
    ctx.fillStyle = item.colors[0] || '#4dc8ff'; ctx.beginPath(); ctx.roundRect(-bw / 2, -bh / 2 + 2, bw, bh, 11); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.42)'; ctx.beginPath(); ctx.roundRect(-bw / 2 + 5, -bh / 2 + 6, bw * 0.22, bh - 10, 4); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = outline; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 4, bw * 0.34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.font = '15px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(item.icon, 0, 5);
    ctx.restore();
  }

  function drawPastryShape(ctx, pastry, cookVal, cx, cy, sx = 1, sy = 1, rot = 0, glaze = null) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(sx, sy);
    const topCol = getCookedColor(pastry, cookVal);
    const sideCol = getCookedColor(pastry, Math.min(1, cookVal + 0.18));
    const darkCol = getCookedColor(pastry, Math.min(1, cookVal + 0.32));
    const outline = '#1f1006';

    if (pastry.shape === 'fries') {
      [{ x: -54, y: -10, a: -0.22 }, { x: -32, y: -18, a: -0.1 }, { x: -8, y: -22, a: 0.02 },
       { x: 16, y: -18, a: 0.12 }, { x: 40, y: -10, a: 0.24 }, { x: -20, y: 4, a: -0.06 }, { x: 22, y: 6, a: 0.08 }].forEach(s => {
        ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a);
        ctx.fillStyle = topCol; ctx.strokeStyle = outline; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.roundRect(-11, -46, 22, 92, 6); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.32)'; ctx.fillRect(-6, -40, 5, 78); ctx.restore();
      });
    } else if (pastry.shape === 'shrimp') {
      [[-44, 6, -0.35], [4, -14, 0.1], [46, 12, 0.4]].forEach(([x, y, a]) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(a);
        ctx.fillStyle = '#e63322'; ctx.strokeStyle = outline; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(22, 18); ctx.lineTo(44, 28); ctx.lineTo(36, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = topCol; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, 0, 28, Math.PI * 0.8, Math.PI * 2.15); ctx.arc(6, 6, 12, Math.PI * 2.1, Math.PI * 0.85, true);
        ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
      });
    } else if (pastry.shape === 'donut') {
      ctx.fillStyle = 'rgba(10, 30, 55, 0.25)';
      ctx.beginPath(); ctx.ellipse(0, 18, 92, 58, 0, 0, Math.PI * 2); ctx.ellipse(0, 18, 28, 17, 0, 0, Math.PI * 2); ctx.fill('evenodd');
      ctx.fillStyle = sideCol;
      ctx.beginPath(); ctx.ellipse(0, 11, 90, 58, 0, 0, Math.PI * 2); ctx.ellipse(0, 11, 29, 18, 0, 0, Math.PI * 2); ctx.fill('evenodd');
      ctx.strokeStyle = outline; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(0, 11, 90, 58, 0, 0, Math.PI * 2); ctx.stroke();
      const g = ctx.createRadialGradient(-22, -20, 14, 0, 0, 96);
      g.addColorStop(0, '#fff5d6'); g.addColorStop(0.38, topCol); g.addColorStop(0.82, sideCol); g.addColorStop(1, darkCol);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(0, 0, 90, 58, 0, 0, Math.PI * 2); ctx.ellipse(0, 2, 29, 18, 0, 0, Math.PI * 2); ctx.fill('evenodd');
      if (glaze) {
        const gg = ctx.createRadialGradient(-20, -22, 10, 0, 0, 86);
        gg.addColorStop(0, glaze.lightColor); gg.addColorStop(0.5, glaze.color); gg.addColorStop(1, glaze.color);
        ctx.fillStyle = gg; ctx.beginPath();
        for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.12) {
          const wave = 1 + Math.sin(a * 9) * 0.045;
          const px = Math.cos(a) * 82 * wave, py = Math.sin(a) * 51 * wave - 2;
          if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath(); ctx.ellipse(0, 2, 31, 19, 0, 0, Math.PI * 2); ctx.fill('evenodd');
      }
      ctx.strokeStyle = outline; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(0, 0, 90, 58, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 2, 29, 18, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.ellipse(-38, -24, 24, 9, -0.35, 0, Math.PI * 2); ctx.fill();
    } else if (pastry.shape === 'waffle') {
      ctx.fillStyle = sideCol; ctx.strokeStyle = outline; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.roundRect(-88, -42, 176, 104, 20); ctx.fill(); ctx.stroke();
      const wg = ctx.createLinearGradient(-80, -52, 80, 52);
      wg.addColorStop(0, '#fff2c9'); wg.addColorStop(0.45, topCol); wg.addColorStop(1, sideCol);
      ctx.fillStyle = wg; ctx.beginPath(); ctx.roundRect(-88, -52, 176, 104, 20); ctx.fill(); ctx.stroke();
      for (let x = -68; x <= 44; x += 36) for (let y = -36; y <= 14; y += 30) {
        ctx.fillStyle = 'rgba(110, 48, 12, 0.34)'; ctx.beginPath(); ctx.roundRect(x, y, 26, 20, 6); ctx.fill();
      }
      if (glaze) { ctx.fillStyle = glaze.color; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.roundRect(-78, -44, 156, 84, 18); ctx.fill(); ctx.globalAlpha = 1; }
    } else if (pastry.shape === 'eclair') {
      ctx.fillStyle = sideCol; ctx.strokeStyle = outline; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.roundRect(-100, -28, 200, 76, 38); ctx.fill(); ctx.stroke();
      ctx.fillStyle = topCol; ctx.beginPath(); ctx.roundRect(-100, -38, 200, 76, 38); ctx.fill(); ctx.stroke();
      if (glaze) { ctx.fillStyle = glaze.color; ctx.beginPath(); ctx.roundRect(-92, -34, 184, 56, 28); ctx.fill(); }
    } else {
      ctx.fillStyle = sideCol; ctx.strokeStyle = outline; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(0, 12, 92, 54, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = topCol; ctx.beginPath(); ctx.ellipse(0, 0, 92, 54, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (glaze) { ctx.fillStyle = glaze.color; ctx.beginPath(); ctx.ellipse(0, -4, 80, 44, 0, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.restore();
  }

  function getFryBins() {
    const list = unlockedProvider().pastries;
    const binW = Math.min(116, (W - 40) / list.length - 8);
    const startX = (W - (list.length * binW + (list.length - 1) * 8)) / 2;
    return list.map((p, i) => ({ pastry: p, x: startX + i * (binW + 8), y: 12, w: binW, h: 90 }));
  }

  // Ячейки на синем экране сборки бургера (Скриншот 2)
  function getBuildBins() {
    const sauces = unlockedProvider().burgerSauces;
    const bins = [
      { kind: 'meat', id: 'patty', name: 'Котлета', color: '#6b361a' },
      { kind: 'meat', id: 'bacon', name: 'Бекон', color: '#9c2d19' }
    ];
    GAME_DATA.burgerCheeses.forEach(c => bins.push({ kind: 'cheese', id: c.id, name: c.name, color: c.color }));
    sauces.forEach(s => bins.push({ kind: 'sauce', id: s.id, name: s.name, color: s.color }));
    bins.push({ kind: 'top_bun', id: 'top_bun', name: 'Булка', color: '#e6a045' });

    const binW = Math.min(96, (W - 36) / bins.length - 6);
    const startX = (W - (bins.length * binW + (bins.length - 1) * 6)) / 2;
    return bins.map((b, i) => ({ ...b, x: startX + i * (binW + 6), y: 18, w: binW, h: 74 }));
  }

  function getGlazeBowls() {
    const glazes = unlockedProvider().glazes;
    const startX = W / 2 - ((glazes.length - 1) * 165) / 2;
    return glazes.map((g, i) => ({ glaze: g, cx: startX + i * 165, cy: 300, rx: 68, ry: 44 }));
  }

  function getTopShelfItems() {
    const { syrups, sprinkles } = unlockedProvider();
    const items = [];
    const sprStart = W / 2 - (sprinkles.length * 88) / 2;
    sprinkles.forEach((sp, i) => items.push({ type: 'sprinkle', item: sp, x: sprStart + i * 88, y: 18, w: 66, h: 76 }));
    const syrStart = W / 2 - (syrups.length * 84) / 2;
    syrups.forEach((s, i) => items.push({ type: 'syrup', item: s, x: syrStart + i * 84, y: 112, w: 60, h: 86 }));
    return items;
  }

  // Цилиндрические диспенсеры напитков (Скриншот 3)
  function getDrinkCylinders() {
    const drinks = unlockedProvider().drinks;
    const all = [...drinks.map(d => ({ type: 'drink', item: d })), { type: 'ice', item: { id: 'ice', name: 'Лёд', icon: '🧊', color: '#5ce6ff', lightColor: '#d9fbff' } }];
    const gap = Math.min(138, (W - 150) / all.length);
    const startX = 145 + (W - 170 - (all.length - 1) * gap) / 2;
    return all.map((entry, i) => ({ ...entry, cx: startX + i * gap, y: 24, w: 86, h: 98 }));
  }

  // --- СОБЫТИЯ 1: ФРИТЮР ---
  fryCanvas.addEventListener('pointerdown', e => {
    const pt = getCanvasCoords(fryCanvas, e);
    if (!fry.onGrill && !fry.finished) {
      for (const b of getFryBins()) {
        if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
          if (!unlockedProvider().orderTaken) return;
          fryCanvas.setPointerCapture(e.pointerId);
          fry.draggingFromBin = b.pastry; fry.x = pt.x; fry.y = pt.y; AudioFX.click(); return;
        }
      }
    }
    if (fry.onGrill && fry.pastry && Math.hypot(pt.x - fry.x, pt.y - fry.y) <= 100) {
      fryCanvas.setPointerCapture(e.pointerId);
      fry.dragging = true; fry.dragStartX = pt.x; fry.dragStartY = pt.y; fry.movedDuringDrag = false;
    }
  });
  fryCanvas.addEventListener('pointermove', e => {
    const pt = getCanvasCoords(fryCanvas, e);
    if (fry.draggingFromBin) { fry.x = pt.x; fry.y = pt.y; return; }
    if (!fry.dragging) return;
    if (Math.hypot(pt.x - fry.dragStartX, pt.y - fry.dragStartY) > 12) fry.movedDuringDrag = true;
    if (fry.movedDuringDrag) { fry.x = Math.max(60, Math.min(W - 60, pt.x)); fry.y = Math.max(60, Math.min(H - 50, pt.y)); fry.vy = 0; fry.rot = 0; }
  });
  function endFryPointer() {
    if (fry.draggingFromBin) {
      if (fry.x >= FRYER.x && fry.x <= FRYER.x + FRYER.w && fry.y >= FRYER.y - 30 && fry.y <= FRYER.y + FRYER.h) startFry(fry.draggingFromBin);
      fry.draggingFromBin = null; return;
    }
    if (!fry.dragging) return;
    fry.dragging = false;
    if (!fry.movedDuringDrag) { flipPastry(); return; }
    if (Math.hypot(fry.x - PLATE.cx, fry.y - PLATE.cy) < 130) {
      fry.onGrill = false; fry.finished = true; fry.x = PLATE.cx; fry.y = PLATE.cy; AudioFX.bell();
      if (onFryFinishedCb) onFryFinishedCb(fry.pastry);
    } else { fry.x = FRYER.cx; fry.y = FRYER.cy - 35; fry.vy = 110; }
  }
  fryCanvas.addEventListener('pointerup', endFryPointer);
  fryCanvas.addEventListener('pointercancel', endFryPointer);

  // --- СОБЫТИЯ 2: БУРГЕР (ГРИЛЬ <-> СБОРКА) ---
  burgerCanvas.addEventListener('pointerdown', e => {
    if (!unlockedProvider().orderTaken) return;
    const pt = getCanvasCoords(burgerCanvas, e);

    if (burger.mode === 'grill') {
      // Переход на сборку (синяя кнопка в правом нижнем углу)
      if (pt.x > W - 135 && pt.y > H - 95) { burger.mode = 'build'; AudioFX.click(); return; }

      // Стопка сырых котлет слева сверху
      if (Math.hypot(pt.x - 100, pt.y - 115) < 68 && burger.grillItems.length < 4) {
        burgerCanvas.setPointerCapture(e.pointerId);
        burger.draggingNew = 'patty'; burger.dragX = pt.x; burger.dragY = pt.y; AudioFX.click(); return;
      }
      // Лоток с сырым беконом слева снизу
      if (Math.hypot(pt.x - 100, pt.y - 255) < 62 && burger.grillItems.length < 4) {
        burgerCanvas.setPointerCapture(e.pointerId);
        burger.draggingNew = 'bacon'; burger.dragX = pt.x; burger.dragY = pt.y; AudioFX.click(); return;
      }

      // Котлета/бекон на гриле
      for (let i = burger.grillItems.length - 1; i >= 0; i--) {
        const it = burger.grillItems[i];
        if (Math.hypot(pt.x - it.x, pt.y - it.y) < 58) {
          burgerCanvas.setPointerCapture(e.pointerId);
          burger.draggingGrillIdx = i;
          burger.dragStartX = pt.x; burger.dragStartY = pt.y;
          burger.moved = false; return;
        }
      }
    } else {
      // Режим СБОРКИ (Скриншот 2)
      // Кнопка SWITCH слева (вернуться на гриль)
      if (Math.hypot(pt.x - 66, pt.y - 220) < 54) { burger.mode = 'grill'; AudioFX.click(); return; }
      // Красная кнопка X слева (выбросить бургер)
      if (Math.hypot(pt.x - 132, pt.y - 315) < 32) { burger.stack = []; burger.closed = false; AudioFX.click(); return; }

      // Клик по ячейкам ингредиентов сверху
      for (const b of getBuildBins()) {
        if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
          if (burger.closed) return;
          if (b.kind === 'meat') {
            const idx = burger.readyMeats.findIndex(m => m.type === b.id);
            if (idx === -1) return; // Сначала нужно пожарить на гриле!
            const m = burger.readyMeats.splice(idx, 1)[0];
            burger.stack.push({ type: m.type, id: m.type, cookAvg: m.cookAvg, color: m.color });
            AudioFX.click();
          } else if (b.kind === 'top_bun') {
            burger.closed = true;
            burger.stack.push({ type: 'top_bun', id: 'top_bun', color: b.color });
            AudioFX.bell();
          } else {
            burger.stack.push({ type: b.kind, id: b.id, color: b.color });
            AudioFX.click();
          }
          return;
        }
      }
    }
  });

  burgerCanvas.addEventListener('pointermove', e => {
    const pt = getCanvasCoords(burgerCanvas, e);
    if (burger.draggingNew) { burger.dragX = pt.x; burger.dragY = pt.y; return; }
    if (burger.draggingGrillIdx >= 0) {
      const it = burger.grillItems[burger.draggingGrillIdx];
      if (Math.hypot(pt.x - burger.dragStartX, pt.y - burger.dragStartY) > 12) burger.moved = true;
      if (burger.moved) { it.x = pt.x; it.y = pt.y; it.vy = 0; }
    }
  });

  function endBurgerPointer() {
    if (burger.draggingNew) {
      if (burger.dragX >= GRILL.x && burger.dragX <= GRILL.x + GRILL.w && burger.dragY >= GRILL.y && burger.dragY <= GRILL.y + GRILL.h) {
        burger.grillItems.push({
          type: burger.draggingNew, side: 0, cook: [0, 0], alarmRang: [false, false],
          x: Math.max(GRILL.x + 65, Math.min(GRILL.x + GRILL.w - 65, burger.dragX)),
          y: Math.max(GRILL.y + 45, Math.min(GRILL.y + GRILL.h - 45, burger.dragY)),
          baseY: Math.max(GRILL.y + 45, Math.min(GRILL.y + GRILL.h - 45, burger.dragY)),
          vy: 0, rot: 0, vrot: 0
        });
        AudioFX.sizzle();
      }
      burger.draggingNew = null; return;
    }

    if (burger.draggingGrillIdx >= 0) {
      const idx = burger.draggingGrillIdx;
      const it = burger.grillItems[idx];
      burger.draggingGrillIdx = -1;

      if (!burger.moved) {
        // Клик — переворачиваем котлету!
        it.side = it.side === 0 ? 1 : 0;
        it.vy = -340; it.vrot = 10;
        AudioFX.flip();
        return;
      }

      // Проверяем красную урну (X)
      if (Math.hypot(it.x - PIT_TRASH.cx, it.y - PIT_TRASH.cy) < 75) {
        burger.grillItems.splice(idx, 1); AudioFX.click(); return;
      }
      // Проверяем зелёную зону (✓) — переносим в готовые для сборки!
      if (Math.hypot(it.x - PIT_DONE.cx, it.y - PIT_DONE.cy) < 75) {
        const avg = (it.cook[0] + it.cook[1]) / 2;
        burger.readyMeats.push({
          type: it.type, cookAvg: avg,
          color: it.type === 'patty' ? lerpHex('#e38b8b', '#754c33', Math.min(1, avg / 0.72)) : lerpHex('#e86d5f', '#9c2c16', Math.min(1, avg / 0.72))
        });
        burger.grillItems.splice(idx, 1);
        AudioFX.bell();
        return;
      }

      // Возвращаем в границы гриля
      it.x = Math.max(GRILL.x + 65, Math.min(GRILL.x + GRILL.w - 65, it.x));
      it.baseY = Math.max(GRILL.y + 45, Math.min(GRILL.y + GRILL.h - 45, it.y));
      it.y = it.baseY;
    }
  }
  burgerCanvas.addEventListener('pointerup', endBurgerPointer);
  burgerCanvas.addEventListener('pointercancel', endBurgerPointer);

  // --- СОБЫТИЯ 3: ГЛАЗУРЬ ---
  glazeCanvas.addEventListener('pointerdown', e => {
    if (!fry.finished || !fry.pastry || fry.pastry.type !== 'sweet') return;
    const pt = getCanvasCoords(glazeCanvas, e);
    if (Math.hypot(pt.x - dip.x, pt.y - dip.y) <= 95) { glazeCanvas.setPointerCapture(e.pointerId); dip.dragging = true; dip.lastDippedId = null; AudioFX.click(); }
  });
  glazeCanvas.addEventListener('pointermove', e => {
    if (!dip.dragging) return;
    const pt = getCanvasCoords(glazeCanvas, e);
    dip.x = Math.max(70, Math.min(W - 70, pt.x)); dip.y = Math.max(70, Math.min(H - 60, pt.y));
    let inBowl = false;
    for (const b of getGlazeBowls()) {
      if (Math.hypot(dip.x - b.cx, dip.y - b.cy) < 62) {
        inBowl = true; dip.scale = 0.84;
        if (dip.lastDippedId !== b.glaze.id) {
          dip.lastDippedId = b.glaze.id; fry.glaze = b.glaze; AudioFX.pour();
          dip.ripples.push({ x: b.cx, y: b.cy, r: 18, color: b.glaze.lightColor, life: 0.6 });
          for (let i = 0; i < 12; i++) dip.drips.push({ x: b.cx + (Math.random() - 0.5) * 60, y: b.cy, vx: (Math.random() - 0.5) * 140, vy: -70 - Math.random() * 100, r: 4 + Math.random() * 4, color: b.glaze.color, life: 0.55 });
        }
      }
    }
    if (!inBowl) dip.scale = 0.95;
  });
  glazeCanvas.addEventListener('pointerup', () => { dip.dragging = false; dip.scale = 0.95; });
  glazeCanvas.addEventListener('pointercancel', () => { dip.dragging = false; dip.scale = 0.95; });

  // --- СОБЫТИЯ 4: ПОСЫПКА ---
  topCanvas.addEventListener('pointerdown', e => {
    const pt = getCanvasCoords(topCanvas, e);
    top.pointerX = pt.x; top.pointerY = pt.y;
    for (const si of getTopShelfItems()) {
      if (pt.x >= si.x - 6 && pt.x <= si.x + si.w + 6 && pt.y >= si.y - 6 && pt.y <= si.y + si.h + 6) {
        if (top.toolItem && top.toolItem.id === si.item.id) { top.toolType = null; top.toolItem = null; }
        else { top.toolType = si.type; top.toolItem = si.item; }
        AudioFX.click(); return;
      }
    }
    if (fry.finished && fry.pastry && fry.pastry.type === 'sweet' && top.toolItem) {
      topCanvas.setPointerCapture(e.pointerId); top.pointerDown = true;
      if (!top.actionOrder.includes(top.toolType)) top.actionOrder.push(top.toolType);
    }
  });
  topCanvas.addEventListener('pointermove', e => { const pt = getCanvasCoords(topCanvas, e); top.pointerX = pt.x; top.pointerY = pt.y; });
  topCanvas.addEventListener('pointerup', () => { top.pointerDown = false; });
  topCanvas.addEventListener('pointercancel', () => { top.pointerDown = false; });

  // --- СОБЫТИЯ 5: БАР (СКРИНШОТ 3) ---
  drinkCanvas.addEventListener('pointerdown', e => {
    if (!unlockedProvider().orderTaken) return;
    const pt = getCanvasCoords(drinkCanvas, e);

    // 1. Большая голубая круглая кнопка налива/льда слева
    if (Math.hypot(pt.x - 76, pt.y - 236) <= 46) {
      drinkCanvas.setPointerCapture(e.pointerId);
      const cyl = getActiveCylinder();
      if (cyl && cyl.type === 'ice') dropIceFromChute(cyl.cx);
      else drink.pouringBtn = true;
      return;
    }
    // 2. Красная кнопка X слева (вылить)
    if (Math.hypot(pt.x - 134, pt.y - 318) <= 28) {
      drink.item = null; drink.level = 0; drink.iceCubes = []; AudioFX.click(); return;
    }
    // 3. Клик по цилиндру сверху — стакан плавно подъезжает под него!
    for (const c of getDrinkCylinders()) {
      if (pt.x >= c.cx - c.w / 2 && pt.x <= c.cx + c.w / 2 && pt.y >= c.y && pt.y <= c.y + c.h + 24) {
        drink.targetCupX = c.cx - drink.cupW / 2;
        AudioFX.click(); return;
      }
    }
    // 4. Перетаскивание стакана вручную
    if (pt.x >= drink.cupX - 10 && pt.x <= drink.cupX + drink.cupW + 10 && pt.y >= drink.cupY - 10 && pt.y <= drink.cupY + drink.cupH + 15) {
      drinkCanvas.setPointerCapture(e.pointerId);
      drink.draggingCup = true; drink.dragOffsetX = pt.x - drink.cupX;
    }
  });
  drinkCanvas.addEventListener('pointermove', e => {
    if (!drink.draggingCup) return;
    drink.cupX = Math.max(165, Math.min(W - drink.cupW - 30, getCanvasCoords(drinkCanvas, e).x - drink.dragOffsetX));
    drink.targetCupX = drink.cupX;
  });
  drinkCanvas.addEventListener('pointerup', () => { drink.draggingCup = false; drink.pouringBtn = false; });
  drinkCanvas.addEventListener('pointercancel', () => { drink.draggingCup = false; drink.pouringBtn = false; });

  function getActiveCylinder() {
    const cupCenter = drink.cupX + drink.cupW / 2;
    return getDrinkCylinders().find(c => Math.abs(c.cx - cupCenter) < 48) || null;
  }

  function dropIceFromChute(chuteX) {
    AudioFX.iceDrop();
    if (drink.iceCubes.length < 10) {
      drink.iceCubes.push({ relX: (chuteX - drink.cupX) + (Math.random() - 0.5) * 16, y: 145, vx: (Math.random() - 0.5) * 50, vy: 50, size: 23, rot: Math.random() * Math.PI, vrot: (Math.random() - 0.5) * 4, splashed: false });
    }
  }

  function startFry(pastry) {
    fry.pastry = pastry; fry.glaze = null; fry.onGrill = true; fry.finished = false;
    fry.side = 0; fry.cook = [0, 0]; fry.alarmRang = [false, false]; fry.x = FRYER.cx; fry.y = FRYER.y + 10; fry.vy = 140;
    top.stuckSyrup = []; top.stuckSprinkles = []; top.actionOrder = [];
  }

  function flipPastry() {
    if (!fry.onGrill || fry.dragging || fry.y < FRYER.cy - 10) return;
    fry.side = fry.side === 0 ? 1 : 0; fry.vy = -510; fry.vrot = 11.5; fry.scaleX = 0.84; fry.scaleY = 1.2; AudioFX.flip();
  }

  function resetAll() {
    fry.pastry = null; fry.glaze = null; fry.onGrill = false; fry.finished = false; fry.dragging = false; fry.draggingFromBin = null; fry.cook = [0, 0]; fry.particles = [];
    burger.mode = 'grill'; burger.grillItems = []; burger.readyMeats = []; burger.draggingNew = null; burger.draggingGrillIdx = -1; burger.stack = []; burger.closed = false; burger.particles = [];
    dip.dragging = false; dip.x = W / 2; dip.y = 118; dip.scale = 0.95; dip.ripples = []; dip.drips = [];
    drink.item = null; drink.level = 0; drink.iceCubes = []; drink.looseIce = []; drink.splashes = []; drink.pouringBtn = false;
    top.toolType = null; top.toolItem = null; top.falling = []; top.stuckSyrup = []; top.stuckSprinkles = []; top.actionOrder = []; top.pointerDown = false;
  }

  // --- ОБНОВЛЕНИЕ ФИЗИКИ ---
  function update(dt, hasUpgrade) {
    if (fry.pastry && fry.onGrill && !fry.dragging) {
      fry.vy += 1550 * dt; fry.y += fry.vy * dt; fry.rot += fry.vrot * dt;
      if (fry.y >= FRYER.cy) {
        if (fry.vy > 110) { fry.scaleX = 1.15; fry.scaleY = 0.85; }
        fry.y = FRYER.cy; fry.vy = 0; fry.rot = 0; fry.vrot = 0;
        fry.cook[fry.side] = Math.min(1, fry.cook[fry.side] + dt * 0.145);
        if (hasUpgrade('grill_alarm') && fry.cook[fry.side] >= 0.65 && !fry.alarmRang[fry.side]) { fry.alarmRang[fry.side] = true; AudioFX.bell(); }
        if (hasUpgrade('auto_flip') && fry.side === 0 && fry.cook[0] >= 0.70) flipPastry();
        fry.sizzleTick += dt;
        if (fry.sizzleTick > 0.08) {
          fry.sizzleTick = 0; if (Math.random() < 0.3) AudioFX.sizzle();
          fry.particles.push({ x: FRYER.cx + (Math.random() - 0.5) * 240, y: FRYER.cy + (Math.random() - 0.5) * 90, vx: (Math.random() - 0.5) * 20, vy: -35 - Math.random() * 45, r: 4 + Math.random() * 6, life: 0.75, color: 'rgba(255, 248, 200, 0.75)' });
        }
      }
      fry.scaleX += (1 - fry.scaleX) * Math.min(1, dt * 12); fry.scaleY += (1 - fry.scaleY) * Math.min(1, dt * 12);
    }
    for (let i = fry.particles.length - 1; i >= 0; i--) { const p = fry.particles[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; if (p.life <= 0) fry.particles.splice(i, 1); }

    // Гриль бургеров (поддержка нескольких котлет сразу)
    burger.grillItems.forEach((it, idx) => {
      if (burger.draggingGrillIdx === idx && burger.moved) return;
      if (it.vy !== 0 || it.y < it.baseY) {
        it.vy += 1400 * dt; it.y += it.vy * dt; it.rot += it.vrot * dt;
        if (it.y >= it.baseY) { it.y = it.baseY; it.vy = 0; it.rot = 0; it.vrot = 0; }
      } else {
        it.cook[it.side] = Math.min(1, it.cook[it.side] + dt * 0.14);
        if (hasUpgrade('grill_alarm') && it.cook[it.side] >= 0.65 && !it.alarmRang[it.side]) { it.alarmRang[it.side] = true; AudioFX.bell(); }
        if (hasUpgrade('auto_flip') && it.side === 0 && it.cook[0] >= 0.70) { it.side = 1; it.vy = -320; it.vrot = 10; AudioFX.flip(); }
      }
    });

    if (!dip.dragging) { dip.x += (W / 2 - dip.x) * Math.min(1, dt * 10); dip.y += (118 - dip.y) * Math.min(1, dt * 10); }
    for (let i = dip.ripples.length - 1; i >= 0; i--) { const r = dip.ripples[i]; r.r += dt * 95; r.life -= dt; if (r.life <= 0) dip.ripples.splice(i, 1); }
    for (let i = dip.drips.length - 1; i >= 0; i--) { const d = dip.drips[i]; d.vy += 650 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.life -= dt; if (d.life <= 0) dip.drips.splice(i, 1); }

    if (top.pointerDown && top.toolItem && fry.finished) {
      top.emitTick += dt;
      if (top.emitTick >= (top.toolType === 'syrup' ? 0.025 : 0.045)) {
        top.emitTick = 0;
        if (top.toolType === 'syrup') {
          top.falling.push({ type: 'syrup', id: top.toolItem.id, color: top.toolItem.color, x: top.pointerX + (Math.random() - 0.5) * 4, y: Math.min(240, top.pointerY + 38), vx: (Math.random() - 0.5) * 16, vy: 180, r: 5 });
          if (Math.random() < 0.35) AudioFX.pour();
        } else {
          const cols = top.toolItem.colors;
          for (let k = 0; k < 2; k++) top.falling.push({ type: 'sprinkle', id: top.toolItem.id, color: cols[Math.floor(Math.random() * cols.length)], x: top.pointerX + (Math.random() - 0.5) * 28, y: Math.min(240, top.pointerY + 34), vx: (Math.random() - 0.5) * 60, vy: 95 + Math.random() * 50, rot: Math.random() * Math.PI, vrot: (Math.random() - 0.5) * 8, r: 4 });
          AudioFX.sprinkle();
        }
      }
    }
    for (let i = top.falling.length - 1; i >= 0; i--) {
      const p = top.falling[i]; p.vy += 860 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.rot !== undefined) p.rot += p.vrot * dt;
      const nx = (p.x - DISH.cx) / (DISH.rx - 14), ny = (p.y - DISH.cy) / (DISH.ry - 12);
      if (nx * nx + ny * ny <= 1 && p.y >= DISH.cy - DISH.ry + 14 && Math.random() < 0.45) {
        if (p.type === 'syrup') { if (top.stuckSyrup.length < 180) top.stuckSyrup.push(p); }
        else { if (top.stuckSprinkles.length < 220) top.stuckSprinkles.push(p); }
        top.falling.splice(i, 1); continue;
      }
      if (p.y > H + 20) top.falling.splice(i, 1);
    }

    // Бар
    if (!drink.draggingCup) drink.cupX += (drink.targetCupX - drink.cupX) * Math.min(1, dt * 12);
    drink.wavePhase += dt * 5.2; drink.waveAmp = Math.max(0, drink.waveAmp - dt * 12);
    if (drink.pouringBtn) {
      const cyl = getActiveCylinder();
      if (cyl && cyl.type === 'drink' && drink.level < 1) {
        drink.item = cyl.item;
        drink.level = Math.min(1, drink.level + dt * (hasUpgrade('fast_pour') ? 0.42 : 0.27));
        drink.waveAmp = Math.min(8, drink.waveAmp + dt * 26);
        drink.pourTick += dt;
        if (drink.pourTick > 0.08) {
          drink.pourTick = 0; AudioFX.pour();
          const surfY = drink.cupY + drink.cupH - drink.level * (drink.cupH - 12);
          drink.splashes.push({ x: cyl.cx + (Math.random() - 0.5) * 10, y: surfY, vx: (Math.random() - 0.5) * 90, vy: -45 - Math.random() * 65, r: 3.5 + Math.random() * 3, color: cyl.item.lightColor, life: 0.4 });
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
    for (let i = drink.splashes.length - 1; i >= 0; i--) { const s = drink.splashes[i]; s.vy += 580 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; if (s.life <= 0) drink.splashes.splice(i, 1); }
  }

  // --- ОТРИСОВКА 1: ФРИТЮР ---
  function renderFry() {
    const ctx = fryCtx; ctx.clearRect(0, 0, W, H); drawKitchenBackdrop(ctx, 178);
    const { orderTaken, showHints, currentOrder } = unlockedProvider();
    const bins = getFryBins();
    for (const b of bins) {
      const bg = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
      bg.addColorStop(0, '#eef9ff'); bg.addColorStop(0.7, '#c2e4f5'); bg.addColorStop(1, '#8fbcd4');
      ctx.fillStyle = bg; ctx.strokeStyle = '#1e2d3b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#dff5ff'; ctx.beginPath(); ctx.roundRect(b.x + 7, b.y + 7, b.w - 14, b.h - 30, 8); ctx.fill();
      drawPastryShape(ctx, b.pastry, 0, b.x + b.w / 2, b.y + 38, 0.31, 0.31, 0);
      ctx.fillStyle = '#146094'; ctx.beginPath(); ctx.roundRect(b.x + 10, b.y + b.h - 21, b.w - 20, 17, 8); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '900 10px Nunito, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(b.pastry.name, b.x + b.w / 2, b.y + b.h - 9);
    }
    drawCookMeter(ctx, 110, 136, 'Сторона 1', fry.cook[0], fry.side === 0 && fry.onGrill);
    drawCookMeter(ctx, 430, 136, 'Сторона 2', fry.cook[1], fry.side === 1 && fry.onGrill);
    ctx.fillStyle = '#5e849c'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(FRYER.x, FRYER.y, FRYER.w, FRYER.h, 22); ctx.fill(); ctx.stroke();
    const oilGrad = ctx.createLinearGradient(0, FRYER.y + 14, 0, FRYER.y + FRYER.h - 14);
    oilGrad.addColorStop(0, '#ffd859'); oilGrad.addColorStop(0.5, '#f5a927'); oilGrad.addColorStop(1, '#d97b16');
    ctx.fillStyle = oilGrad; ctx.beginPath(); ctx.roundRect(FRYER.x + 16, FRYER.y + 16, FRYER.w - 32, FRYER.h - 32, 16); ctx.fill();
    ctx.fillStyle = fry.dragging ? 'rgba(130, 245, 130, 0.92)' : 'rgba(255, 255, 255, 0.95)';
    ctx.strokeStyle = fry.dragging ? '#25b81a' : '#70c8eb'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(PLATE.cx, PLATE.cy, PLATE.rx, PLATE.ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (fry.pastry && fry.finished) drawPastryShape(ctx, fry.pastry, (fry.cook[0] + fry.cook[1]) / 2, PLATE.cx, PLATE.cy - 4, 0.78, 0.78, 0);
    for (const p of fry.particles) { ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); }
    if (fry.pastry && fry.onGrill) drawPastryShape(ctx, fry.pastry, fry.cook[fry.side], fry.x, fry.y, fry.scaleX, fry.scaleY, fry.rot);
    if (fry.draggingFromBin) drawPastryShape(ctx, fry.draggingFromBin, 0, fry.x, fry.y, 0.85, 0.85, 0);

    if (showHints && orderTaken && currentOrder && currentOrder.pastryId) {
      const targetBin = bins.find(b => b.pastry.id === currentOrder.pastryId);
      if (!fry.onGrill && !fry.finished && !fry.draggingFromBin && targetBin) {
        drawHighlightRing(ctx, targetBin.x + targetBin.w / 2, targetBin.y + targetBin.h / 2, 46);
        drawGuideArrow(ctx, targetBin.x + targetBin.w / 2, targetBin.y + targetBin.h + 8, FRYER.cx, FRYER.cy - 20);
      } else if (fry.onGrill && fry.side === 0 && fry.cook[0] >= 0.58) {
        drawHighlightRing(ctx, fry.x, fry.y, 68);
      } else if (fry.onGrill && fry.cook[0] >= 0.58 && fry.cook[1] >= 0.58 && !fry.dragging) {
        drawGuideArrow(ctx, FRYER.cx + 100, FRYER.cy, PLATE.cx - 60, PLATE.cy);
      }
    }
  }

  // --- ОТРИСОВКА 2: БУРГЕР (ОРАНЖЕВЫЙ ГРИЛЬ + СИНИЙ ЭКРАН СБОРКИ С ПРОЖЕКТОРОМ) ---
  function renderBurger() {
    const ctx = burgerCtx; ctx.clearRect(0, 0, W, H);

    if (burger.mode === 'grill') {
      // 1. Оранжевый глянцевый фон (Скриншот 1)
      const bg = ctx.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, 460);
      bg.addColorStop(0, '#ffae19'); bg.addColorStop(1, '#d67400');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

      // Стопка сырых котлет на белой вощёной бумаге слева сверху
      ctx.fillStyle = '#8fa3b0'; ctx.strokeStyle = '#222'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(100, 148, 62, 24, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const sy = 132 - i * 24;
        // Белая бумага между котлетами
        ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#666'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(42, sy + 6); ctx.lineTo(154, sy - 4); ctx.lineTo(162, sy + 14); ctx.lineTo(50, sy + 22); ctx.closePath(); ctx.fill(); ctx.stroke();
        drawGrillMeat(ctx, 'patty', 0, 100, sy, 0.86, 0);
      }

      // Лоток с сырым беконом слева снизу
      ctx.fillStyle = '#8fa3b0'; ctx.strokeStyle = '#222'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(100, 268, 56, 22, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      drawGrillMeat(ctx, 'bacon', 0, 100, 255, 0.9, 0);

      // Стальная плита гриля в центре
      const gGrad = ctx.createLinearGradient(GRILL.x, GRILL.y, GRILL.x, GRILL.y + GRILL.h);
      gGrad.addColorStop(0, '#b8c2cc'); gGrad.addColorStop(0.5, '#d5dee6'); gGrad.addColorStop(1, '#b0bcc7');
      ctx.fillStyle = gGrad; ctx.strokeStyle = '#4a5560'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.roundRect(GRILL.x, GRILL.y, GRILL.w, GRILL.h, 24); ctx.fill(); ctx.stroke();

      // Красная овальная урна (X) и зелёная зона готовности (✓)
      ctx.fillStyle = '#1c1c1c'; ctx.strokeStyle = '#e02419'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.ellipse(PIT_TRASH.cx, PIT_TRASH.cy, PIT_TRASH.rx, PIT_TRASH.ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e02419'; ctx.font = '900 26px Nunito, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('✕', PIT_TRASH.cx, PIT_TRASH.cy + 9);

      ctx.fillStyle = '#1c1c1c'; ctx.strokeStyle = '#29c91e'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.ellipse(PIT_DONE.cx, PIT_DONE.cy, PIT_DONE.rx, PIT_DONE.ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#29c91e'; ctx.fillText('✓', PIT_DONE.cx, PIT_DONE.cy + 9);

      // Синяя кнопка перехода на сборку в правом нижнем углу
      const bGrad = ctx.createLinearGradient(0, H - 86, 0, H);
      bGrad.addColorStop(0, '#4dc8ff'); bGrad.addColorStop(1, '#0b6cd4');
      ctx.fillStyle = bGrad; ctx.strokeStyle = '#111'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(W - 134, H - 82, 144, 92, 34); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '900 15px Nunito, sans-serif';
      ctx.fillText('🍔 СБОРКА', W - 66, H - 36);
      if (burger.readyMeats.length > 0) {
        ctx.fillStyle = '#38e82c'; ctx.beginPath(); ctx.arc(W - 115, H - 64, 14, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = '900 13px Nunito, sans-serif'; ctx.fillText(burger.readyMeats.length, W - 115, H - 60);
      }

      // Котлеты и бекон на гриле + круглые таймеры поверх них
      burger.grillItems.forEach(it => {
        drawGrillMeat(ctx, it.type, it.cook[it.side], it.x, it.y, 1, it.rot);
        drawCircularGauge(ctx, it.x, it.y - 24, it.cook[0], it.cook[1], it.side);
      });

      if (burger.draggingNew) drawGrillMeat(ctx, burger.draggingNew, 0, burger.dragX, burger.dragY, 1, 0);
    } else {
      // 2. СИНИЙ ЭКРАН СБОРКИ БУРГЕРА С ПРОЖЕКТОРОМ (Скриншот 2)
      ctx.fillStyle = '#0047b3'; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.lineWidth = 28;
      for (let x = -200; x < W + 200; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x - 160, H); ctx.stroke(); }

      // Луч прожектора сверху вниз на бургер!
      const beam = ctx.createRadialGradient(W / 2, 260, 20, W / 2, 220, 230);
      beam.addColorStop(0, 'rgba(90, 215, 255, 0.55)'); beam.addColorStop(1, 'rgba(0, 70, 180, 0)');
      ctx.fillStyle = beam; ctx.fillRect(0, 90, W, 280);

      // Серая металлическая столешница внизу
      const cntG = ctx.createLinearGradient(0, 340, 0, H);
      cntG.addColorStop(0, '#c2ccd4'); cntG.addColorStop(0.15, '#8c99a3'); cntG.addColorStop(1, '#5e6b75');
      ctx.fillStyle = cntG; ctx.fillRect(0, 340, W, H - 340);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.ellipse(W / 2, 392, 130, 34, 0, 0, Math.PI * 2); ctx.fill();

      // Верхняя металлическая панель с клёпками и ячейками ингредиентов
      ctx.fillStyle = '#9aa6b0'; ctx.strokeStyle = '#222'; ctx.lineWidth = 3;
      ctx.fillRect(0, 0, W, 102); ctx.strokeRect(0, 0, W, 102);

      for (const b of getBuildBins()) {
        ctx.fillStyle = '#47545e'; ctx.strokeStyle = '#e0eaf0'; ctx.lineWidth = 2.5;
        ctx.fillRect(b.x, b.y, b.w, b.h); ctx.strokeRect(b.x, b.y, b.w, b.h);
        if (b.kind === 'meat') {
          drawGrillMeat(ctx, b.id, 0.7, b.x + b.w / 2, b.y + 32, 0.52, 0);
          const cnt = burger.readyMeats.filter(m => m.type === b.id).length;
          ctx.fillStyle = cnt > 0 ? '#32d923' : '#e03124';
          ctx.beginPath(); ctx.arc(b.x + b.w - 12, b.y + 12, 10, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.font = '900 11px Nunito, sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(cnt, b.x + b.w - 12, b.y + 16);
        } else if (b.kind === 'cheese') {
          ctx.fillStyle = b.color; ctx.fillRect(b.x + 12, b.y + 14, b.w - 24, 34);
        } else if (b.kind === 'sauce') {
          drawPapaBottle(ctx, b.x + b.w / 2 - 20, b.y + 6, 40, 52, { color: b.color, icon: '💧' }, false);
        } else {
          ctx.fillStyle = '#e6a045'; ctx.beginPath(); ctx.arc(b.x + b.w / 2, b.y + 46, 26, Math.PI, 0); ctx.fill();
        }
        ctx.fillStyle = '#fff'; ctx.font = '900 10px Nunito, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(b.name, b.x + b.w / 2, b.y + b.h - 6);
      }

      // Левая чёрная панель с кнопкой SWITCH и красной кнопкой X
      ctx.fillStyle = '#1b1d21'; ctx.strokeStyle = '#000'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(-20, 158, 175, 195, 60); ctx.fill(); ctx.stroke();

      // Круглая кнопка SWITCH (котлета с надписью)
      ctx.fillStyle = '#8c6246'; ctx.strokeStyle = '#361e0f'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(66, 220, 48, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#2e1608'; ctx.font = '900 15px Nunito, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('SWITCH', 66, 225);

      // Красная кнопка X
      ctx.fillStyle = '#e62419'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(132, 315, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '900 20px Nunito, sans-serif'; ctx.fillText('✕', 132, 322);

      // БУРГЕР В ЦЕНТРЕ НА СТОЛЕШНИЦЕ
      const bx = W / 2;
      let curY = 382;
      ctx.fillStyle = '#e6a045'; ctx.strokeStyle = '#331906'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(bx - 76, curY - 22, 152, 28, 12); ctx.fill(); ctx.stroke();
      curY -= 24;

      for (const layer of burger.stack) {
        ctx.strokeStyle = '#2b1205'; ctx.lineWidth = 3.5;
        if (layer.type === 'patty') {
          ctx.fillStyle = layer.color; ctx.beginPath(); ctx.roundRect(bx - 74, curY - 22, 148, 24, 11); ctx.fill(); ctx.stroke(); curY -= 22;
        } else if (layer.type === 'bacon') {
          ctx.fillStyle = layer.color; ctx.beginPath(); ctx.roundRect(bx - 70, curY - 12, 140, 14, 6); ctx.fill(); ctx.stroke(); curY -= 12;
        } else if (layer.type === 'cheese') {
          ctx.fillStyle = layer.color; ctx.beginPath(); ctx.moveTo(bx - 78, curY - 10); ctx.lineTo(bx + 78, curY - 10); ctx.lineTo(bx + 66, curY + 5); ctx.lineTo(bx - 66, curY + 5); ctx.closePath(); ctx.fill(); ctx.stroke(); curY -= 10;
        } else if (layer.type === 'sauce') {
          ctx.fillStyle = layer.color; ctx.beginPath(); ctx.roundRect(bx - 64, curY - 9, 128, 10, 5); ctx.fill(); curY -= 9;
        } else if (layer.type === 'top_bun') {
          ctx.fillStyle = '#e6a045'; ctx.beginPath(); ctx.arc(bx, curY, 76, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); curY -= 44;
        }
      }
    }
  }

  function drawCookMeter(ctx, x, y, label, val, isActive) {
    ctx.save();
    ctx.fillStyle = isActive ? '#0a65a6' : '#4a7a96'; ctx.font = '900 12px Nunito, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(label + (isActive ? ' 🔥' : ''), x, y - 5);
    ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.beginPath(); ctx.roundRect(x, y, 190, 20, 10); ctx.fill();
    ctx.strokeStyle = '#7ec8e8'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = 'rgba(72, 224, 60, 0.45)'; ctx.fillRect(x + 190 * 0.58, y + 2, 190 * 0.24, 16);
    ctx.fillStyle = val < 0.58 ? '#ffbe3d' : val <= 0.82 ? '#34d126' : '#e02f1f';
    ctx.beginPath(); ctx.roundRect(x + 2, y + 2, Math.max(0, 186 * val), 16, 8); ctx.fill();
    ctx.restore();
  }

  function renderGlaze() {
    const ctx = glazeCtx; ctx.clearRect(0, 0, W, H); drawKitchenBackdrop(ctx, 185);
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.strokeStyle = '#72c8eb'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(W / 2, 128, 126, 42, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    const bowls = getGlazeBowls();
    for (const b of bowls) {
      const bowlG = ctx.createLinearGradient(b.cx - b.rx, b.cy, b.cx + b.rx, b.cy);
      bowlG.addColorStop(0, '#d5f1ff'); bowlG.addColorStop(0.5, '#ffffff'); bowlG.addColorStop(1, '#b5dff2');
      ctx.fillStyle = bowlG; ctx.strokeStyle = '#1e2d3b'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.ellipse(b.cx, b.cy + 6, b.rx + 4, b.ry + 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      const gg = ctx.createRadialGradient(b.cx - 18, b.cy - 12, 8, b.cx, b.cy, b.rx);
      gg.addColorStop(0, b.glaze.lightColor); gg.addColorStop(0.65, b.glaze.color); gg.addColorStop(1, b.glaze.color);
      ctx.fillStyle = gg; ctx.beginPath(); ctx.ellipse(b.cx, b.cy - 2, b.rx - 8, b.ry - 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f5c8f'; ctx.beginPath(); ctx.roundRect(b.cx - 48, b.cy + b.ry + 14, 96, 22, 11); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '900 12px Nunito, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`${b.glaze.icon} ${b.glaze.name}`, b.cx, b.cy + b.ry + 29);
    }
    for (const r of dip.ripples) { ctx.strokeStyle = r.color; ctx.lineWidth = 4; ctx.globalAlpha = Math.max(0, r.life); ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.6, 0, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; }
    if (!fry.finished || !fry.pastry || fry.pastry.type !== 'sweet') {
      ctx.fillStyle = '#0b5e94'; ctx.font = '900 17px Nunito, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('Сначала пожарьте сладкую выпечку во фритюре!', W / 2, 134); return;
    }
    const { showHints, currentOrder } = unlockedProvider();
    if (showHints && currentOrder && currentOrder.glazeId && (!fry.glaze || fry.glaze.id !== currentOrder.glazeId) && !dip.dragging) {
      const tb = bowls.find(b => b.glaze.id === currentOrder.glazeId);
      if (tb) { drawHighlightRing(ctx, tb.cx, tb.cy, 62); drawGuideArrow(ctx, W / 2, 165, tb.cx, tb.cy - 45); }
    }
    drawPastryShape(ctx, fry.pastry, (fry.cook[0] + fry.cook[1]) / 2, dip.x, dip.y, dip.scale, dip.scale, 0, fry.glaze);
    for (const d of dip.drips) { ctx.fillStyle = d.color; ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill(); }
  }

  function renderTop() {
    const ctx = topCtx; ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0055cc'); bg.addColorStop(0.55, '#0b78e3'); bg.addColorStop(1, '#0042a6');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    [94, 198].forEach(sy => {
      ctx.fillStyle = 'rgba(0, 20, 60, 0.35)'; ctx.beginPath(); ctx.roundRect(64, sy + 8, W - 128, 18, 9); ctx.fill();
      const sg = ctx.createLinearGradient(0, sy, 0, sy + 18);
      sg.addColorStop(0, '#85e3ff'); sg.addColorStop(0.5, '#24a8f0'); sg.addColorStop(1, '#0e6ebd');
      ctx.fillStyle = sg; ctx.strokeStyle = '#0c2d59'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect(58, sy, W - 116, 18, 9); ctx.fill(); ctx.stroke();
    });
    const shelfItems = getTopShelfItems();
    for (const si of shelfItems) {
      const selected = top.toolItem && top.toolItem.id === si.item.id;
      ctx.save(); if (selected) ctx.globalAlpha = 0.25;
      if (si.type === 'syrup') drawPapaBottle(ctx, si.x, si.y, si.w, si.h, si.item, false);
      else drawPapaShaker(ctx, si.x, si.y, si.w, si.h, si.item, false);
      ctx.restore();
    }
    ctx.fillStyle = '#b9d4e8'; ctx.strokeStyle = '#1b2b3a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(52, 240, W - 104, 184, 14); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#6f8ea6'; ctx.lineWidth = 3;
    for (let x = 70; x < W - 65; x += 26) { ctx.beginPath(); ctx.moveTo(x, 242); ctx.lineTo(x - 14, 422); ctx.stroke(); }
    ctx.fillStyle = '#f9fcff'; ctx.strokeStyle = '#d3e3f0'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(80, 254, W - 160, 156, 8); ctx.fill(); ctx.stroke();
    if (!fry.finished || !fry.pastry || fry.pastry.type !== 'sweet') {
      ctx.fillStyle = '#0b5e94'; ctx.font = '900 17px Nunito, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('Сначала пожарьте сладкую выпечку во фритюре!', DISH.cx, DISH.cy); return;
    }
    drawPastryShape(ctx, fry.pastry, (fry.cook[0] + fry.cook[1]) / 2, DISH.cx, DISH.cy, 1.15, 1.15, 0, fry.glaze);
    for (const s of top.stuckSyrup) { ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill(); }
    for (const sp of top.stuckSprinkles) { ctx.save(); ctx.translate(sp.x, sp.y); ctx.rotate(sp.rot); ctx.fillStyle = sp.color; ctx.beginPath(); ctx.roundRect(-6, -2.5, 12, 5, 2.5); ctx.fill(); ctx.restore(); }
    for (const p of top.falling) { ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); }
    const { showHints, currentOrder } = unlockedProvider();
    if (showHints && currentOrder) {
      const needSyrup = currentOrder.syrupId && top.stuckSyrup.filter(s => s.id === currentOrder.syrupId).length < 10;
      const needSpr = currentOrder.sprinkleId && top.stuckSprinkles.filter(s => s.id === currentOrder.sprinkleId).length < 12;
      if (needSyrup) {
        const si = shelfItems.find(x => x.type === 'syrup' && x.item.id === currentOrder.syrupId);
        if (si && (!top.toolItem || top.toolItem.id !== si.item.id)) drawHighlightRing(ctx, si.x + si.w / 2, si.y + si.h / 2, 36);
        else if (top.toolItem && top.toolItem.id === currentOrder.syrupId && !top.pointerDown) drawGuideArrow(ctx, DISH.cx, 230, DISH.cx, DISH.cy - 20);
      } else if (needSpr) {
        const si = shelfItems.find(x => x.type === 'sprinkle' && x.item.id === currentOrder.sprinkleId);
        if (si && (!top.toolItem || top.toolItem.id !== si.item.id)) drawHighlightRing(ctx, si.x + si.w / 2, si.y + si.h / 2, 36);
        else if (top.toolItem && top.toolItem.id === currentOrder.sprinkleId && !top.pointerDown) drawGuideArrow(ctx, DISH.cx, 230, DISH.cx, DISH.cy - 20);
      }
    }
    if (top.toolItem) {
      const bx = top.pointerX - 30, by = Math.min(200, Math.max(85, top.pointerY)) - 42;
      if (top.toolType === 'syrup') drawPapaBottle(ctx, bx, by, 60, 86, top.toolItem, true);
      else drawPapaShaker(ctx, bx, by, 66, 76, top.toolItem, true);
    }
  }

  // --- ОТРИСОВКА 5: БАР В СТИЛЕ PAPA'S MOCHARIA (СКРИНШОТ 3) ---
  function renderDrink() {
    const ctx = drinkCtx; ctx.clearRect(0, 0, W, H);

    // Тёмно-синяя стена + бирюзовые панели
    ctx.fillStyle = '#242f73'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#2178a8'; ctx.strokeStyle = '#144c6e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(140, 150, 260, 190, 16); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(420, 150, 310, 190, 16); ctx.fill(); ctx.stroke();

    // Верхняя металлическая балка под цилиндрами
    ctx.fillStyle = '#c9d6e0'; ctx.fillRect(0, 0, W, 118);
    ctx.fillStyle = '#8b9ba8'; ctx.fillRect(0, 112, W, 10);

    // Цилиндрические диспенсеры
    const cyls = getDrinkCylinders();
    const activeCyl = getActiveCylinder();
    cyls.forEach(c => {
      // Носик снизу
      ctx.fillStyle = '#d42c24'; ctx.strokeStyle = '#111'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect(c.cx - 10, c.y + c.h - 2, 20, 16, 4); ctx.fill(); ctx.stroke();

      // Цилиндр
      const cg = ctx.createLinearGradient(c.cx - c.w / 2, 0, c.cx + c.w / 2, 0);
      cg.addColorStop(0, c.item.color); cg.addColorStop(0.35, c.item.lightColor || '#ffffff'); cg.addColorStop(1, c.item.color);
      ctx.fillStyle = cg; ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(c.cx - c.w / 2, c.y, c.w, c.h, 16); ctx.fill(); ctx.stroke();

      // Белая крышка сверху
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(c.cx, c.y + 4, c.w / 2, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // Круглая белая этикетка с иконкой
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(c.cx, c.y + 52, 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.font = '22px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(c.item.icon, c.cx, c.y + 53);

      // Струя напитка
      if (drink.pouringBtn && activeCyl === c && c.type === 'drink') {
        const surfY = drink.cupY + drink.cupH - drink.level * (drink.cupH - 12);
        ctx.fillStyle = c.item.color; ctx.fillRect(c.cx - 6, c.y + c.h + 12, 12, Math.max(0, surfY - (c.y + c.h + 12)));
      }
    });

    // Голубая подставка под стаканом
    ctx.fillStyle = '#38c7f0'; ctx.strokeStyle = '#144c6e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(drink.cupX - 18, drink.cupY + drink.cupH - 6, drink.cupW + 36, 24, 10); ctx.fill(); ctx.stroke();

    // Высокий глянцевый стакан
    const cx = drink.cupX, cy = drink.cupY, cw = drink.cupW, ch = drink.cupH;
    ctx.save(); ctx.beginPath();
    ctx.moveTo(cx, cy); ctx.lineTo(cx + cw, cy); ctx.lineTo(cx + cw - 12, cy + ch); ctx.lineTo(cx + 12, cy + ch);
    ctx.closePath(); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(cx, cy, cw, ch);

    if (drink.item && drink.level > 0) {
      const surfY = cy + ch - drink.level * (ch - 12);
      const liqGrad = ctx.createLinearGradient(0, surfY, 0, cy + ch);
      liqGrad.addColorStop(0, drink.item.lightColor); liqGrad.addColorStop(1, drink.item.color);
      ctx.fillStyle = liqGrad; ctx.beginPath(); ctx.moveTo(cx - 8, cy + ch + 8);
      for (let x = cx; x <= cx + cw; x += 8) ctx.lineTo(x, surfY + Math.sin(drink.wavePhase + x * 0.06) * drink.waveAmp);
      ctx.lineTo(cx + cw + 8, cy + ch + 8); ctx.closePath(); ctx.fill();
    }
    for (const c of drink.iceCubes) {
      ctx.save(); ctx.translate(cx + c.relX, c.y); ctx.rotate(c.rot);
      ctx.fillStyle = 'rgba(225, 252, 255, 0.85)'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(-c.size / 2, -c.size / 2, c.size, c.size, 5); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    ctx.restore();

    // Контур и блик стакана
    ctx.strokeStyle = '#1b2b3a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + cw, cy); ctx.lineTo(cx + cw - 12, cy + ch); ctx.lineTo(cx + 12, cy + ch); ctx.closePath(); ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(cx + cw / 2, cy, cw / 2, 7, 0, 0, Math.PI * 2); ctx.stroke();

    // Зелёная линия цели
    const targetY = cy + ch - 0.78 * (ch - 12);
    ctx.strokeStyle = '#38f030'; ctx.lineWidth = 3; ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.moveTo(cx - 8, targetY); ctx.lineTo(cx + cw + 8, targetY); ctx.stroke(); ctx.setLineDash([]);

    // ЛЕВАЯ ЧЁРНАЯ ПАНЕЛЬ С БОЛЬШОЙ ГОЛУБОЙ КНОПКОЙ НАЛИВА И КРАСНОЙ КНОПКОЙ X (Скриншот 3)
    ctx.fillStyle = '#1b1d21'; ctx.strokeStyle = '#000'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(-24, 154, 180, 200, 65); ctx.fill(); ctx.stroke();

    // Металлическое кольцо-шкала
    ctx.fillStyle = '#cbd8e3'; ctx.strokeStyle = '#222'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(76, 236, 56, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Большая голубая глянцевая кнопка
    const pGrad = ctx.createLinearGradient(0, 196, 0, 276);
    pGrad.addColorStop(0, '#85f5ff'); pGrad.addColorStop(1, '#10b4d9');
    ctx.fillStyle = drink.pouringBtn ? '#3ef030' : pGrad; ctx.strokeStyle = '#111'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(76, 236, 40, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#094359'; ctx.font = '900 28px Nunito, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(activeCyl && activeCyl.type === 'ice' ? '🧊' : '▼', 76, 238);

    // Красная кнопка X
    ctx.fillStyle = '#e62419'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(134, 318, 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '900 18px Nunito, sans-serif'; ctx.fillText('✕', 134, 320);

    for (const s of drink.splashes) { ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill(); }

    // Обучение в баре
    const { showHints, currentOrder } = unlockedProvider();
    if (showHints && currentOrder && currentOrder.drinkId) {
      const targetC = cyls.find(c => c.type === 'drink' && c.item.id === currentOrder.drinkId);
      const iceC = cyls.find(c => c.type === 'ice');
      if (targetC && drink.level < 0.70) {
        if (activeCyl !== targetC) drawHighlightRing(ctx, targetC.cx, targetC.y + 52, 42);
        else drawHighlightRing(ctx, 76, 236, 48);
      } else if (iceC && drink.iceCubes.length < currentOrder.iceCount) {
        if (activeCyl !== iceC) drawHighlightRing(ctx, iceC.cx, iceC.y + 52, 42);
        else drawHighlightRing(ctx, 76, 236, 48);
      }
    }

    ctx.fillStyle = '#ffffff'; ctx.font = '900 14px Nunito, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(`Наполнено: ${Math.round(drink.level * 100)}% (цель ~78%) • Льда: ${drink.iceCubes.length}`, 26, 426);
  }

  function evaluateOrder(order) {
    let fryScore = 100;
    if (order.pastryId) {
      if (fry.finished && fry.pastry && fry.pastry.id === order.pastryId) {
        fryScore = Math.round(Math.max(15, 100 - (Math.abs(fry.cook[0] - 0.70) + Math.abs(fry.cook[1] - 0.70)) * 145));
        if (fry.pastry.type === 'sweet') {
          let dec = 0, maxDec = 0;
          if (order.glazeId) { maxDec += 40; if (fry.glaze && fry.glaze.id === order.glazeId) dec += 40; }
          if (order.syrupId) { maxDec += 30; dec += Math.min(30, (top.stuckSyrup.filter(s => s.id === order.syrupId).length / 12) * 30); }
          if (order.sprinkleId) { maxDec += 30; dec += Math.min(30, (top.stuckSprinkles.filter(s => s.id === order.sprinkleId).length / 14) * 30); }
          if (maxDec > 0) fryScore = Math.round(fryScore * 0.5 + (dec / maxDec) * 50);
        }
      } else fryScore = 0;
    }

    let burgerScore = 100;
    if (order.burgerLayers) {
      const target = [...order.burgerLayers, 'top_bun'];
      const actual = burger.stack.map(l => l.id);
      if (actual.length === 0) burgerScore = 0;
      else {
        let matches = 0;
        const maxLen = Math.max(target.length, actual.length);
        for (let i = 0; i < Math.min(target.length, actual.length); i++) if (target[i] === actual[i]) matches++;
        burgerScore = Math.round((matches / maxLen) * 100);
      }
    }

    let drinkScore = 100;
    if (order.drinkId) {
      if (drink.item && drink.item.id === order.drinkId && drink.level > 0.1) {
        drinkScore = Math.round(Math.max(15, 100 - Math.abs(drink.level - 0.78) * 120 - Math.abs(drink.iceCubes.length - order.iceCount) * 18));
      } else drinkScore = 0;
    }
    return { fryScore, burgerScore, drinkScore };
  }

  function getTutorialText(station, order) {
    if (!order) return '';
    if (station === 'order') return '🎓 Обучение: Нажми «Принять заказ» на стойке!';
    if (order.pastryId && !fry.finished) {
      if (station !== 'fry') return '🎓 Перейди во вкладку «🔥 ФРИТЮР»';
      if (!fry.onGrill) return '🎓 Перетащи Пончик из верхнего ящика во фритюр!';
      if (fry.side === 0 && fry.cook[0] < 0.58) return '🎓 Жди, пока Сторона 1 дойдёт до зелёной зоны...';
      if (fry.side === 0) return '🎓 Кликни по пончику, чтобы перевернуть его!';
      if (fry.cook[1] < 0.58) return '🎓 Жди, пока Сторона 2 дойдёт до зелёной зоны...';
      return '🎓 Отлично! Перетащи пончик на тарелку справа!';
    }
    if (order.glazeId && (!fry.glaze || fry.glaze.id !== order.glazeId)) {
      if (station !== 'glaze') return '🎓 Перейди во вкладку «🥣 ГЛАЗУРЬ»';
      return '🎓 Схвати пончик и окуни его в подсвеченную миску с глазурью!';
    }
    const needSyr = order.syrupId && top.stuckSyrup.filter(s => s.id === order.syrupId).length < 10;
    const needSpr = order.sprinkleId && top.stuckSprinkles.filter(s => s.id === order.sprinkleId).length < 12;
    if (needSyr || needSpr) {
      if (station !== 'top') return '🎓 Перейди во вкладку «✨ ПОСЫПКА»';
      if (needSyr) return '🎓 Кликни по подсвеченной бутылочке сиропа и полей пончик!';
      return '🎓 Теперь выбери подсвеченную баночку посыпки и посыпь пончик!';
    }
    if (order.drinkId && (drink.level < 0.70 || drink.iceCubes.length < order.iceCount)) {
      if (station !== 'drink') return '🎓 Перейди во вкладку «🧊 БАР»';
      if (drink.level < 0.70) return '🎓 Кликни по подсвеченному цилиндру и зажми большую голубую кнопку ▼!';
      return `🎓 Кликни по цилиндру 🧊 ЛЁД и нажми голубую кнопку ${order.iceCount} раза!`;
    }
    return '🎓 Всё готово! Вернись во вкладку «🛎 ЗАЛ» и нажми «Отдать заказ»!';
  }

  return {
    resetAll,
    trashFry() { fry.pastry = null; fry.glaze = null; fry.onGrill = false; fry.finished = false; fry.cook = [0, 0]; top.stuckSyrup = []; top.stuckSprinkles = []; top.actionOrder = []; },
    trashBurger() { burger.grillItems = []; burger.readyMeats = []; burger.stack = []; burger.closed = false; },
    trashDrink() { drink.item = null; drink.level = 0; drink.iceCubes = []; drink.splashes = []; },
    setUnlockedProvider(fn) { unlockedProvider = fn; },
    setOnFryFinished(cb) { onFryFinishedCb = cb; },
    getTutorialText,
    evaluateOrder,
    update,
    renderAll() { renderFry(); renderBurger(); renderGlaze(); renderTop(); renderDrink(); }
  };
})();
