import { MusicTrackSlot } from '../types';
import { DEFAULT_MUSIC_SLOTS } from './tracks';

interface SynthSongPattern {
  chords: number[][]; // MIDI note arrays per bar (4 bars)
  bass: number[]; // 16-step MIDI note offsets (or 0 for rest)
  lead: number[]; // 16-step MIDI notes (0 for rest)
  waveLead: OscillatorType;
  waveBass: OscillatorType;
  hasDrums: boolean;
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const SONG_PATTERNS: Record<MusicTrackSlot['synthPreset'], SynthSongPattern> = {
  // Zara Larsson - Midnight Sun inspired shimmering upbeat synth-pop
  midnight_sun: {
    chords: [
      [57, 60, 64, 69], // Am7
      [53, 57, 60, 64], // Fmaj7
      [60, 64, 67, 71], // Cmaj7
      [55, 59, 62, 67], // G6
    ],
    bass: [45, 0, 45, 45, 41, 0, 41, 41, 48, 0, 48, 48, 43, 0, 43, 47],
    lead: [72, 0, 76, 79, 76, 0, 72, 74, 76, 0, 79, 81, 79, 76, 74, 0],
    waveLead: 'sawtooth',
    waveBass: 'triangle',
    hasDrums: true,
  },
  // Weezer - Say It Ain't So inspired gritty 90s alt-rock
  weezer_alt: {
    chords: [
      [51, 55, 58], // Eb
      [55, 59, 62], // G
      [48, 51, 55], // Cm
      [56, 60, 63], // Ab
    ],
    bass: [39, 39, 0, 39, 43, 43, 0, 43, 36, 36, 0, 36, 44, 44, 43, 41],
    lead: [63, 67, 70, 0, 67, 71, 74, 0, 60, 63, 67, 70, 68, 67, 63, 0],
    waveLead: 'square',
    waveBass: 'sawtooth',
    hasDrums: true,
  },
  // Taylor Swift - Midnight Haze shimmering 80s synth-pop
  taylor_synth: {
    chords: [
      [60, 64, 67], // C
      [55, 59, 62], // G
      [57, 60, 64], // Am
      [53, 57, 60], // F
    ],
    bass: [48, 48, 48, 48, 43, 43, 43, 43, 45, 45, 45, 45, 41, 41, 41, 43],
    lead: [72, 74, 76, 0, 74, 71, 67, 0, 72, 76, 79, 76, 74, 72, 69, 0],
    waveLead: 'triangle',
    waveBass: 'sawtooth',
    hasDrums: true,
  },
  // Sabrina Carpenter - Nu-disco funky Rhodes pop
  sabrina_pop: {
    chords: [
      [57, 60, 64, 67], // Am7
      [50, 53, 57, 60], // Dm7
      [55, 59, 62, 65], // G7
      [60, 64, 67, 71], // Cmaj7
    ],
    bass: [45, 0, 48, 45, 38, 0, 41, 45, 43, 0, 47, 43, 48, 0, 47, 45],
    lead: [76, 0, 72, 76, 77, 0, 74, 72, 74, 0, 71, 74, 76, 79, 76, 0],
    waveLead: 'sine',
    waveBass: 'triangle',
    hasDrums: true,
  },
  // Weezer - Buddy Holly crunchy upbeat power-pop
  weezer_power: {
    chords: [
      [56, 60, 63], // Ab
      [58, 62, 65], // Bb
      [51, 55, 58], // Eb
      [53, 56, 60], // Fm
    ],
    bass: [44, 44, 44, 44, 46, 46, 46, 46, 39, 39, 39, 39, 41, 41, 43, 44],
    lead: [68, 72, 75, 74, 75, 74, 70, 0, 67, 70, 75, 72, 68, 70, 68, 0],
    waveLead: 'sawtooth',
    waveBass: 'square',
    hasDrums: true,
  },
  campus_lofi: {
    chords: [
      [53, 57, 60, 64],
      [52, 55, 59, 62],
      [50, 53, 57, 60],
      [48, 52, 55, 59],
    ],
    bass: [41, 0, 0, 41, 40, 0, 0, 40, 38, 0, 0, 38, 36, 0, 38, 0],
    lead: [69, 0, 72, 0, 71, 0, 67, 0, 65, 0, 69, 0, 64, 0, 0, 0],
    waveLead: 'sine',
    waveBass: 'sine',
    hasDrums: false,
  },
  after_hours: {
    chords: [
      [45, 48, 52],
      [44, 47, 52],
      [41, 45, 48],
      [40, 44, 47],
    ],
    bass: [33, 0, 0, 0, 32, 0, 0, 0, 29, 0, 0, 0, 28, 0, 0, 0],
    lead: [64, 0, 0, 60, 0, 59, 0, 0, 60, 0, 0, 57, 0, 56, 0, 0],
    waveLead: 'sine',
    waveBass: 'triangle',
    hasDrums: false,
  },
  red_lockdown: {
    chords: [
      [38, 44, 45],
      [38, 41, 45],
      [36, 42, 43],
      [38, 44, 45],
    ],
    bass: [26, 26, 0, 26, 26, 0, 29, 26, 24, 24, 0, 24, 26, 27, 26, 24],
    lead: [50, 0, 56, 0, 57, 0, 50, 0, 48, 0, 54, 0, 50, 0, 53, 0],
    waveLead: 'sawtooth',
    waveBass: 'sawtooth',
    hasDrums: true,
  },
  corridor_piano: {
    chords: [
      [50, 53, 57],
      [46, 50, 53],
      [48, 52, 55],
      [45, 49, 52],
    ],
    bass: [38, 0, 0, 0, 34, 0, 0, 0, 36, 0, 0, 0, 33, 0, 0, 0],
    lead: [74, 0, 69, 0, 70, 0, 65, 0, 72, 0, 67, 0, 69, 0, 64, 0],
    waveLead: 'sine',
    waveBass: 'sine',
    hasDrums: false,
  },
  custom_ambient: {
    chords: [
      [52, 55, 59, 62],
      [48, 52, 55, 59],
      [50, 54, 57, 60],
      [47, 50, 54, 57],
    ],
    bass: [40, 0, 40, 0, 36, 0, 36, 0, 38, 0, 38, 0, 35, 0, 35, 0],
    lead: [71, 0, 74, 0, 72, 0, 67, 0, 69, 0, 74, 0, 71, 0, 0, 0],
    waveLead: 'triangle',
    waveBass: 'sine',
    hasDrums: true,
  },
};

function makeDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
  const nSamples = 256;
  const buffer = new ArrayBuffer(nSamples * 4);
  const curve = new Float32Array(buffer);
  const k = amount * 120;
  for (let i = 0; i < nSamples; i++) {
    const x = (i * 2) / nSamples - 1;
    if (k <= 0.01) {
      curve[i] = x;
    } else {
      curve[i] = ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
    }
  }
  return curve;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private musicShaper: WaveShaperNode | null = null;
  private musicOutputGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private staticGain: GainNode | null = null;
  private staticSource: AudioBufferSourceNode | null = null;
  private ambientBuzzGain: GainNode | null = null;
  private ambientBuzzOsc: OscillatorNode | null = null;

  private slots: MusicTrackSlot[] = DEFAULT_MUSIC_SLOTS.map((s) => ({ ...s }));
  private activeSlotIndex = 0;
  private musicPlaying = true;
  private musicMuted = false;

  private masterVolume = 0.85;
  private musicVolume = 0.72;
  private sfxVolume = 0.85;

  private distortionLevel = 0; // 0..1 based on monster proximity
  private targetDistortion = 0;
  private glitchCooldown = 0;
  private stepTimer: number | null = null;
  private stepIndex = 0;
  private barIndex = 0;

  private audioElements = new Map<number, HTMLAudioElement>();
  private mediaSources = new Map<number, MediaElementAudioSourceNode>();
  private noiseBuffer: AudioBuffer | null = null;
  private listeners = new Set<() => void>();

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    this.listeners.forEach((fn) => fn());
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVolume;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;
      this.sfxGain.connect(this.masterGain);

      // Music DSP Chain: musicBus -> musicShaper -> musicFilter -> musicOutputGain -> masterGain
      this.musicBus = this.ctx.createGain();
      this.musicShaper = this.ctx.createWaveShaper();
      this.musicShaper.curve = makeDistortionCurve(0);
      this.musicShaper.oversample = '2x';

      this.musicFilter = this.ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 18000;
      this.musicFilter.Q.value = 1.2;

      this.musicOutputGain = this.ctx.createGain();
      this.musicOutputGain.gain.value = this.musicMuted ? 0 : this.musicVolume;

      this.musicBus.connect(this.musicShaper);
      this.musicShaper.connect(this.musicFilter);
      this.musicFilter.connect(this.musicOutputGain);
      this.musicOutputGain.connect(this.masterGain);

      // Create shared noise buffer for static, footsteps, breath, wind
      const sr = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, sr * 2, sr);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      // Continuous radio static bed (modulated by proximity)
      this.staticGain = this.ctx.createGain();
      this.staticGain.gain.value = 0;
      const staticFilter = this.ctx.createBiquadFilter();
      staticFilter.type = 'bandpass';
      staticFilter.frequency.value = 2100;
      staticFilter.Q.value = 0.8;
      this.staticSource = this.ctx.createBufferSource();
      this.staticSource.buffer = this.noiseBuffer;
      this.staticSource.loop = true;
      this.staticSource.connect(staticFilter);
      staticFilter.connect(this.staticGain);
      this.staticGain.connect(this.masterGain);
      this.staticSource.start();

      // Subtle 60Hz fluorescent hum
      this.ambientBuzzGain = this.ctx.createGain();
      this.ambientBuzzGain.gain.value = 0;
      this.ambientBuzzOsc = this.ctx.createOscillator();
      this.ambientBuzzOsc.type = 'sawtooth';
      this.ambientBuzzOsc.frequency.value = 60;
      const buzzFilter = this.ctx.createBiquadFilter();
      buzzFilter.type = 'lowpass';
      buzzFilter.frequency.value = 220;
      this.ambientBuzzOsc.connect(buzzFilter);
      buzzFilter.connect(this.ambientBuzzGain);
      this.ambientBuzzGain.connect(this.sfxGain);
      this.ambientBuzzOsc.start();

      this.startSequencer();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    // Resume custom media element if active
    const activeSlot = this.slots[this.activeSlotIndex];
    if (activeSlot.customUrl && this.musicPlaying) {
      const el = this.audioElements.get(this.activeSlotIndex);
      if (el && el.paused) {
        void el.play().catch(() => undefined);
      }
    }
  }

  public setVolumes(master: number, music: number, sfx: number): void {
    this.masterVolume = master;
    this.musicVolume = music;
    this.sfxVolume = sfx;
    if (this.ctx && this.masterGain && this.musicOutputGain && this.sfxGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(master, now, 0.04);
      this.musicOutputGain.gain.setTargetAtTime(
        this.musicMuted || !this.musicPlaying ? 0 : music,
        now,
        0.05,
      );
      this.sfxGain.gain.setTargetAtTime(sfx, now, 0.04);
    }
    this.emit();
  }

  public getSlots(): MusicTrackSlot[] {
    return this.slots;
  }

  public getActiveSlot(): MusicTrackSlot {
    return this.slots[this.activeSlotIndex];
  }

  public getActiveSlotIndex(): number {
    return this.activeSlotIndex;
  }

  public isMusicPlaying(): boolean {
    return this.musicPlaying;
  }

  public isMusicMuted(): boolean {
    return this.musicMuted;
  }

  public getDistortionLevel(): number {
    return this.distortionLevel;
  }

  public selectSlot(index: number): void {
    if (index < 0 || index >= this.slots.length) return;
    // Pause previous custom element
    const prevEl = this.audioElements.get(this.activeSlotIndex);
    if (prevEl) prevEl.pause();

    this.activeSlotIndex = index;
    this.stepIndex = 0;
    this.barIndex = 0;
    this.unlock();

    const nextSlot = this.slots[index];
    if (nextSlot.customUrl && this.musicPlaying) {
      const el = this.audioElements.get(index);
      if (el) {
        el.currentTime = 0;
        void el.play().catch(() => undefined);
      }
    }
    this.emit();
  }

  public togglePlayPause(): void {
    this.musicPlaying = !this.musicPlaying;
    this.unlock();
    const slot = this.slots[this.activeSlotIndex];
    const el = this.audioElements.get(this.activeSlotIndex);
    if (slot.customUrl && el) {
      if (this.musicPlaying) void el.play().catch(() => undefined);
      else el.pause();
    }
    if (this.ctx && this.musicOutputGain) {
      this.musicOutputGain.gain.setTargetAtTime(
        this.musicMuted || !this.musicPlaying ? 0 : this.musicVolume,
        this.ctx.currentTime,
        0.05,
      );
    }
    this.emit();
  }

  public toggleMute(): void {
    this.musicMuted = !this.musicMuted;
    this.unlock();
    if (this.ctx && this.musicOutputGain) {
      this.musicOutputGain.gain.setTargetAtTime(
        this.musicMuted || !this.musicPlaying ? 0 : this.musicVolume,
        this.ctx.currentTime,
        0.04,
      );
    }
    this.emit();
  }

  public importTrackToSlot(slotIndex: number, file: File): void {
    if (slotIndex < 0 || slotIndex >= this.slots.length) return;
    this.unlock();

    const prevUrl = this.slots[slotIndex].customUrl;
    if (prevUrl) {
      URL.revokeObjectURL(prevUrl);
    }

    const url = URL.createObjectURL(file);
    const cleanName = file.name.replace(/\.[^/.]+$/, '');
    this.slots[slotIndex] = {
      ...this.slots[slotIndex],
      customFileName: file.name,
      customUrl: url,
      title: cleanName,
      artist: 'Imported MP3',
    };

    let el = this.audioElements.get(slotIndex);
    if (!el) {
      el = new Audio();
      el.loop = true;
      el.crossOrigin = 'anonymous';
      this.audioElements.set(slotIndex, el);
    }
    el.src = url;

    if (this.ctx && this.musicBus && !this.mediaSources.has(slotIndex)) {
      const srcNode = this.ctx.createMediaElementSource(el);
      srcNode.connect(this.musicBus);
      this.mediaSources.set(slotIndex, srcNode);
    }

    this.selectSlot(slotIndex);
    this.musicPlaying = true;
    void el.play().catch(() => undefined);
    this.emit();
  }

  public clearCustomTrack(slotIndex: number): void {
    const def = DEFAULT_MUSIC_SLOTS[slotIndex];
    const el = this.audioElements.get(slotIndex);
    if (el) el.pause();
    if (this.slots[slotIndex].customUrl) {
      URL.revokeObjectURL(this.slots[slotIndex].customUrl!);
    }
    this.slots[slotIndex] = { ...def };
    this.emit();
  }

  /**
   * Updates real-time proximity distortion based on monster distance (meters)
   * and indoor/outdoor ambient hum.
   */
  public updateProximity(monsterDistance: number, isIndoors: boolean, dt: number): void {
    if (!this.ctx) return;

    // Distance mapping:
    // > 24m -> 0 (clean)
    // 10m..24m -> 0..0.48 (approaching: subtle pitch drift, mild distortion, rising static)
    // < 10m -> 0.48..1.0 (extremely close: heavy distortion, audio glitches, scary static)
    if (monsterDistance >= 24) {
      this.targetDistortion = 0;
    } else if (monsterDistance >= 10) {
      const t = 1 - (monsterDistance - 10) / 14;
      this.targetDistortion = t * 0.48;
    } else {
      const t = 1 - Math.max(0, monsterDistance) / 10;
      this.targetDistortion = 0.48 + t * 0.52;
    }

    // Smooth transition when monster approaches or leaves
    const rate = this.targetDistortion > this.distortionLevel ? 4.0 : 1.8;
    this.distortionLevel += (this.targetDistortion - this.distortionLevel) * Math.min(1, dt * rate);
    const d = this.distortionLevel;

    const now = this.ctx.currentTime;
    if (this.musicShaper) {
      this.musicShaper.curve = makeDistortionCurve(d * d * 0.9);
    }
    if (this.musicFilter) {
      // Darken & add resonant telephone/radio crunch as monster gets close
      const freq = 18000 * Math.pow(1 - d * 0.88, 2) + 450;
      this.musicFilter.frequency.setTargetAtTime(freq, now, 0.06);
      this.musicFilter.Q.setTargetAtTime(1 + d * 6.5, now, 0.06);
    }
    if (this.staticGain) {
      const staticVol = d > 0.08 ? Math.pow(d, 1.4) * 0.24 * this.sfxVolume : 0;
      this.staticGain.gain.setTargetAtTime(staticVol, now, 0.05);
    }

    // Pitch warble on active MP3 element
    const activeEl = this.audioElements.get(this.activeSlotIndex);
    if (activeEl && this.slots[this.activeSlotIndex].customUrl) {
      const warble = d > 0.12 ? Math.sin(performance.now() * 0.008) * d * 0.09 - d * 0.16 : 0;
      activeEl.playbackRate = Math.max(0.65, 1 + warble);
    }

    // Random audio glitch dropouts when monster is close
    this.glitchCooldown -= dt;
    if (d > 0.35 && this.glitchCooldown <= 0 && this.musicOutputGain && !this.musicMuted && this.musicPlaying) {
      this.glitchCooldown = Math.max(0.14, 1.3 - d * 1.1) + Math.random() * 0.5;
      if (Math.random() < d * 0.75) {
        this.musicOutputGain.gain.setValueAtTime(this.musicVolume * 0.08, now);
        this.musicOutputGain.gain.setTargetAtTime(this.musicVolume, now + 0.06, 0.04);
        this.triggerGlitchBurst(d);
      }
    }

    // Fluorescent hum indoors
    if (this.ambientBuzzGain) {
      const hum = isIndoors ? 0.018 + d * 0.03 : 0.004;
      this.ambientBuzzGain.gain.setTargetAtTime(hum, now, 0.2);
    }
  }

  private triggerGlitchBurst(intensity: number): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1200 + Math.random() * 2800;
    bp.Q.value = 4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12 * intensity, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.09);
  }

  private startSequencer(): void {
    if (this.stepTimer !== null) window.clearInterval(this.stepTimer);
    const tick = () => {
      if (!this.ctx || !this.musicBus) return;
      const slot = this.slots[this.activeSlotIndex];
      const stepMs = (60 / slot.bpm / 4) * 1000;

      if (this.musicPlaying && !this.musicMuted && !slot.customUrl && this.ctx.state === 'running') {
        this.playSynthStep(slot.synthPreset);
      }

      this.stepIndex = (this.stepIndex + 1) % 16;
      if (this.stepIndex === 0) {
        this.barIndex = (this.barIndex + 1) % 4;
      }

      this.stepTimer = window.setTimeout(tick, stepMs);
    };
    this.stepTimer = window.setTimeout(tick, 120);
  }

  private playSynthStep(preset: MusicTrackSlot['synthPreset']): void {
    if (!this.ctx || !this.musicBus) return;
    const pattern = SONG_PATTERNS[preset];
    const now = this.ctx.currentTime;
    const d = this.distortionLevel;
    // Pitch detune bend when monster is near
    const detuneCents = d > 0.1 ? (Math.sin(now * 6) * d * 45 - d * 95) : 0;

    // 1. Chord pad on step 0 and 8
    if (this.stepIndex === 0 || this.stepIndex === 8) {
      const chord = pattern.chords[this.barIndex];
      chord.forEach((midi) => {
        if (!this.ctx || !this.musicBus) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = midiToFreq(midi);
        osc.detune.value = detuneCents;
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.045, now + 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
        osc.connect(g);
        g.connect(this.musicBus);
        osc.start(now);
        osc.stop(now + 0.58);
      });
    }

    // 2. Bass note
    const bassNote = pattern.bass[this.stepIndex];
    if (bassNote > 0) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = pattern.waveBass;
      osc.frequency.value = midiToFreq(bassNote);
      osc.detune.value = detuneCents * 0.8;
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(g);
      g.connect(this.musicBus);
      osc.start(now);
      osc.stop(now + 0.24);
    }

    // 3. Lead hook
    const leadNote = pattern.lead[this.stepIndex];
    if (leadNote > 0) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = pattern.waveLead;
      osc.frequency.value = midiToFreq(leadNote);
      osc.detune.value = detuneCents * 1.3;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.055, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(g);
      g.connect(this.musicBus);
      osc.start(now);
      osc.stop(now + 0.3);
    }

    // 4. Drums (Kick on 0, 8; Snare on 4, 12; Hat on even steps)
    if (pattern.hasDrums) {
      if (this.stepIndex % 8 === 0) {
        const kick = this.ctx.createOscillator();
        const kg = this.ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(125, now);
        kick.frequency.exponentialRampToValueAtTime(38, now + 0.12);
        kg.gain.setValueAtTime(0.14, now);
        kg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        kick.connect(kg);
        kg.connect(this.musicBus);
        kick.start(now);
        kick.stop(now + 0.15);
      }
      if ((this.stepIndex === 4 || this.stepIndex === 12) && this.noiseBuffer) {
        const sn = this.ctx.createBufferSource();
        sn.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 1400;
        const sg = this.ctx.createGain();
        sg.gain.setValueAtTime(0.06, now);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        sn.connect(hp);
        hp.connect(sg);
        sg.connect(this.musicBus);
        sn.start(now);
        sn.stop(now + 0.12);
      }
      if (this.stepIndex % 2 === 1 && this.noiseBuffer) {
        const hat = this.ctx.createBufferSource();
        hat.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 6500;
        const hg = this.ctx.createGain();
        hg.gain.setValueAtTime(0.02, now);
        hg.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        hat.connect(hp);
        hp.connect(hg);
        hg.connect(this.musicBus);
        hat.start(now);
        hat.stop(now + 0.045);
      }
    }
  }

  // ==================== SPATIAL & HORROR SFX ====================

  private connectWithPan(node: AudioNode, pan = 0): void {
    if (!this.ctx || !this.sfxGain) return;
    if (typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      node.connect(panner);
      panner.connect(this.sfxGain);
    } else {
      node.connect(this.sfxGain);
    }
  }

  public playFootstep(surface: 'tile' | 'outdoor' | 'stairs', sprinting: boolean, crouching: boolean): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const vol = crouching ? 0.04 : sprinting ? 0.16 : 0.09;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = surface === 'outdoor' ? 520 : surface === 'stairs' ? 1100 : 840;
    filter.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    src.connect(filter);
    filter.connect(g);
    this.connectWithPan(g, 0);
    src.start(now);
    src.stop(now + 0.09);
  }

  public playMonsterFootstep(distance: number, pan: number): void {
    if (!this.ctx || distance > 28) return;
    const now = this.ctx.currentTime;
    const att = Math.max(0, 1 - distance / 28);
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(88, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.18);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32 * att * att, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    this.connectWithPan(g, pan);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playMonsterBreath(distance: number, pan: number): void {
    if (!this.ctx || !this.noiseBuffer || distance > 22) return;
    const now = this.ctx.currentTime;
    const att = Math.max(0, 1 - distance / 22);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(340, now);
    bp.frequency.linearRampToValueAtTime(520, now + 0.35);
    bp.frequency.linearRampToValueAtTime(260, now + 0.8);
    bp.Q.value = 3.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22 * att, now + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
    src.connect(bp);
    bp.connect(g);
    this.connectWithPan(g, pan);
    src.start(now);
    src.stop(now + 0.9);
  }

  public playMonsterShriek(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [190, 265, 410].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx === 0 ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.9, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.65, now + 0.7);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
      osc.connect(g);
      this.connectWithPan(g, 0);
      osc.start(now);
      osc.stop(now + 0.75);
    });
  }

  public playDoorCreak(opening: boolean): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(opening ? 220 : 320, now);
    osc.frequency.linearRampToValueAtTime(opening ? 340 : 185, now + 0.35);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 600;
    bp.Q.value = 5;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(bp);
    bp.connect(g);
    this.connectWithPan(g, 0);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playDoorSlam(distance = 2, pan = 0): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const att = Math.max(0.08, 1 - distance / 30);
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.22);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.35 * att, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(g);
    this.connectWithPan(g, pan);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playFlashlightClick(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.03);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(g);
    this.connectWithPan(g, 0);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  public playPickup(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [587.33, 880].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.09, now + i * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.2);
      osc.connect(g);
      this.connectWithPan(g, 0);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.22);
    });
  }

  public playLockdownAlarm(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.85;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.linearRampToValueAtTime(760, t + 0.35);
      osc.frequency.linearRampToValueAtTime(480, t + 0.72);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1600;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
      osc.connect(lp);
      lp.connect(g);
      this.connectWithPan(g, 0);
      osc.start(t);
      osc.stop(t + 0.76);
    }
  }

  public playJumpscare(intensity = 1): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    [110, 117, 311, 466].forEach((freq) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.45, now + 0.12);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.18 * intensity, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
      osc.connect(g);
      this.connectWithPan(g, 0);
      osc.start(now);
      osc.stop(now + 0.78);
    });
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28 * intensity, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    src.connect(g);
    this.connectWithPan(g, 0);
    src.start(now);
    src.stop(now + 0.58);
  }

  public playDistantScream(pan = 0): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.linearRampToValueAtTime(840, now + 0.15);
    osc.frequency.exponentialRampToValueAtTime(340, now + 1.1);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1100;
    bp.Q.value = 3;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.1);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
    osc.connect(bp);
    bp.connect(g);
    this.connectWithPan(g, pan);
    osc.start(now);
    osc.stop(now + 1.25);
  }

  public playDistantBang(pan = 0): void {
    this.playDoorSlam(16, pan);
  }

  public playWhisper(pan = 0): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1800, now);
    bp.frequency.linearRampToValueAtTime(950, now + 0.6);
    bp.Q.value = 7;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.08, now + 0.18);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
    src.connect(bp);
    bp.connect(g);
    this.connectWithPan(g, pan);
    src.start(now);
    src.stop(now + 0.78);
  }

  public playHeartbeat(intensity = 0.7): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [0, 0.18].forEach((offset, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(i === 0 ? 58 : 48, now + offset);
      osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.14);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.22 * intensity, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.16);
      osc.connect(g);
      this.connectWithPan(g, 0);
      osc.start(now + offset);
      osc.stop(now + offset + 0.17);
    });
  }

  public dispose(): void {
    if (this.stepTimer !== null) {
      window.clearTimeout(this.stepTimer);
      this.stepTimer = null;
    }
    this.audioElements.forEach((el) => el.pause());
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
