const GAME_DATA = {
  // Расцветки глянцевых человечков (первая — оранжевая, как на картинке)
  buddyPalettes: [
    { name: 'Апельсин', border: '#e63300', top: '#ff5200', mid: '#ff9019', glow: '#fff699' },
    { name: 'Аква', border: '#0077cc', top: '#0099ff', mid: '#38d3ff', glow: '#d4fcff' },
    { name: 'Лайм', border: '#279e00', top: '#43cc14', mid: '#8cf03c', glow: '#e8ffad' },
    { name: 'Ягода', border: '#cc1466', top: '#ff2e88', mid: '#ff7db8', glow: '#ffd9ec' },
    { name: 'Виноград', border: '#6622cc', top: '#8c47ff', mid: '#bd8cff', glow: '#efe0ff' },
    { name: 'Бирюза', border: '#009988', top: '#00ccb8', mid: '#59f2df', glow: '#d6fff9' },
    { name: 'Лимон', border: '#d98a00', top: '#ffb700', mid: '#ffe047', glow: '#fffbc2' }
  ],

  // Позиции меню (часть открыта сразу, часть покупается в магазине)
  menuItems: [
    // Напитки
    { id: 'aqua_soda', category: 'drink', name: 'Аква-сода', icon: '🫧', price: 45, prepMs: 1800, unlockedByDefault: true, unlockCost: 0 },
    { id: 'berry_smoothie', category: 'drink', name: 'Ягодный смузи', icon: '🍓', price: 60, prepMs: 2100, unlockedByDefault: true, unlockCost: 0 },
    { id: 'matcha_cloud', category: 'drink', name: 'Матча-облако', icon: '🍵', price: 90, prepMs: 2200, unlockedByDefault: false, unlockCost: 220 },
    { id: 'citrus_fresh', category: 'drink', name: 'Цитрус-фреш', icon: '🍊', price: 110, prepMs: 2300, unlockedByDefault: false, unlockCost: 340 },

    // Еда
    { id: 'jelly_cake', category: 'food', name: 'Желе-пирожное', icon: '🍮', price: 55, prepMs: 2000, unlockedByDefault: true, unlockCost: 0 },
    { id: 'aero_toast', category: 'food', name: 'Аэро-тост', icon: '🥪', price: 70, prepMs: 2300, unlockedByDefault: true, unlockCost: 0 },
    { id: 'fruit_mochi', category: 'food', name: 'Фруктовый моти', icon: '🍡', price: 105, prepMs: 2400, unlockedByDefault: false, unlockCost: 260 },
    { id: 'glass_croissant', category: 'food', name: 'Глазурь-круассан', icon: '🥐', price: 130, prepMs: 2500, unlockedByDefault: false, unlockCost: 400 }
  ],

  // Топпинги для напитков и еды
  toppings: {
    drink: [
      { id: 'ice', name: 'Лёд', icon: '🧊', bonus: 15 },
      { id: 'boba', name: 'Желе', icon: '🟣', bonus: 20 },
      { id: 'cream', name: 'Сливки', icon: '🍦', bonus: 20 }
    ],
    food: [
      { id: 'strawberry', name: 'Клубника', icon: '🍓', bonus: 15 },
      { id: 'honey', name: 'Сироп', icon: '🍯', bonus: 20 },
      { id: 'mint', name: 'Мята', icon: '🌿', bonus: 15 }
    ]
  },

  // Улучшения и автоматизация
  upgrades: [
    {
      id: 'fast_bar',
      name: 'Турбо-диспенсер',
      icon: '⚡',
      cost: 180,
      desc: 'Напитки наливаются в 2 раза быстрее.'
    },
    {
      id: 'fast_oven',
      name: 'Аэро-печь',
      icon: '🔥',
      cost: 200,
      desc: 'Еда и десерты готовятся в 2 раза быстрее.'
    },
    {
      id: 'auto_bar',
      name: 'Авто-бармен',
      icon: '🤖',
      cost: 420,
      desc: 'Напитки готовы мгновенно в один клик.'
    },
    {
      id: 'auto_chef',
      name: 'Авто-повар',
      icon: '✨',
      cost: 460,
      desc: 'Любое блюдо готовится мгновенно без ожидания.'
    },
    {
      id: 'aroma_chill',
      name: 'Арома-диффузор',
      icon: '🌊',
      cost: 300,
      desc: 'Терпение клиентов падает на 30% медленнее.'
    }
  ],

  // Декор зала (отображается в кафе и даёт бонусы)
  decor: [
    {
      id: 'aquarium',
      name: 'Аквариум с рыбками',
      icon: '🐠',
      cost: 240,
      tipBonus: 0.2,
      patienceBonus: 0,
      desc: 'Украшает стену кафе и увеличивает чаевые на +20%.'
    },
    {
      id: 'plants',
      name: 'Тропический уголок',
      icon: '🪴',
      cost: 190,
      tipBonus: 0.15,
      patienceBonus: 0,
      desc: 'Свежая зелень у стойки. Чаевые +15%.'
    },
    {
      id: 'orbs',
      name: 'Плавающие сферы',
      icon: '🫧',
      cost: 280,
      tipBonus: 0,
      patienceBonus: 0.2,
      desc: 'Левитирующие пузыри успокаивают гостей: терпение +20%.'
    },
    {
      id: 'chandelier',
      name: 'Стеклянная люстра',
      icon: '💎',
      cost: 380,
      tipBonus: 0.3,
      patienceBonus: 0,
      desc: 'Сияющий глянцевый свет сверху. Чаевые +30%.'
    }
  ]
};
