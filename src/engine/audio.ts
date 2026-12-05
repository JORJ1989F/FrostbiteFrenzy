/** Tiny WebAudio synth: SFX plus looping step-sequenced music. Everything is generated in code. */
type Track = { bpm: number; wave: OscillatorType; bassWave: OscillatorType; lead: (number | null)[]; bass: (number | null)[]; root: number; box?: boolean; bells?: boolean };

// semitone offsets from C4; null = rest. Original melodies.
const TRACKS: Record<string, Track> = {
  hub: {
    bpm: 84, wave: 'sine', bassWave: 'sine', root: 0, box: true, bells: true,
    lead: [12, null, 16, null, 19, null, 16, null, 14, null, 17, null, 21, null, 17, null, 12, 16, 19, 24, 23, null, 19, null, 17, null, 14, null, 12, null, null, null],
    bass: [0, null, null, null, 0, null, null, null, -3, null, null, null, -3, null, null, null, -5, null, null, null, -5, null, null, null, -7, null, null, null, 0, null, null, null],
  },
  candy: {
    bpm: 120, wave: 'triangle', bassWave: 'sine', root: 2, box: true, bells: true,
    lead: [12, 14, 16, 12, 19, null, 16, null, 14, 16, 17, 14, 21, null, 17, null, 16, 17, 19, 16, 24, null, 19, null, 21, 19, 17, 16, 14, null, 12, null],
    bass: [0, null, 7, null, 0, null, 7, null, -3, null, 4, null, -3, null, 4, null, -5, null, 2, null, -5, null, 2, null, -7, null, 0, null, -7, null, 0, null],
  },
  chase: {
    bpm: 168, wave: 'sawtooth', bassWave: 'square', root: -2,
    lead: [12, 12, 15, 12, 17, 12, 15, 12, 19, 19, 17, 15, 14, 15, 17, null, 12, 12, 15, 12, 20, 19, 17, 15, 14, 12, 11, 12, 14, null, null, null],
    bass: [0, 0, null, 0, 0, null, 0, null, -2, -2, null, -2, -2, null, -2, null, -4, -4, null, -4, -4, null, -4, null, -5, -5, null, -5, -5, null, -5, null],
  },
  factory: {
    bpm: 120, wave: 'square', bassWave: 'sawtooth', root: -5,
    lead: [12, null, 12, 15, null, 12, null, 10, 12, null, 12, 15, null, 17, null, 15, 12, null, 12, 15, null, 12, null, 10, 8, null, 10, null, 12, null, null, null],
    bass: [0, null, 0, null, 0, null, 0, 0, -2, null, -2, null, -2, null, -2, -2, -4, null, -4, null, -4, null, -4, -4, -5, null, -5, null, -5, null, -7, null],
  },
  boss: {
    bpm: 150, wave: 'sawtooth', bassWave: 'square', root: -4,
    lead: [12, null, 15, null, 18, null, 15, null, 12, null, 15, null, 19, 18, 15, null, 11, null, 14, null, 17, null, 14, null, 11, 14, 17, 20, 19, null, 18, null],
    bass: [0, 0, null, 0, 0, null, 0, 0, 0, 0, null, 0, -1, -1, null, -1, -2, -2, null, -2, -2, null, -2, -2, -4, -4, null, -4, -5, -5, -5, null],
  },
};

export class AudioEngine {
  ctx: AudioContext | null = null;
  master!: GainNode;
  musicGain!: GainNode;
  sfxGain!: GainNode;
  volume = 0.6;
  musicOn = true;
  private track: Track | null = null;
  private trackName = '';
  private step = 0;
  private nextTime = 0;
  private timer: number | null = null;
  tempo = 1;
  private filter: BiquadFilterNode | null = null;
  private wind: GainNode | null = null;
  muted = false;

  /** Must be called from a user gesture. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.22;
      this.sfxGain.gain.value = 0.5;
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'lowpass'; this.filter.frequency.value = 20000;
      this.musicGain.connect(this.filter);
      this.filter.connect(this.master);
      this.sfxGain.connect(this.master);
      this.master.connect(this.ctx.destination);
      this.applyVolume();
      if (this.trackName) this.music(this.trackName);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }
  applyVolume() {
    if (this.master) this.master.gain.value = this.volume;
    if (this.musicGain) this.musicGain.gain.value = this.musicOn ? 0.22 : 0;
  }
  setVolume(v: number) { this.volume = Math.max(0, Math.min(1, v)); this.applyVolume(); }
  /** Muffle the music (used while paused). */
  muffle(on: boolean) { if (this.filter && this.ctx) this.filter.frequency.setTargetAtTime(on ? 500 : 20000, this.ctx.currentTime, 0.05); }
  setTempo(v: number) { this.tempo = v; }
  toggleMute() { this.muted = !this.muted; if (this.master) this.master.gain.value = this.muted ? 0 : this.volume; return this.muted; }
  /** Gentle looping wind bed for outdoor areas. */
  ambience(on: boolean) {
    if (!this.ctx) return;
    if (!this.wind) {
      const len = this.ctx.sampleRate * 2, buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
      let last = 0; for (let i = 0; i < len; i++) { last = last * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = last * 6; }
      const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 500; bp.Q.value = 0.6;
      const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.12; const lg = this.ctx.createGain(); lg.gain.value = 250; lfo.connect(lg); lg.connect(bp.frequency); lfo.start();
      this.wind = this.ctx.createGain(); this.wind.gain.value = 0;
      src.connect(bp); bp.connect(this.wind); this.wind.connect(this.master); src.start();
    }
    this.wind.gain.setTargetAtTime(on ? 0.35 : 0, this.ctx.currentTime, 0.3);
  }
  private fireTimer: number | null = null;
  /** Fireplace crackle for the plaza. */
  fire(on: boolean) {
    if (this.fireTimer !== null) { clearInterval(this.fireTimer); this.fireTimer = null; }
    if (!on) return;
    this.fireTimer = window.setInterval(() => {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime;
      if (Math.random() < 0.7) this.noise(t, 0.02 + Math.random() * 0.04, 0.05 + Math.random() * 0.08, 1800 + Math.random() * 2500);
      if (Math.random() < 0.15) this.tone(120 + Math.random() * 60, t, 0.12, 'sine', 0.05, this.sfxGain);
    }, 140);
  }
  setMusic(on: boolean) { this.musicOn = on; this.applyVolume(); }

  private tone(freq: number, t: number, dur: number, type: OscillatorType, vol: number, dest: AudioNode, slideTo?: number) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.05);
  }
  private noise(t: number, dur: number, vol: number, hp = 800) {
    if (!this.ctx) return;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = this.ctx.createBufferSource();
    s.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = hp;
    const g = this.ctx.createGain(); g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(this.sfxGain);
    s.start(t);
  }

  sfx(name: string, arg = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.sfxGain;
    switch (name) {
      case 'jump': this.tone(300, t, 0.16, 'square', 0.3, o, 640); break;
      case 'double': this.tone(520, t, 0.14, 'triangle', 0.35, o, 900); break;
      case 'spin': this.noise(t, 0.25, 0.5, 1500); this.tone(500, t, 0.2, 'sawtooth', 0.15, o, 200); break;
      case 'light': { const k = Math.pow(2, (arg * 2) / 12); this.tone(988 * k, t, 0.07, 'square', 0.22, o); this.tone(1319 * k, t + 0.06, 0.1, 'square', 0.22, o); break; }
      case 'gift': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, t + i * 0.07, 0.12, 'triangle', 0.35, o)); break;
      case 'star': [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, t + i * 0.09, 0.2, 'triangle', 0.4, o)); break;
      case 'crate': this.noise(t, 0.25, 0.7, 500); this.tone(160, t, 0.15, 'square', 0.25, o, 70); break;
      case 'boom': this.noise(t, 0.6, 1, 100); this.tone(110, t, 0.5, 'sawtooth', 0.4, o, 30); break;
      case 'fuse': this.tone(900, t, 0.08, 'square', 0.15, o); break;
      case 'bell': [1568, 2093].forEach((f, i) => this.tone(f, t + i * 0.1, 0.5, 'sine', 0.35, o)); break;
      case 'hit': this.noise(t, 0.3, 0.8, 300); this.tone(220, t, 0.3, 'sawtooth', 0.3, o, 60); break;
      case 'die': [440, 370, 311, 247, 196].forEach((f, i) => this.tone(f, t + i * 0.12, 0.2, 'square', 0.3, o)); break;
      case 'stomp': this.tone(240, t, 0.12, 'square', 0.35, o, 110); break;
      case 'hat': this.tone(700, t, 0.1, 'triangle', 0.3, o, 1000); break;
      case 'shield': this.tone(600, t, 0.3, 'triangle', 0.3, o, 1200); break;
      case 'life': [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, t + i * 0.06, 0.14, 'square', 0.25, o)); break;
      case 'portal': this.tone(200, t, 0.5, 'sine', 0.4, o, 1200); break;
      case 'clear': [523, 659, 784, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, t + i * 0.12, 0.25, 'triangle', 0.4, o)); break;
      case 'shard': this.tone(1200, t, 0.2, 'sawtooth', 0.15, o, 400); break;
      case 'slam': this.noise(t, 0.5, 0.9, 80); this.tone(80, t, 0.4, 'sine', 0.6, o, 30); break;
      case 'bossHurt': this.tone(300, t, 0.4, 'sawtooth', 0.4, o, 80); this.noise(t, 0.3, 0.5, 400); break;
      case 'menu': this.tone(660, t, 0.06, 'square', 0.18, o); break;
      case 'select': this.tone(880, t, 0.1, 'square', 0.22, o); break;
      case 'step': this.noise(t, 0.07, 0.1, 900); this.noise(t + 0.03, 0.05, 0.06, 2200); break; // soft snow crunch
      case 'thud': this.tone(110, t, 0.12, 'sine', 0.35, o, 60); this.noise(t, 0.08, 0.15, 400); break;
      case 'boing': this.tone(200, t, 0.35, 'sine', 0.5, o, 900); this.tone(400, t + 0.05, 0.3, 'triangle', 0.25, o, 1400); break;
      case 'crumble': this.noise(t, 0.5, 0.5, 200); this.tone(90, t, 0.4, 'sawtooth', 0.2, o, 40); break;
      case 'cocoa': [660, 784, 988].forEach((f, i) => this.tone(f, t + i * 0.08, 0.2, 'sine', 0.35, o)); break;
      case 'pound': this.tone(180, t, 0.25, 'sawtooth', 0.4, o, 40); this.noise(t + 0.02, 0.35, 0.7, 120); break;
      case 'combo': { const k = Math.min(arg, 10); [0, 4, 7].forEach((n, i) => this.tone(523 * Math.pow(2, (n + k) / 12), t + i * 0.05, 0.12, 'square', 0.22, o)); break; }
      case 'ready': this.tone(440, t, 0.15, 'square', 0.25, o); this.tone(660, t + 0.2, 0.25, 'square', 0.3, o); break;
      case 'back': this.tone(440, t, 0.07, 'square', 0.18, o, 300); break;
      case 'sting': [220, 233, 220, 196].forEach((f, i) => this.tone(f, t + i * 0.18, 0.4, 'sawtooth', 0.35, o)); this.noise(t, 0.8, 0.3, 200); break;
      case 'locked': this.tone(150, t, 0.2, 'square', 0.3, o); break;
    }
  }

  music(name: string | null) {
    this.trackName = name ?? '';
    if (this.timer !== null) { clearInterval(this.timer); this.timer = null; }
    if (!name || !this.ctx) { this.track = null; return; }
    this.track = TRACKS[name] ?? null;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 80);
  }
  private schedule() {
    if (!this.ctx || !this.track) return;
    const tr = this.track;
    const stepDur = 60 / (tr.bpm * this.tempo) / 2;
    while (this.nextTime < this.ctx.currentTime + 0.25) {
      const i = this.step % tr.lead.length;
      const f = (n: number) => 261.63 * Math.pow(2, (n + tr.root) / 12);
      const l = tr.lead[i], b = tr.bass[i % tr.bass.length];
      if (l !== null) {
        this.tone(f(l), this.nextTime, stepDur * (tr.box ? 1.8 : 0.9), tr.wave, 0.35, this.musicGain);
        if (tr.box) this.tone(f(l) * 2, this.nextTime, stepDur * 0.9, 'sine', 0.12, this.musicGain); // music-box chime
      }
      if (tr.bells && this.step % 8 === 0) for (let k = 0; k < 3; k++) this.tone(3520 + k * 440, this.nextTime + k * 0.04, 0.18, 'sine', 0.05, this.musicGain); // sleigh bells
      if (b !== null) this.tone(f(b - 12), this.nextTime, stepDur * 1.6, tr.bassWave, 0.5, this.musicGain);
      if (!tr.box && this.step % 4 === 2) this.tone(5000, this.nextTime, 0.03, 'square', 0.05, this.musicGain); // jingle tick
      this.nextTime += stepDur;
      this.step++;
    }
  }
}
