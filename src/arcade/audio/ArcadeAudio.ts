import { DEFAULT_ARCADE_SETTINGS } from '../storage';
import { ArcadeSettings, GameId } from '../types';

interface ThemePattern {
  bpm: number;
  bass: number[];
  lead: number[];
  waveLead: OscillatorType;
  waveBass: OscillatorType;
}

function midiToFreq(m: number): number {
  return 440 * Math.pow(2, (m - 69) / 12);
}

const DEFAULT_PATTERN: ThemePattern = {
  bpm: 120,
  bass: [45, 0, 45, 0, 48, 0, 50, 0, 43, 0, 43, 0, 41, 0, 43, 0],
  lead: [69, 0, 72, 76, 0, 74, 72, 0, 67, 0, 71, 74, 0, 72, 69, 0],
  waveLead: 'triangle',
  waveBass: 'sine',
};

const THEMES: Partial<Record<GameId | 'lobby', ThemePattern>> = {
  lobby: {
    bpm: 112,
    bass: [45, 0, 45, 0, 48, 0, 50, 0, 43, 0, 43, 0, 41, 0, 43, 0],
    lead: [69, 0, 72, 76, 0, 74, 72, 0, 67, 0, 71, 74, 0, 72, 69, 0],
    waveLead: 'sine',
    waveBass: 'sine',
  },
  stickman_soccer: {
    bpm: 132,
    bass: [38, 0, 41, 0, 43, 0, 45, 0, 36, 0, 39, 0, 41, 0, 43, 45],
    lead: [62, 0, 65, 69, 62, 0, 70, 69, 60, 0, 63, 67, 65, 64, 62, 0],
    waveLead: 'triangle',
    waveBass: 'triangle',
  },
  lava_tiles: {
    bpm: 136,
    bass: [40, 0, 47, 0, 40, 0, 46, 47, 43, 0, 50, 0, 41, 0, 48, 0],
    lead: [64, 67, 71, 0, 72, 71, 67, 64, 67, 71, 74, 0, 72, 69, 67, 0],
    waveLead: 'triangle',
    waveBass: 'sine',
  },
  temple_relics: {
    bpm: 122,
    bass: [48, 0, 0, 48, 43, 0, 0, 43, 45, 0, 0, 45, 41, 0, 43, 47],
    lead: [72, 76, 79, 0, 76, 79, 83, 0, 76, 79, 81, 79, 77, 74, 72, 0],
    waveLead: 'sine',
    waveBass: 'triangle',
  },
  ice_cream_bumpers: {
    bpm: 128,
    bass: [40, 0, 43, 0, 45, 0, 47, 0, 43, 0, 45, 0, 40, 43, 45, 47],
    lead: [64, 67, 71, 76, 74, 71, 67, 0, 69, 72, 76, 79, 76, 74, 71, 0],
    waveLead: 'triangle',
    waveBass: 'triangle',
  },
};

export class ArcadeAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private currentTheme: GameId | 'lobby' = 'lobby';
  private musicEnabled = true;
  private timerId: number | null = null;
  private step = 0;

  private settings: ArcadeSettings = { ...DEFAULT_ARCADE_SETTINGS };

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.connect(this.masterGain);

      const sr = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, sr, sr);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      this.applySettings(this.settings);
      this.startLoop();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public applySettings(s: ArcadeSettings): void {
    this.settings = s;
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(s.muted ? 0 : s.masterVolume, now, 0.03);
    // Keep background groove subtle & pleasant so SFX shine cleanly
    this.musicGain.gain.setTargetAtTime(this.musicEnabled ? s.musicVolume * 0.45 : 0, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(s.sfxVolume, now, 0.03);
  }

  public setTheme(theme: GameId | 'lobby', playing = true): void {
    this.currentTheme = theme;
    this.musicEnabled = playing;
    this.step = 0;
    this.applySettings(this.settings);
  }

  private startLoop(): void {
    if (this.timerId !== null) window.clearTimeout(this.timerId);
    const tick = () => {
      const theme = THEMES[this.currentTheme] ?? DEFAULT_PATTERN;
      const stepMs = (60 / theme.bpm / 4) * 1000;
      if (this.ctx && this.musicGain && this.musicEnabled && !this.settings.muted && this.ctx.state === 'running') {
        this.playMusicStep(theme);
      }
      this.step = (this.step + 1) % 16;
      this.timerId = window.setTimeout(tick, stepMs);
    };
    this.timerId = window.setTimeout(tick, 120);
  }

  private playMusicStep(theme: ThemePattern): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;

    const bassMidi = theme.bass[this.step];
    if (bassMidi > 0) {
      const o = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 340;
      const g = this.ctx.createGain();
      o.type = theme.waveBass;
      o.frequency.value = midiToFreq(bassMidi);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.065, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      o.connect(lp);
      lp.connect(g);
      g.connect(this.musicGain);
      o.start(now);
      o.stop(now + 0.17);
    }

    const leadMidi = theme.lead[this.step];
    if (leadMidi > 0) {
      const o = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1800;
      const g = this.ctx.createGain();
      o.type = theme.waveLead;
      o.frequency.value = midiToFreq(leadMidi);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.036, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      o.connect(lp);
      lp.connect(g);
      g.connect(this.musicGain);
      o.start(now);
      o.stop(now + 0.24);
    }

    if (this.step % 4 === 0) {
      const k = this.ctx.createOscillator();
      const kg = this.ctx.createGain();
      k.type = 'sine';
      k.frequency.setValueAtTime(115, now);
      k.frequency.exponentialRampToValueAtTime(42, now + 0.08);
      kg.gain.setValueAtTime(0.085, now);
      kg.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      k.connect(kg);
      kg.connect(this.musicGain);
      k.start(now);
      k.stop(now + 0.1);
    } else if (this.step % 2 === 1 && this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 6200;
      bp.Q.value = 2;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.015, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(this.musicGain);
      n.start(now);
      n.stop(now + 0.035);
    }
  }

  /** Crisp warm tactile button pop */
  public playUiClick(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(520, now);
    o.frequency.exponentialRampToValueAtTime(840, now + 0.038);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    o.connect(g);
    g.connect(this.sfxGain);
    o.start(now);
    o.stop(now + 0.05);
  }

  /** Crisp 990 Hz countdown tick matching the reference video (with soft 3rd harmonic bite) */
  public playCountdownTick(step: 3 | 2 | 1 = 3): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const base = 990;
    // Slight rising energy only subtly keeps 3-2-1 tight and punchy like the video
    const f = step === 1 ? base * 1.01 : base;
    this.toneAt(f, f * 0.992, 0.125, 'sine', 0.24, now);
    this.toneAt(f * 3, f * 2.98, 0.075, 'triangle', 0.06, now);
  }

  /** Bright high-energy GO! start chime matching the reference video's octave-up ring */
  public playCountdownGo(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.toneAt(1320, 1980, 0.11, 'triangle', 0.2, now);
    this.toneAt(1980, 1980, 0.22, 'sine', 0.22, now + 0.02);
    this.toneAt(2760, 2800, 0.2, 'sine', 0.11, now + 0.03);
  }

  /** Realistic straining "mhm / hmph!" vocal grunt + rope stretch for Tug of War */
  public playRopeGrunt(player: 1 | 2 = 1): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const baseFreq = player === 1 ? 132 + Math.random() * 14 : 168 + Math.random() * 18;

    // Glottal pulse oscillator through dual vocal-tract formants ("mhm!")
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(baseFreq * 0.92, now);
    osc.frequency.linearRampToValueAtTime(baseFreq * 1.12, now + 0.05);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.78, now + 0.14);

    const formant1 = this.ctx.createBiquadFilter();
    formant1.type = 'bandpass';
    formant1.frequency.setValueAtTime(420, now);
    formant1.Q.value = 3.2;

    const formant2 = this.ctx.createBiquadFilter();
    formant2.type = 'bandpass';
    formant2.frequency.setValueAtTime(1150, now);
    formant2.Q.value = 4.0;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.24, now + 0.022);
    env.gain.setValueAtTime(0.16, now + 0.065);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.155);

    osc.connect(formant1);
    osc.connect(formant2);
    formant1.connect(env);
    formant2.connect(env);
    env.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + 0.16);

    // Subtle taut rope fiber creak
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(750 + Math.random() * 200, now);
      bp.Q.value = 6;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.05, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(this.sfxGain);
      n.start(now);
      n.stop(now + 0.09);
    }
  }

  /** Crisp hollow ping-pong "pok!" */
  public playPaddleHit(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(860 + Math.random() * 80, now);
    o.frequency.exponentialRampToValueAtTime(340, now + 0.055);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    o.connect(g);
    g.connect(this.sfxGain);
    o.start(now);
    o.stop(now + 0.07);
  }

  /** Crisp acrylic puck/mallet "clack!" */
  public playHockeyClack(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(320, now);
    o.frequency.exponentialRampToValueAtTime(110, now + 0.06);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    o.connect(g);
    g.connect(this.sfxGain);
    o.start(now);
    o.stop(now + 0.08);

    this.toneAt(1400, 680, 0.025, 'triangle', 0.14, now);
  }

  /** Warm wooden board / chess piece placement thud */
  public playWoodTap(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.toneAt(260, 120, 0.055, 'sine', 0.24, now);
    this.toneAt(640, 290, 0.025, 'triangle', 0.11, now);
  }

  /** Crisp hyper-realistic wheel-peg clack for the 1–9 Number Wheel */
  public playSpinnerTick(stepIndex = 0, intensity = 1): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const gainScale = Math.max(0.35, Math.min(1.4, intensity));
    const pitch = 620 + (stepIndex % 9) * 34;
    this.toneAt(pitch * 1.15, pitch * 0.55, 0.028, 'triangle', 0.14 * gainScale, now);
    this.toneAt(240, 115, 0.024, 'sine', 0.12 * gainScale, now);
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2600, now);
      bp.Q.value = 2.4;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.11 * gainScale, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
      n.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      n.start(now);
      n.stop(now + 0.025);
    }
  }

  /** Knife thunk into wood target */
  public playKnifeThunk(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.toneAt(190, 72, 0.09, 'triangle', 0.28, now);
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1100;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      n.connect(lp);
      lp.connect(g);
      g.connect(this.sfxGain);
      n.start(now);
      n.stop(now + 0.06);
    }
  }

  /** Snappy hand slap or soccer kick thump */
  public playSlap(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    this.toneAt(280, 95, 0.08, 'sine', 0.26, now);
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1900, now);
    bp.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    n.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    n.start(now);
    n.stop(now + 0.1);
  }

  public playDash(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(750, now);
    bp.frequency.exponentialRampToValueAtTime(2200, now + 0.12);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.15);
  }

  public playHit(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.toneAt(210, 68, 0.11, 'triangle', 0.28, now);
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 950;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.15, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      n.connect(lp);
      lp.connect(g);
      g.connect(this.sfxGain);
      n.start(now);
      n.stop(now + 0.09);
    }
  }

  public playJump(): void {
    this.tone(240, 520, 0.11, 'sine', 0.15);
  }

  public playBombPlace(): void {
    this.playWoodTap();
  }

  public playExplosion(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    this.toneAt(118, 28, 0.36, 'triangle', 0.36, now);
    this.toneAt(72, 24, 0.24, 'sine', 0.32, now);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1600, now);
    lp.frequency.exponentialRampToValueAtTime(140, now + 0.38);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.38, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.42);
  }

  public playPaintSplash(): void {
    this.tone(360, 740, 0.09, 'sine', 0.14);
  }

  public playGravityFlip(): void {
    this.tone(240, 680, 0.24, 'triangle', 0.14);
  }

  public playCoin(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.toneAt(987.77, 987.77, 0.06, 'sine', 0.16, now);
    this.toneAt(1318.5, 1318.5, 0.13, 'sine', 0.16, now + 0.055);
  }

  public playLaser(): void {
    this.tone(820, 280, 0.1, 'triangle', 0.16);
  }

  public playGoal(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.toneAt(110, 46, 0.22, 'sine', 0.28, now);
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.toneAt(f, f * 1.02, 0.18, 'triangle', 0.17, now + i * 0.06);
    });
  }

  public playEliminate(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.toneAt(360, 74, 0.3, 'triangle', 0.28, now);
    this.toneAt(135, 42, 0.18, 'sine', 0.26, now);
  }

  public playScore(): void {
    this.playCoin();
  }

  public playBounce(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.toneAt(520 + Math.random() * 60, 210, 0.065, 'triangle', 0.22, now);
    this.toneAt(185, 92, 0.045, 'sine', 0.16, now);
  }

  /** Punchy body-check / bumper slam for 3P and 4P physics collisions */
  public playHeavyClash(intensity = 1): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const k = Math.max(0.5, Math.min(1.5, intensity));
    this.toneAt(165 * k, 46, 0.12, 'sine', 0.3 * k, now);
    this.toneAt(420 * k, 130, 0.075, 'triangle', 0.22 * k, now);
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450, now);
      bp.Q.value = 1.6;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.2 * k, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      n.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      n.start(now);
      n.stop(now + 0.09);
    }
  }

  public playDailyReward(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [587.33, 739.99, 880, 1174.66, 1479.98].forEach((f, i) => {
      this.toneAt(f, f * 1.01, 0.22, 'triangle', 0.16, now + i * 0.065);
    });
  }

  public playShoot(): void {
    this.playLaser();
  }

  public playPowerup(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((f, i) => {
      this.toneAt(f, f * 1.03, 0.09, 'sine', 0.14, now + i * 0.05);
    });
  }

  public playVictory(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      this.toneAt(f, f, 0.22, 'triangle', 0.16, now + i * 0.08);
    });
  }

  /** Grand championship fanfare for 7-Game Party Cup winner podium */
  public playCupFanfare(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const notes: [number, number, number][] = [
      [523.25, 0, 0.12],
      [659.25, 0.1, 0.12],
      [783.99, 0.2, 0.12],
      [1046.5, 0.32, 0.24],
      [783.99, 0.52, 0.12],
      [1046.5, 0.64, 0.45],
      [1318.5, 0.64, 0.45],
    ];
    notes.forEach(([f, offset, dur]) => {
      this.toneAt(f, f * 1.005, dur, 'triangle', 0.16, now + offset);
    });
  }

  /** Satisfying wooden bowling pins clatter */
  public playPinCrash(count = 5): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const hits = Math.min(8, Math.max(2, count));
    for (let i = 0; i < hits; i++) {
      const t = now + i * 0.036 + Math.random() * 0.02;
      this.toneAt(420 + Math.random() * 480, 180 + Math.random() * 120, 0.09, 'triangle', 0.15, t);
    }
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1600, now);
      bp.Q.value = 1.6;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(Math.min(0.32, 0.1 + count * 0.022), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      n.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      n.start(now);
      n.stop(now + 0.26);
    }
  }

  /** Crisp dartboard thud */
  public playDartStick(isBullseye = false): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.toneAt(240, 82, 0.065, 'sine', 0.26, now);
    if (isBullseye) {
      this.toneAt(1046.5, 1318.5, 0.18, 'triangle', 0.18, now + 0.04);
      this.toneAt(1567.98, 1567.98, 0.24, 'sine', 0.14, now + 0.1);
    }
  }

  /** Authentic referee pea-whistle burst for duel GO! */
  public playWhistle(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const carrier = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const gain = this.ctx.createGain();

    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(2650, now);
    carrier.frequency.linearRampToValueAtTime(2860, now + 0.05);
    carrier.frequency.linearRampToValueAtTime(2740, now + 0.34);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(42, now);
    lfoGain.gain.setValueAtTime(175, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.018);
    gain.gain.setValueAtTime(0.21, now + 0.26);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    lfo.connect(lfoGain);
    lfoGain.connect(carrier.frequency);
    carrier.connect(gain);
    gain.connect(this.sfxGain);

    carrier.start(now);
    lfo.start(now);
    carrier.stop(now + 0.4);
    lfo.stop(now + 0.4);
  }

  /** Punchy cartoon impact crunch for knockouts, collisions, and finish hits */
  public playImpactCrunch(heavy = false): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const startF = heavy ? 175 : 230;
    const dur = heavy ? 0.14 : 0.085;
    this.toneAt(startF, 52, dur, 'triangle', heavy ? 0.34 : 0.24, now);
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(heavy ? 1200 : 1850, now);
      bp.Q.value = 1.8;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(heavy ? 0.24 : 0.15, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      n.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      n.start(now);
      n.stop(now + dur + 0.01);
    }
  }

  /** Bright harmonic score pop with subtle combo lift */
  public playScorePop(combo = 0): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const lift = Math.pow(1.06, Math.min(8, Math.max(0, combo)));
    this.toneAt(660 * lift, 880 * lift, 0.075, 'sine', 0.17, now);
    this.toneAt(990 * lift, 1320 * lift, 0.11, 'triangle', 0.12, now + 0.04);
  }

  private tone(
    startFreq: number,
    endFreq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    this.toneAt(startFreq, endFreq, dur, type, vol, this.ctx.currentTime);
  }

  private toneAt(
    startFreq: number,
    endFreq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    when: number,
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(startFreq, when);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), when + dur);
    g.gain.setValueAtTime(0.001, when);
    g.gain.linearRampToValueAtTime(vol, when + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, when + dur);
    o.connect(g);
    g.connect(this.sfxGain);
    o.start(when);
    o.stop(when + dur + 0.015);
  }

  public dispose(): void {
    if (this.timerId !== null) window.clearTimeout(this.timerId);
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
