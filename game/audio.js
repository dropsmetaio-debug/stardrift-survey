'use strict';
/* ============================================================================
   STARDRIFT SURVEY — audio.js
   Tiny synthesized SFX: every sound is oscillators through one gain node.
   The context is created lazily on the first user gesture (launch click),
   which is what browsers require. M toggles mute. No audio files.
   ========================================================================== */
const AudioSys = {
  ctx: null, gain: null, muted: false,
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.gain = this.ctx.createGain();
    this.gain.gain.value = 0.16;
    this.gain.connect(this.ctx.destination);
  },
  tone(freq, dur, opts = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + (opts.delay || 0);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (opts.slideTo) osc.frequency.exponentialRampToValueAtTime(opts.slideTo, t0 + dur);
    g.gain.setValueAtTime(opts.vol || 0.5, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g); g.connect(this.gain);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  },
  click()    { this.tone(660, 0.06, { type: 'triangle', vol: 0.25 }); },
  survey()   { this.tone(523, 0.12, { type: 'sine' }); this.tone(784, 0.16, { delay: 0.09 }); this.tone(1046, 0.24, { delay: 0.18 }); },
  discovery(){ this.tone(880, 0.14, { type: 'triangle' }); this.tone(1318, 0.3, { delay: 0.1, type: 'triangle' }); },
  /* HOSHI's sweet two-note discovery chime — played when a survey completes. */
  chime()    { this.tone(1046, 0.18, { type: 'sine', vol: 0.4 }); this.tone(1568, 0.3, { delay: 0.12, type: 'sine', vol: 0.35 }); },
  hit()      { this.tone(140, 0.22, { type: 'square', vol: 0.5, slideTo: 55 }); this.tone(70, 0.3, { type: 'sawtooth', vol: 0.3, slideTo: 40 }); },
  refuel()   { this.tone(392, 0.1, { type: 'triangle' }); this.tone(587, 0.18, { delay: 0.08, type: 'triangle' }); },
  denied()   { this.tone(196, 0.14, { type: 'square', vol: 0.3 }); },
  win()      { [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.32, { delay: i * 0.13, type: 'triangle', vol: 0.5 })); },
  lose()     { [392, 330, 262, 175].forEach((f, i) => this.tone(f, 0.36, { delay: i * 0.16, type: 'sawtooth', vol: 0.32 })); }
};
