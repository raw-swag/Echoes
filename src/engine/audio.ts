import type { AccessibilitySettings, ChapterNumber, HeroId, MusicState } from './types.ts';

interface HeroTrackProfile {
  bpm: number;
  bassNotes: number[];
  leadNotes: number[];
  padChord: number[];
  bassWave: OscillatorType;
  leadWave: OscillatorType;
  percussive: boolean;
  glitchy?: boolean;
  airy?: boolean;
}

export interface AudioDiagnostics {
  initialized: boolean;
  contextState: AudioContextState | 'uninitialized';
  muted: boolean;
  paused: boolean;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  currentHero: HeroId;
  currentMusicState: MusicState;
}

/**
 * Distinct procedural Web Audio soundtrack identity for each of the 5 Heroes.
 * 100% original synthesized offline audio — zero copyrighted assets, zero setInterval leaks.
 * Master bus includes a DynamicsCompressorNode for loud, clean, clip-free gain staging.
 */
const HERO_MUSIC_PROFILES: Record<HeroId, HeroTrackProfile> = {
  // BLITZ: Fast 132 BPM urgent syncopated electronic bass & crisp percussion (D minor)
  blitz: {
    bpm: 132,
    bassNotes: [73.42, 73.42, 87.31, 73.42, 98.0, 87.31, 65.41, 73.42],
    leadNotes: [293.66, 349.23, 440.0, 523.25, 440.0, 349.23, 329.63, 293.66],
    padChord: [146.83, 220.0],
    bassWave: 'sawtooth',
    leadWave: 'triangle',
    percussive: true,
  },
  // NOVA: 92 BPM atmospheric orchestral-electronic airy arpeggios & soaring fifths (F# minor / A major)
  nova: {
    bpm: 92,
    bassNotes: [92.5, 92.5, 110.0, 110.0, 123.47, 110.0, 82.41, 92.5],
    leadNotes: [369.99, 440.0, 554.37, 659.25, 554.37, 493.88, 440.0, 369.99],
    padChord: [185.0, 277.18],
    bassWave: 'sine',
    leadWave: 'sine',
    percussive: false,
    airy: true,
  },
  // GRIM: 78 BPM deep heavy sub-bass & resonant low percussion (C minor)
  grim: {
    bpm: 78,
    bassNotes: [65.41, 65.41, 65.41, 77.78, 58.27, 58.27, 61.74, 65.41],
    leadNotes: [130.81, 155.56, 196.0, 155.56, 174.61, 155.56, 146.83, 130.81],
    padChord: [65.41, 98.0],
    bassWave: 'triangle',
    leadWave: 'triangle',
    percussive: true,
  },
  // ECHO: 84 BPM ethereal fragmented bell harmonics & shimmer (E Phrygian)
  echo: {
    bpm: 84,
    bassNotes: [82.41, 0, 87.31, 0, 98.0, 0, 82.41, 73.42],
    leadNotes: [659.25, 0, 493.88, 523.25, 0, 392.0, 440.0, 329.63],
    padChord: [164.81, 246.94],
    bassWave: 'sine',
    leadWave: 'sine',
    percussive: false,
    airy: true,
  },
  // VOLT: 122 BPM precise glitch rhythms & modular digital square-wave logic pulses (B minor)
  volt: {
    bpm: 122,
    bassNotes: [61.74, 123.47, 61.74, 73.42, 82.41, 61.74, 92.5, 73.42],
    leadNotes: [246.94, 369.99, 293.66, 493.88, 369.99, 329.63, 246.94, 440.0],
    padChord: [123.47, 185.0],
    bassWave: 'square',
    leadWave: 'square',
    percussive: true,
    glitchy: true,
  },
};

export class EchoAudioEngine {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicPauseGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;

  private muted = false;
  private masterVol = 0.9;
  private musicVol = 0.8;
  private sfxVol = 0.95;
  private paused = false;

  private currentHero: HeroId = 'blitz';
  private currentChapter: ChapterNumber = 1;
  private currentMusicState: MusicState = 'exploration';
  private inSilenceField = false;
  private stepAccumulator = 0;
  private stepIndex = 0;
  private initialized = false;

  /**
   * Autoplay-safe initialization & resume. Call inside any valid user interaction handler
   * (click, pointerdown, keydown). Never duplicates audio graphs or background tracks.
   */
  public unlock(): Promise<boolean> {
    if (this.initialized && this.ctx) {
      if (this.ctx.state === 'suspended') {
        return this.ctx
          .resume()
          .then(() => {
            this.applyVolumes();
            return this.ctx?.state === 'running';
          })
          .catch(() => false);
      }
      this.applyVolumes();
      return Promise.resolve(this.ctx.state === 'running');
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return Promise.resolve(false);

      this.ctx = new AudioCtx();

      // Master dynamics compressor prevents clipping while maintaining strong audible headroom
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -10;
      this.compressor.knee.value = 12;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.14;

      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.musicPauseGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      // Signal routing:
      // [Continuous Music & Pad] -> musicPauseGain -> musicGain -> compressor -> masterGain -> destination
      // [SFX & UI Preview]       -> sfxGain        --------------> compressor -> masterGain -> destination
      this.musicPauseGain.connect(this.musicGain);
      this.musicGain.connect(this.compressor);
      this.sfxGain.connect(this.compressor);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // Continuous harmonic pad layer smoothly crossfaded per hero & music state
      this.droneFilter = this.ctx.createBiquadFilter();
      this.droneFilter.type = 'lowpass';
      this.droneFilter.frequency.value = 420;
      this.droneFilter.Q.value = 1.2;

      this.droneGain = this.ctx.createGain();
      this.droneGain.gain.value = 0.18;

      this.droneOsc1 = this.ctx.createOscillator();
      this.droneOsc1.type = 'sine';
      this.droneOsc1.frequency.value = HERO_MUSIC_PROFILES[this.currentHero].padChord[0];

      this.droneOsc2 = this.ctx.createOscillator();
      this.droneOsc2.type = 'triangle';
      this.droneOsc2.frequency.value = HERO_MUSIC_PROFILES[this.currentHero].padChord[1];

      this.droneOsc1.connect(this.droneFilter);
      this.droneOsc2.connect(this.droneFilter);
      this.droneFilter.connect(this.droneGain);
      this.droneGain.connect(this.musicPauseGain);

      this.droneOsc1.start();
      this.droneOsc2.start();
      this.initialized = true;
      this.applyVolumes();
      this.updatePadCrossfade();

      if (this.ctx.state === 'suspended') {
        return this.ctx
          .resume()
          .then(() => {
            this.applyVolumes();
            return this.ctx?.state === 'running';
          })
          .catch(() => false);
      }
      return Promise.resolve(this.ctx.state === 'running');
    } catch {
      return Promise.resolve(false);
    }
  }

  public getDiagnostics(): AudioDiagnostics {
    return {
      initialized: this.initialized,
      contextState: this.ctx ? this.ctx.state : 'uninitialized',
      muted: this.muted,
      paused: this.paused,
      masterVolume: this.masterVol,
      musicVolume: this.musicVol,
      sfxVolume: this.sfxVol,
      currentHero: this.currentHero,
      currentMusicState: this.currentMusicState,
    };
  }

  public applySettings(settings: AccessibilitySettings): void {
    this.muted = settings.muted;
    this.masterVol = Math.max(0, Math.min(1, settings.masterVolume));
    this.musicVol = Math.max(0, Math.min(1, settings.musicVolume));
    this.sfxVol = Math.max(0, Math.min(1, settings.sfxVolume));
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.musicPauseGain || !this.sfxGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const effectiveMaster = this.muted ? 0 : this.masterVol;
    const effectiveMusicPause = this.paused ? 0 : 1;

    // Independent channel gain staging with smooth anti-click ramping
    this.masterGain.gain.setTargetAtTime(effectiveMaster, now, 0.025);
    this.musicGain.gain.setTargetAtTime(this.musicVol, now, 0.03);
    this.musicPauseGain.gain.setTargetAtTime(effectiveMusicPause, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.sfxVol, now, 0.025);
  }

  /**
   * Pauses/resumes background music smoothly while keeping UI/Settings test SFX audible.
   */
  public setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    this.applyVolumes();
  }

  /**
   * Resets rhythmic sequence phase cleanly on chapter/scene transitions without duplicating nodes.
   */
  public resetMusicTimeline(): void {
    this.stepAccumulator = 0;
    this.stepIndex = 0;
    if (this.initialized) {
      this.updatePadCrossfade();
    }
  }

  /**
   * Deterministic RAF-driven music step scheduler (zero setInterval timers).
   * Automatically pauses when game is paused and smoothly crossfades across heroes & states.
   */
  public stepMusic(
    dtSec: number,
    heroId: HeroId,
    musicState: MusicState,
    active: boolean,
    menuAmbient = false,
    chapter: ChapterNumber = 1,
    inSilenceField = false
  ): void {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;

    if (this.paused || this.muted) {
      return;
    }

    if (
      heroId !== this.currentHero ||
      musicState !== this.currentMusicState ||
      chapter !== this.currentChapter ||
      inSilenceField !== this.inSilenceField
    ) {
      this.currentHero = heroId;
      this.currentChapter = chapter;
      this.currentMusicState = musicState;
      this.inSilenceField = inSilenceField;
      this.updatePadCrossfade();
    }

    if (!active && !menuAmbient) {
      if (this.droneGain) {
        this.droneGain.gain.setTargetAtTime(0.05, this.ctx.currentTime, 0.35);
      }
      return;
    }

    if (musicState === 'silence') return;

    const profile = this.getActiveMusicProfile(heroId, chapter);
    const tempoScale = menuAmbient
      ? 0.78
      : musicState === 'boss_phase2'
        ? 1.24
        : musicState === 'boss'
          ? 1.12
          : musicState === 'combat'
            ? 1.06
            : musicState === 'puzzle'
              ? 0.92
              : musicState === 'victory'
                ? 0.86
                : 1.0;

    const stepDuration = 60 / (profile.bpm * tempoScale * 2); // eighth notes
    this.stepAccumulator = Math.min(this.stepAccumulator + dtSec, stepDuration * 2);

    if (this.stepAccumulator >= stepDuration) {
      this.stepAccumulator -= stepDuration;
      this.triggerMusicStep(profile, this.stepIndex, musicState, menuAmbient);
      this.stepIndex = (this.stepIndex + 1) % 8;
    }
  }

  private getActiveMusicProfile(heroId: HeroId, chapter: ChapterNumber): HeroTrackProfile {
    // Chapters VI–X have signature Act II atmospheric harmonic suites that blend with hero identity
    if (chapter === 6) {
      // Quiet Stacks: silver minimalist chimes & hushed bass pulse (A minor / Dorian)
      return {
        bpm: 88,
        bassNotes: [55.0, 0, 65.41, 0, 73.42, 0, 61.74, 55.0],
        leadNotes: [440.0, 523.25, 0, 659.25, 587.33, 0, 493.88, 440.0],
        padChord: [110.0, 164.81],
        bassWave: 'sine',
        leadWave: 'sine',
        percussive: false,
        airy: true,
      };
    }
    if (chapter === 7) {
      // Drowned Choir: submerged resonant bell fifths & deep aquatic swells (D Dorian)
      return {
        bpm: 82,
        bassNotes: [73.42, 73.42, 0, 82.41, 87.31, 0, 65.41, 73.42],
        leadNotes: [329.63, 440.0, 523.25, 440.0, 392.0, 329.63, 293.66, 440.0],
        padChord: [146.83, 220.0],
        bassWave: 'triangle',
        leadWave: 'sine',
        percussive: false,
        airy: true,
      };
    }
    if (chapter === 8) {
      // Unwritten Atlas: shifting rhythmic cartography synth (F minor)
      return {
        bpm: 118,
        bassNotes: [87.31, 87.31, 103.83, 87.31, 116.54, 103.83, 77.78, 87.31],
        leadNotes: [349.23, 415.3, 523.25, 622.25, 523.25, 466.16, 415.3, 349.23],
        padChord: [174.61, 261.63],
        bassWave: 'sawtooth',
        leadWave: 'triangle',
        percussive: true,
      };
    }
    if (chapter === 9) {
      // Garden of Unsent Things: warm luminous conservatory arpeggios (G major / E minor)
      return {
        bpm: 94,
        bassNotes: [98.0, 0, 82.41, 82.41, 130.81, 0, 110.0, 98.0],
        leadNotes: [392.0, 493.88, 587.33, 659.25, 587.33, 493.88, 440.0, 392.0],
        padChord: [196.0, 293.66],
        bassWave: 'sine',
        leadWave: 'triangle',
        percussive: false,
        airy: true,
      };
    }
    if (chapter === 10) {
      // Boundary Engine: heroic fivefold leitmotif uniting urgency, clarity & drive (E minor)
      return {
        bpm: 128,
        bassNotes: [82.41, 82.41, 98.0, 110.0, 123.47, 110.0, 98.0, 82.41],
        leadNotes: [329.63, 392.0, 493.88, 659.25, 587.33, 493.88, 440.0, 392.0],
        padChord: [164.81, 246.94],
        bassWave: 'sawtooth',
        leadWave: 'triangle',
        percussive: true,
        glitchy: heroId === 'volt',
      };
    }
    return HERO_MUSIC_PROFILES[heroId];
  }

  private updatePadCrossfade(): void {
    if (!this.ctx || !this.droneOsc1 || !this.droneOsc2 || !this.droneFilter || !this.droneGain) {
      return;
    }
    const t = this.ctx.currentTime;
    const profile = this.getActiveMusicProfile(this.currentHero, this.currentChapter);
    this.droneOsc1.frequency.setTargetAtTime(profile.padChord[0], t, 0.45);
    this.droneOsc2.frequency.setTargetAtTime(profile.padChord[1], t, 0.45);

    const baseFilter =
      this.currentMusicState === 'silence'
        ? 150
        : this.currentMusicState === 'boss_phase2'
          ? 860
          : this.currentMusicState === 'boss'
            ? 680
            : this.currentMusicState === 'combat'
              ? 560
              : this.currentMusicState === 'victory'
                ? 720
                : this.currentMusicState === 'puzzle'
                  ? 480
                  : 420;

    const filterTarget = this.inSilenceField ? Math.min(220, baseFilter * 0.45) : baseFilter;

    const baseGain =
      this.currentMusicState === 'silence'
        ? 0.04
        : this.currentMusicState === 'boss' || this.currentMusicState === 'boss_phase2'
          ? 0.28
          : this.currentMusicState === 'combat'
            ? 0.24
            : 0.2;

    const gainTarget = this.inSilenceField ? baseGain * 0.52 : baseGain;

    this.droneFilter.frequency.setTargetAtTime(filterTarget, t, 0.3);
    this.droneGain.gain.setTargetAtTime(gainTarget, t, 0.3);
  }

  private triggerMusicStep(
    profile: HeroTrackProfile,
    idx: number,
    state: MusicState,
    menuAmbient: boolean
  ): void {
    const bassFreq = profile.bassNotes[idx];
    const leadFreq = profile.leadNotes[idx];
    const isBoss = !menuAmbient && (state === 'boss' || state === 'boss_phase2');
    const isCombat = !menuAmbient && (state === 'combat' || isBoss);
    const isPuzzle = !menuAmbient && state === 'puzzle';
    const menuScale = menuAmbient ? 0.72 : 1.0;

    if (bassFreq > 0 && (isCombat || idx % 2 === 0)) {
      const dur = profile.glitchy ? 0.14 : 0.26;
      const gain = (isBoss ? 0.32 : isCombat ? 0.28 : 0.22) * menuScale;
      this.playMusicTone(bassFreq, bassFreq, dur, profile.bassWave, gain);
    }

    if (leadFreq > 0) {
      const playLead =
        state === 'victory' ||
        isBoss ||
        isPuzzle ||
        (state === 'combat' && idx % 2 === 0) ||
        (state === 'exploration' && idx % 2 === 1);
      if (playLead) {
        const pitchMult =
          state === 'victory'
            ? 1.25
            : state === 'boss_phase2'
              ? 1.122
              : isPuzzle && idx % 4 === 2
                ? 1.5
                : 1.0;
        const dur = profile.airy || isPuzzle ? 0.44 : profile.glitchy ? 0.11 : 0.24;
        const gain = (isBoss ? 0.22 : isPuzzle ? 0.18 : 0.17) * menuScale;
        this.playMusicTone(
          leadFreq * pitchMult,
          leadFreq * pitchMult * (profile.airy ? 1.003 : 1.0),
          dur,
          profile.leadWave,
          gain
        );
      }
    }

    // Rhythmic percussion layer for Blitz, Grim, Volt, and Combat/Boss encounters
    if (!menuAmbient && (profile.percussive || isBoss) && (isCombat || idx % 2 === 0)) {
      if (idx % 4 === 0) {
        // Punchy low kick pulse
        this.playMusicTone(115, 42, 0.14, 'sine', isBoss ? 0.42 : 0.3);
      } else if (isBoss && idx % 2 === 1) {
        // Rhythmic boss tension snare/tick
        this.playMusicTone(660, 210, 0.055, 'triangle', 0.15);
      } else if (isCombat && idx % 4 === 2) {
        this.playMusicTone(520, 240, 0.045, 'triangle', 0.11);
      }
    }
  }

  private playMusicTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    delay = 0,
    bypassPause = false
  ): void {
    if (!this.ctx || !this.musicGain || !this.musicPauseGain || this.muted) return;
    if (this.paused && !bypassPause) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    filter.type = 'lowpass';
    const rawCut = type === 'square' || type === 'sawtooth' ? 1250 : 2400;
    filter.frequency.value = this.inSilenceField ? Math.min(480, rawCut * 0.38) : rawCut;

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(25, freqStart), now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(bypassPause ? this.musicGain : this.musicPauseGain);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  private playSfx(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    delay = 0,
    allowWhenPaused = false
  ): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    if (this.paused && !allowWhenPaused) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.015, duration * 0.22));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.025);
  }

  // =========================================================================
  // MOVEMENT & HERO ABILITIES
  // =========================================================================
  public playFootstep(): void {
    this.playSfx(135, 68, 0.045, 'triangle', 0.11);
  }
  public playJump(): void {
    this.playSfx(230, 440, 0.12, 'triangle', 0.28);
  }
  public playLand(): void {
    this.playSfx(125, 56, 0.08, 'sine', 0.24);
  }

  public playAbility(heroId: HeroId): void {
    switch (heroId) {
      case 'blitz':
        this.playSfx(580, 175, 0.15, 'sawtooth', 0.28);
        this.playSfx(920, 440, 0.12, 'sine', 0.2, 0.01);
        break;
      case 'nova':
        this.playSfx(392, 587, 0.24, 'sine', 0.26);
        this.playSfx(587, 784, 0.22, 'triangle', 0.18, 0.04);
        break;
      case 'grim':
        this.playSfx(145, 92, 0.24, 'triangle', 0.36);
        this.playSfx(220, 146, 0.2, 'sine', 0.22);
        break;
      case 'echo':
        this.playSfx(659, 987, 0.34, 'sine', 0.25);
        this.playSfx(493, 739, 0.36, 'triangle', 0.18, 0.04);
        break;
      case 'volt':
        this.playSfx(440, 660, 0.09, 'square', 0.2);
        this.playSfx(660, 880, 0.11, 'square', 0.18, 0.06);
        break;
    }
  }

  // =========================================================================
  // COMBAT, WEAPONS & ULTRAS
  // =========================================================================
  public playAttack(heroId: HeroId, secondary: boolean): void {
    const mult = secondary ? 1.25 : 1.0;
    const boost = secondary ? 1.12 : 1.0;
    switch (heroId) {
      case 'blitz':
        this.playSfx(740 * mult, 230, 0.1, 'sawtooth', 0.26 * boost);
        this.playSfx(1100, 520, 0.07, 'triangle', 0.14 * boost, 0.01);
        break;
      case 'nova':
        this.playSfx(520 * mult, 860, 0.13, 'sine', 0.25 * boost);
        this.playSfx(780, 1040, 0.1, 'triangle', 0.14 * boost, 0.02);
        break;
      case 'grim':
        this.playSfx(160 * mult, 56, 0.18, 'triangle', 0.38 * boost);
        this.playSfx(95, 42, 0.15, 'sine', 0.26 * boost);
        break;
      case 'echo':
        this.playSfx(640 * mult, 980, 0.16, 'triangle', 0.24 * boost);
        break;
      case 'volt':
        this.playSfx(480 * mult, 940, 0.1, 'square', 0.2 * boost);
        break;
    }
  }

  public playUltraActivate(heroId: HeroId): void {
    const root = heroId === 'grim' ? 110 : heroId === 'nova' ? 220 : 146.83;
    this.playSfx(root, root * 2, 0.5, 'sawtooth', 0.32);
    this.playSfx(root * 1.5, root * 3, 0.56, 'triangle', 0.28, 0.06);
    this.playSfx(root * 2, root * 4, 0.68, 'sine', 0.24, 0.12);
  }

  public playUltraReady(): void {
    this.playSfx(523.25, 659.25, 0.16, 'sine', 0.24);
    this.playSfx(659.25, 783.99, 0.24, 'triangle', 0.22, 0.09);
  }

  public playEnemyAttack(): void {
    this.playSfx(360, 210, 0.13, 'sawtooth', 0.2);
  }

  public playEnemyHit(): void {
    this.playSfx(260, 125, 0.09, 'square', 0.24);
  }

  public playEnemyDefeat(): void {
    this.playSfx(340, 84, 0.24, 'sawtooth', 0.3);
    this.playSfx(520, 680, 0.2, 'sine', 0.22, 0.05);
  }

  public playPlayerHit(): void {
    this.playSfx(155, 50, 0.26, 'sawtooth', 0.38);
    this.playSfx(105, 42, 0.22, 'sine', 0.3, 0.02);
  }

  public playShieldReflect(): void {
    this.playSfx(392, 784, 0.18, 'triangle', 0.32);
    this.playSfx(587, 1174, 0.16, 'sine', 0.24, 0.03);
  }

  // =========================================================================
  // ITEMS, ECHO TRACE & PUZZLES
  // =========================================================================
  public playItemPickup(): void {
    this.playSfx(440, 554.37, 0.16, 'sine', 0.28);
    this.playSfx(554.37, 659.25, 0.22, 'triangle', 0.25, 0.08);
    this.playSfx(659.25, 880, 0.28, 'sine', 0.24, 0.16);
  }

  public playWeaponUpgrade(): void {
    this.playSfx(293.66, 440, 0.18, 'triangle', 0.3);
    this.playSfx(440, 587.33, 0.24, 'sine', 0.28, 0.09);
    this.playSfx(587.33, 880, 0.34, 'triangle', 0.28, 0.18);
  }

  public playRecordStart(): void {
    this.playSfx(293.66, 440, 0.22, 'sine', 0.28);
    this.playSfx(440, 587.33, 0.2, 'triangle', 0.2, 0.06);
  }

  public playRecordRelease(): void {
    this.playSfx(115, 73.42, 0.36, 'sine', 0.4);
    this.playSfx(329.63, 493.88, 0.28, 'triangle', 0.26, 0.02);
    this.playSfx(659.25, 659.25, 0.34, 'sine', 0.2, 0.05);
  }

  public playTraceDissolve(): void {
    this.playSfx(420, 160, 0.26, 'sine', 0.26);
  }

  public playSeamShift(): void {
    this.playSfx(185, 370, 0.17, 'triangle', 0.32);
    this.playSfx(370, 138, 0.3, 'sine', 0.34, 0.08);
  }

  public playPlatePress(): void {
    this.playSfx(330, 495, 0.1, 'triangle', 0.26);
  }
  public playDoorOpen(): void {
    this.playSfx(164, 246, 0.28, 'sine', 0.28);
    this.playSfx(246, 329, 0.24, 'triangle', 0.2, 0.07);
  }
  public playSentryBait(): void {
    this.playSfx(740, 880, 0.13, 'sine', 0.24);
    this.playSfx(880, 1108, 0.15, 'sine', 0.2, 0.07);
  }
  public playSentryAlert(): void {
    this.playSfx(311, 293, 0.26, 'sawtooth', 0.28);
  }

  // =========================================================================
  // ACT II MECHANIC SOUND EFFECTS (BELLS, PLANES, SILENCE, SEEDS, FIVEFOLD)
  // =========================================================================
  public playBellRing(frequencyHz = 440): void {
    this.playSfx(frequencyHz, frequencyHz * 1.002, 0.85, 'sine', 0.32);
    this.playSfx(frequencyHz * 2, frequencyHz * 2.005, 0.55, 'triangle', 0.16, 0.015);
    this.playSfx(frequencyHz * 0.5, frequencyHz * 0.5, 0.65, 'sine', 0.18, 0.02);
  }

  public playSilenceDisrupt(): void {
    this.playSfx(320, 95, 0.32, 'sine', 0.28);
    this.playSfx(180, 62, 0.28, 'triangle', 0.2, 0.04);
  }

  public playPlaneShift(): void {
    this.playSfx(246.94, 493.88, 0.18, 'triangle', 0.3);
    this.playSfx(369.99, 739.99, 0.22, 'sine', 0.22, 0.05);
  }

  public playSeedBloom(): void {
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((n, i) => {
      this.playSfx(n, n * 1.008, 0.38, 'sine', 0.22, i * 0.055);
    });
  }

  public playFivefoldSync(): void {
    const notes = [329.63, 392.0, 493.88, 659.25];
    notes.forEach((n, i) => {
      this.playSfx(n, n, 0.45, 'triangle', 0.26, i * 0.06);
    });
  }

  public playAchievementUnlock(): void {
    void this.unlock().then(() => {
      this.playSfx(523.25, 659.25, 0.18, 'triangle', 0.26, 0, true);
      this.playSfx(659.25, 783.99, 0.22, 'sine', 0.24, 0.09, true);
      this.playSfx(783.99, 1046.5, 0.38, 'sine', 0.26, 0.18, true);
    });
  }

  // =========================================================================
  // BOSSES, SHARDS & UI INTERACTIONS
  // =========================================================================
  public playBossAttack(): void {
    this.playSfx(220, 118, 0.22, 'sawtooth', 0.28);
    this.playSfx(440, 260, 0.18, 'triangle', 0.18, 0.03);
  }
  public playBossPhase(): void {
    this.playSfx(110, 220, 0.45, 'sawtooth', 0.34);
    this.playSfx(164.81, 329.63, 0.45, 'triangle', 0.26, 0.08);
  }
  public playBossRecord(): void {
    this.playSfx(146, 220, 0.32, 'sawtooth', 0.25);
  }
  public playBossShade(): void {
    this.playSfx(260, 92, 0.36, 'sawtooth', 0.34);
    this.playSfx(180, 74, 0.32, 'triangle', 0.26, 0.04);
  }
  public playBossOverload(): void {
    this.playSfx(220, 660, 0.36, 'triangle', 0.38);
    this.playSfx(440, 880, 0.42, 'sine', 0.32, 0.05);
  }
  public playBossDefeat(): void {
    this.playSfx(146.83, 73.42, 0.85, 'sine', 0.44);
    this.playSfx(293.66, 587.33, 0.68, 'triangle', 0.32, 0.05);
    this.playSfx(440, 880, 0.78, 'sine', 0.28, 0.14);
  }
  public playTerminalOpen(): void {
    this.playSfx(293.66, 293.66, 0.6, 'sine', 0.24, 0, true);
    this.playSfx(440, 440, 0.65, 'sine', 0.18, 0.12, true);
  }
  public playShardCollect(): void {
    const notes = [293.66, 369.99, 440.0, 554.37, 659.25];
    notes.forEach((n, idx) => {
      this.playSfx(n, n * 1.004, 1.4, 'sine', 0.24, idx * 0.09, true);
    });
  }
  public playUiClick(): void {
    void this.unlock().then(() => {
      this.playSfx(520, 680, 0.065, 'triangle', 0.22, 0, true);
    });
  }
  public playChapterUnlock(): void {
    void this.unlock().then(() => {
      const notes = [329.63, 440.0, 554.37, 659.25];
      notes.forEach((n, idx) => {
        this.playSfx(n, n, 0.34, 'triangle', 0.25, idx * 0.08, true);
      });
    });
  }

  /**
   * Settings Audio Preview: plays a clear harmonic SFX chime even while paused
   * so players can immediately hear Master + SFX volume levels.
   */
  public playTestSfx(): void {
    void this.unlock().then(() => {
      this.playSfx(392.0, 523.25, 0.16, 'triangle', 0.32, 0, true);
      this.playSfx(523.25, 659.25, 0.22, 'sine', 0.28, 0.1, true);
      this.playSfx(659.25, 783.99, 0.28, 'sine', 0.26, 0.2, true);
    });
  }

  /**
   * Settings Music Preview: plays a brief 1.1s hero-theme preview phrase directly
   * through musicGain so players can audition Music volume live while paused.
   */
  public playTestMusic(): void {
    void this.unlock().then(() => {
      const profile = HERO_MUSIC_PROFILES[this.currentHero];
      this.playMusicTone(profile.padChord[0], profile.padChord[0], 0.9, 'sine', 0.28, 0, true);
      this.playMusicTone(profile.padChord[1], profile.padChord[1], 0.9, 'triangle', 0.24, 0, true);
      this.playMusicTone(profile.leadNotes[0] || 440, profile.leadNotes[0] || 440, 0.28, profile.leadWave, 0.24, 0.08, true);
      this.playMusicTone(profile.leadNotes[2] || 523.25, profile.leadNotes[2] || 523.25, 0.32, profile.leadWave, 0.24, 0.32, true);
      this.playMusicTone(profile.leadNotes[3] || 659.25, profile.leadNotes[3] || 659.25, 0.42, profile.leadWave, 0.24, 0.56, true);
    });
  }

  public dispose(): void {
    try {
      this.droneOsc1?.stop();
      this.droneOsc2?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.initialized = false;
  }
}
