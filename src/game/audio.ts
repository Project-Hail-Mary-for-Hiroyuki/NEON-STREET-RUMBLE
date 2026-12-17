export type SfxKind =
  | 'hit_light'
  | 'hit_heavy'
  | 'grab'
  | 'knee'
  | 'throw'
  | 'katana'
  | 'uppercut'
  | 'dash'
  | 'jump'
  | 'megacrash'
  | 'guard_block'
  | 'just_guard'
  | 'player_hit'
  | 'prop_break'
  | 'car_hit'
  | 'explosion'
  | 'pickup'
  | 'coin'
  | 'boss_warning'
  | 'ko'
  | 'stage_clear';

export type BgmMode = 'stage1' | 'stage2' | 'bonus' | 'boss';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private muted = false;
  private bgmVolume = 0.34;
  private sfxVolume = 0.72;
  private bgmTimer: number | null = null;
  private step = 0;
  private bgmMode: BgmMode = 'stage1';
  private running = false;

  public unlock() {
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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

  public setBgmMode(mode: BgmMode) {
    if (this.bgmMode === mode) return;
    this.bgmMode = mode;
    if (this.running) {
      this.stopBgm();
      this.startBgm();
    }
  }

  public startBgm() {
    this.unlock();
    if (this.running) return;
    this.running = true;
    const bpmMap: Record<BgmMode, number> = {
      stage1: 128,
      stage2: 138,
      bonus: 148,
      boss: 150,
    };
    const bpm = bpmMap[this.bgmMode];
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

    // 1992 Capcom CPS-1 / SFC Final Fight inspired FM-synth grooves
    const bassTables: Record<BgmMode, number[]> = {
      stage1: [82.41, 82.41, 98.0, 82.41, 110.0, 98.0, 82.41, 73.42, 65.41, 65.41, 73.42, 82.41, 98.0, 98.0, 110.0, 98.0],
      stage2: [73.42, 73.42, 87.31, 73.42, 98.0, 98.0, 110.0, 98.0, 87.31, 87.31, 98.0, 87.31, 73.42, 82.41, 87.31, 65.41],
      bonus: [110.0, 110.0, 130.81, 146.83, 164.81, 146.83, 130.81, 110.0, 98.0, 98.0, 110.0, 130.81, 146.83, 164.81, 196.0, 146.83],
      boss: [73.42, 73.42, 77.78, 73.42, 87.31, 73.42, 110.0, 103.83, 73.42, 73.42, 98.0, 87.31, 77.78, 73.42, 69.3, 65.41],
    };

    const leadTables: Record<BgmMode, number[]> = {
      stage1: [329.63, 0, 392.0, 440.0, 493.88, 0, 440.0, 392.0, 329.63, 293.66, 329.63, 0, 392.0, 440.0, 523.25, 493.88],
      stage2: [293.66, 349.23, 440.0, 0, 523.25, 440.0, 392.0, 349.23, 293.66, 0, 349.23, 392.0, 440.0, 523.25, 587.33, 523.25],
      bonus: [440.0, 523.25, 587.33, 659.25, 587.33, 523.25, 440.0, 0, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 659.25, 587.33],
      boss: [293.66, 311.13, 440.0, 466.16, 440.0, 349.23, 311.13, 293.66, 587.33, 0, 466.16, 440.0, 349.23, 311.13, 349.23, 293.66],
    };

    // Slap-style FM bass
    const bassFreq = bassTables[this.bgmMode][Math.floor(s / 2) % 16];
    if (s % 2 === 0) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(bassFreq, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(this.bgmMode === 'boss' ? 1100 : 820, now);
      filter.frequency.exponentialRampToValueAtTime(160, now + 0.14);
      gain.gain.setValueAtTime(0.26, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmGain);
      osc.start(now);
      osc.stop(now + 0.17);
    }

    // Arcade brass/square melody lead
    const leadFreq = leadTables[this.bgmMode][Math.floor(s / 2) % 16];
    if (s % 2 === 0 && leadFreq > 0) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = this.bgmMode === 'boss' ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(leadFreq, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200, now);
      gain.gain.setValueAtTime(0.085, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmGain);
      osc.start(now);
      osc.stop(now + 0.19);
    }

    // Kick drum
    if (s % 4 === 0 || (this.bgmMode === 'stage2' && s % 16 === 10)) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.11);
      gain.gain.setValueAtTime(0.4, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(this.bgmGain);
      osc.start(now);
      osc.stop(now + 0.13);
    }

    // Punchy arcade snare
    if (s % 8 === 4) {
      this.playNoise(now, 0.1, 0.16, 1300, this.bgmGain);
      this.tone(now, 210, 120, 0.06, 'triangle', 0.12, this.bgmGain);
    }

    // Hi-hat / subway rail chug
    if (s % 2 === 1) {
      this.playNoise(now, 0.028, this.bgmMode === 'stage2' ? 0.07 : 0.045, 6200, this.bgmGain);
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
        // Classic crisp Capcom slap-punch impact
        this.tone(now, 260, 62, 0.08, 'triangle', 0.44, dest);
        this.playNoise(now, 0.055, 0.28, 950, dest);
        break;
      }
      case 'hit_heavy': {
        this.tone(now, 185, 34, 0.18, 'sawtooth', 0.52, dest);
        this.tone(now, 105, 28, 0.22, 'sine', 0.58, dest);
        this.playNoise(now, 0.12, 0.36, 620, dest);
        break;
      }
      case 'grab': {
        this.tone(now, 140, 210, 0.07, 'square', 0.22, dest);
        this.playNoise(now, 0.04, 0.14, 1500, dest);
        break;
      }
      case 'knee': {
        this.tone(now, 220, 52, 0.11, 'sawtooth', 0.46, dest);
        this.playNoise(now, 0.07, 0.26, 800, dest);
        break;
      }
      case 'throw': {
        this.tone(now, 460, 130, 0.22, 'sawtooth', 0.34, dest);
        this.playNoise(now, 0.16, 0.22, 1600, dest);
        break;
      }
      case 'katana': {
        this.tone(now, 2100, 680, 0.12, 'sawtooth', 0.32, dest);
        this.tone(now, 3200, 1400, 0.09, 'triangle', 0.24, dest);
        this.playNoise(now, 0.08, 0.26, 3600, dest);
        break;
      }
      case 'uppercut': {
        this.tone(now, 180, 820, 0.22, 'sawtooth', 0.36, dest);
        this.playNoise(now, 0.14, 0.24, 1800, dest);
        break;
      }
      case 'dash': {
        this.tone(now, 540, 150, 0.15, 'sawtooth', 0.26, dest);
        this.playNoise(now, 0.13, 0.22, 2200, dest);
        break;
      }
      case 'jump': {
        this.tone(now, 200, 480, 0.11, 'sine', 0.22, dest);
        break;
      }
      case 'megacrash': {
        this.tone(now, 240, 920, 0.26, 'sawtooth', 0.42, dest);
        this.tone(now + 0.06, 480, 180, 0.28, 'square', 0.28, dest);
        this.playNoise(now, 0.26, 0.32, 1400, dest);
        break;
      }
      case 'guard_block': {
        this.tone(now, 740, 380, 0.09, 'square', 0.28, dest);
        this.playNoise(now, 0.05, 0.18, 2600, dest);
        break;
      }
      case 'just_guard': {
        this.tone(now, 1860, 1320, 0.28, 'triangle', 0.38, dest);
        this.tone(now, 2790, 2240, 0.22, 'sine', 0.3, dest);
        this.tone(now, 140, 42, 0.22, 'sine', 0.44, dest);
        this.playNoise(now, 0.06, 0.22, 3600, dest);
        break;
      }
      case 'player_hit': {
        this.tone(now, 145, 44, 0.19, 'sawtooth', 0.46, dest);
        this.playNoise(now, 0.11, 0.28, 520, dest);
        break;
      }
      case 'prop_break': {
        this.tone(now, 160, 46, 0.2, 'square', 0.36, dest);
        this.playNoise(now, 0.18, 0.34, 700, dest);
        break;
      }
      case 'car_hit': {
        // Metallic crunch + glass shatter
        this.tone(now, 420, 95, 0.14, 'square', 0.38, dest);
        this.tone(now, 1650, 840, 0.09, 'triangle', 0.24, dest);
        this.playNoise(now, 0.12, 0.34, 2400, dest);
        break;
      }
      case 'explosion': {
        this.tone(now, 115, 24, 0.48, 'sawtooth', 0.58, dest);
        this.playNoise(now, 0.45, 0.42, 220, dest);
        break;
      }
      case 'pickup': {
        this.tone(now, 523.25, 659.25, 0.09, 'triangle', 0.3, dest);
        this.tone(now + 0.08, 659.25, 1046.5, 0.16, 'triangle', 0.3, dest);
        break;
      }
      case 'coin': {
        this.tone(now, 987.77, 987.77, 0.07, 'square', 0.22, dest);
        this.tone(now + 0.07, 1318.51, 1318.51, 0.22, 'square', 0.22, dest);
        break;
      }
      case 'boss_warning': {
        for (let i = 0; i < 3; i++) {
          this.tone(now + i * 0.25, 390, 190, 0.19, 'sawtooth', 0.36, dest);
        }
        break;
      }
      case 'ko': {
        this.tone(now, 320, 58, 0.42, 'sawtooth', 0.46, dest);
        this.playNoise(now, 0.24, 0.32, 420, dest);
        break;
      }
      case 'stage_clear': {
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
        notes.forEach((n, idx) => {
          this.tone(now + idx * 0.095, n, n, 0.24, 'square', 0.2, dest);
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
