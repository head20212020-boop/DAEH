/* ==========================================================
   نجم الملاعب 3D — Procedural Web Audio Engine
   ========================================================== */
window.GAME = window.GAME || {};

(function (G) {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.crowdGain = null;
      this.crowdSource = null;
      this.noiseBuf = null;
      this.unlocked = false;
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.unlocked = true;
        // Pre-bake reusable white noise buffer
        const sr = this.ctx.sampleRate;
        const len = sr * 2.5;
        this.noiseBuf = this.ctx.createBuffer(1, len, sr);
        const data = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this._startCrowdBed();
      } catch (e) {
        this.ctx = null;
      }
    }

    setMuted(m) {
      this.muted = !!m;
      if (this.crowdGain && this.ctx) {
        this.crowdGain.gain.setTargetAtTime(this.muted ? 0 : 0.035, this.ctx.currentTime, 0.12);
      }
    }

    _startCrowdBed() {
      if (!this.ctx || !this.noiseBuf) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 540;
      filter.Q.value = 0.65;

      const gain = this.ctx.createGain();
      gain.gain.value = this.muted ? 0 : 0.032;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start();

      this.crowdSource = src;
      this.crowdGain = gain;
    }

    setCrowdEnergy(level) {
      // level 0 (menu) .. 1 (normal match) .. 2.5 (goal roar)
      if (!this.ctx || !this.crowdGain) return;
      const target = this.muted ? 0 : Math.min(0.18, 0.02 + level * 0.045);
      this.crowdGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
    }

    playKick(power = 0.6) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const p = Math.max(0.2, Math.min(1.2, power));

      // Low body thump
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(145 + p * 75, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);
      gain.gain.setValueAtTime(0.26 * p, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);

      // Leather snap noise
      if (this.noiseBuf) {
        const ns = this.ctx.createBufferSource();
        ns.buffer = this.noiseBuf;
        const f = this.ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = 1100 + p * 700;
        f.Q.value = 1.4;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.11 * p, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        ns.connect(f);
        f.connect(ng);
        ng.connect(this.ctx.destination);
        ns.start(now);
        ns.stop(now + 0.07);
      }
    }

    playDribble() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(118 + Math.random() * 22, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.055);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.065);
    }

    playSkill(beaten = false) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      // Whoosh
      if (this.noiseBuf) {
        const ns = this.ctx.createBufferSource();
        ns.buffer = this.noiseBuf;
        const f = this.ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.setValueAtTime(420, now);
        f.frequency.exponentialRampToValueAtTime(2200, now + 0.16);
        f.Q.value = 2.0;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.01, now);
        ng.gain.linearRampToValueAtTime(0.14, now + 0.06);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        ns.connect(f);
        f.connect(ng);
        ng.connect(this.ctx.destination);
        ns.start(now);
        ns.stop(now + 0.24);
      }
      // Crisp chime if defender got ankle-broken!
      if (beaten) {
        [523.25, 659.25, 783.99].forEach((freq, i) => {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'triangle';
          const t = now + i * 0.045;
          osc.frequency.setValueAtTime(freq, t);
          g.gain.setValueAtTime(0.11, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
          osc.connect(g);
          g.connect(this.ctx.destination);
          osc.start(t);
          osc.stop(t + 0.28);
        });
      }
    }

    playPost() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      [680, 1140].forEach(freq => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.85, now + 0.28);
        g.gain.setValueAtTime(0.07, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.32);
      });
    }

    playTackle() {
      if (this.muted || !this.ctx || !this.noiseBuf) return;
      const now = this.ctx.currentTime;
      const ns = this.ctx.createBufferSource();
      ns.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(900, now);
      f.frequency.exponentialRampToValueAtTime(220, now + 0.22);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      ns.connect(f);
      f.connect(g);
      g.connect(this.ctx.destination);
      ns.start(now);
      ns.stop(now + 0.25);
    }

    playWhistle(kind = 'single') {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const pulses = kind === 'triple' ? [0, 0.22, 0.44] : kind === 'double' ? [0, 0.2] : [0];
      pulses.forEach((offset, idx) => {
        const t = now + offset;
        const dur = kind === 'triple' && idx === 2 ? 0.36 : 0.16;
        const osc = this.ctx.createOscillator();
        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(2620, t);
        lfo.frequency.value = 34;
        lfoGain.gain.value = 95;
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.095, t + 0.015);
        g.gain.setValueAtTime(0.085, t + dur - 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(t);
        lfo.start(t);
        osc.stop(t + dur + 0.02);
        lfo.stop(t + dur + 0.02);
      });
    }

    playGoalRoar(isPlayerTeam = true) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      // Big crowd roar burst
      if (this.noiseBuf) {
        const ns = this.ctx.createBufferSource();
        ns.buffer = this.noiseBuf;
        const f = this.ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.setValueAtTime(isPlayerTeam ? 680 : 420, now);
        f.frequency.linearRampToValueAtTime(isPlayerTeam ? 920 : 350, now + 0.8);
        f.Q.value = 0.7;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.01, now);
        g.gain.linearRampToValueAtTime(isPlayerTeam ? 0.25 : 0.14, now + 0.18);
        g.gain.exponentialRampToValueAtTime(0.001, now + 2.2);
        ns.connect(f);
        f.connect(g);
        g.connect(this.ctx.destination);
        ns.start(now);
        ns.stop(now + 2.25);
      }
      if (isPlayerTeam) {
        // Celebration fanfare chord
        [392.0, 493.88, 587.33, 783.99].forEach((freq, i) => {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'triangle';
          const t = now + i * 0.08;
          osc.frequency.setValueAtTime(freq, t);
          g.gain.setValueAtTime(0.09, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
          osc.connect(g);
          g.connect(this.ctx.destination);
          osc.start(t);
          osc.stop(t + 0.72);
        });
      }
    }

    playUpgrade() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      [440, 554.37, 659.25, 880].forEach((freq, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        const t = now + i * 0.055;
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.09, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.3);
      });
    }

    playClick() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.04);
      g.gain.setValueAtTime(0.06, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    }

    playTrophy() {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 659.25, 1046.5];
      const times = [0, 0.12, 0.24, 0.38, 0.52];
      notes.forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        const t = now + times[i];
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.11, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + (i === 4 ? 0.9 : 0.28));
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.95);
      });
    }
  }

  G.audio = new SoundEngine();
})(window.GAME);
