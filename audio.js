const AudioFX = (() => {
  let ctx = null;
  let muted = false;

  function ensureCtx() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  function tone(freq, duration, type = 'sine', volume = 0.12, slideTo = null) {
    if (muted) return;
    try {
      ensureCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
      }
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch (_) {}
  }

  return {
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    click() {
      tone(540, 0.08, 'sine', 0.1, 760);
    },
    pour() {
      tone(340, 0.16, 'triangle', 0.09, 620);
    },
    ding() {
      tone(880, 0.18, 'sine', 0.11, 1320);
    },
    cash() {
      tone(660, 0.1, 'sine', 0.12);
      setTimeout(() => tone(990, 0.16, 'sine', 0.12), 85);
      setTimeout(() => tone(1320, 0.22, 'sine', 0.1), 170);
    },
    fail() {
      tone(240, 0.22, 'sawtooth', 0.08, 130);
    },
    newCustomer() {
      tone(520, 0.12, 'sine', 0.08, 680);
    }
  };
})();
