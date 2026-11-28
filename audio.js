const AudioFX = (() => {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  function tone(freq, dur, type = 'sine', vol = 0.11, slide = null) {
    if (muted) return;
    try {
      ensure();
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, ctx.currentTime + dur);
      g.gain.setValueAtTime(vol, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      o.connect(g);
      g.connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + dur);
    } catch (_) {}
  }

  return {
    toggleMute() { muted = !muted; return muted; },
    click() { tone(560, 0.07, 'sine', 0.09, 780); },
    flip() { tone(300, 0.14, 'triangle', 0.11, 680); },
    sizzle() { tone(180 + Math.random() * 160, 0.04, 'sawtooth', 0.025); },
    iceDrop() { tone(780, 0.09, 'sine', 0.1, 440); setTimeout(() => tone(1120, 0.07, 'sine', 0.06, 620), 65); },
    pour() { tone(360 + Math.random() * 90, 0.05, 'sine', 0.035, 520); },
    sprinkle() { tone(900 + Math.random() * 450, 0.03, 'triangle', 0.04); },
    bell() { tone(1046, 0.22, 'sine', 0.12, 1318); },
    cash() {
      tone(660, 0.09, 'sine', 0.12);
      setTimeout(() => tone(990, 0.14, 'sine', 0.12), 85);
      setTimeout(() => tone(1320, 0.2, 'sine', 0.11), 170);
    },
    fail() { tone(230, 0.2, 'sawtooth', 0.08, 120); }
  };
})();
