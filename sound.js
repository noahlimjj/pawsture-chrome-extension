// Lightweight Web Audio synthesizer for a soft cat meow and gentle completion chime
(() => {
  function getCtx() {
    const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;
    return AudioCtx ? new AudioCtx() : null;
  }

  function playMeow() {
    try {
      const ctx = getCtx();
      if (!ctx) return;
      const now = ctx.currentTime;

      // Vocal source: soft triangle + subtle sawtooth for kitten-like harmonics
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'triangle';
      osc2.type = 'sawtooth';

      // Pitch contour: gentle rise then soft downward purr-tail ("mew~")
      osc1.frequency.setValueAtTime(480, now);
      osc1.frequency.exponentialRampToValueAtTime(760, now + 0.13);
      osc1.frequency.exponentialRampToValueAtTime(640, now + 0.27);
      osc1.frequency.exponentialRampToValueAtTime(420, now + 0.44);

      osc2.frequency.setValueAtTime(480, now);
      osc2.frequency.exponentialRampToValueAtTime(760, now + 0.13);
      osc2.frequency.exponentialRampToValueAtTime(640, now + 0.27);
      osc2.frequency.exponentialRampToValueAtTime(420, now + 0.44);

      // Formant filter sweep ("m-ee-oo-w")
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(2.6, now);
      filter.frequency.setValueAtTime(1100, now);
      filter.frequency.exponentialRampToValueAtTime(2200, now + 0.14);
      filter.frequency.exponentialRampToValueAtTime(950, now + 0.44);

      const mix1 = ctx.createGain();
      const mix2 = ctx.createGain();
      mix1.gain.value = 0.75;
      mix2.gain.value = 0.25;

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(0.18, now + 0.06);
      env.gain.setValueAtTime(0.16, now + 0.24);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.46);

      osc1.connect(mix1);
      osc2.connect(mix2);
      mix1.connect(filter);
      mix2.connect(filter);
      filter.connect(env);
      env.connect(ctx.destination);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.48);
      osc2.stop(now + 0.48);
    } catch {
      // Optional audio
    }
  }

  function playChime(isMilestone = false) {
    try {
      const ctx = getCtx();
      if (!ctx) return;
      const notes = isMilestone ? [523.25, 659.25, 783.99, 1046.5] : [587.33, 880];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const start = ctx.currentTime + i * 0.09;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.07, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.26);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.28);
      });
    } catch {
      // Optional audio
    }
  }

  globalThis.PosturePalSound = { playMeow, playChime };
})();
