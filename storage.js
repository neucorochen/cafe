const Storage = (() => {
  const KEY = 'aero_cafe_papa_v4';

  function defaults() {
    return {
      day: 1,
      money: 80,
      unlockedPastries: GAME_DATA.pastries.filter(x => x.unlockedByDefault).map(x => x.id),
      unlockedDrinks: GAME_DATA.drinks.filter(x => x.unlockedByDefault).map(x => x.id),
      unlockedGlazes: GAME_DATA.glazes.filter(x => x.unlockedByDefault).map(x => x.id),
      unlockedSyrups: GAME_DATA.syrups.filter(x => x.unlockedByDefault).map(x => x.id),
      unlockedSprinkles: GAME_DATA.sprinkles.filter(x => x.unlockedByDefault).map(x => x.id),
      unlockedBurgerSauces: GAME_DATA.burgerSauces.filter(x => x.unlockedByDefault).map(x => x.id),
      upgrades: [],
      decor: []
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return defaults();
      return { ...defaults(), ...JSON.parse(raw) };
    } catch { return defaults(); }
  }

  function save(st) { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (_) {} }
  function reset() { localStorage.removeItem(KEY); return defaults(); }

  return { load, save, reset };
})();
