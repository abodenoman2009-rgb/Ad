/**
 * Procedural Web Audio synthesizer for Yemen City Drive.
 * Zero external MP3 dependencies — generates engine note, horn, rain, screech, and impact foley.
 */
export class DrivingAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private screechGain: GainNode | null = null;
  private hornOscA: OscillatorNode | null = null;
  private hornOscB: OscillatorNode | null = null;
  private hornGain: GainNode | null = null;
  private muted = false;
  private initialized = false;
  private basePitch = 58;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx?.state === 'suspended') {
        this.ctx.resume().catch(() => undefined);
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.45;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Engine synth (dual detuned oscillators through warm lowpass filter)
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 260;
      engineFilter.Q.value = 2.4;

      const engineGain = ctx.createGain();
      engineGain.gain.value = 0.08;
      engineFilter.connect(engineGain);
      engineGain.connect(master);

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = this.basePitch;
      osc1.connect(engineFilter);
      osc1.start();

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = this.basePitch * 0.5;
      osc2.connect(engineFilter);
      osc2.start();

      this.engineOsc1 = osc1;
      this.engineOsc2 = osc2;
      this.engineFilter = engineFilter;
      this.engineGain = engineGain;

      // White noise buffer reused for rain ambience & tire screech
      const bufSize = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = noiseBuf;
      rainSrc.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 1150;
      rainFilter.Q.value = 0.45;
      const rainGain = ctx.createGain();
      rainGain.gain.value = 0;
      rainSrc.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(master);
      rainSrc.start();
      this.rainGain = rainGain;

      const screechSrc = ctx.createBufferSource();
      screechSrc.buffer = noiseBuf;
      screechSrc.loop = true;
      const screechFilter = ctx.createBiquadFilter();
      screechFilter.type = 'bandpass';
      screechFilter.frequency.value = 1650;
      screechFilter.Q.value = 9.0;
      const screechGain = ctx.createGain();
      screechGain.gain.value = 0;
      screechSrc.connect(screechFilter);
      screechFilter.connect(screechGain);
      screechGain.connect(master);
      screechSrc.start();
      this.screechGain = screechGain;

      // Dual-tone Yemeni car horn
      const hornGain = ctx.createGain();
      hornGain.gain.value = 0;
      hornGain.connect(master);
      const hornA = ctx.createOscillator();
      hornA.type = 'sawtooth';
      hornA.frequency.value = 392;
      const hornB = ctx.createOscillator();
      hornB.type = 'sawtooth';
      hornB.frequency.value = 494;
      const hornFilter = ctx.createBiquadFilter();
      hornFilter.type = 'lowpass';
      hornFilter.frequency.value = 1800;
      hornA.connect(hornFilter);
      hornB.connect(hornFilter);
      hornFilter.connect(hornGain);
      hornA.start();
      hornB.start();
      this.hornOscA = hornA;
      this.hornOscB = hornB;
      this.hornGain = hornGain;

      this.initialized = true;
    } catch {
      // Audio unavailable (headless / restricted autoplay)
    }
  }

  public setBasePitch(pitchHz: number): void {
    this.basePitch = pitchHz;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.45, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public update(params: {
    rpm: number;
    throttle: number;
    speedKmh: number;
    isPaused: boolean;
    isRaining: boolean;
    screeching: boolean;
    honking: boolean;
  }): void {
    if (!this.initialized || !this.ctx) return;
    const t = this.ctx.currentTime;

    if (params.isPaused) {
      this.engineGain?.gain.setTargetAtTime(0, t, 0.08);
      this.rainGain?.gain.setTargetAtTime(0, t, 0.08);
      this.screechGain?.gain.setTargetAtTime(0, t, 0.05);
      this.hornGain?.gain.setTargetAtTime(0, t, 0.03);
      return;
    }

    const rpmNorm = Math.max(0, Math.min(1, (params.rpm - 800) / 5600));
    const freq = this.basePitch * (0.85 + rpmNorm * 2.15);
    this.engineOsc1?.frequency.setTargetAtTime(freq, t, 0.06);
    this.engineOsc2?.frequency.setTargetAtTime(freq * 0.5, t, 0.06);
    this.engineFilter?.frequency.setTargetAtTime(220 + rpmNorm * 950 + params.throttle * 300, t, 0.06);
    this.engineGain?.gain.setTargetAtTime(0.06 + params.throttle * 0.1 + rpmNorm * 0.07, t, 0.06);

    this.rainGain?.gain.setTargetAtTime(params.isRaining ? 0.16 : 0, t, 0.25);
    this.screechGain?.gain.setTargetAtTime(
      params.screeching && params.speedKmh > 18 ? 0.09 : 0,
      t,
      0.04,
    );
    this.hornGain?.gain.setTargetAtTime(params.honking ? 0.14 : 0, t, 0.02);
  }

  public playImpact(intensity: number): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115 + intensity * 40, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.18);
    gain.gain.setValueAtTime(0.28 * Math.min(1, 0.4 + intensity), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  public playShift(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(90, t + 0.06);
    gain.gain.setValueAtTime(0.045, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  public playSignalTick(high: boolean): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = high ? 920 : 720;
    gain.gain.setValueAtTime(0.03, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.04);
  }

  public dispose(): void {
    this.hornOscA?.stop();
    this.hornOscB?.stop();
    this.engineOsc1?.stop();
    this.engineOsc2?.stop();
    this.ctx?.close().catch(() => undefined);
    this.ctx = null;
    this.initialized = false;
  }
}
