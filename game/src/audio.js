// SKYLINE RUN — procedural sound, no audio files.
// A WebAudio engine hum whose pitch follows throttle, a chime when a ring
// is flown, a low thud on a crash and a fanfare arpeggio on the win.
// Everything is synthesized; the page loads no sound file.
const AudioSys = (() => {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let propOsc = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (started) return;
    started = true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      engineGain = ctx.createGain();
      engineGain.gain.value = 0.0;
      engineGain.connect(ctx.destination);
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 70;
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 420;
      engineOsc.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineOsc.start();
      propOsc = ctx.createOscillator();
      propOsc.type = 'square';
      propOsc.frequency.value = 23;
      const propGain = ctx.createGain();
      propGain.gain.value = 0.25;
      propOsc.connect(propGain);
      propGain.connect(engineGain);
      propOsc.start();
    } catch (e) { ctx = null; }
  }

  function tone(freq, dur, type, vol, when = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol || 0.18, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    setMuted(m) { muted = m; if (engineGain) engineGain.gain.value = m ? 0 : 0.05; },
    isMuted() { return muted; },
    updateEngine(throttle, speed) {
      if (!ctx || !engineOsc || muted) return;
      const target = 0.03 + throttle * 0.05 + speed * 0.0004;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.1);
      engineOsc.frequency.setTargetAtTime(62 + throttle * 58 + speed * 0.35, ctx.currentTime, 0.1);
      propOsc.frequency.setTargetAtTime(18 + throttle * 26, ctx.currentTime, 0.1);
    },
    ringChime() { tone(880, 0.35, 'sine', 0.22); tone(1318, 0.5, 'sine', 0.18, 0.07); },
    nearMiss() { tone(520, 0.18, 'triangle', 0.12); },
    crashThud() {
      tone(70, 0.6, 'sine', 0.4);
      tone(45, 0.9, 'sawtooth', 0.25, 0.05);
    },
    winFanfare() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, 'triangle', 0.2, i * 0.13));
    },
    click() { tone(1200, 0.06, 'square', 0.06); },
  };
})();
