// Procedural Web Audio API sound effects & upbeat urban runner groove

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem('railrush_muted') === '1';
    this.coinCombo = 0;
    this.lastCoinTime = 0;
    this.musicTimer = null;
    this.beatStep = 0;
    this.musicPlaying = false;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.45;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    localStorage.setItem('railrush_muted', this.muted ? '1' : '0');
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.45, this.ctx.currentTime, 0.02);
    }
    return this.muted;
  }

  _osc(type, f0, f1, dur, gainPeak = 0.25, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  _noise(dur, filterFreq = 1200, gainPeak = 0.18, type = 'bandpass', delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = type;
    filt.frequency.setValueAtTime(filterFreq, t);
    filt.Q.value = 1.1;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainPeak, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  playCoin() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastCoinTime < 0.55) {
      this.coinCombo = Math.min(this.coinCombo + 1, 14);
    } else {
      this.coinCombo = 0;
    }
    this.lastCoinTime = now;
    const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 24, 24, 24, 24];
    const semi = scale[this.coinCombo];
    const base = 784 * Math.pow(2, semi / 12);
    this._osc('sine', base, base * 1.02, 0.09, 0.22);
    this._osc('triangle', base * 1.5, base * 1.5, 0.12, 0.12, 0.035);
  }

  playSwitch() {
    this._noise(0.08, 1800, 0.1, 'bandpass');
    this._osc('sine', 260, 420, 0.06, 0.08);
  }

  playJump(superJump = false) {
    if (superJump) {
      this._osc('triangle', 220, 740, 0.24, 0.26);
      this._osc('sine', 440, 1180, 0.2, 0.16, 0.03);
    } else {
      this._osc('sine', 200, 520, 0.14, 0.2);
      this._noise(0.07, 900, 0.08, 'highpass');
    }
  }

  playRoll() {
    this._noise(0.16, 650, 0.15, 'bandpass');
    this._osc('sine', 240, 110, 0.14, 0.12);
  }

  playFastFall() {
    this._osc('triangle', 420, 120, 0.11, 0.15);
    this._noise(0.09, 800, 0.12, 'lowpass');
  }

  playLand() {
    this._noise(0.06, 320, 0.11, 'lowpass');
    this._osc('sine', 120, 55, 0.07, 0.14);
  }

  playPowerup() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => this._osc('triangle', f, f * 1.03, 0.14, 0.2, i * 0.055));
  }

  playHoverActivate() {
    this._osc('sawtooth', 180, 620, 0.22, 0.14);
    this._osc('sine', 360, 960, 0.25, 0.18, 0.04);
  }

  playHoverBreak() {
    this._noise(0.32, 1600, 0.35, 'bandpass');
    this._osc('sawtooth', 420, 75, 0.28, 0.24);
    this._osc('sine', 900, 180, 0.22, 0.18, 0.05);
  }

  playStumble() {
    this._noise(0.16, 480, 0.28, 'lowpass');
    this._osc('sawtooth', 150, 72, 0.18, 0.22);
    // Inspector whistle
    this._osc('sine', 2450, 2650, 0.11, 0.09, 0.12);
    this._osc('sine', 2650, 2200, 0.16, 0.09, 0.24);
  }

  playNearMiss() {
    this._osc('sine', 620, 1180, 0.12, 0.08);
    this._noise(0.12, 2400, 0.09, 'bandpass');
  }

  playHorn() {
    // Stylized warm train dual-tone horn
    this._osc('sawtooth', 233, 229, 0.42, 0.065);
    this._osc('sawtooth', 293, 289, 0.42, 0.065);
  }

  playCrash() {
    this._noise(0.42, 700, 0.42, 'lowpass');
    this._osc('sawtooth', 180, 38, 0.4, 0.3);
    this._osc('square', 98, 45, 0.35, 0.18, 0.05);
    // Descending trombone-like sting
    [330, 311, 294, 220].forEach((f, i) => {
      this._osc('triangle', f, f * 0.96, 0.18, 0.15, 0.25 + i * 0.14);
    });
  }

  playBuy() {
    [660, 880, 1320].forEach((f, i) => this._osc('triangle', f, f, 0.12, 0.18, i * 0.05));
  }

  startMusic() {
    if (this.musicPlaying) return;
    this.musicPlaying = true;
    this.beatStep = 0;
    const stepMs = 138; // ~109 BPM groovy 16th-ish bounce
    const bassNotes = [110, 0, 110, 130.8, 0, 146.8, 130.8, 0, 98, 0, 98, 110, 0, 130.8, 146.8, 164.8];
    const leadNotes = [440, 0, 523.25, 0, 659.25, 0, 523.25, 0, 392, 0, 440, 0, 523.25, 587.3, 0, 659.25];
    this.musicTimer = setInterval(() => {
      if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
      const s = this.beatStep % 16;
      // Kick on 0, 4, 8, 12
      if (s % 4 === 0) {
        this._osc('sine', 128, 42, 0.12, 0.18);
      }
      // Snare/clap on 4, 12
      if (s === 4 || s === 12) {
        this._noise(0.09, 1750, 0.085, 'highpass');
      }
      // Crisp hi-hat offbeats
      if (s % 2 === 1) {
        this._noise(0.03, 5200, 0.032, 'highpass');
      }
      // Funky bassline
      const b = bassNotes[s];
      if (b > 0) this._osc('triangle', b, b * 0.99, 0.11, 0.075);
      // Light bubbly synth pluck every bar alternate
      if ((Math.floor(this.beatStep / 16) % 2 === 1) && leadNotes[s] > 0) {
        this._osc('sine', leadNotes[s], leadNotes[s], 0.09, 0.03);
      }
      this.beatStep++;
    }, stepMs);
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

export const sound = new SoundEngine();
