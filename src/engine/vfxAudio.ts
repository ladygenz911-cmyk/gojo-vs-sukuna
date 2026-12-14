export class VfxAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private captureDest: MediaStreamAudioDestinationNode | null = null;
  private muted = false;
  private lastBeatIndex = -1;
  private lastSceneId = '';

  public ensureInitialized(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -14;
    this.compressor.knee.value = 18;
    this.compressor.ratio.value = 6;
    this.compressor.attack.value = 0.003;
    this.compressor.release.value = 0.2;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.68;

    this.captureDest = this.ctx.createMediaStreamDestination();

    this.compressor.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);
    this.masterGain.connect(this.captureDest);
  }

  public getCaptureStream(): MediaStream | null {
    this.ensureInitialized();
    return this.captureDest?.stream ?? null;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.68, this.ctx.currentTime, 0.03);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public resetTracking(): void {
    this.lastBeatIndex = -1;
    this.lastSceneId = '';
  }

  public updatePlayback(timeSec: number, sceneId: string, bpm: number, isPlaying: boolean, hasImpactFlash: boolean, rendererId: string): void {
    if (!isPlaying || !this.ctx || !this.compressor) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    const beatDuration = 60 / Math.max(60, bpm);
    const beatIndex = Math.floor(timeSec / beatDuration);

    // Scene transition cues
    if (sceneId !== this.lastSceneId) {
      this.lastSceneId = sceneId;
      if (rendererId === 'black_flash') {
        this.triggerBlackFlash();
      } else if (rendererId === 'hollow_purple_200' || rendererId === 'unlimited_hollow_purple') {
        this.triggerHollowPurple();
      } else if (rendererId === 'world_cutting_slash') {
        this.triggerWorldCuttingSlash();
      } else if (rendererId === 'malevolent_shrine_cuts' || rendererId === 'domain_clash_wide') {
        this.triggerDomainSlash();
      } else if (rendererId === 'aerial_domain_shatter' || rendererId === 'blue_fists_collapse') {
        this.triggerGlassShatter();
      } else if (hasImpactFlash) {
        this.triggerImpactBoom(0.85);
      }
    }

    if (beatIndex === this.lastBeatIndex) return;
    this.lastBeatIndex = beatIndex;

    // Quiet silence transition around 298.5 - 301.5
    if (timeSec >= 298.5 && timeSec < 301.0) return;

    if (timeSec < 300.0) {
      // High-energy 130 BPM dark electro-pop groove (Acts I-V)
      const stepInBar = beatIndex % 4;
      this.playKick(stepInBar === 0 ? 1.0 : 0.85);
      if (stepInBar === 1 || stepInBar === 3) {
        this.playSnareClap(0.55);
      }
      this.playSynthBass(beatIndex, timeSec);
      if (stepInBar === 0) {
        this.playSynthLeadChord(beatIndex, timeSec);
      }
    } else {
      // Melancholic 92 BPM epilogue pad (Act VI)
      const stepInBar = beatIndex % 4;
      if (stepInBar === 0) {
        this.playEpiloguePad(beatIndex);
      }
      if (stepInBar === 2 && timeSec < 344) {
        this.playSoftPulse();
      }
    }
  }

  private playKick(gainVal: number): void {
    if (!this.ctx || !this.compressor) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);

    gain.gain.setValueAtTime(0.62 * gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    gain.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  private playSnareClap(gainVal: number): void {
    if (!this.ctx || !this.compressor) return;
    const now = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.12);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.3));
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1850;
    filter.Q.value = 1.1;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.32 * gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.compressor);
    noise.start(now);
  }

  private playSynthBass(beatIndex: number, timeSec: number): void {
    if (!this.ctx || !this.compressor) return;
    const now = this.ctx.currentTime;
    // Driving dark minor progression (F#2, D2, A2, E2)
    const progression = [92.5, 73.42, 110.0, 82.41];
    const bar = Math.floor(beatIndex / 4) % progression.length;
    const freq = progression[bar];

    const osc = this.ctx.createOscillator();
    osc.type = timeSec > 68 && timeSec < 292 ? 'sawtooth' : 'triangle';

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);
    filter.frequency.exponentialRampToValueAtTime(160, now + 0.35);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    osc.frequency.setValueAtTime(freq, now);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.44);
  }

  private playSynthLeadChord(beatIndex: number, timeSec: number): void {
    if (!this.ctx || !this.compressor) return;
    const now = this.ctx.currentTime;
    const roots = [369.99, 293.66, 440.0, 329.63]; // F#4, D4, A4, E4
    const root = roots[Math.floor(beatIndex / 4) % roots.length];
    const chord = [root, root * 1.1892, root * 1.4983];
    const intensity = timeSec > 68 ? 0.08 : 0.05;

    for (const freq of chord) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1400;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(intensity, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.6);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.compressor);
      osc.start(now);
      osc.stop(now + 1.65);
    }
  }

  private playEpiloguePad(beatIndex: number): void {
    if (!this.ctx || !this.compressor) return;
    const now = this.ctx.currentTime;
    const chords = [
      [220.0, 277.18, 329.63], // A maj
      [196.0, 246.94, 293.66], // G maj
      [164.81, 196.0, 246.94], // E min
      [146.83, 185.0, 220.0], // D maj
    ];
    const notes = chords[Math.floor(beatIndex / 4) % chords.length];
    for (const freq of notes) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.09, now + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 2.5);
      osc.connect(gain);
      gain.connect(this.compressor);
      osc.start(now);
      osc.stop(now + 2.55);
    }
  }

  private playSoftPulse(): void {
    if (!this.ctx || !this.compressor) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(70, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.25);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain);
    gain.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  public triggerImpactBoom(intensity = 1): void {
    if (!this.ctx || !this.compressor) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.45);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.55 * intensity, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc.connect(gain);
    gain.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.52);
  }

  public triggerHollowPurple(): void {
    if (!this.ctx || !this.compressor) return;
    const now = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(110, now);
    osc1.frequency.exponentialRampToValueAtTime(55, now + 1.4);
    osc2.frequency.setValueAtTime(220, now);
    osc2.frequency.exponentialRampToValueAtTime(48, now + 1.4);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + 1.4);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.45);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.compressor);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 1.5);
    osc2.stop(now + 1.5);
  }

  public triggerBlackFlash(): void {
    if (!this.ctx || !this.compressor) return;
    const now = this.ctx.currentTime;
    // Tectonic snap + sub drop
    this.triggerImpactBoom(1.25);
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.22);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(gain);
    gain.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public triggerDomainSlash(): void {
    if (!this.ctx || !this.compressor) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(2600, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.18);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public triggerGlassShatter(): void {
    if (!this.ctx || !this.compressor) return;
    const now = this.ctx.currentTime;
    const freqs = [1850, 2420, 3190, 4120];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.compressor) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.03);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.14, now + idx * 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.03 + 0.22);
      osc.connect(gain);
      gain.connect(this.compressor);
      osc.start(now + idx * 0.03);
      osc.stop(now + idx * 0.03 + 0.24);
    });
  }

  public triggerWorldCuttingSlash(): void {
    if (!this.ctx || !this.compressor) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(4200, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.55);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(gain);
    gain.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.62);
  }
}
