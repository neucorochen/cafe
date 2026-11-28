const GAME_DATA = {
  buddyPalettes: [
    { name: 'Апельсин', border: '#e63300', top: '#ff5200', mid: '#ff9019', glow: '#fff699' },
    { name: 'Аква', border: '#0077cc', top: '#0099ff', mid: '#38d3ff', glow: '#d4fcff' },
    { name: 'Лайм', border: '#279e00', top: '#43cc14', mid: '#8cf03c', glow: '#e8ffad' },
    { name: 'Ягода', border: '#cc1466', top: '#ff2e88', mid: '#ff7db8', glow: '#ffd9ec' },
    { name: 'Виноград', border: '#6622cc', top: '#8c47ff', mid: '#bd8cff', glow: '#efe0ff' },
    { name: 'Бирюза', border: '#009988', top: '#00ccb8', mid: '#59f2df', glow: '#d6fff9' },
    { name: 'Лимон', border: '#d98a00', top: '#ffb700', mid: '#ffe047', glow: '#fffbc2' }
  ],

  pastries: [
    { id: 'donut', name: 'Пончик', icon: '🍩', shape: 'donut', rawColor: '#f7e1b5', cookedColor: '#e59a3c', burntColor: '#5c3317', price: 65, unlockedByDefault: true, unlockCost: 0 },
    { id: 'waffle', name: 'Вафля', icon: '🧇', shape: 'waffle', rawColor: '#f5e6bd', cookedColor: '#de9435', burntColor: '#572f14', price: 75, unlockedByDefault: true, unlockCost: 0 },
    { id: 'pancake', name: 'Панкейк', icon: '🥞', shape: 'round', rawColor: '#faecc8', cookedColor: '#d9892e', burntColor: '#4f2a12', price: 95, unlockedByDefault: false, unlockCost: 220 },
    { id: 'eclair', name: 'Эклер', icon: '🥖', shape: 'eclair', rawColor: '#f5dfad', cookedColor: '#d68a2c', burntColor: '#522c14', price: 115, unlockedByDefault: false, unlockCost: 340 }
  ],

  drinks: [
    { id: 'aqua_soda', name: 'Аква', icon: '🫧', color: '#1cc2ff', lightColor: '#9bf0ff', price: 50, unlockedByDefault: true, unlockCost: 0 },
    { id: 'berry_mix', name: 'Ягода', icon: '🍓', color: '#ff3880', lightColor: '#ff9ec2', price: 60, unlockedByDefault: true, unlockCost: 0 },
    { id: 'lime_fizz', name: 'Лайм', icon: '🍋', color: '#64d91e', lightColor: '#c3ff8c', price: 85, unlockedByDefault: false, unlockCost: 200 },
    { id: 'sunset_tea', name: 'Персик', icon: '🍑', color: '#ff8c24', lightColor: '#ffd28c', price: 100, unlockedByDefault: false, unlockCost: 310 }
  ],

  glazes: [
    { id: 'strawberry_glaze', name: 'Клубника', icon: '🍓', color: '#e62246', lightColor: '#ff7590', unlockedByDefault: true, unlockCost: 0 },
    { id: 'choco_glaze', name: 'Шоколад', icon: '🍫', color: '#5c2c12', lightColor: '#9c5a33', unlockedByDefault: true, unlockCost: 0 },
    { id: 'aqua_glaze', name: 'Аква', icon: '🩵', color: '#18b8f0', lightColor: '#8ae8ff', unlockedByDefault: false, unlockCost: 180 },
    { id: 'lime_glaze', name: 'Лайм', icon: '🍏', color: '#52c91e', lightColor: '#a8f774', unlockedByDefault: false, unlockCost: 240 }
  ],

  syrups: [
    { id: 'vanilla', name: 'Ваниль', icon: '🍦', color: '#fff4d6', unlockedByDefault: true, unlockCost: 0 },
    { id: 'choco', name: 'Шоколад', icon: '🍫', color: '#6b3618', unlockedByDefault: true, unlockCost: 0 },
    { id: 'berry', name: 'Ягода', icon: '🍓', color: '#ff3b82', unlockedByDefault: false, unlockCost: 190 }
  ],

  sprinkles: [
    { id: 'rainbow', name: 'Радуга', icon: '🌈', colors: ['#ff4d6d', '#ffd166', '#06d6a0', '#118ab2', '#c77dff'], unlockedByDefault: true, unlockCost: 0 },
    { id: 'choco_bits', name: 'Крошка', icon: '🍪', colors: ['#4a2511', '#784421', '#a3673b'], unlockedByDefault: true, unlockCost: 0 },
    { id: 'aero_pearls', name: 'Жемчуг', icon: '🫧', colors: ['#ffffff', '#90f1ff', '#38d3ff', '#b8ffb0'], unlockedByDefault: false, unlockCost: 230 }
  ],

  upgrades: [
    { id: 'grill_alarm', name: 'Звонок-таймер фритюра', icon: '🔔', cost: 160, desc: 'Звенит, когда сторона выпечки дошла до идеальной прожарки.' },
    { id: 'auto_flip', name: 'Авто-переворот', icon: '🤖', cost: 340, desc: 'Сам переворачивает выпечку ровно в центре зелёной зоны!' },
    { id: 'fast_pour', name: 'Турбо-диспенсер', icon: '⚡', cost: 190, desc: 'Напитки наливаются на 60% быстрее.' },
    { id: 'aroma_chill', name: 'Арома-диффузор', icon: '🌊', cost: 270, desc: 'Терпение клиентов падает на 35% медленнее.' }
  ],

  decor: [
    { id: 'aquarium', name: 'Аквариум на тумбе', icon: '🐠', cost: 220, tipBonus: 0.2, patienceBonus: 0, desc: 'Появляется в зале. Чаевые +20%.' },
    { id: 'plants', name: 'Тропический уголок', icon: '🪴', cost: 180, tipBonus: 0.15, patienceBonus: 0, desc: 'Живая зелень у стойки. Чаевые +15%.' },
    { id: 'orbs', name: 'Подвесные сферы', icon: '🫧', cost: 260, tipBonus: 0, patienceBonus: 0.2, desc: 'Успокаивают гостей: терпение +20%.' },
    { id: 'chandelier', name: 'Стеклянная люстра', icon: '💎', cost: 350, tipBonus: 0.3, patienceBonus: 0, desc: 'Глянцевый свет в зале. Чаевые +30%.' }
  ]
};
