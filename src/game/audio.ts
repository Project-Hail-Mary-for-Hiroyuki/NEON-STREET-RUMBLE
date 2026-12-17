export type SfxKind =
  | 'hit_light'
  | 'hit_heavy'
  | 'uppercut'
  | 'dash'
  | 'jump'
  | 'parry'
  | 'dodge'
  | 'guard_block'
  | 'guard_break'
  | 'player_hit'
  | 'laser'
  | 'shuriken'
  | 'explosion'
  | 'pickup'
  | 'overdrive'
  | 'boss_warning'
  | 'thunder'
  | 'stage_clear';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private muted = false;
  private bgmVolume = 0.34;
  private sfxVolume = 0.65;
  private bgmTimer: number | null = null;
  private step = 0;
  private bossMode = false;
  private running = false;

  public unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 1;
      this.masterGain.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.bgmVolume;
      this.bgmGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;
      this.sfxGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.02);
    }
  }

  public isMuted() {
    return this.muted;
  }

  public setBgmVolume(vol: number) {
    this.bgmVolume = Math.max(0, Math.min(1, vol));
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setTargetAtTime(this.bgmVolume, this.ctx.currentTime, 0.03);
    }
  }

  public setSfxVolume(vol: number) {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.03);
    }
  }

  public setBossMode(active: boolean) {
    if (this.bossMode === active) return;
    this.bossMode = active;
    if (this.running) {
      this.stopBgm();
      this.startBgm();
    }
  }

  public startBgm() {
    this.unlock();
    if (this.running) return;
    this.running = true;
    const bpm = this.bossMode ? 142 : 124;
    const stepMs = (60 / bpm / 4) * 1000;
    this.bgmTimer = window.setInterval(() => this.playBgmStep(), stepMs);
  }

  public stopBgm() {
    this.running = false;
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private playBgmStep() {
    if (!this.ctx || !this.bgmGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const s = this.step % 32;
    this.step++;

    // Driving dark synthwave bassline (D minor / Phrygian for boss)
    const bassNotes = this.bossMode
      ? [73.42, 73.42, 77.78, 73.42, 87.31, 73.42, 98.0, 92.5, 73.42, 73.42, 110.0, 98.0, 87.31, 77.78, 73.42, 65.41]
      : [73.42, 73.42, 73.42, 87.31, 98.0, 98.0, 87.31, 82.41, 65.41, 65.41, 73.42, 82.41, 87.31, 87.31, 82.41, 73.42];
    const bassFreq = bassNotes[Math.floor(s / 2) % bassNotes.length];
    if (s % 2 === 0) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(bassFreq, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(this.bossMode ? 900 : 620, now);
      filter.frequency.exponentialRampToValueAtTime(140, now + 0.16);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmGain);
      osc.start(now);
      osc.stop(now + 0.19);
    }

    // Neon arpeggio lead
    const arpScale = this.bossMode
      ? [293.66, 311.13, 349.23, 440.0, 466.16, 587.33, 440.0, 349.23]
      : [293.66, 349.23, 440.0, 523.25, 587.33, 523.25, 440.0, 349.23];
    if (s % 2 === 1 || (this.bossMode && s % 4 === 2)) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(arpScale[s % arpScale.length], now);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(this.bgmGain);
      osc.start(now);
      osc.stop(now + 0.15);
    }

    // Punchy synthwave kick on 0, 4, 8, 12...
    if (s % 4 === 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.12);
      gain.gain.setValueAtTime(0.38, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(this.bgmGain);
      osc.start(now);
      osc.stop(now + 0.15);
    }

    // Gated snare on 4, 12, 20, 28
    if (s % 8 === 4) {
      this.playNoise(now, 0.11, 0.14, 1400, this.bgmGain);
    }

    // Hi-hat ticks
    if (s % 2 === 0) {
      this.playNoise(now, 0.03, 0.04, 6500, this.bgmGain);
    }
  }

  private playNoise(
    start: number,
    duration: number,
    vol: number,
    filterFreq: number,
    dest: AudioNode
  ) {
    if (!this.ctx) return;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(filterFreq, start);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(start);
    src.stop(start + duration + 0.01);
  }

  public play(kind: SfxKind) {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const dest = this.sfxGain;

    switch (kind) {
      case 'hit_light': {
        this.tone(now, 210, 68, 0.09, 'triangle', 0.36, dest);
        this.playNoise(now, 0.05, 0.18, 1200, dest);
        break;
      }
      case 'hit_heavy': {
        this.tone(now, 165, 38, 0.18, 'sawtooth', 0.45, dest);
        this.tone(now, 95, 32, 0.22, 'sine', 0.5, dest);
        this.playNoise(now, 0.11, 0.28, 700, dest);
        break;
      }
      case 'uppercut': {
        this.tone(now, 180, 740, 0.22, 'sawtooth', 0.32, dest);
        this.playNoise(now, 0.14, 0.22, 1800, dest);
        break;
      }
      case 'dash': {
        this.tone(now, 520, 140, 0.16, 'sawtooth', 0.24, dest);
        this.playNoise(now, 0.14, 0.2, 2200, dest);
        break;
      }
      case 'jump': {
        this.tone(now, 190, 460, 0.12, 'sine', 0.2, dest);
        break;
      }
      case 'parry': {
        // Sekiro-style crisp metallic clang + sub bass time-slow drop
        this.tone(now, 1980, 1420, 0.34, 'triangle', 0.35, dest);
        this.tone(now, 2940, 2280, 0.26, 'sine', 0.28, dest);
        this.tone(now, 3720, 3100, 0.18, 'square', 0.12, dest);
        this.tone(now, 130, 36, 0.28, 'sine', 0.48, dest);
        this.playNoise(now, 0.06, 0.25, 3800, dest);
        break;
      }
      case 'dodge': {
        this.tone(now, 420, 820, 0.09, 'sine', 0.18, dest);
        this.playNoise(now, 0.08, 0.14, 2800, dest);
        break;
      }
      case 'guard_block': {
        this.tone(now, 640, 420, 0.11, 'square', 0.22, dest);
        break;
      }
      case 'guard_break': {
        this.tone(now, 920, 180, 0.32, 'sawtooth', 0.4, dest);
        this.tone(now, 140, 40, 0.3, 'sine', 0.5, dest);
        this.playNoise(now, 0.2, 0.3, 900, dest);
        break;
      }
      case 'player_hit': {
        this.tone(now, 140, 48, 0.18, 'sawtooth', 0.42, dest);
        this.playNoise(now, 0.1, 0.26, 500, dest);
        break;
      }
      case 'laser': {
        this.tone(now, 1400, 340, 0.14, 'sawtooth', 0.22, dest);
        break;
      }
      case 'shuriken': {
        this.tone(now, 1100, 620, 0.08, 'triangle', 0.18, dest);
        this.playNoise(now, 0.05, 0.12, 3400, dest);
        break;
      }
      case 'explosion': {
        this.tone(now, 110, 26, 0.45, 'sawtooth', 0.55, dest);
        this.playNoise(now, 0.42, 0.38, 250, dest);
        break;
      }
      case 'pickup': {
        this.tone(now, 523.25, 659.25, 0.1, 'triangle', 0.25, dest);
        this.tone(now + 0.08, 659.25, 1046.5, 0.16, 'triangle', 0.25, dest);
        break;
      }
      case 'overdrive': {
        this.tone(now, 220, 880, 0.35, 'sawtooth', 0.38, dest);
        this.tone(now + 0.12, 440, 1320, 0.4, 'triangle', 0.32, dest);
        this.tone(now + 0.05, 95, 34, 0.5, 'sine', 0.55, dest);
        this.playNoise(now + 0.1, 0.35, 0.3, 1200, dest);
        break;
      }
      case 'boss_warning': {
        for (let i = 0; i < 3; i++) {
          this.tone(now + i * 0.26, 360, 180, 0.2, 'sawtooth', 0.32, dest);
        }
        break;
      }
      case 'thunder': {
        this.tone(now, 88, 28, 0.65, 'sawtooth', 0.35, dest);
        this.playNoise(now, 0.6, 0.28, 180, dest);
        break;
      }
      case 'stage_clear': {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((n, idx) => {
          this.tone(now + idx * 0.1, n, n, 0.26, 'triangle', 0.28, dest);
        });
        break;
      }
    }
  }

  private tone(
    start: number,
    f1: number,
    f2: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    dest: AudioNode
  ) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, start);
    if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), start + dur);
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }
}
