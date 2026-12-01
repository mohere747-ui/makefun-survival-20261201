// sound.js — procedural Web Audio API sounds. No external files.
import { PAL } from './shared.js';

export const Sound = (() => {
  let ctx = null;
  let noiseBuffer = null;

  // lazy-create the AudioContext and a noise buffer on first use
  function ensure() {
    if (ctx) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return;
    }
    // a 2-second white-noise buffer we can slice from
    const sr = ctx.sampleRate;
    noiseBuffer = ctx.createBuffer(1, sr * 2, sr);
    const d = noiseBuffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  // ── helpers ─────────────────────────────────────────────────────────────────

  // one-shot noise burst
  function noise(dur = 0.06, filterType = 'bandpass', freq = 3000, q = 0.8, gain = 0.25) {
    ensure();
    if (!ctx) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = false;
    const flt = ctx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.value = freq;
    flt.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    src.connect(flt); flt.connect(g); g.connect(ctx.destination);
    src.start(ctx.currentTime);
    src.stop(ctx.currentTime + dur);
  }

  // simple oscillator tone
  function tone(freq, dur, type = 'sine', gain = 0.12, slide = null) {
    ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slide) osc.frequency.exponentialRampToValueAtTime(slide, ctx.currentTime + dur);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + dur);
  }

  // ── public API ──────────────────────────────────────────────────────────────

  function step(vol = 0.08) {
    noise(0.05, 'bandpass', 1800, 2.5, vol);
  }

  function chop(vol = 0.18) {
    noise(0.08, 'highpass', 3500, 1.2, vol);
    tone(90, 0.12, 'square', vol * 0.6, 60);
  }

  function gatherBerry(vol = 0.12) {
    tone(660, 0.07, 'sine', vol);
    tone(880, 0.07, 'sine', vol * 0.7);
  }

  function gatherStone(vol = 0.2) {
    noise(0.06, 'highpass', 5000, 0.9, vol);
    tone(130, 0.1, 'square', vol * 0.5);
  }

  function gatherTinder(vol = 0.1) {
    noise(0.05, 'bandpass', 4200, 1.5, vol);
    tone(440, 0.06, 'sine', vol * 0.6, 380);
  }

  function eat(vol = 0.1) {
    tone(520, 0.05, 'sine', vol);
    tone(720, 0.07, 'sine', vol * 0.7);
    tone(880, 0.09, 'sine', vol * 0.5);
  }

  // crackling fire (loop this from the caller if needed — one-shot each frame is fine)
  function crackle(vol = 0.1) {
    const t = ctx ? ctx.currentTime : 0;
    noise(0.04, 'bandpass', 2800, 0.4, vol * (0.7 + Math.random() * 0.6));
    if (Math.random() > 0.6) tone(60 + Math.random() * 80, 0.08, 'sawtooth', vol * 0.3);
  }

  function wind(vol = 0.06) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = 300;
    const g = ctx.createGain();
    g.gain.value = vol;
    // fade out over ~1s so each call fades itself
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.2);
    src.connect(flt); flt.connect(g); g.connect(ctx.destination);
    src.start(ctx.currentTime);
    src.stop(ctx.currentTime + 1.2);
  }

  function hushGrowl(vol = 0.15) {
    noise(0.25, 'lowpass', 350, 1.5, vol);
    tone(70, 0.3, 'sawtooth', vol * 0.8, 45);
    tone(75, 0.35, 'sawtooth', vol * 0.6, 50);
  }

  function hushRoar(vol = 0.2) {
    noise(0.4, 'lowpass', 200, 2.0, vol);
    tone(55, 0.4, 'sawtooth', vol * 0.7, 30);
    tone(62, 0.42, 'sawtooth', vol * 0.5, 38);
    noise(0.3, 'bandpass', 900, 1.2, vol * 0.6);
  }

  function bite(vol = 0.22) {
    noise(0.06, 'highpass', 4000, 1.5, vol);
    tone(160, 0.08, 'square', vol * 0.9, 90);
  }

  function fightHit(vol = 0.2) {
    noise(0.08, 'highpass', 6000, 1.0, vol);
    tone(200, 0.12, 'sawtooth', vol * 0.8, 80);
  }

  function build(vol = 0.12) {
    tone(330, 0.05, 'square', vol);
    tone(440, 0.07, 'square', vol * 0.8);
    tone(550, 0.10, 'square', vol * 0.6);
  }

  function victory(vol = 0.15) {
    const notes = [523, 659, 784, 1047, 1319];
    notes.forEach((f, i) => {
      const t = ctx.currentTime + i * 0.15;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      o.connect(g); g.connect(ctx.destination);
      o.start(t); o.stop(t + 0.4);
    });
  }

  function dawnBell(vol = 0.1) {
    tone(880, 0.6, 'sine', vol, 660);
    tone(1320, 0.5, 'sine', vol * 0.5, 990);
  }

  function gameOver(vol = 0.15) {
    const notes = [392, 330, 262, 196];
    notes.forEach((f, i) => {
      const t = ctx.currentTime + i * 0.25;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
      o.connect(g); g.connect(ctx.destination);
      o.start(t); o.stop(t + 0.6);
    });
  }

  // must be called from a user gesture to unlock audio on some browsers
  function unlock() { ensure(); }

  return {
    step, chop, gatherBerry, gatherStone, gatherTinder,
    eat, crackle, wind,
    hushGrowl, hushRoar, bite, fightHit,
    build, victory, dawnBell, gameOver,
    unlock,
  };
})();
