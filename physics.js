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
  const PAN = { cx: 215, cy: 298, r: 96 };
  const B_PLATE = { cx: 555, cy: 342 };

  const fry = {
    pastry: null, glaze: null, onGrill: false, finished: false,
    side: 0, cook: [0, 0], alarmRang: [false, false],
    x: FRYER.cx, y: FRYER.cy, vy: 0, rot: 0, vrot: 0, scaleX: 1, scaleY: 1,
    dragging: false, draggingFromBin: null, dragStartX: 0, dragStartY: 0, movedDuringDrag: false,
    particles: [], sizzleTick: 0
  };

  const burger = {
    panItem: null, draggingTool: null, draggingPanItem: false,
    dragStartX: 0, dragStartY: 0, moved: false, dragX: 0, dragY: 0,
    stack: [], closed: false, particles: [], sizzleTick: 0
  };

  const dip = { dragging: false, x: W / 2, y: 118, scale: 0.95, lastDippedId: null, ripples: [], drips: [] };

  const top = {
    toolType: null, toolItem: null, pointerX: W / 2, pointerY: 150, pointerDown: false,
    falling: [], stuckSyrup: [], stuckSprinkles: [], actionOrder: [], emitTick: 0
  };

  const drink = {
    cupX: 140, cupY: 228, cupW: 110, cupH: 152, draggingCup: false, dragOffsetX: 0,
    item: null, level: 0, wavePhase: 0, waveAmp: 0,
    activeNozzleIdx: -1, iceCubes: [], looseIce: [], splashes: [], pourTick: 0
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
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.setLineDash([10, 9]);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2 + pulse); ctx.stroke();
    ctx.strokeStyle = '#29d921'; ctx.fillStyle = '#29d921'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2 + pulse); ctx.stroke();
    ctx.setLineDash([]);
    const ang = Math.atan2(y2 - y1, x2 - x1);
    ctx.translate(x2, y2 + pulse); ctx.rotate(ang);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(-14, -10); ctx.lineTo(-14, 10); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function drawHighlightRing(ctx, x, y, r) {
    const p = 1 + Math.sin(performance.now() * 0.009) * 0.1;
    ctx.save();
    ctx.strokeStyle = '#3ef536'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(x, y, r * p, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // --- БУТЫЛОЧКА СИРОПА И БАНОЧКА-ШЕЙКЕР В СТИЛЕ PAPA'S DONUTERIA ---
  function drawPapaBottle(ctx, x, y, w, h, item, inverted = false) {
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    if (inverted) ctx.rotate(Math.PI);

    const bw = w * 0.78, bh = h * 0.68;
    const outline = '#1b1b1b';

    // Носик бутылочки сверху
    ctx.fillStyle = item.color; ctx.strokeStyle = outline; ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-7, -bh / 2 + 2);
    ctx.lineTo(-3, -h / 2);
    ctx.lineTo(3, -h / 2);
    ctx.lineTo(7, -bh / 2 + 2);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Ребристое горлышко
    ctx.beginPath(); ctx.roundRect(-bw * 0.48, -bh / 2 - 4, bw * 0.96, 10, 4); ctx.fill(); ctx.stroke();

    // Основной цилиндр бутылки
    ctx.fillStyle = item.color;
    ctx.beginPath(); ctx.roundRect(-bw / 2, -bh / 2 + 4, bw, bh, 9); ctx.fill(); ctx.stroke();

    // Объёмный глянцевый блик слева + тень справа
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.roundRect(-bw / 2 + 4, -bh / 2 + 8, bw * 0.24, bh - 10, 4); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.roundRect(bw / 2 - bw * 0.22, -bh / 2 + 8, bw * 0.18, bh - 10, 4); ctx.fill();

    // Круглая белая этикетка с иконкой
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = outline; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 6, bw * 0.36, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.font = '15px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(item.icon, 0, 7);

    ctx.restore();
  }

  function drawPapaShaker(ctx, x, y, w, h, item, inverted = false) {
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    if (inverted) ctx.rotate(Math.PI);

    const bw = w * 0.78, bh = h * 0.62;
    const outline = '#1b1b1b';

    // Купольная металлическая крышка с дырочками
    const lidG = ctx.createLinearGradient(-bw / 2, 0, bw / 2, 0);
    lidG.addColorStop(0, '#c2d4e0'); lidG.addColorStop(0.45, '#ffffff'); lidG.addColorStop(1, '#8ea4b5');
    ctx.fillStyle = lidG; ctx.strokeStyle = outline; ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, -bh / 2 + 2, bw * 0.46, 13, 0, Math.PI, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Дырочки на крышке
    ctx.fillStyle = '#1b1b1b';
    [[-8, -bh / 2 - 4], [0, -bh / 2 - 6], [8, -bh / 2 - 4], [-4, -bh / 2 - 1], [4, -bh / 2 - 1]].forEach(([dx, dy]) => {
      ctx.beginPath(); ctx.arc(dx, dy, 1.7, 0, Math.PI * 2); ctx.fill();
    });

    // Корпус баночки (цветной, в цветах посыпки)
    ctx.fillStyle = item.colors[0] || '#4dc8ff';
    ctx.beginPath(); ctx.roundRect(-bw / 2, -bh / 2 + 2, bw, bh, 11); ctx.fill(); ctx.stroke();

    // Декоративные полоски как в Papa's Donuteria
    if (item.colors[1]) {
      ctx.fillStyle = item.colors[1];
      ctx.fillRect(-bw / 2 + 2, -bh / 2 + 6, bw - 4, 8);
      ctx.fillStyle = item.colors[2] || item.colors[1];
      ctx.fillRect(-bw / 2 + 2, bh / 2 - 12, bw - 4, 8);
    }

    // Блик
    ctx.fillStyle = 'rgba(255,255,255,0.42)';
    ctx.beginPath(); ctx.roundRect(-bw / 2 + 5, -bh / 2 + 6, bw * 0.22, bh - 10, 4); ctx.fill();

    // Круглая белая этикетка с иконкой
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = outline; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 4, bw * 0.34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.font = '15px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(item.icon, 0, 5);

    ctx.restore();
  }

  function drawBurgerIngredient(ctx, kind, id, color, cx, cy, scale = 1, cookVal = 0) {
    ctx.save(); ctx.translate(cx, cy); ctx.scale(scale, scale);
    if (id === 'patty') {
      const col = cookVal > 0 ? lerpHex('#d46a6a', '#6b361a', Math.min(1, cookVal / 0.72)) : '#d96b6b';
      const dark = cookVal > 0 ? lerpHex('#a84646', '#421e0c', Math.min(1, cookVal / 0.72)) : '#ad4747';
      ctx.fillStyle = dark; ctx.strokeStyle = '#1f1008'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.ellipse(0, 7, 50, 26, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 0, 50, 26, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (cookVal > 0.3) {
        ctx.strokeStyle = 'rgba(40, 14, 4, 0.55)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        [-22, 0, 22].forEach(x => { ctx.beginPath(); ctx.moveTo(x - 8, -12); ctx.lineTo(x + 8, 12); ctx.stroke(); });
      }
    } else if (id === 'bacon') {
      const col = cookVal > 0 ? lerpHex('#e66c5c', '#9c2d19', Math.min(1, cookVal / 0.72)) : '#e8685a';
      ctx.fillStyle = col; ctx.strokeStyle = '#2b0d07'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(-48, -10); ctx.quadraticCurveTo(-24, -20, 0, -10); ctx.quadraticCurveTo(24, 0, 48, -10);
      ctx.lineTo(48, 10); ctx.quadraticCurveTo(24, 20, 0, 10); ctx.quadraticCurveTo(-24, 0, -48, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#ffd9cc'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-42, -2); ctx.quadraticCurveTo(-20, -10, 0, -2); ctx.quadraticCurveTo(20, 6, 42, -2); ctx.stroke();
    } else if (kind === 'cheese') {
      ctx.fillStyle = color; ctx.strokeStyle = '#5c3705'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-36, -18); ctx.lineTo(36, -18); ctx.lineTo(42, 14); ctx.lineTo(0, 22); ctx.lineTo(-42, 14); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (kind === 'sauce') {
      drawPapaBottle(ctx, -24, -36, 48, 72, { color, icon: '💧' }, false);
    } else if (kind === 'top_bun') {
      const bg = ctx.createRadialGradient(-12, -16, 6, 0, 0, 48);
      bg.addColorStop(0, '#ffd480'); bg.addColorStop(0.6, '#e69b38'); bg.addColorStop(1, '#bd7219');
      ctx.fillStyle = bg; ctx.strokeStyle = '#331906'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(0, 12, 44, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff5d6';
      [[-18, -8], [0, -16], [18, -8], [-8, -2], [10, -2]].forEach(([sx, sy]) => { ctx.beginPath(); ctx.ellipse(sx, sy, 3.5, 2, 0.2, 0, Math.PI * 2); ctx.fill(); });
    }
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
        ctx.fillStyle = gg;
        ctx.beginPath();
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
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath(); ctx.ellipse(-38, -24, 24, 9, -0.35, 0, Math.PI * 2); ctx.fill();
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

  function getBurgerTools() {
    const sauces = unlockedProvider().burgerSauces;
    const tools = [
      { kind: 'raw', id: 'patty', name: 'Котлета', x: 24, y: 14, w: 92, h: 76, color: '#d46a6a' },
      { kind: 'raw', id: 'bacon', name: 'Бекон', x: 124, y: 14, w: 92, h: 76, color: '#e66c5c' }
    ];
    GAME_DATA.burgerCheeses.forEach((c, i) => tools.push({ kind: 'cheese', id: c.id, name: c.name, color: c.color, x: 234 + i * 86, y: 14, w: 80, h: 76 }));
    sauces.forEach((s, i) => tools.push({ kind: 'sauce', id: s.id, name: s.name, color: s.color, x: 420 + i * 74, y: 14, w: 68, h: 76 }));
    tools.push({ kind: 'top_bun', id: 'top_bun', name: 'Булка', color: '#e6a045', x: 656, y: 14, w: 82, h: 76 });
    return tools;
  }

  function getGlazeBowls() {
    const glazes = unlockedProvider().glazes;
    const startX = W / 2 - ((glazes.length - 1) * 165) / 2;
    return glazes.map((g, i) => ({ glaze: g, cx: startX + i * 165, cy: 300, rx: 68, ry: 44 }));
  }

  // ДВЕ ПОЛКИ КАК В PAPA'S DONUTERIA: верхняя — баночки посыпки, нижняя — бутылочки сиропов
  function getTopShelfItems() {
    const { syrups, sprinkles } = unlockedProvider();
    const items = [];
    const sprStart = W / 2 - (sprinkles.length * 88) / 2;
    sprinkles.forEach((sp, i) => items.push({ type: 'sprinkle', item: sp, x: sprStart + i * 88, y: 18, w: 66, h: 76 }));
    const syrStart = W / 2 - (syrups.length * 84) / 2;
    syrups.forEach((s, i) => items.push({ type: 'syrup', item: s, x: syrStart + i * 84, y: 112, w: 60, h: 86 }));
    return items;
  }

  function getDrinkSlots() {
    const drinks = unlockedProvider().drinks;
    const count = drinks.length + 1;
    const slotW = Math.min(136, (W - 90) / count);
    const startX = (W - slotW * count) / 2;
    const slots = drinks.map((d, i) => ({
      type: 'drink', item: d, x: startX + i * slotW, y: 16, w: slotW - 12,
      cx: startX + i * slotW + (slotW - 12) / 2, btnY: 146, btnR: 18
    }));
    slots.push({
      type: 'ice', item: { name: 'Лёд', icon: '🧊', color: '#7ef2ff' },
      x: startX + drinks.length * slotW, y: 16, w: slotW - 12,
      cx: startX + drinks.length * slotW + (slotW - 12) / 2, btnY: 146, btnR: 18
    });
    return slots;
  }

  // --- СОБЫТИЯ ---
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

  burgerCanvas.addEventListener('pointerdown', e => {
    if (!unlockedProvider().orderTaken) return;
    const pt = getCanvasCoords(burgerCanvas, e);
    for (const t of getBurgerTools()) {
      if (pt.x >= t.x && pt.x <= t.x + t.w && pt.y >= t.y && pt.y <= t.y + t.h) {
        if (t.kind === 'raw' && burger.panItem) return;
        if (t.kind !== 'raw' && burger.closed) return;
        burgerCanvas.setPointerCapture(e.pointerId);
        burger.draggingTool = t; burger.dragStartX = pt.x; burger.dragStartY = pt.y;
        burger.dragX = pt.x; burger.dragY = pt.y; burger.moved = false; AudioFX.click(); return;
      }
    }
    if (burger.panItem && Math.hypot(pt.x - burger.panItem.x, pt.y - burger.panItem.y) <= 75) {
      burgerCanvas.setPointerCapture(e.pointerId);
      burger.draggingPanItem = true; burger.dragStartX = pt.x; burger.dragStartY = pt.y; burger.moved = false;
    }
  });
  burgerCanvas.addEventListener('pointermove', e => {
    const pt = getCanvasCoords(burgerCanvas, e);
    if (burger.draggingTool) {
      if (Math.hypot(pt.x - burger.dragStartX, pt.y - burger.dragStartY) > 10) burger.moved = true;
      burger.dragX = pt.x; burger.dragY = pt.y; return;
    }
    if (!burger.draggingPanItem || !burger.panItem) return;
    if (Math.hypot(pt.x - burger.dragStartX, pt.y - burger.dragStartY) > 12) burger.moved = true;
    if (burger.moved) { burger.panItem.x = pt.x; burger.panItem.y = pt.y; burger.panItem.vy = 0; }
  });
  function endBurgerPointer() {
    if (burger.draggingTool) {
      const t = burger.draggingTool; burger.draggingTool = null;
      if (t.kind === 'raw') {
        if (Math.hypot(burger.dragX - PAN.cx, burger.dragY - PAN.cy) < PAN.r + 30) {
          burger.panItem = { type: t.id, side: 0, cook: [0, 0], alarmRang: [false, false], x: PAN.cx, y: PAN.cy - 25, vy: 120, rot: 0, vrot: 0 };
          AudioFX.sizzle();
        }
      } else if (!burger.closed) {
        if (!burger.moved || Math.hypot(burger.dragX - B_PLATE.cx, burger.dragY - (B_PLATE.cy - 40)) < 145) {
          if (t.kind === 'top_bun') { burger.closed = true; burger.stack.push({ type: 'top_bun', id: 'top_bun', color: t.color }); AudioFX.bell(); }
          else { burger.stack.push({ type: t.kind, id: t.id, color: t.color }); AudioFX.click(); }
        }
      }
      return;
    }
    if (!burger.draggingPanItem || !burger.panItem) return;
    burger.draggingPanItem = false;
    if (!burger.moved) { const p = burger.panItem; p.side = p.side === 0 ? 1 : 0; p.vy = -440; p.vrot = 11; AudioFX.flip(); return; }
    if (!burger.closed && Math.hypot(burger.panItem.x - B_PLATE.cx, burger.panItem.y - (B_PLATE.cy - 40)) < 145) {
      const avg = (burger.panItem.cook[0] + burger.panItem.cook[1]) / 2;
      burger.stack.push({ type: burger.panItem.type, id: burger.panItem.type, cookAvg: avg, color: burger.panItem.type === 'patty' ? lerpHex('#d46a6a', '#6b361a', Math.min(1, avg / 0.72)) : lerpHex('#e66c5c', '#9c2d19', Math.min(1, avg / 0.72)) });
      burger.panItem = null; AudioFX.click();
    } else { burger.panItem.x = PAN.cx; burger.panItem.y = PAN.cy - 20; burger.panItem.vy = 90; }
  }
  burgerCanvas.addEventListener('pointerup', endBurgerPointer);
  burgerCanvas.addEventListener('pointercancel', endBurgerPointer);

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

  drinkCanvas.addEventListener('pointerdown', e => {
    const pt = getCanvasCoords(drinkCanvas, e);
    if (!unlockedProvider().orderTaken) return;
    const slots = getDrinkSlots();
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (Math.hypot(pt.x - s.cx, pt.y - s.btnY) <= s.btnR + 8) {
        drinkCanvas.setPointerCapture(e.pointerId);
        if (s.type === 'ice') dropIceFromChute(s.cx); else drink.activeNozzleIdx = i;
        return;
      }
    }
    if (pt.x >= drink.cupX - 10 && pt.x <= drink.cupX + drink.cupW + 10 && pt.y >= drink.cupY - 10 && pt.y <= drink.cupY + drink.cupH + 15) {
      drinkCanvas.setPointerCapture(e.pointerId); drink.draggingCup = true; drink.dragOffsetX = pt.x - drink.cupX;
    }
  });
  drinkCanvas.addEventListener('pointermove', e => { if (!drink.draggingCup) return; drink.cupX = Math.max(30, Math.min(W - drink.cupW - 30, getCanvasCoords(drinkCanvas, e).x - drink.dragOffsetX)); });
  drinkCanvas.addEventListener('pointerup', () => { drink.draggingCup = false; drink.activeNozzleIdx = -1; });
  drinkCanvas.addEventListener('pointercancel', () => { drink.draggingCup = false; drink.activeNozzleIdx = -1; });

  function dropIceFromChute(chuteX) {
    AudioFX.iceDrop();
    if (Math.abs(chuteX - (drink.cupX + drink.cupW / 2)) < drink.cupW * 0.45 && drink.iceCubes.length < 10) {
      drink.iceCubes.push({ relX: (chuteX - drink.cupX) + (Math.random() - 0.5) * 14, y: 185, vx: (Math.random() - 0.5) * 55, vy: 50, size: 23, rot: Math.random() * Math.PI, vrot: (Math.random() - 0.5) * 4, splashed: false });
    } else drink.looseIce.push({ x: chuteX, y: 185, vx: (Math.random() - 0.5) * 90, vy: 60, life: 0.85 });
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
    burger.panItem = null; burger.draggingTool = null; burger.draggingPanItem = false; burger.stack = []; burger.closed = false; burger.particles = [];
    dip.dragging = false; dip.x = W / 2; dip.y = 118; dip.scale = 0.95; dip.ripples = []; dip.drips = [];
    drink.item = null; drink.level = 0; drink.iceCubes = []; drink.looseIce = []; drink.splashes = []; drink.activeNozzleIdx = -1;
    top.toolType = null; top.toolItem = null; top.falling = []; top.stuckSyrup = []; top.stuckSprinkles = []; top.actionOrder = []; top.pointerDown = false;
  }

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

    if (burger.panItem && !burger.draggingPanItem) {
      const p = burger.panItem;
      p.vy += 1500 * dt; p.y += p.vy * dt; p.rot += p.vrot * dt;
      if (p.y >= PAN.cy) {
        p.y = PAN.cy; p.vy = 0; p.rot = 0; p.vrot = 0;
        p.cook[p.side] = Math.min(1, p.cook[p.side] + dt * 0.16);
        if (hasUpgrade('grill_alarm') && p.cook[p.side] >= 0.65 && !p.alarmRang[p.side]) { p.alarmRang[p.side] = true; AudioFX.bell(); }
        if (hasUpgrade('auto_flip') && p.side === 0 && p.cook[0] >= 0.70) { p.side = 1; p.vy = -420; p.vrot = 11; AudioFX.flip(); }
        burger.sizzleTick += dt;
        if (burger.sizzleTick > 0.1) {
          burger.sizzleTick = 0; if (Math.random() < 0.3) AudioFX.sizzle();
          burger.particles.push({ x: PAN.cx + (Math.random() - 0.5) * 110, y: PAN.cy, vx: (Math.random() - 0.5) * 25, vy: -45 - Math.random() * 45, r: 5 + Math.random() * 5, life: 0.7 });
        }
      }
    }
    for (let i = burger.particles.length - 1; i >= 0; i--) { const p = burger.particles[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; if (p.life <= 0) burger.particles.splice(i, 1); }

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

    drink.wavePhase += dt * 5.2; drink.waveAmp = Math.max(0, drink.waveAmp - dt * 12);
    if (drink.activeNozzleIdx >= 0) {
      const s = getDrinkSlots()[drink.activeNozzleIdx];
      if (s && s.type === 'drink' && Math.abs(s.cx - (drink.cupX + drink.cupW / 2)) < drink.cupW * 0.44 && drink.level < 1) {
        drink.item = s.item;
        drink.level = Math.min(1, drink.level + dt * (hasUpgrade('fast_pour') ? 0.42 : 0.27));
        drink.waveAmp = Math.min(8, drink.waveAmp + dt * 26);
        drink.pourTick += dt;
        if (drink.pourTick > 0.08) {
          drink.pourTick = 0; AudioFX.pour();
          const surfY = drink.cupY + drink.cupH - drink.level * (drink.cupH - 12);
          drink.splashes.push({ x: s.cx + (Math.random() - 0.5) * 10, y: surfY, vx: (Math.random() - 0.5) * 90, vy: -45 - Math.random() * 65, r: 3.5 + Math.random() * 3, color: s.item.lightColor, life: 0.4 });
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
    for (let i = drink.looseIce.length - 1; i >= 0; i--) { const l = drink.looseIce[i]; l.vy += 900 * dt; l.x += l.vx * dt; l.y += l.vy * dt; l.life -= dt; if (l.y > 382) { l.y = 382; l.vy = -Math.abs(l.vy) * 0.4; } if (l.life <= 0) drink.looseIce.splice(i, 1); }
    for (let i = drink.splashes.length - 1; i >= 0; i--) { const s = drink.splashes[i]; s.vy += 580 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; if (s.life <= 0) drink.splashes.splice(i, 1); }
  }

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

    if (fry.pastry && fry.finished) {
      drawPastryShape(ctx, fry.pastry, (fry.cook[0] + fry.cook[1]) / 2, PLATE.cx, PLATE.cy - 4, 0.78, 0.78, 0);
    }
    for (const p of fry.particles) { ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); }

    if (fry.pastry && fry.onGrill) {
      drawPastryShape(ctx, fry.pastry, fry.cook[fry.side], fry.x, fry.y, fry.scaleX, fry.scaleY, fry.rot);
    }
    if (fry.draggingFromBin) drawPastryShape(ctx, fry.draggingFromBin, 0, fry.x, fry.y, 0.85, 0.85, 0);

    // ОБУЧЕНИЕ НА ФРИТЮРЕ (ТОЧНО ПО ЗАКАЗУ!)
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

  function renderBurger() {
    const ctx = burgerCtx; ctx.clearRect(0, 0, W, H); drawKitchenBackdrop(ctx, 162);
    for (const t of getBurgerTools()) {
      const bg = ctx.createLinearGradient(t.x, t.y, t.x, t.y + t.h);
      bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, '#d9f2fc');
      ctx.fillStyle = bg; ctx.strokeStyle = '#1e2d3b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(t.x, t.y, t.w, t.h, 12); ctx.fill(); ctx.stroke();
      drawBurgerIngredient(ctx, t.kind, t.id, t.color, t.x + t.w / 2, t.y + 32, 0.52, 0);
      ctx.fillStyle = '#0d5687'; ctx.beginPath(); ctx.roundRect(t.x + 6, t.y + t.h - 20, t.w - 12, 16, 8); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.font = '900 10px Nunito, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(t.name, t.x + t.w / 2, t.y + t.h - 8);
    }

    const p = burger.panItem;
    drawCookMeter(ctx, 32, 118, 'Сковорода 1', p ? p.cook[0] : 0, p && p.side === 0);
    drawCookMeter(ctx, 250, 118, 'Сковорода 2', p ? p.cook[1] : 0, p && p.side === 1);

    ctx.fillStyle = '#476578'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(45, 186, 340, 226, 20); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#ff5722'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(PAN.cx, PAN.cy, PAN.r + 12, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#263238'; ctx.beginPath(); ctx.roundRect(PAN.cx + 80, PAN.cy - 12, 95, 24, 10); ctx.fill();
    ctx.fillStyle = '#2e3b42'; ctx.strokeStyle = '#90a4ae'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(PAN.cx, PAN.cy, PAN.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#70c8eb'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(B_PLATE.cx, B_PLATE.cy + 14, 122, 54, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e6a045'; ctx.strokeStyle = '#331906'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(B_PLATE.cx - 72, B_PLATE.cy - 8, 144, 28, 12); ctx.fill(); ctx.stroke();

    let curY = B_PLATE.cy - 12;
    for (const layer of burger.stack) {
      ctx.strokeStyle = '#381a08'; ctx.lineWidth = 3.5;
      if (layer.type === 'patty') { ctx.fillStyle = layer.color; ctx.beginPath(); ctx.roundRect(B_PLATE.cx - 70, curY - 22, 140, 24, 11); ctx.fill(); ctx.stroke(); curY -= 22; }
      else if (layer.type === 'bacon') { ctx.fillStyle = layer.color; ctx.beginPath(); ctx.roundRect(B_PLATE.cx - 68, curY - 12, 136, 14, 6); ctx.fill(); ctx.stroke(); curY -= 12; }
      else if (layer.type === 'cheese') { ctx.fillStyle = layer.color; ctx.beginPath(); ctx.moveTo(B_PLATE.cx - 74, curY - 10); ctx.lineTo(B_PLATE.cx + 74, curY - 10); ctx.lineTo(B_PLATE.cx + 62, curY + 4); ctx.lineTo(B_PLATE.cx - 62, curY + 4); ctx.closePath(); ctx.fill(); ctx.stroke(); curY -= 10; }
      else if (layer.type === 'sauce') { ctx.fillStyle = layer.color; ctx.beginPath(); ctx.roundRect(B_PLATE.cx - 62, curY - 9, 124, 10, 5); ctx.fill(); curY -= 9; }
      else if (layer.type === 'top_bun') { drawBurgerIngredient(ctx, 'top_bun', 'top_bun', layer.color, B_PLATE.cx, curY - 14, 1.64, 0); curY -= 40; }
    }
    for (const pt of burger.particles) { ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill(); }
    if (p) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); drawBurgerIngredient(ctx, 'raw', p.type, '', 0, 0, 1.1, p.cook[p.side]); ctx.restore(); }
    if (burger.draggingTool) drawBurgerIngredient(ctx, burger.draggingTool.kind, burger.draggingTool.id, burger.draggingTool.color, burger.dragX, burger.dragY, 1.0, 0);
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
      if (tb) {
        drawHighlightRing(ctx, tb.cx, tb.cy, 62);
        drawGuideArrow(ctx, W / 2, 165, tb.cx, tb.cy - 45);
      }
    }

    drawPastryShape(ctx, fry.pastry, (fry.cook[0] + fry.cook[1]) / 2, dip.x, dip.y, dip.scale, dip.scale, 0, fry.glaze);
    for (const d of dip.drips) { ctx.fillStyle = d.color; ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill(); }
  }

  // --- СТАНЦИЯ ПОСЫПКИ (КОПИЯ ПО СТИЛИЗАЦИИ PAPA'S DONUTERIA) ---
  function renderTop() {
    const ctx = topCtx; ctx.clearRect(0, 0, W, H);

    // Глубокий синий глянцевый фон как на скриншоте
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0055cc'); bg.addColorStop(0.55, '#0b78e3'); bg.addColorStop(1, '#0042a6');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    // Две объёмные голубые полки с тенью
    [94, 198].forEach(sy => {
      ctx.fillStyle = 'rgba(0, 20, 60, 0.35)';
      ctx.beginPath(); ctx.roundRect(64, sy + 8, W - 128, 18, 9); ctx.fill();
      const sg = ctx.createLinearGradient(0, sy, 0, sy + 18);
      sg.addColorStop(0, '#85e3ff'); sg.addColorStop(0.5, '#24a8f0'); sg.addColorStop(1, '#0e6ebd');
      ctx.fillStyle = sg; ctx.strokeStyle = '#0c2d59'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect(58, sy, W - 116, 18, 9); ctx.fill(); ctx.stroke();
    });

    const shelfItems = getTopShelfItems();
    for (const si of shelfItems) {
      const selected = top.toolItem && top.toolItem.id === si.item.id;
      ctx.save();
      if (selected) ctx.globalAlpha = 0.25;
      if (si.type === 'syrup') drawPapaBottle(ctx, si.x, si.y, si.w, si.h, si.item, false);
      else drawPapaShaker(ctx, si.x, si.y, si.w, si.h, si.item, false);
      ctx.restore();
    }

    // Металлическая решётка + белый пергамент внизу (как на скриншоте!)
    ctx.fillStyle = '#b9d4e8'; ctx.strokeStyle = '#1b2b3a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(52, 240, W - 104, 184, 14); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#6f8ea6'; ctx.lineWidth = 3;
    for (let x = 70; x < W - 65; x += 26) { ctx.beginPath(); ctx.moveTo(x, 242); ctx.lineTo(x - 14, 422); ctx.stroke(); }

    // Белый пергамент поверх решётки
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

    // ОБУЧЕНИЕ НА ПОСЫПКЕ (ПОКАЗЫВАЕМ КОНКРЕТНУЮ БУТЫЛОЧКУ ИЗ ЧЕКА!)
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

    // Перевёрнутая бутылочка или шейкер в руках
    if (top.toolItem) {
      const bx = top.pointerX - 30, by = Math.min(200, Math.max(85, top.pointerY)) - 42;
      if (top.toolType === 'syrup') drawPapaBottle(ctx, bx, by, 60, 86, top.toolItem, true);
      else drawPapaShaker(ctx, bx, by, 66, 76, top.toolItem, true);
    }
  }

  function renderDrink() {
    const ctx = drinkCtx; ctx.clearRect(0, 0, W, H); drawKitchenBackdrop(ctx, 215);
    const bodyG = ctx.createLinearGradient(0, 10, 0, 175);
    bodyG.addColorStop(0, '#ffffff'); bodyG.addColorStop(0.6, '#d9f2fc'); bodyG.addColorStop(1, '#a9d4e8');
    ctx.fillStyle = bodyG; ctx.strokeStyle = '#1e2d3b'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.roundRect(26, 10, W - 52, 168, 18); ctx.fill(); ctx.stroke();

    const slots = getDrinkSlots();
    slots.forEach((s, i) => {
      ctx.fillStyle = s.item.color; ctx.beginPath(); ctx.roundRect(s.x + 12, s.y + 8, s.w - 24, 72, 12); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#0d5687'; ctx.beginPath(); ctx.roundRect(s.x + 10, s.y + 88, s.w - 20, 22, 11); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.font = '900 12px Nunito, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`${s.item.icon} ${s.item.name}`, s.cx, s.y + 103);
      ctx.fillStyle = '#6c99b3'; ctx.fillRect(s.cx - 9, 176, 18, 16);

      const pressed = drink.activeNozzleIdx === i;
      ctx.fillStyle = pressed ? '#35d124' : (s.type === 'ice' ? '#1dc0eb' : '#ff951c');
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(s.cx, s.btnY, s.btnR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '900 10px Nunito, sans-serif'; ctx.fillText(s.type === 'ice' ? 'ЛЁД' : 'ЛИТЬ', s.cx, s.btnY + 3.5);
      if (pressed && s.type === 'drink') {
        const hits = Math.abs(s.cx - (drink.cupX + drink.cupW / 2)) < drink.cupW * 0.44;
        const endY = hits ? (drink.cupY + drink.cupH - drink.level * (drink.cupH - 12)) : 382;
        ctx.fillStyle = s.item.color; ctx.fillRect(s.cx - 6, 192, 12, Math.max(0, endY - 192));
      }
    });

    ctx.fillStyle = '#5c8299'; ctx.beginPath(); ctx.roundRect(30, 380, W - 60, 24, 8); ctx.fill();
    const cx = drink.cupX, cy = drink.cupY, cw = drink.cupW, ch = drink.cupH;
    ctx.save(); ctx.beginPath();
    ctx.moveTo(cx, cy); ctx.lineTo(cx + cw, cy); ctx.lineTo(cx + cw - 12, cy + ch); ctx.lineTo(cx + 12, cy + ch);
    ctx.closePath(); ctx.clip();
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

    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + cw, cy); ctx.lineTo(cx + cw - 12, cy + ch); ctx.lineTo(cx + 12, cy + ch); ctx.closePath(); ctx.stroke();
    const targetY = cy + ch - 0.78 * (ch - 12);
    ctx.strokeStyle = '#25c91e'; ctx.lineWidth = 3; ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.moveTo(cx - 8, targetY); ctx.lineTo(cx + cw + 8, targetY); ctx.stroke(); ctx.setLineDash([]);
    for (const l of drink.looseIce) { ctx.fillStyle = 'rgba(225,252,255,0.85)'; ctx.fillRect(l.x - 10, l.y - 10, 20, 20); }
    for (const s of drink.splashes) { ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill(); }

    // ОБУЧЕНИЕ В БАРЕ
    const { showHints, currentOrder } = unlockedProvider();
    if (showHints && currentOrder && currentOrder.drinkId) {
      const targetSlot = slots.find(s => s.type === 'drink' && s.item.id === currentOrder.drinkId);
      const iceSlot = slots.find(s => s.type === 'ice');
      if (targetSlot && drink.level < 0.70) {
        if (Math.abs(targetSlot.cx - (cx + cw / 2)) > 26) drawGuideArrow(ctx, cx + cw / 2, cy + 70, targetSlot.cx, cy + 70);
        else drawHighlightRing(ctx, targetSlot.cx, targetSlot.btnY, 26);
      } else if (iceSlot && drink.iceCubes.length < currentOrder.iceCount) {
        if (Math.abs(iceSlot.cx - (cx + cw / 2)) > 26) drawGuideArrow(ctx, cx + cw / 2, cy + 70, iceSlot.cx, cy + 70);
        else drawHighlightRing(ctx, iceSlot.cx, iceSlot.btnY, 26);
      }
    }

    ctx.fillStyle = '#085080'; ctx.font = '900 14px Nunito, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`Наполнено: ${Math.round(drink.level * 100)}% (цель ~78%) • Льда: ${drink.iceCubes.length}`, 30, 428);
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

  // Возвращаем подсказку для верхнего баннера обучения
  function getTutorialText(station, order) {
    if (!order) return '';
    if (station === 'order') return '🎓 Обучение: Нажми «Принять заказ» на стойке!';
    if (order.pastryId && !fry.finished) {
      if (station !== 'fry') return '🎓 Перейди во вкладку «🔥 ФРИТЮР»';
      if (!fry.onGrill) return '🎓 Перетащи Пончик из верхнего ящика во фритюр!';
      if (fry.side === 0 && fry.cook[0] < 0.58) return '🎓 Жди, пока Сторона 1 дойдёт до зелёной зоны...';
      if (fry.side === 0) return '🎓 Кликни по пончику, чтобы перевернуть его!';
      if (fry.cook[1] < 0.58) return '🎓 Жди, пока Сторона 2 дойдёт до зелёной зоны...';
      return '🎓 Отлично! Перетащи пончик из фритюра на тарелку справа!';
    }
    if (order.glazeId && (!fry.glaze || fry.glaze.id !== order.glazeId)) {
      if (station !== 'glaze') return '🎓 Перейди во вкладку «🥣 ГЛАЗУРЬ»';
      return '🎓 Схвати пончик и окуни его в подсвеченную миску с глазурью!';
    }
    const needSyr = order.syrupId && top.stuckSyrup.filter(s => s.id === order.syrupId).length < 10;
    const needSpr = order.sprinkleId && top.stuckSprinkles.filter(s => s.id === order.sprinkleId).length < 12;
    if (needSyr || needSpr) {
      if (station !== 'top') return '🎓 Перейди во вкладку «✨ ПОСЫПКА»';
      if (needSyr) return '🎓 Кликни по подсвеченной бутылочке сиропа на полке и полей пончик!';
      return '🎓 Теперь выбери подсвеченную баночку посыпки и посыпь пончик!';
    }
    if (order.drinkId && (drink.level < 0.70 || drink.iceCubes.length < order.iceCount)) {
      if (station !== 'drink') return '🎓 Перейди во вкладку «🧊 БАР»';
      if (drink.level < 0.70) return '🎓 Перетащи стакан под подсвеченный краник и зажми кнопку ЛИТЬ до зелёной линии!';
      return `🎓 Перетащи стакан под краник ЛЁД и нажми ЛЁД ${order.iceCount} раза!`;
    }
    return '🎓 Всё готово! Вернись во вкладку «🛎 ЗАЛ» и нажми «Отдать заказ»!';
  }

  return {
    resetAll,
    trashFry() { fry.pastry = null; fry.glaze = null; fry.onGrill = false; fry.finished = false; fry.cook = [0, 0]; top.stuckSyrup = []; top.stuckSprinkles = []; top.actionOrder = []; },
    trashBurger() { burger.panItem = null; burger.draggingTool = null; burger.stack = []; burger.closed = false; },
    trashDrink() { drink.item = null; drink.level = 0; drink.iceCubes = []; drink.splashes = []; },
    setUnlockedProvider(fn) { unlockedProvider = fn; },
    setOnFryFinished(cb) { onFryFinishedCb = cb; },
    getTutorialText,
    evaluateOrder,
    update,
    renderAll() { renderFry(); renderBurger(); renderGlaze(); renderTop(); renderDrink(); }
  };
})();
