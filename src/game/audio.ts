/**
 * Complete 5-Channel Procedural + Positional 3D Web Audio Engine for Forest Recreation.
 * Channels: Master (with limiter/compressor), Ambience, Gameplay SFX, Wildlife, Music.
 * Supports optional CC0 audio sample drop-ins and Kokoro TTS voice narration clips.
 */

export type SurfaceType = 'grass' | 'dirt' | 'mud' | 'gravel' | 'rock' | 'wood' | 'water';

export interface AudioChannelVolumes {
  master: number;
  ambience: number;
  sfx: number;
  wildlife: number;
  music: number;
  muted: boolean;
}

export class ForestAudio {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private wildlifeGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;

  // Ambient beds
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private leavesGain: GainNode | null = null;
  private leavesFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private riverGain: GainNode | null = null;
  private waterfallGain: GainNode | null = null;
  private shoreGain: GainNode | null = null;
  private fireGain: GainNode | null = null;
  private firePanner: PannerNode | null = null;
  private crashWindGain: GainNode | null = null;

  // Music pad bed
  private musicPadGain: GainNode | null = null;
  private musicOscA: OscillatorNode | null = null;
  private musicOscB: OscillatorNode | null = null;
  private musicOscC: OscillatorNode | null = null;

  // Plane engine bed
  private planeEngineGain: GainNode | null = null;
  private planeEngineOscA: OscillatorNode | null = null;
  private planeEngineOscB: OscillatorNode | null = null;
  private planeWindGain: GainNode | null = null;

  // State & volumes
  private unlocked = false;
  private muted = false;
  private volume = 0.72;
  private ambienceVol = 0.75;
  private sfxVol = 0.85;
  private wildlifeVol = 0.7;
  private musicVol = 0.35;
  private voiceEnabled = true;

  // Loaded buffers
  private noiseCache: AudioBuffer | null = null;
  private brownNoiseCache: AudioBuffer | null = null;
  private voiceBuffers = new Map<string, AudioBuffer>();
  private sampleBuffers = new Map<string, AudioBuffer>();
  private activeVoiceSource: AudioBufferSourceNode | null = null;
  private samplesLoaded = false;

  // Timers & cooldowns (prevent audio stacking / clipping)
  private ambienceTimer = 1.2;
  private crackleTimer = 0.4;
  private thunderTimer = 14;
  private crashCreakTimer = 2.8;
  private cooldowns = new Map<string, number>();

  public setVolume(volume: number, muted: boolean): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.muted = muted;
    this.applyGainTargets();
    if (this.muted) this.stopVoice();
  }

  public setChannelVolumes(vols: AudioChannelVolumes): void {
    this.volume = Math.max(0, Math.min(1, vols.master));
    this.ambienceVol = Math.max(0, Math.min(1, vols.ambience));
    this.sfxVol = Math.max(0, Math.min(1, vols.sfx));
    this.wildlifeVol = Math.max(0, Math.min(1, vols.wildlife));
    this.musicVol = Math.max(0, Math.min(1, vols.music));
    this.muted = vols.muted;
    this.applyGainTargets();
    if (this.muted) this.stopVoice();
  }

  private applyGainTargets(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.masterGain?.gain.setTargetAtTime(this.muted ? 0 : this.volume, now, 0.06);
    this.ambienceGain?.gain.setTargetAtTime(this.ambienceVol, now, 0.08);
    this.sfxGain?.gain.setTargetAtTime(this.sfxVol, now, 0.06);
    this.wildlifeGain?.gain.setTargetAtTime(this.wildlifeVol, now, 0.08);
    this.musicGain?.gain.setTargetAtTime(this.musicVol, now, 0.14);
    this.voiceGain?.gain.setTargetAtTime(this.voiceEnabled ? Math.max(0.65, this.sfxVol) : 0, now, 0.08);
  }

  public setVoiceEnabled(enabled: boolean): void {
    this.voiceEnabled = enabled;
    if (!enabled) this.stopVoice();
    this.applyGainTargets();
  }

  public isRunning(): boolean {
    return !!this.ctx && this.ctx.state === 'running';
  }

  /** Aggressively creates and resumes AudioContext inside any user gesture or cutscene start. */
  public unlock(): void {
    if (this.unlocked && this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => undefined);
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Soft mastering compressor so overlapping impacts/thunder/rain never clip
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.008;
      comp.release.value = 0.18;
      comp.connect(ctx.destination);
      this.compressor = comp;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : this.volume;
      master.connect(comp);
      this.masterGain = master;

      this.ambienceGain = ctx.createGain();
      this.ambienceGain.gain.value = this.ambienceVol;
      this.ambienceGain.connect(master);

      this.sfxGain = ctx.createGain();
      this.sfxGain.gain.value = this.sfxVol;
      this.sfxGain.connect(master);

      this.wildlifeGain = ctx.createGain();
      this.wildlifeGain.gain.value = this.wildlifeVol;
      this.wildlifeGain.connect(master);

      this.musicGain = ctx.createGain();
      this.musicGain.gain.value = this.musicVol;
      this.musicGain.connect(master);

      this.voiceGain = ctx.createGain();
      this.voiceGain.gain.value = this.voiceEnabled ? Math.max(0.65, this.sfxVol) : 0;
      this.voiceGain.connect(master);

      this.buildSharedNoiseBuffers();
      this.setupWindAndLeavesBeds();
      this.setupWaterBeds();
      this.setupFireBed();
      this.setupRainBed();
      this.setupCrashWindBed();
      this.setupPlaneEngineBed();
      this.setupMusicPad();

      this.unlocked = true;

      // Immediately request resume so Chrome/Safari/iFrame unlocks during the very first click!
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => undefined);
      }

      void this.loadManifestSamples();
    } catch {
      this.ctx = null;
    }
  }

  private ensureContext(): AudioContext | null {
    if (!this.ctx) this.unlock();
    if (!this.ctx) return null;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private canPlay(key: string, minGapMs: number): boolean {
    const now = performance.now();
    const prev = this.cooldowns.get(key) ?? 0;
    if (now - prev < minGapMs) return false;
    this.cooldowns.set(key, now);
    return true;
  }

  private buildSharedNoiseBuffers(): void {
    if (!this.ctx) return;
    const sr = this.ctx.sampleRate;
    const len = sr * 3;
    const white = this.ctx.createBuffer(1, len, sr);
    const wd = white.getChannelData(0);
    const brown = this.ctx.createBuffer(1, len, sr);
    const bd = brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      wd[i] = w;
      last = (last + 0.025 * w) / 1.025;
      bd[i] = last * 3.1;
    }
    this.noiseCache = white;
    this.brownNoiseCache = brown;
  }

  /** Updates the 3D AudioListener pose to match the active Three.js camera (gameplay & cutscene). */
  public updateListener(
    px: number,
    py: number,
    pz: number,
    fx: number,
    fy: number,
    fz: number,
    ux: number,
    uy: number,
    uz: number,
  ): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const listener = this.ctx.listener as AudioListener & {
      positionX?: AudioParam;
      positionY?: AudioParam;
      positionZ?: AudioParam;
      forwardX?: AudioParam;
      forwardY?: AudioParam;
      forwardZ?: AudioParam;
      upX?: AudioParam;
      upY?: AudioParam;
      upZ?: AudioParam;
      setPosition?: (x: number, y: number, z: number) => void;
      setOrientation?: (fx: number, fy: number, fz: number, ux: number, uy: number, uz: number) => void;
    };
    const now = this.ctx.currentTime;
    if (listener.positionX && listener.forwardX && listener.upX) {
      listener.positionX.setTargetAtTime(px, now, 0.035);
      listener.positionY?.setTargetAtTime(py, now, 0.035);
      listener.positionZ?.setTargetAtTime(pz, now, 0.035);
      listener.forwardX.setTargetAtTime(fx, now, 0.035);
      listener.forwardY?.setTargetAtTime(fy, now, 0.035);
      listener.forwardZ?.setTargetAtTime(fz, now, 0.035);
      listener.upX.setTargetAtTime(ux, now, 0.035);
      listener.upY?.setTargetAtTime(uy, now, 0.035);
      listener.upZ?.setTargetAtTime(uz, now, 0.035);
    } else if (listener.setPosition && listener.setOrientation) {
      listener.setPosition(px, py, pz);
      listener.setOrientation(fx, fy, fz, ux, uy, uz);
    }
  }

  private createPanner(
    x: number,
    y: number,
    z: number,
    targetBus: AudioNode,
    refDistance = 4.0,
    maxDistance = 72,
  ): PannerNode | null {
    if (!this.ctx) return null;
    const panner = this.ctx.createPanner();
    panner.panningModel = 'equalpower';
    panner.distanceModel = 'inverse';
    panner.refDistance = refDistance;
    panner.maxDistance = maxDistance;
    panner.rolloffFactor = 1.05;
    panner.positionX.value = x;
    panner.positionY.value = y;
    panner.positionZ.value = z;
    panner.connect(targetBus);
    return panner;
  }

  // ---------------------------------------------------------------------------
  // Optional Manifest-Gated Audio Samples & Kokoro Voice Lines
  // ---------------------------------------------------------------------------
  public async loadManifestSamples(): Promise<void> {
    if (this.samplesLoaded || !this.ctx) return;
    this.samplesLoaded = true;
    try {
      const res = await fetch('./assets/ASSET_MANIFEST.json', { cache: 'no-cache' });
      if (!res.ok) return;
      const manifest = (await res.json()) as {
        optionalDropInSlots?: {
          audioSamples?: { directory: string; enabled: boolean; expectedFiles: Record<string, string> };
          voiceNarration?: { directory: string; enabled: boolean; lines: Record<string, string> };
        };
      };
      const audioSlot = manifest?.optionalDropInSlots?.audioSamples;
      if (audioSlot?.enabled && this.ctx) {
        await Promise.all(
          Object.entries(audioSlot.expectedFiles).map(async ([key, filename]) => {
            try {
              const r = await fetch(`${audioSlot.directory}${filename}`);
              if (!r.ok || !this.ctx) return;
              const arr = await r.arrayBuffer();
              this.sampleBuffers.set(key, await this.ctx.decodeAudioData(arr));
            } catch {
              // ignore missing optional sample
            }
          }),
        );
      }
      const voiceSlot = manifest?.optionalDropInSlots?.voiceNarration;
      if (voiceSlot?.enabled && this.ctx) {
        await Promise.all(
          Object.entries(voiceSlot.lines).map(async ([cueId, filename]) => {
            try {
              const r = await fetch(`${voiceSlot.directory}${filename}`);
              if (!r.ok || !this.ctx) return;
              const arr = await r.arrayBuffer();
              this.voiceBuffers.set(cueId, await this.ctx.decodeAudioData(arr));
            } catch {
              // ignore missing optional voice clip
            }
          }),
        );
      }
    } catch {
      // Manifest unavailable — procedural synthesizer stays active
    }
  }

  public async importVoiceAudio(cueId: string, file: File): Promise<boolean> {
    this.unlock();
    if (!this.ctx) return false;
    try {
      const arr = await file.arrayBuffer();
      const buf = await this.ctx.decodeAudioData(arr);
      this.voiceBuffers.set(cueId, buf);
      return true;
    } catch {
      return false;
    }
  }

  public hasVoiceLine(cueId: string): boolean {
    return this.voiceBuffers.has(cueId);
  }

  public stopVoice(): void {
    if (this.activeVoiceSource) {
      try {
        this.activeVoiceSource.stop();
      } catch {
        // already stopped
      }
      this.activeVoiceSource = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  public playVoiceLine(cueId: string, fallbackText?: string): void {
    if (!this.voiceEnabled || this.muted) return;
    this.stopVoice();
    const ctx = this.ensureContext();
    const buf = this.voiceBuffers.get(cueId);
    if (buf && ctx && this.voiceGain) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.voiceGain);
      src.onended = () => {
        if (this.activeVoiceSource === src) this.activeVoiceSource = null;
      };
      this.activeVoiceSource = src;
      src.start();
      return;
    }
    if (fallbackText && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const utt = new SpeechSynthesisUtterance(fallbackText);
        utt.rate = 0.96;
        utt.pitch = 0.9;
        utt.volume = Math.max(0.15, Math.min(1, this.volume * this.sfxVol));
        window.speechSynthesis.speak(utt);
      } catch {
        // ignore
      }
    }
  }

  public playPilotRadioLine(cueId: string, text: string): void {
    if (!this.voiceEnabled || this.muted) return;
    this.stopVoice();
    const ctx = this.ensureContext();

    if (ctx && this.sfxGain) {
      const now = ctx.currentTime;
      const chirp = ctx.createOscillator();
      const cg = ctx.createGain();
      chirp.type = 'sine';
      chirp.frequency.setValueAtTime(1520, now);
      chirp.frequency.setValueAtTime(1180, now + 0.035);
      cg.gain.setValueAtTime(0.08, now);
      cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
      chirp.connect(cg);
      cg.connect(this.sfxGain);
      chirp.start(now);
      chirp.stop(now + 0.09);

      if (this.noiseCache) {
        const ns = ctx.createBufferSource();
        ns.buffer = this.noiseCache;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1850;
        bp.Q.value = 1.4;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.12, now);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
        ns.connect(bp);
        bp.connect(ng);
        ng.connect(this.sfxGain);
        ns.start(now, Math.random() * 1.5, 0.2);
      }
    }

    const buf = this.voiceBuffers.get(cueId);
    if (buf && ctx && this.voiceGain) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1350;
      bp.Q.value = 0.7;
      src.connect(bp);
      bp.connect(this.voiceGain);
      src.onended = () => {
        if (this.activeVoiceSource === src) this.activeVoiceSource = null;
      };
      this.activeVoiceSource = src;
      src.start(ctx.currentTime + 0.06);
      return;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const utt = new SpeechSynthesisUtterance(text);
        const voices = window.speechSynthesis.getVoices?.() ?? [];
        const preferred =
          voices.find((v) => /en/i.test(v.lang) && /(male|daniel|david|mark|alex|george|james)/i.test(v.name)) ??
          voices.find((v) => /^en/i.test(v.lang));
        if (preferred) utt.voice = preferred;
        utt.rate = cueId.includes('brace') || cueId.includes('mayday') ? 1.1 : 1.0;
        utt.pitch = 0.84;
        utt.volume = Math.max(0.2, Math.min(1, this.volume * this.sfxVol));
        window.speechSynthesis.speak(utt);
      } catch {
        // ignore browser speech restrictions
      }
    }
  }

  private playBufferAt(
    key: string,
    x: number,
    y: number,
    z: number,
    bus: AudioNode,
    gainVal: number,
    refDist = 4,
    maxDist = 70,
  ): boolean {
    const buf = this.sampleBuffers.get(key);
    if (!buf || !this.ctx) return false;
    const panner = this.createPanner(x, y, z, bus, refDist, maxDist);
    if (!panner) return false;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const g = this.ctx.createGain();
    g.gain.value = gainVal;
    src.connect(g);
    g.connect(panner);
    src.onended = () => panner.disconnect();
    src.start();
    return true;
  }

  // ---------------------------------------------------------------------------
  // Continuous Environmental Audio Beds
  // ---------------------------------------------------------------------------
  private setupWindAndLeavesBeds(): void {
    if (!this.ctx || !this.ambienceGain || !this.brownNoiseCache || !this.noiseCache) return;

    // Deep forest wind bed
    const wSrc = this.ctx.createBufferSource();
    wSrc.buffer = this.brownNoiseCache;
    wSrc.loop = true;
    const wFilter = this.ctx.createBiquadFilter();
    wFilter.type = 'bandpass';
    wFilter.frequency.value = 300;
    wFilter.Q.value = 0.65;

    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.14;
    lfoGain.gain.value = 145;
    lfo.connect(lfoGain);
    lfoGain.connect(wFilter.frequency);
    lfo.start();

    const wGain = this.ctx.createGain();
    wGain.gain.value = 0.13;
    wSrc.connect(wFilter);
    wFilter.connect(wGain);
    wGain.connect(this.ambienceGain);
    wSrc.start();
    this.windFilter = wFilter;
    this.windGain = wGain;

    // High rustling leaves through branches
    const lSrc = this.ctx.createBufferSource();
    lSrc.buffer = this.noiseCache;
    lSrc.loop = true;
    const lFilter = this.ctx.createBiquadFilter();
    lFilter.type = 'bandpass';
    lFilter.frequency.value = 2200;
    lFilter.Q.value = 0.9;
    const lfo2 = this.ctx.createOscillator();
    const lg2 = this.ctx.createGain();
    lfo2.frequency.value = 0.23;
    lg2.gain.value = 580;
    lfo2.connect(lg2);
    lg2.connect(lFilter.frequency);
    lfo2.start();
    const lGain = this.ctx.createGain();
    lGain.gain.value = 0.025;
    lSrc.connect(lFilter);
    lFilter.connect(lGain);
    lGain.connect(this.ambienceGain);
    lSrc.start(0, 0.7);
    this.leavesFilter = lFilter;
    this.leavesGain = lGain;
  }

  private setupWaterBeds(): void {
    if (!this.ctx || !this.ambienceGain || !this.noiseCache || !this.brownNoiseCache) return;

    // River / flowing stream hiss
    const rSrc = this.ctx.createBufferSource();
    rSrc.buffer = this.noiseCache;
    rSrc.loop = true;
    const rBp = this.ctx.createBiquadFilter();
    rBp.type = 'bandpass';
    rBp.frequency.value = 920;
    rBp.Q.value = 0.55;
    const rGain = this.ctx.createGain();
    rGain.gain.value = 0;
    rSrc.connect(rBp);
    rBp.connect(rGain);
    rGain.connect(this.ambienceGain);
    rSrc.start(0, 1.1);
    this.riverGain = rGain;

    // Waterfall cascading roar
    const wfSrc = this.ctx.createBufferSource();
    wfSrc.buffer = this.brownNoiseCache;
    wfSrc.loop = true;
    const wfLp = this.ctx.createBiquadFilter();
    wfLp.type = 'lowpass';
    wfLp.frequency.value = 680;
    const wfGain = this.ctx.createGain();
    wfGain.gain.value = 0;
    wfSrc.connect(wfLp);
    wfLp.connect(wfGain);
    wfGain.connect(this.ambienceGain);
    wfSrc.start(0, 0.4);
    this.waterfallGain = wfGain;

    // Lake / sea gentle shore lapping (slow amplitude LFO)
    const shSrc = this.ctx.createBufferSource();
    shSrc.buffer = this.brownNoiseCache;
    shSrc.loop = true;
    const shBp = this.ctx.createBiquadFilter();
    shBp.type = 'bandpass';
    shBp.frequency.value = 460;
    shBp.Q.value = 0.48;
    const shWaveGain = this.ctx.createGain();
    shWaveGain.gain.value = 0.55;
    const shLfo = this.ctx.createOscillator();
    const shLfoG = this.ctx.createGain();
    shLfo.frequency.value = 0.16;
    shLfoG.gain.value = 0.35;
    shLfo.connect(shLfoG);
    shLfoG.connect(shWaveGain.gain);
    shLfo.start();
    const shGain = this.ctx.createGain();
    shGain.gain.value = 0;
    shSrc.connect(shBp);
    shBp.connect(shWaveGain);
    shWaveGain.connect(shGain);
    shGain.connect(this.ambienceGain);
    shSrc.start(0, 1.8);
    this.shoreGain = shGain;
  }

  private setupFireBed(): void {
    if (!this.ctx || !this.ambienceGain || !this.noiseCache) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseCache;
    src.loop = true;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 260;
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    const panner = this.createPanner(0, -100, 0, this.ambienceGain, 2.5, 26);
    src.connect(lp);
    lp.connect(gain);
    if (panner) {
      gain.connect(panner);
      this.firePanner = panner;
    } else {
      gain.connect(this.ambienceGain);
    }
    src.start();
    this.fireGain = gain;
  }

  private setupRainBed(): void {
    if (!this.ctx || !this.ambienceGain || !this.noiseCache) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseCache;
    src.loop = true;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1480;
    bp.Q.value = 0.42;
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.ambienceGain);
    src.start(0, 0.5);
    this.rainFilter = bp;
    this.rainGain = gain;
  }

  private setupCrashWindBed(): void {
    if (!this.ctx || !this.ambienceGain || !this.brownNoiseCache) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.brownNoiseCache;
    src.loop = true;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 540;
    bp.Q.value = 2.6; // Hollow whistling air inside split aluminum fuselage
    const lfo = this.ctx.createOscillator();
    const lg = this.ctx.createGain();
    lfo.frequency.value = 0.21;
    lg.gain.value = 180;
    lfo.connect(lg);
    lg.connect(bp.frequency);
    lfo.start();
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.ambienceGain);
    src.start();
    this.crashWindGain = gain;
  }

  private setupPlaneEngineBed(): void {
    if (!this.ctx || !this.sfxGain || !this.brownNoiseCache) return;
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 280;

    const oscA = this.ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscA.frequency.value = 82;
    const oscB = this.ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.value = 164;

    oscA.connect(lp);
    oscB.connect(lp);
    lp.connect(gain);
    gain.connect(this.sfxGain);
    oscA.start();
    oscB.start();

    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = this.brownNoiseCache;
    windSrc.loop = true;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 580;
    bp.Q.value = 0.5;
    const wg = this.ctx.createGain();
    wg.gain.value = 0;
    windSrc.connect(bp);
    bp.connect(wg);
    wg.connect(this.sfxGain);
    windSrc.start();

    this.planeEngineGain = gain;
    this.planeEngineOscA = oscA;
    this.planeEngineOscB = oscB;
    this.planeWindGain = wg;
  }

  private setupMusicPad(): void {
    if (!this.ctx || !this.musicGain) return;
    // Soft organic wilderness chord pad (D2 - A2 - F#3/E3 warm fifths, very gentle)
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 340;
    const g = this.ctx.createGain();
    g.gain.value = 0;
    lp.connect(g);
    g.connect(this.musicGain);

    const makeOsc = (freq: number, type: OscillatorType, vol: number) => {
      const o = this.ctx!.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      const og = this.ctx!.createGain();
      og.gain.value = vol;
      o.connect(og);
      og.connect(lp);
      o.start();
      return o;
    };
    this.musicOscA = makeOsc(73.42, 'sine', 0.36); // D2
    this.musicOscB = makeOsc(110.0, 'triangle', 0.16); // A2
    this.musicOscC = makeOsc(164.81, 'sine', 0.12); // E3
    this.musicPadGain = g;
  }

  public setPlaneEngine(active: boolean, intensity = 0.5, failing = false): void {
    if (!this.ctx || !this.planeEngineGain || !this.planeEngineOscA || !this.planeEngineOscB || !this.planeWindGain) return;
    if (active && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => undefined);
    }
    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.planeEngineGain.gain.setTargetAtTime(0, now, 0.22);
      this.planeWindGain.gain.setTargetAtTime(0, now, 0.25);
      return;
    }
    const sputter = failing ? (Math.sin(now * 21) > 0.35 ? 0.5 : 1.0) : 1.0;
    const targetFreq = failing ? 66 + Math.sin(now * 8.5) * 18 + intensity * 45 : 78 + intensity * 38;
    this.planeEngineOscA.frequency.setTargetAtTime(targetFreq, now, 0.1);
    this.planeEngineOscB.frequency.setTargetAtTime(targetFreq * (failing ? 1.88 : 2.02), now, 0.1);
    this.planeEngineGain.gain.setTargetAtTime(Math.min(0.32, (0.11 + intensity * 0.19) * sputter), now, 0.12);
    this.planeWindGain.gain.setTargetAtTime(Math.min(0.24, 0.08 + intensity * 0.16), now, 0.15);
  }

  public updateCampfirePosition(x: number, y: number, z: number, lit: boolean): void {
    if (!this.firePanner || !this.ctx || !lit) return;
    const now = this.ctx.currentTime;
    this.firePanner.positionX.setTargetAtTime(x, now, 0.08);
    this.firePanner.positionY.setTargetAtTime(y, now, 0.08);
    this.firePanner.positionZ.setTargetAtTime(z, now, 0.08);
  }

  public updateWaterAmbience(riverProx: number, waterfallProx: number, shoreProx: number, active: boolean): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const mult = active ? 1 : 0.25;
    this.riverGain?.gain.setTargetAtTime(Math.min(1, riverProx) * 0.18 * mult, now, 0.25);
    this.waterfallGain?.gain.setTargetAtTime(Math.min(1, waterfallProx) * 0.28 * mult, now, 0.25);
    this.shoreGain?.gain.setTargetAtTime(Math.min(1, shoreProx) * 0.22 * mult, now, 0.3);
  }

  public updateCrashSiteAmbience(dt: number, crashProx: number, active: boolean): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const clamped = active ? Math.max(0, Math.min(1, crashProx)) : 0;
    this.crashWindGain?.gain.setTargetAtTime(clamped * 0.14, now, 0.3);

    if (clamped > 0.12) {
      this.crashCreakTimer -= dt;
      if (this.crashCreakTimer <= 0) {
        this.crashCreakTimer = 3.2 + Math.random() * 5.8;
        this.playWreckageMetalCreak(clamped);
      }
    }
  }

  private playWreckageMetalCreak(intensity: number): void {
    if (!this.ctx || !this.ambienceGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    const startF = 180 + Math.random() * 210;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(startF * (0.45 + Math.random() * 0.25), now + 0.65);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 620 + Math.random() * 520;
    bp.Q.value = 7.0;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.065 * intensity, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
    osc.connect(bp);
    bp.connect(g);
    g.connect(this.ambienceGain);
    osc.start(now);
    osc.stop(now + 0.75);
  }

  public updateAmbience(
    dt: number,
    isNight: boolean,
    fireProximity: number,
    active: boolean,
    rainIntensity = 0,
    windIntensity = 0.25,
    isMenu = false,
  ): void {
    if (!this.ctx || !this.unlocked || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (this.windGain && this.windFilter) {
      const targetWind = active
        ? (isNight ? 0.15 : 0.1) + windIntensity * 0.14 + rainIntensity * 0.08
        : 0.07;
      this.windGain.gain.setTargetAtTime(targetWind, now, 0.35);
      this.windFilter.frequency.setTargetAtTime(
        (isNight ? 240 : 340) + windIntensity * 260 + rainIntensity * 120,
        now,
        0.4,
      );
    }

    if (this.leavesGain && this.leavesFilter) {
      const leavesAmt = active ? 0.018 + windIntensity * 0.065 + rainIntensity * 0.02 : 0.012;
      this.leavesGain.gain.setTargetAtTime(leavesAmt, now, 0.4);
      this.leavesFilter.frequency.setTargetAtTime(1900 + windIntensity * 900, now, 0.5);
    }

    if (this.rainGain && this.rainFilter) {
      this.rainGain.gain.setTargetAtTime(
        active ? rainIntensity * 0.28 : rainIntensity * 0.09,
        now,
        0.3,
      );
      this.rainFilter.frequency.setTargetAtTime(1250 + rainIntensity * 650, now, 0.4);
      if (active && rainIntensity > 0.65) {
        this.thunderTimer -= dt;
        if (this.thunderTimer <= 0) {
          this.thunderTimer = 18 + Math.random() * 24;
          this.playDistantThunder();
        }
      }
    }

    if (this.musicPadGain) {
      const padTarget = isMenu ? 0.12 : isNight ? 0.055 : 0.032;
      this.musicPadGain.gain.setTargetAtTime(padTarget, now, 1.5);
      if (this.musicOscC) {
        const targetNote = isNight ? 146.83 : 164.81; // D3 minor feel at night, E3 warm day
        this.musicOscC.frequency.setTargetAtTime(targetNote, now, 2.5);
      }
    }

    if (this.fireGain) {
      const clampedFire = active ? Math.max(0, Math.min(1, fireProximity)) : 0;
      this.fireGain.gain.setTargetAtTime(clampedFire * 0.34, now, 0.15);
      if (clampedFire > 0.08) {
        this.crackleTimer -= dt;
        if (this.crackleTimer <= 0) {
          this.crackleTimer = 0.16 + Math.random() * 0.42;
          this.playFirePop(clampedFire);
        }
      }
    }

    if (!active) return;

    this.ambienceTimer -= dt;
    if (this.ambienceTimer <= 0) {
      if (rainIntensity > 0.5) {
        this.ambienceTimer = 3.5;
      } else if (isNight) {
        this.playCricketChirp();
        this.ambienceTimer = 1.6 + Math.random() * 2.6;
      } else {
        this.playBirdCall();
        this.ambienceTimer = 2.8 + Math.random() * 4.8;
      }
    }
  }

  private playDistantThunder(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.ambienceGain || !this.brownNoiseCache) return;
    if (!this.canPlay('thunder', 1500)) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.brownNoiseCache;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(140, now);
    lp.frequency.exponentialRampToValueAtTime(62, now + 2.4);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.42, now + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.ambienceGain);
    src.start(now, Math.random() * 0.5, 2.9);
  }

  public playThunderCrack(): void {
    this.playDistantThunder();
  }

  private playFirePop(intensity: number): void {
    if (!this.ctx || !this.ambienceGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1100 + Math.random() * 1400, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.03);
    gain.gain.setValueAtTime(0.06 * intensity, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
    osc.connect(gain);
    gain.connect(this.ambienceGain);
    osc.start(now);
    osc.stop(now + 0.042);
  }

  private playBirdCall(): void {
    if (!this.ctx || !this.wildlifeGain) return;
    const now = this.ctx.currentTime;
    const baseFreq = 1900 + Math.random() * 950;
    const notes = 2 + Math.floor(Math.random() * 3);
    const pan = this.ctx.createStereoPanner?.();
    if (pan) {
      pan.pan.value = Math.random() * 1.4 - 0.7;
      pan.connect(this.wildlifeGain);
    }
    const dest = pan ?? this.wildlifeGain;
    for (let i = 0; i < notes; i++) {
      const t = now + i * 0.135;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * (i % 2 === 0 ? 1.24 : 0.88), t + 0.09);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.038, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.115);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.125);
    }
    if (pan) window.setTimeout(() => pan.disconnect(), 700);
  }

  public playBirdFlush(x: number, y: number, z: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.wildlifeGain || !this.noiseCache) return;
    if (!this.canPlay('bird_flush', 900)) return;
    const panner = this.createPanner(x, y, z, this.wildlifeGain, 4, 52);
    const dest = panner ?? this.wildlifeGain;
    const now = ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      const t = now + i * 0.085;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseCache;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1150 + i * 160;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
      src.connect(bp);
      bp.connect(g);
      g.connect(dest);
      src.start(t, Math.random(), 0.08);
    }
    if (panner) window.setTimeout(() => panner.disconnect(), 500);
  }

  private playCricketChirp(): void {
    if (!this.ctx || !this.wildlifeGain) return;
    const now = this.ctx.currentTime;
    const freq = 3400 + Math.random() * 550;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.02, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.042);
      osc.connect(gain);
      gain.connect(this.wildlifeGain);
      osc.start(t);
      osc.stop(t + 0.048);
    }
  }

  // ---------------------------------------------------------------------------
  // Surface-Specific Footsteps, Jump, Landing & Exhaustion Breathing
  // ---------------------------------------------------------------------------
  public playFootstep(sprinting: boolean, inWater: boolean, surface: SurfaceType = 'grass'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    if (!this.canPlay('step', sprinting ? 180 : 260)) return;
    const now = ctx.currentTime;
    const activeSurface: SurfaceType = inWater ? 'water' : surface;

    const volScale = sprinting ? 1.38 : 0.92;

    if (activeSurface === 'water' && this.noiseCache) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseCache;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(sprinting ? 880 : 640, now);
      bp.frequency.exponentialRampToValueAtTime(320, now + 0.18);
      bp.Q.value = 1.0;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.18 * volScale, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.21);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      src.start(now, Math.random() * 1.5, 0.22);
      return;
    }

    if (activeSurface === 'wood') {
      // Hollow wooden plank knock (shelter floor, cabin, dock, boat)
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const f = (sprinting ? 168 : 138) + Math.random() * 24;
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.085);
      g.gain.setValueAtTime(0.22 * volScale, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.12);
      return;
    }

    // Ground thump tuned per surface
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    const baseThud =
      activeSurface === 'rock'
        ? 185
        : activeSurface === 'gravel'
          ? 142
          : activeSurface === 'mud'
            ? 84
            : 106;
    osc.frequency.setValueAtTime(baseThud + Math.random() * 20, now);
    osc.frequency.exponentialRampToValueAtTime(activeSurface === 'rock' ? 68 : 38, now + 0.08);
    g.gain.setValueAtTime((activeSurface === 'grass' ? 0.085 : 0.13) * volScale, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.11);

    // Filtered noise texture layer per surface
    if (this.noiseCache) {
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = this.noiseCache;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      if (activeSurface === 'grass') {
        bp.frequency.value = 1850 + Math.random() * 450;
        bp.Q.value = 0.9;
      } else if (activeSurface === 'dirt') {
        bp.frequency.value = 1150 + Math.random() * 280;
        bp.Q.value = 1.25;
      } else if (activeSurface === 'mud') {
        bp.frequency.setValueAtTime(520, now);
        bp.frequency.exponentialRampToValueAtTime(240, now + 0.11);
        bp.Q.value = 2.6;
      } else if (activeSurface === 'gravel') {
        bp.frequency.value = 2750 + Math.random() * 850;
        bp.Q.value = 1.1;
      } else {
        // rock
        bp.frequency.value = 1650 + Math.random() * 300;
        bp.Q.value = 3.1;
      }
      const ng = ctx.createGain();
      const dur = activeSurface === 'mud' ? 0.12 : activeSurface === 'rock' ? 0.045 : 0.08;
      ng.gain.setValueAtTime((activeSurface === 'rock' ? 0.11 : 0.075) * volScale, now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      nSrc.connect(bp);
      bp.connect(ng);
      ng.connect(this.sfxGain);
      nSrc.start(now, Math.random() * 2.0, dur + 0.02);
    }
  }

  public playJump(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(215, now + 0.1);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playLanding(intensity = 0.6, surface: SurfaceType = 'dirt'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    if (!this.canPlay('land', 180)) return;
    const k = Math.max(0.25, Math.min(1.4, intensity));
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(surface === 'wood' ? 145 : 108, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.16);
    g.gain.setValueAtTime(0.22 * k, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.19);
    this.playFootstep(true, surface === 'water', surface);
  }

  public playBreathing(exhausted: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseCache) return;
    if (!this.canPlay('breath', exhausted ? 950 : 1400)) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseCache;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(exhausted ? 820 : 620, now);
    bp.frequency.exponentialRampToValueAtTime(360, now + 0.42);
    bp.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(exhausted ? 0.095 : 0.05, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random() * 1.5, 0.5);
  }

  // ---------------------------------------------------------------------------
  // UI, Inventory, Tool, Collecting & Crafting SFX
  // ---------------------------------------------------------------------------
  public playInventoryClick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.canPlay('ui_click', 50)) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.045);
    g.gain.setValueAtTime(0.065, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playEquipTool(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.canPlay('equip', 110)) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(490, now + 0.065);
    g.gain.setValueAtTime(0.085, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  public playCollect(kind: string): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    if (kind === 'water') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(680, now + 0.16);
      g.gain.setValueAtTime(0.13, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.24);
      return;
    }

    const base =
      kind === 'wood' || kind === 'logs' || kind === 'sticks' || kind === 'branches'
        ? 210
        : kind === 'stone' || kind === 'flint'
          ? 340
          : kind === 'mushrooms' || kind === 'fiber'
            ? 430
            : 520;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = kind === 'stone' || kind === 'flint' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.48, now + 0.1);
    g.gain.setValueAtTime(0.13, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playDiscoveryChime(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) return;
    const now = ctx.currentTime;
    [392.0, 493.88, 587.33, 783.99].forEach((freq, i) => {
      const t = now + i * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.095, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
      osc.connect(gain);
      gain.connect(this.musicGain!);
      osc.start(t);
      osc.stop(t + 0.9);
    });
  }

  public playDawnChord(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) return;
    const now = ctx.currentTime;
    [261.63, 329.63, 392.0, 523.25].forEach((freq, i) => {
      const t = now + i * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.45);
      osc.connect(gain);
      gain.connect(this.musicGain!);
      osc.start(t);
      osc.stop(t + 1.5);
    });
  }

  public playCraft(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    [392, 523.25, 659.25].forEach((freq, i) => {
      const t = now + i * 0.065;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playPlace(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(44, now + 0.14);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playConsume(): void {
    this.playEat();
  }

  public playEat(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseCache) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.17;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseCache;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1150 + i * 180;
      bp.Q.value = 1.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      src.start(t, Math.random(), 0.09);
    }
  }

  public playDrink(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.21;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(210 + i * 14, t);
      osc.frequency.exponentialRampToValueAtTime(480, t + 0.09);
      osc.frequency.exponentialRampToValueAtTime(175, t + 0.16);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.035);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.18);
    }
  }

  public playHeal(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseCache) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseCache;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1600;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.1, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random(), 0.24);

    const tone = ctx.createOscillator();
    const tg = ctx.createGain();
    tone.type = 'sine';
    tone.frequency.setValueAtTime(440, now + 0.08);
    tone.frequency.exponentialRampToValueAtTime(660, now + 0.34);
    tg.gain.setValueAtTime(0.001, now + 0.08);
    tg.gain.linearRampToValueAtTime(0.1, now + 0.14);
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    tone.connect(tg);
    tg.connect(this.sfxGain);
    tone.start(now + 0.08);
    tone.stop(now + 0.46);
  }

  public playWaterSplash(heavy = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseCache) return;
    if (!this.canPlay('splash', 140)) return;
    const now = ctx.currentTime;
    const dur = heavy ? 0.55 : 0.28;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseCache;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(heavy ? 760 : 980, now);
    bp.frequency.exponentialRampToValueAtTime(240, now + dur);
    bp.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(heavy ? 0.34 : 0.19, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random(), dur + 0.04);
  }

  public playSwimStroke(): void {
    this.playWaterSplash(false);
  }

  public playDrownGasp(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.08;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(190 + i * 65, t);
      osc.frequency.exponentialRampToValueAtTime(520 + i * 90, t + 0.06);
      g.gain.setValueAtTime(0.09, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.08);
    }
  }

  public playFishingCast(): void {
    this.playSwingWhoosh();
    window.setTimeout(() => this.playWaterSplash(false), 320);
  }

  public playFishingBite(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    this.playWaterSplash(false);
    const now = ctx.currentTime;
    [520, 740].forEach((f, idx) => {
      const t = now + idx * 0.09;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  public playFishingCatch(): void {
    this.playDiscoveryChime();
  }

  public playToolBreak(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    [320, 190, 95].forEach((f, i) => {
      const t = now + i * 0.045;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.45, t + 0.09);
      g.gain.setValueAtTime(0.09, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.12);
    });
  }

  public playLighterFlick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseCache) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseCache;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random(), 0.07);
  }

  public playFlintStrike(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(2400, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.06);
    g.gain.setValueAtTime(0.15, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playFireIgnite(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseCache) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseCache;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(380, now);
    bp.frequency.exponentialRampToValueAtTime(1150, now + 0.22);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.1);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.56);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random(), 0.58);
  }

  public playFireExtinguish(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseCache) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseCache;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2400, now);
    hp.frequency.exponentialRampToValueAtTime(950, now + 0.65);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random(), 0.75);
  }

  // ---------------------------------------------------------------------------
  // Combat, Axe Chopping & Tree Falling SFX
  // ---------------------------------------------------------------------------
  public playPlayerHurt(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    if (!this.canPlay('hurt', 220)) return;
    const now = ctx.currentTime;
    const thud = ctx.createOscillator();
    const tg = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(125, now);
    thud.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    tg.gain.setValueAtTime(0.24, now);
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    thud.connect(tg);
    tg.connect(this.sfxGain);
    thud.start(now);
    thud.stop(now + 0.17);

    const voice = ctx.createOscillator();
    voice.type = 'sawtooth';
    voice.frequency.setValueAtTime(175 + Math.random() * 24, now + 0.02);
    voice.frequency.exponentialRampToValueAtTime(118, now + 0.24);
    const formant = ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(780, now + 0.02);
    formant.frequency.exponentialRampToValueAtTime(340, now + 0.22);
    formant.Q.value = 3.2;
    const vg = ctx.createGain();
    vg.gain.setValueAtTime(0.001, now + 0.02);
    vg.gain.linearRampToValueAtTime(0.26, now + 0.055);
    vg.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    voice.connect(formant);
    formant.connect(vg);
    vg.connect(this.sfxGain);
    voice.start(now + 0.02);
    voice.stop(now + 0.3);
  }

  public playSwingWhoosh(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseCache) return;
    if (!this.canPlay('whoosh', 160)) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseCache;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(560, now);
    bp.frequency.exponentialRampToValueAtTime(210, now + 0.17);
    bp.Q.value = 1.0;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random(), 0.2);
  }

  public playChop(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    if (!this.canPlay('chop', 120)) return;
    const now = ctx.currentTime;
    const thud = ctx.createOscillator();
    const tGain = ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(156 + Math.random() * 28, now);
    thud.frequency.exponentialRampToValueAtTime(44, now + 0.1);
    tGain.gain.setValueAtTime(0.32, now);
    tGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    thud.connect(tGain);
    tGain.connect(this.sfxGain);
    thud.start(now);
    thud.stop(now + 0.14);

    if (this.noiseCache) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseCache;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(980 + Math.random() * 340, now);
      bp.Q.value = 1.5;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.24, now);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.sfxGain);
      noise.start(now, Math.random(), 0.085);
    }
  }

  public playWoodCrack(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    [260, 175, 118].forEach((freq, i) => {
      const t = now + i * 0.065;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.34, t + 0.18);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 820;
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.21);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.22);
    });
    if (this.noiseCache) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseCache;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1180;
      bp.Q.value = 0.85;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.22, now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(this.sfxGain);
      noise.start(now, Math.random(), 0.36);
    }
  }

  public playTreeImpact(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const thud = ctx.createOscillator();
    const tGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(92, now);
    thud.frequency.exponentialRampToValueAtTime(24, now + 0.44);
    tGain.gain.setValueAtTime(0.42, now);
    tGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    thud.connect(tGain);
    tGain.connect(this.sfxGain);
    thud.start(now);
    thud.stop(now + 0.52);

    if (this.noiseCache) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseCache;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(980, now);
      lp.frequency.exponentialRampToValueAtTime(220, now + 0.48);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.26, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.54);
      src.connect(lp);
      lp.connect(g);
      g.connect(this.sfxGain);
      src.start(now, Math.random(), 0.56);
    }
  }

  public playPickaxeMine(hitOre = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    if (!this.canPlay('pick', 130)) return;
    const now = ctx.currentTime;

    // Sharp metallic/stone clang
    const ring = ctx.createOscillator();
    const rg = ctx.createGain();
    ring.type = 'triangle';
    ring.frequency.setValueAtTime(hitOre ? 1680 + Math.random() * 240 : 940 + Math.random() * 140, now);
    ring.frequency.exponentialRampToValueAtTime(hitOre ? 620 : 310, now + 0.16);
    rg.gain.setValueAtTime(0.24, now);
    rg.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    ring.connect(rg);
    rg.connect(this.sfxGain);
    ring.start(now);
    ring.stop(now + 0.19);

    if (this.noiseCache) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseCache;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450, now);
      bp.Q.value = 1.1;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      src.start(now, Math.random(), 0.12);
    }
  }

  public playBowShoot(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    // Elastic bowstring twang
    const twang = ctx.createOscillator();
    const tg = ctx.createGain();
    twang.type = 'triangle';
    twang.frequency.setValueAtTime(215, now);
    twang.frequency.exponentialRampToValueAtTime(88, now + 0.19);
    tg.gain.setValueAtTime(0.25, now);
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.21);
    twang.connect(tg);
    tg.connect(this.sfxGain);
    twang.start(now);
    twang.stop(now + 0.22);

    if (this.noiseCache) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseCache;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1900, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.16, now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      src.connect(hp);
      hp.connect(ng);
      ng.connect(this.sfxGain);
      src.start(now, Math.random(), 0.15);
    }
  }

  public playArrowImpact(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const thump = ctx.createOscillator();
    const g = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(185, now);
    thump.frequency.exponentialRampToValueAtTime(62, now + 0.08);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    thump.connect(g);
    g.connect(this.sfxGain);
    thump.start(now);
    thump.stop(now + 0.11);
  }

  public playTreeFall(): void {
    this.playWoodCrack();
  }

  // ---------------------------------------------------------------------------
  // Airplane Crash Cutscene SFX (always audible regardless of listener distance!)
  // ---------------------------------------------------------------------------
  public playPlaneRumble(intensity = 0.25): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(58 + intensity * 26, now);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 185;
    g.gain.setValueAtTime(intensity * 0.16, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.46);
  }

  public playPlaneAlarm(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.setValueAtTime(660, now + 0.12);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playPlaneImpact(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    const boom = ctx.createOscillator();
    const bg = ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(102, now);
    boom.frequency.exponentialRampToValueAtTime(22, now + 1.05);
    bg.gain.setValueAtTime(0.55, now);
    bg.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
    boom.connect(bg);
    bg.connect(this.sfxGain);
    boom.start(now);
    boom.stop(now + 1.2);

    const screech = ctx.createOscillator();
    const sg = ctx.createGain();
    screech.type = 'sawtooth';
    screech.frequency.setValueAtTime(440, now);
    screech.frequency.exponentialRampToValueAtTime(110, now + 0.78);
    const sbp = ctx.createBiquadFilter();
    sbp.type = 'bandpass';
    sbp.frequency.value = 690;
    sbp.Q.value = 2.4;
    sg.gain.setValueAtTime(0.22, now);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
    screech.connect(sbp);
    sbp.connect(sg);
    sg.connect(this.sfxGain);
    screech.start(now);
    screech.stop(now + 0.88);

    if (this.noiseCache) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseCache;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1250, now);
      lp.frequency.exponentialRampToValueAtTime(85, now + 1.85);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.5, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.95);
      src.connect(lp);
      lp.connect(g);
      g.connect(this.sfxGain);
      src.start(now, Math.random() * 0.4, 2.0);
    }
  }

  public playPositionalPlaneImpact(x: number, y: number, z: number): void {
    // Always layer non-spatial boom so cutscene crash is unmistakably loud & punchy
    this.playPlaneImpact();
    if (this.sfxGain) {
      this.playBufferAt('planeCrash', x, y, z, this.sfxGain, 0.85, 22, 220);
    }
  }

  // ---------------------------------------------------------------------------
  // Positional 3D Chop, Falling Tree & Wildlife
  // ---------------------------------------------------------------------------
  public playPositionalChop(x: number, y: number, z: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    if (this.playBufferAt('chop', x, y, z, this.sfxGain, 0.85, 4, 48)) return;
    // Play crisp near-field chop so player always hears their axe hit clearly
    this.playChop();
  }

  public playPositionalWoodCrack(x: number, y: number, z: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    if (this.playBufferAt('treeFall', x, y, z, this.sfxGain, 0.9, 5, 72)) return;
    this.playWoodCrack();
  }

  public playPositionalTreeImpact(x: number, y: number, z: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    if (this.playBufferAt('treeImpact', x, y, z, this.sfxGain, 1.0, 6, 88)) return;
    this.playTreeImpact();
  }

  public playAnimalSound(species: 'deer' | 'rabbit' | 'wolf' | 'bear'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.wildlifeGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    if (species === 'wolf') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.linearRampToValueAtTime(92, now + 0.35);
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.wildlifeGain);
      osc.start(now);
      osc.stop(now + 0.48);
    } else if (species === 'bear') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(96, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.58);
      filter.type = 'lowpass';
      filter.frequency.value = 280;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.16, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.64);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.wildlifeGain);
      osc.start(now);
      osc.stop(now + 0.66);
    } else if (species === 'deer') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.18);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      osc.connect(gain);
      gain.connect(this.wildlifeGain);
      osc.start(now);
      osc.stop(now + 0.24);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(60, now + 0.06);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
      osc.connect(gain);
      gain.connect(this.wildlifeGain);
      osc.start(now);
      osc.stop(now + 0.08);
    }
  }

  public playPositionalAnimal(species: 'deer' | 'rabbit' | 'wolf' | 'bear', x: number, y: number, z: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.wildlifeGain) return;
    if (!this.canPlay(`animal_${species}`, 900)) return;
    const panner = this.createPanner(x, y, z, this.wildlifeGain, 5.5, 72);
    if (!panner) {
      this.playAnimalSound(species);
      return;
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    if (species === 'wolf' && Math.random() > 0.52) {
      // Distant atmospheric wolf howl
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(290, now);
      osc.frequency.exponentialRampToValueAtTime(465, now + 0.45);
      osc.frequency.exponentialRampToValueAtTime(340, now + 1.55);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.28);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.75);
      osc.connect(g);
      g.connect(panner);
      osc.onended = () => panner.disconnect();
      osc.start(now);
      osc.stop(now + 1.8);
    } else if (species === 'wolf' || species === 'bear') {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(species === 'wolf' ? 145 : 96, now);
      osc.frequency.linearRampToValueAtTime(species === 'wolf' ? 92 : 52, now + 0.45);
      lp.frequency.value = species === 'wolf' ? 420 : 280;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(species === 'wolf' ? 0.14 : 0.2, now + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);
      osc.connect(lp);
      lp.connect(g);
      g.connect(panner);
      osc.onended = () => panner.disconnect();
      osc.start(now);
      osc.stop(now + 0.6);
    } else {
      osc.type = species === 'deer' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(species === 'deer' ? 640 : 160, now);
      osc.frequency.exponentialRampToValueAtTime(species === 'deer' ? 420 : 60, now + 0.16);
      g.gain.setValueAtTime(0.085, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      osc.connect(g);
      g.connect(panner);
      osc.onended = () => panner.disconnect();
      osc.start(now);
      osc.stop(now + 0.24);
    }
  }

  public playPositionalAnimalHit(species: 'deer' | 'rabbit' | 'wolf' | 'bear', x: number, y: number, z: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.wildlifeGain) return;
    const panner = this.createPanner(x, y, z, this.wildlifeGain, 4.0, 62);
    const dest = panner ?? this.wildlifeGain;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    if (species === 'wolf') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(840, now + 0.06);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.34);
      lp.type = 'bandpass';
      lp.frequency.value = 1100;
      lp.Q.value = 1.8;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.24, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
    } else if (species === 'bear') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(62, now + 0.52);
      lp.type = 'lowpass';
      lp.frequency.value = 460;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.28, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.56);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.22);
      lp.type = 'lowpass';
      lp.frequency.value = 1400;
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    }
    osc.connect(lp);
    lp.connect(g);
    g.connect(dest);
    osc.onended = () => panner?.disconnect();
    osc.start(now);
    osc.stop(now + 0.58);
  }

  public dispose(): void {
    this.stopVoice();
    this.setPlaneEngine(false);
    this.voiceBuffers.clear();
    this.sampleBuffers.clear();
    this.noiseCache = null;
    this.brownNoiseCache = null;
    if (this.ctx) {
      this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
    this.compressor = null;
    this.masterGain = null;
    this.ambienceGain = null;
    this.sfxGain = null;
    this.wildlifeGain = null;
    this.musicGain = null;
    this.firePanner = null;
    this.voiceGain = null;
    this.windGain = null;
    this.leavesGain = null;
    this.rainGain = null;
    this.riverGain = null;
    this.waterfallGain = null;
    this.shoreGain = null;
    this.crashWindGain = null;
    this.musicPadGain = null;
    this.musicOscA = null;
    this.musicOscB = null;
    this.musicOscC = null;
    this.planeEngineGain = null;
    this.planeEngineOscA = null;
    this.planeEngineOscB = null;
    this.planeWindGain = null;
    this.unlocked = false;
  }
}
