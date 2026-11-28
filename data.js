const GAME_DATA = {
  // Глянцевые человечки в разных расцветках (как на картинке)
  buddyPalettes: [
    { name: 'Апельсин', border: '#e63300', top: '#ff5200', mid: '#ff9019', glow: '#fff699' },
    { name: 'Аква', border: '#0077cc', top: '#0099ff', mid: '#38d3ff', glow: '#d4fcff' },
    { name: 'Лайм', border: '#279e00', top: '#43cc14', mid: '#8cf03c', glow: '#e8ffad' },
    { name: 'Ягода', border: '#cc1466', top: '#ff2e88', mid: '#ff7db8', glow: '#ffd9ec' },
    { name: 'Виноград', border: '#6622cc', top: '#8c47ff', mid: '#bd8cff', glow: '#efe0ff' },
    { name: 'Бирюза', border: '#009988', top: '#00ccb8', mid: '#59f2df', glow: '#d6fff9' },
    { name: 'Лимон', border: '#d98a00', top: '#ffb700', mid: '#ffe047', glow: '#fffbc2' }
  ],

  // Выпечка для станции жарки
  pastries: [
    { id: 'donut', name: 'Аэро-пончик', icon: '🍩', shape: 'donut', rawColor: '#f7e1b5', cookedColor: '#e59a3c', burntColor: '#5c3317', price: 65, unlockedByDefault: true, unlockCost: 0 },
    { id: 'waffle', name: 'Бельг. вафля', icon: '🧇', shape: 'waffle', rawColor: '#f5e6bd', cookedColor: '#de9435', burntColor: '#572f14', price: 75, unlockedByDefault: true, unlockCost: 0 },
    { id: 'pancake', name: 'Пышный панкейк', icon: '🥞', shape: 'round', rawColor: '#faecc8', cookedColor: '#d9892e', burntColor: '#4f2a12', price: 95, unlockedByDefault: false, unlockCost: 220 },
    { id: 'eclair', name: 'Стекл. эклер', icon: '🥖', shape: 'eclair', rawColor: '#f5dfad', cookedColor: '#d68a2c', burntColor: '#522c14', price: 115, unlockedByDefault: false, unlockCost: 340 }
  ],

  // Напитки для станции бара и льда
  drinks: [
    { id: 'aqua_soda', name: 'Аква-сода', icon: '🫧', color: '#29c7ff', lightColor: '#9bf0ff', price: 50, unlockedByDefault: true, unlockCost: 0 },
    { id: 'berry_mix', name: 'Ягодный морс', icon: '🍓', color: '#ff4287', lightColor: '#ff9ec2', price: 60, unlockedByDefault: true, unlockCost: 0 },
    { id: 'lime_fizz', name: 'Лайм-фреш', icon: '🍋', color: '#6ee026', lightColor: '#c3ff8c', price: 85, unlockedByDefault: false, unlockCost: 200 },
    { id: 'sunset_tea', name: 'Персик-айс', icon: '🍑', color: '#ff9633', lightColor: '#ffd28c', price: 100, unlockedByDefault: false, unlockCost: 310 }
  ],

  // Сиропы для станции посыпки
  syrups: [
    { id: 'choco', name: 'Шоколад', icon: '🍫', color: '#6b3618', unlockedByDefault: true, unlockCost: 0 },
    { id: 'strawberry', name: 'Клубника', icon: '🍓', color: '#ff3b82', unlockedByDefault: true, unlockCost: 0 },
    { id: 'sky_glaze', name: 'Аква-глазурь', icon: '🩵', color: '#24c8ff', unlockedByDefault: false, unlockCost: 190 }
  ],

  // Посыпки (сыплются физическими частицами)
  sprinkles: [
    { id: 'rainbow', name: 'Радуга', icon: '🌈', colors: ['#ff4d6d', '#ffd166', '#06d6a0', '#118ab2', '#c77dff'], unlockedByDefault: true, unlockCost: 0 },
    { id: 'choco_bits', name: 'Крошка', icon: '🍪', colors: ['#4a2511', '#784421', '#a3673b'], unlockedByDefault: true, unlockCost: 0 },
    { id: 'aero_pearls', name: 'Аква-жемчуг', icon: '🫧', colors: ['#ffffff', '#90f1ff', '#38d3ff', '#b8ffb0'], unlockedByDefault: false, unlockCost: 230 }
  ],

  // Улучшения и автоматизация
  upgrades: [
    { id: 'grill_alarm', name: 'Звонок-таймер печи', icon: '🔔', cost: 160, desc: 'Звенит, когда сторона выпечки дошла до идеальной прожарки.' },
    { id: 'auto_flip', name: 'Авто-переворот', icon: '🤖', cost: 340, desc: 'Сам переворачивает выпечку ровно в центре зелёной зоны!' },
    { id: 'fast_pour', name: 'Турбо-кран бара', icon: '⚡', cost: 190, desc: 'Напитки наливаются на 60% быстрее и ровнее.' },
    { id: 'auto_ice', name: 'Лёд-дозатор', icon: '❄️', cost: 310, desc: 'Кнопка льда сразу кидает ровно столько кубиков, сколько в чеке.' },
    { id: 'aroma_chill', name: 'Арома-диффузор', icon: '🌊', cost: 270, desc: 'Терпение клиентов падает на 35% медленнее.' }
  ],

  // Декор в зале
  decor: [
    { id: 'aquarium', name: 'Аквариум с рыбками', icon: '🐠', cost: 220, tipBonus: 0.2, patienceBonus: 0, desc: 'Появляется в зале. Чаевые +20%.' },
    { id: 'plants', name: 'Тропический уголок', icon: '🪴', cost: 180, tipBonus: 0.15, patienceBonus: 0, desc: 'Живая зелень у стойки. Чаевые +15%.' },
    { id: 'orbs', name: 'Плавающие сферы', icon: '🫧', cost: 260, tipBonus: 0, patienceBonus: 0.2, desc: 'Успокаивают гостей: терпение +20%.' },
    { id: 'chandelier', name: 'Стеклянная люстра', icon: '💎', cost: 350, tipBonus: 0.3, patienceBonus: 0, desc: 'Глянцевый свет в зале. Чаевые +30%.' }
  ]
};
