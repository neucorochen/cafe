const Storage = (() => {
  const KEY = 'aero_cafe_save_v1';

  function getDefaultState() {
    return {
      day: 1,
      money: 80,
      unlockedMenu: GAME_DATA.menuItems
        .filter(i => i.unlockedByDefault)
        .map(i => i.id),
      upgrades: [],
      decor: []
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return getDefaultState();
      const parsed = JSON.parse(raw);
      return { ...getDefaultState(), ...parsed };
    } catch {
      return getDefaultState();
    }
  }

  function save(state) {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        day: state.day,
        money: state.money,
        unlockedMenu: state.unlockedMenu,
        upgrades: state.upgrades,
        decor: state.decor
      }));
    } catch (_) {}
  }

  function reset() {
    localStorage.removeItem(KEY);
    return getDefaultState();
  }

  return { load, save, reset };
})();
