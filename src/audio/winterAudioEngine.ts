// Procedural Web Audio API Music-Box & Winter Piano Cover Engine
// Inspired by EXO's "The First Snow (初雪 / 첫 눈)" in C Major (~120 BPM)
// Synthesizes warm electric-piano chords, celesta lead melody, subtle sleigh bells, and hall reverb.

interface BarScore {
  pad: number[]; // Sustained warm pad chord (MIDI)
  arp: (number | null)[]; // 8 eighth-note accompaniment slots
  melody: (number | null)[]; // 8 eighth-note lead celesta melody slots
  bellBeats: number[]; // Eighth-note indices [0..7] for soft sleigh bell shimmer
}

// 16-bar C-Major arrangement of "The First Snow (初雪)" chorus & interlude
const FIRST_SNOW_SCORE: BarScore[] = [
  // Bar 1: C — "첫 눈 오는 이런 오후에" motif
  {
    pad: [48, 55, 60, 64],
    arp: [48, 55, 60, 64, 67, 64, 60, 55],
    melody: [76, null, 79, null, 79, 76, 74, null],
    bellBeats: [2, 6],
  },
  // Bar 2: G/B
  {
    pad: [47, 55, 59, 62],
    arp: [47, 55, 59, 62, 67, 62, 59, 55],
    melody: [72, null, 74, 76, 74, null, 72, null],
    bellBeats: [2, 6],
  },
  // Bar 3: Am7
  {
    pad: [45, 52, 57, 60],
    arp: [45, 52, 57, 60, 64, 60, 57, 52],
    melody: [69, null, 72, null, 76, 74, 72, null],
    bellBeats: [2, 6],
  },
  // Bar 4: Em/G
  {
    pad: [43, 52, 55, 59],
    arp: [43, 52, 55, 59, 64, 59, 55, 52],
    melody: [71, null, null, 72, 74, null, null, null],
    bellBeats: [2, 6],
  },
  // Bar 5: Fmaj7
  {
    pad: [41, 48, 53, 57],
    arp: [41, 48, 53, 57, 60, 57, 53, 48],
    melody: [72, null, 74, 76, 77, null, 76, null],
    bellBeats: [2, 6],
  },
  // Bar 6: C/E
  {
    pad: [40, 48, 55, 60],
    arp: [40, 48, 55, 60, 64, 60, 55, 48],
    melody: [74, null, 72, null, 72, null, null, null],
    bellBeats: [2, 6],
  },
  // Bar 7: Dm7
  {
    pad: [50, 57, 60, 65],
    arp: [50, 57, 60, 65, 69, 65, 60, 57],
    melody: [69, null, 72, 74, 76, null, 74, null],
    bellBeats: [2, 6],
  },
  // Bar 8: G7sus4 -> G7
  {
    pad: [43, 55, 59, 65],
    arp: [43, 55, 60, 62, 67, 65, 62, 59],
    melody: [74, null, null, 76, 74, null, 71, null],
    bellBeats: [2, 6],
  },
  // Bar 9: C — soaring second phrase
  {
    pad: [48, 55, 60, 64],
    arp: [48, 55, 60, 64, 67, 64, 60, 55],
    melody: [79, null, 79, null, 81, 79, 76, null],
    bellBeats: [2, 6],
  },
  // Bar 10: G/B
  {
    pad: [47, 55, 59, 62],
    arp: [47, 55, 59, 62, 67, 62, 59, 55],
    melody: [74, null, 76, 79, 76, null, 74, null],
    bellBeats: [2, 6],
  },
  // Bar 11: Am7
  {
    pad: [45, 52, 57, 60],
    arp: [45, 52, 57, 60, 64, 60, 57, 52],
    melody: [72, null, 74, 76, 79, null, 76, null],
    bellBeats: [2, 6],
  },
  // Bar 12: Em7
  {
    pad: [43, 52, 55, 59],
    arp: [43, 52, 55, 59, 64, 59, 55, 52],
    melody: [74, null, null, 72, 71, null, null, null],
    bellBeats: [2, 6],
  },
  // Bar 13: Fmaj7
  {
    pad: [41, 48, 53, 57],
    arp: [41, 48, 53, 57, 64, 57, 53, 48],
    melody: [77, null, 76, 74, 72, null, 74, null],
    bellBeats: [2, 6],
  },
  // Bar 14: G6 -> G7
  {
    pad: [43, 55, 59, 62],
    arp: [43, 55, 59, 62, 67, 62, 59, 55],
    melody: [76, null, 74, null, 79, null, 74, null],
    bellBeats: [2, 6],
  },
  // Bar 15: Em7 -> Am7
  {
    pad: [52, 55, 59, 64],
    arp: [52, 59, 64, 67, 45, 52, 57, 64],
    melody: [72, null, 74, 76, 74, null, 72, null],
    bellBeats: [2, 6],
  },
  // Bar 16: Dm7 -> G7 -> C resolve turnaround
  {
    pad: [50, 55, 59, 65],
    arp: [50, 57, 60, 65, 43, 55, 59, 62],
    melody: [72, null, null, null, 74, null, 71, null],
    bellBeats: [2, 6],
  },
];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function createHallImpulse(ctx: AudioContext, duration = 2.4, decay = 2.9): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * duration);
  const impulse = ctx.createBuffer(2, length, rate);

  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const white = Math.random() * 2 - 1;
      lp = lp * 0.7 + white * 0.3;
      data[i] = lp * Math.pow(1 - t, decay) * 0.6;
    }
  }
  return impulse;
}

export class WinterAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private sleighBuffer: AudioBuffer | null = null;
  private timerId: number | null = null;

  private isPlaying = false;
  private isMuted = false;
  private barIndex = 0;
  private stepIndex = 0;
  private nextStepTime = 0;
  private readonly stepDuration = 0.25; // 120 BPM eighth note = 0.25s (2.0s per bar)

  private ensureContext(): AudioContext {
    if (this.ctx) return this.ctx;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 3;

    const masterFilter = ctx.createBiquadFilter();
    masterFilter.type = 'lowpass';
    masterFilter.frequency.value = 4200;
    masterFilter.Q.value = 0.4;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0;

    const dryGain = ctx.createGain();
    dryGain.gain.value = 0.66;

    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.42;

    const reverb = ctx.createConvolver();
    reverb.buffer = createHallImpulse(ctx);

    dryGain.connect(masterFilter);
    wetGain.connect(reverb);
    reverb.connect(masterFilter);
    masterFilter.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    this.masterGain = masterGain;
    this.dryGain = dryGain;
    this.wetGain = wetGain;
    this.reverbNode = reverb;

    // Synthesize short noise burst for soft sleigh-bell jingle
    const sLen = Math.floor(ctx.sampleRate * 0.14);
    const sBuf = ctx.createBuffer(1, sLen, ctx.sampleRate);
    const sData = sBuf.getChannelData(0);
    for (let i = 0; i < sLen; i++) {
      const env = Math.exp((-i / sLen) * 5.2);
      sData[i] = (Math.random() * 2 - 1) * env;
    }
    this.sleighBuffer = sBuf;

    return ctx;
  }

  private scheduleWarmPad(notes: number[], startTime: number, duration: number) {
    if (!this.ctx || !this.dryGain || !this.wetGain) return;
    const ctx = this.ctx;

    for (const midi of notes) {
      const freq = midiToFreq(midi);
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      oscA.type = 'triangle';
      oscB.type = 'sine';
      oscA.frequency.setValueAtTime(freq, startTime);
      oscB.frequency.setValueAtTime(freq * 1.0022, startTime);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(860, startTime);
      filter.frequency.linearRampToValueAtTime(1250, startTime + duration * 0.4);
      filter.frequency.linearRampToValueAtTime(700, startTime + duration);

      const peak = 0.036;
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peak, startTime + 0.35);
      gain.gain.setValueAtTime(peak * 0.85, startTime + duration - 0.45);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(gain);
      gain.connect(this.dryGain);
      gain.connect(this.wetGain);

      oscA.start(startTime);
      oscB.start(startTime);
      oscA.stop(startTime + duration + 0.05);
      oscB.stop(startTime + duration + 0.05);
    }
  }

  private schedulePianoArp(midi: number, startTime: number) {
    if (!this.ctx || !this.dryGain || !this.wetGain) return;
    const ctx = this.ctx;
    const freq = midiToFreq(midi);

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1850, startTime);
    filter.frequency.exponentialRampToValueAtTime(520, startTime + 0.85);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(0.058, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.95);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.dryGain);
    gain.connect(this.wetGain);

    osc.start(startTime);
    osc.stop(startTime + 1.05);
  }

  private scheduleCelestaLead(midi: number, startTime: number) {
    if (!this.ctx || !this.dryGain || !this.wetGain) return;
    const ctx = this.ctx;
    const freq = midiToFreq(midi);

    const fundamental = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const fundGain = ctx.createGain();
    const overGain = ctx.createGain();

    fundamental.type = 'sine';
    fundamental.frequency.setValueAtTime(freq, startTime);

    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2.0, startTime);

    fundGain.gain.setValueAtTime(0.0001, startTime);
    fundGain.gain.linearRampToValueAtTime(0.088, startTime + 0.012);
    fundGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 1.25);

    overGain.gain.setValueAtTime(0.0001, startTime);
    overGain.gain.linearRampToValueAtTime(0.022, startTime + 0.008);
    overGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.45);

    fundamental.connect(fundGain);
    overtone.connect(overGain);
    fundGain.connect(this.dryGain);
    fundGain.connect(this.wetGain);
    overGain.connect(this.wetGain);

    fundamental.start(startTime);
    overtone.start(startTime);
    fundamental.stop(startTime + 1.35);
    overtone.stop(startTime + 0.55);
  }

  private scheduleSleighBell(startTime: number) {
    if (!this.ctx || !this.sleighBuffer || !this.dryGain || !this.wetGain) return;
    const ctx = this.ctx;

    const src = ctx.createBufferSource();
    src.buffer = this.sleighBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 6600;
    filter.Q.value = 3.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.026, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.13);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.dryGain);
    gain.connect(this.wetGain);

    src.start(startTime);
  }

  private scheduleLoop = () => {
    if (!this.ctx || !this.isPlaying) return;
    const lookahead = 0.32;

    while (this.nextStepTime < this.ctx.currentTime + lookahead) {
      const bar = FIRST_SNOW_SCORE[this.barIndex % FIRST_SNOW_SCORE.length];
      const t = this.nextStepTime;

      if (this.stepIndex === 0) {
        this.scheduleWarmPad(bar.pad, t, this.stepDuration * 8 + 0.12);
      }

      const arpNote = bar.arp[this.stepIndex];
      if (arpNote !== null) {
        this.schedulePianoArp(arpNote, t);
      }

      const leadNote = bar.melody[this.stepIndex];
      if (leadNote !== null) {
        this.scheduleCelestaLead(leadNote, t);
      }

      if (bar.bellBeats.includes(this.stepIndex)) {
        this.scheduleSleighBell(t);
      }

      this.nextStepTime += this.stepDuration;
      this.stepIndex += 1;
      if (this.stepIndex >= 8) {
        this.stepIndex = 0;
        this.barIndex = (this.barIndex + 1) % FIRST_SNOW_SCORE.length;
      }
    }
  };

  async start(): Promise<void> {
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    if (!this.isPlaying) {
      this.isPlaying = true;
      this.nextStepTime = ctx.currentTime + 0.05;
      this.scheduleLoop();
      this.timerId = window.setInterval(this.scheduleLoop, 90);
    }

    this.applyGain();
  }

  setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (!muted && !this.isPlaying) {
      void this.start();
      return;
    }
    this.applyGain();
  }

  private applyGain() {
    if (!this.ctx || !this.masterGain) return;
    const target = this.isMuted || !this.isPlaying ? 0.0 : 0.82;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.18);
  }

  dispose(): void {
    this.isPlaying = false;
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    this.reverbNode?.disconnect();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
