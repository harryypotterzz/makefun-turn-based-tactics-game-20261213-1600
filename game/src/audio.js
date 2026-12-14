// Ashen Banner — tiny WebAudio synth: no audio files, everything procedural.
'use strict';
const Sound = (() => {
  let ctx = null, muted = false;
  function ensure() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* silent */ } }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, vol, slideTo, delay) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    g.gain.setValueAtTime(vol || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, freq, delay) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime + (delay || 0);
    const n = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 900;
    const g = ctx.createGain(); g.gain.value = vol || 0.15;
    src.connect(f).connect(g).connect(ctx.destination); src.start(t);
  }
  return {
    toggle() { muted = !muted; return muted; },
    get muted() { return muted; },
    select() { tone(660, 0.07, 'triangle', 0.06); },
    move() { noise(0.12, 0.05, 500); tone(220, 0.1, 'sine', 0.04, 180); },
    sword() { noise(0.16, 0.18, 2400); tone(1400, 0.12, 'sawtooth', 0.03, 500); },
    arrow() { noise(0.2, 0.1, 1600); tone(900, 0.18, 'sine', 0.04, 300); },
    fire() { noise(0.45, 0.2, 420); tone(160, 0.4, 'sawtooth', 0.05, 60); },
    heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.22, 'sine', 0.07, null, i * 0.09)); },
    hurt() { tone(180, 0.16, 'square', 0.07, 90); },
    miss() { noise(0.14, 0.07, 3000); },
    death() { tone(320, 0.5, 'triangle', 0.1, 55); noise(0.4, 0.1, 300); },
    turn() { tone(392, 0.14, 'triangle', 0.08); tone(587, 0.2, 'triangle', 0.08, null, 0.12); },
    enemyTurn() { tone(196, 0.25, 'triangle', 0.09); tone(147, 0.35, 'triangle', 0.09, null, 0.16); },
    victory() { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, 'triangle', 0.1, null, i * 0.13)); },
    defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.5, 'triangle', 0.1, null, i * 0.2)); },
  };
})();
