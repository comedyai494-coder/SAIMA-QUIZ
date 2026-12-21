// Gentle Web Audio ambient music-box & soft piano loop (no external MP3 dependency)
class AmbientMusicController {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timer: number | null = null;
  private stepIndex = 0;
  private playing = false;

  // Warm dreamy major 7th pentatonic progression (C4 -> Am7 -> Fmaj7 -> G6)
  private readonly chords: number[][] = [
    [261.63, 329.63, 392.0, 493.88],
    [220.0, 261.63, 329.63, 392.0],
    [174.61, 220.0, 261.63, 329.63],
    [196.0, 246.94, 293.66, 329.63],
  ];

  private readonly melody: Array<number | null> = [
    523.25, 659.25, null, 587.33, 493.88, null, 523.25, null,
    440.0, 523.25, null, 659.25, 587.33, null, 523.25, null,
  ];

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.08;
      this.masterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  private playNote(freq: number, duration: number, volume: number, type: OscillatorType = 'sine') {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  private tick = () => {
    if (!this.playing) return;
    const bar = Math.floor(this.stepIndex / 4) % this.chords.length;
    if (this.stepIndex % 4 === 0) {
      const chord = this.chords[bar];
      chord.forEach((freq, i) => {
        window.setTimeout(() => {
          if (this.playing) this.playNote(freq, 2.8, 0.14, 'sine');
        }, i * 95);
      });
    }
    const melNote = this.melody[this.stepIndex % this.melody.length];
    if (melNote) {
      this.playNote(melNote, 1.45, 0.16, 'triangle');
    }
    this.stepIndex += 1;
  };

  public start(): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (this.playing) return true;
    this.playing = true;
    this.tick();
    this.timer = window.setInterval(this.tick, 680);
    return true;
  }

  public stop() {
    this.playing = false;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  // Gentle chime chord when playing surprise voice message fallback
  public playSurpriseChime() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      window.setTimeout(() => {
        this.playNote(freq, 1.6, 0.22, 'triangle');
      }, idx * 140);
    });
  }
}

export const ambientMusic = new AmbientMusicController();
