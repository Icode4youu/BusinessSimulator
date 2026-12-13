const ENTRY_URL = "/audio/customer-entry.mp3";
const CHECKOUT_URL = "/audio/checkout-cash.mp3";
const BAR_SECONDS = 4;
const SCHEDULE_AHEAD_SECONDS = 1.8;
const SCHEDULER_INTERVAL_MS = 240;
const MUSIC_LEVEL = 0.36;

type SfxName = "entry" | "checkout";

const SFX_URLS: Record<SfxName, string> = {
  entry: ENTRY_URL,
  checkout: CHECKOUT_URL,
};

interface MelodyNote {
  offset: number;
  midi: number;
  duration: number;
  level?: number;
}

interface MusicBar {
  root: number;
  pad: number[];
  melody: MelodyNote[];
}

const MUSIC_BARS: MusicBar[] = [
  {
    root: 48,
    pad: [48, 55, 59, 62, 64],
    melody: [
      { offset: 0.6, midi: 76, duration: 1.05, level: 0.052 },
      { offset: 1.55, midi: 74, duration: 0.9, level: 0.045 },
      { offset: 2.65, midi: 71, duration: 1.1, level: 0.042 },
    ],
  },
  {
    root: 45,
    pad: [45, 52, 55, 60, 71],
    melody: [
      { offset: 0.5, midi: 72, duration: 0.95, level: 0.05 },
      { offset: 1.4, midi: 69, duration: 0.85, level: 0.043 },
      { offset: 2.45, midi: 71, duration: 0.95, level: 0.04 },
      { offset: 3.15, midi: 74, duration: 0.7, level: 0.034 },
    ],
  },
  {
    root: 41,
    pad: [41, 48, 55, 57, 64],
    melody: [
      { offset: 0.7, midi: 69, duration: 1.0, level: 0.048 },
      { offset: 1.6, midi: 72, duration: 0.9, level: 0.045 },
      { offset: 2.6, midi: 76, duration: 1.15, level: 0.04 },
    ],
  },
  {
    root: 43,
    pad: [43, 50, 57, 59, 64],
    melody: [
      { offset: 0.5, midi: 74, duration: 0.9, level: 0.046 },
      { offset: 1.45, midi: 71, duration: 0.85, level: 0.042 },
      { offset: 2.4, midi: 69, duration: 0.95, level: 0.04 },
      { offset: 3.15, midi: 67, duration: 0.75, level: 0.034 },
    ],
  },
];

const midiToFrequency = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private sfxCache = new Map<SfxName, Promise<AudioBuffer>>();
  private schedulerId: number | null = null;
  private nextBarTime = 0;
  private nextBarIndex = 0;
  private musicWanted = false;
  private enabled = true;

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof window === "undefined") return null;
    const win = window as Window & { webkitAudioContext?: typeof AudioContext };
    const AudioCtor = window.AudioContext ?? win.webkitAudioContext;
    if (!AudioCtor) return null;

    const ctx = new AudioCtor();
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 20;
    compressor.ratio.value = 3.5;
    compressor.attack.value = 0.008;
    compressor.release.value = 0.24;

    const master = ctx.createGain();
    master.gain.value = 0.88;
    master.connect(compressor);
    compressor.connect(ctx.destination);

    const musicBus = ctx.createGain();
    musicBus.gain.value = 0;
    musicBus.connect(master);

    const echo = ctx.createDelay(0.7);
    echo.delayTime.value = 0.31;
    const echoFeedback = ctx.createGain();
    echoFeedback.gain.value = 0.2;
    const echoDamp = ctx.createBiquadFilter();
    echoDamp.type = "lowpass";
    echoDamp.frequency.value = 1900;
    const echoMix = ctx.createGain();
    echoMix.gain.value = 0.17;
    musicBus.connect(echo);
    echo.connect(echoFeedback);
    echoFeedback.connect(echoDamp);
    echoDamp.connect(echo);
    echo.connect(echoMix);
    echoMix.connect(master);

    const sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.78;
    sfxBus.connect(master);

    const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const noiseData = noiseBuffer.getChannelData(0);
    for (let i = 0; i < noiseData.length; i++) noiseData[i] = Math.random() * 2 - 1;

    this.ctx = ctx;
    this.musicBus = musicBus;
    this.sfxBus = sfxBus;
    this.noiseBuffer = noiseBuffer;
    return ctx;
  }

  async unlock(): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state !== "running") {
      try {
        await ctx.resume();
      } catch {
        return;
      }
    }
    if (ctx.state !== "running") return;
    this.preloadSfx();
    if (this.musicWanted) this.startMusic();
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) {
      this.stopMusic();
      return;
    }
    if (this.musicWanted) this.startMusic();
  }

  setMusicActive(active: boolean) {
    this.musicWanted = active;
    if (!active || !this.enabled) {
      this.stopMusic();
      return;
    }
    this.startMusic();
  }

  playEntry(count = 1) {
    const plays = Math.max(1, Math.min(2, count));
    for (let i = 0; i < plays; i++) {
      void this.playSfx("entry", i * 0.34, i === 0 ? 0.5 : 0.34);
    }
  }

  playCheckout(count = 1) {
    const plays = Math.max(1, Math.min(2, count));
    for (let i = 0; i < plays; i++) {
      void this.playSfx("checkout", i * 0.16, i === 0 ? 0.62 : 0.42);
    }
  }

  release() {
    this.musicWanted = false;
    this.stopMusic();
  }

  private preloadSfx() {
    for (const name of Object.keys(SFX_URLS) as SfxName[]) {
      void this.loadSfx(name).catch(() => undefined);
    }
  }

  private loadSfx(name: SfxName): Promise<AudioBuffer> {
    const ctx = this.ctx;
    if (!ctx) return Promise.reject(new Error("Audio context is not ready."));
    const cached = this.sfxCache.get(name);
    if (cached) return cached;
    const promise = fetch(SFX_URLS[name])
      .then((res) => {
        if (!res.ok) throw new Error(`Could not load ${SFX_URLS[name]}`);
        return res.arrayBuffer();
      })
      .then((data) => ctx.decodeAudioData(data))
      .catch((error) => {
        this.sfxCache.delete(name);
        throw error;
      });
    this.sfxCache.set(name, promise);
    return promise;
  }

  private async playSfx(name: SfxName, delaySeconds: number, volume: number) {
    if (!this.enabled) return;
    const ctx = this.ctx;
    const bus = this.sfxBus;
    if (!ctx || !bus || ctx.state !== "running") return;
    try {
      const buffer = await this.loadSfx(name);
      if (!this.enabled || this.ctx !== ctx || ctx.state !== "running") return;
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      gain.gain.value = volume;
      source.buffer = buffer;
      source.connect(gain);
      gain.connect(bus);
      source.start(ctx.currentTime + delaySeconds);
    } catch {
      return;
    }
  }

  private startMusic() {
    const ctx = this.ctx;
    const bus = this.musicBus;
    if (!ctx || !bus || !this.enabled || !this.musicWanted || ctx.state !== "running") return;

    const now = ctx.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setValueAtTime(bus.gain.value, now);
    bus.gain.linearRampToValueAtTime(MUSIC_LEVEL, now + 0.9);

    if (this.schedulerId !== null) return;
    this.nextBarIndex = 0;
    this.nextBarTime = now + 0.08;
    this.scheduleBars();
    this.schedulerId = window.setInterval(() => this.scheduleBars(), SCHEDULER_INTERVAL_MS);
  }

  private stopMusic() {
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    const ctx = this.ctx;
    const bus = this.musicBus;
    if (!ctx || !bus) return;
    const now = ctx.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setValueAtTime(bus.gain.value, now);
    bus.gain.linearRampToValueAtTime(0, now + 0.28);
  }

  private scheduleBars() {
    const ctx = this.ctx;
    if (!ctx) return;
    if (this.nextBarTime < ctx.currentTime - 0.25) {
      const barsBehind = Math.floor((ctx.currentTime - this.nextBarTime) / BAR_SECONDS) + 1;
      this.nextBarIndex += barsBehind;
      this.nextBarTime = ctx.currentTime + 0.08;
    }
    while (this.nextBarTime < ctx.currentTime + SCHEDULE_AHEAD_SECONDS) {
      const bar = MUSIC_BARS[this.nextBarIndex % MUSIC_BARS.length];
      this.scheduleBar(bar, this.nextBarTime);
      this.nextBarTime += BAR_SECONDS;
      this.nextBarIndex++;
    }
  }

  private scheduleBar(bar: MusicBar, start: number) {
    this.schedulePad(bar.pad, start, BAR_SECONDS);
    this.scheduleBass(bar.root - 12, start, 1.75, 0.066);
    this.scheduleBass(bar.root - 5, start + 2, 1.45, 0.044);
    for (const note of bar.melody) {
      this.schedulePluck(note.midi, start + note.offset, note.duration, note.level ?? 0.044);
    }
    for (let beat = 0; beat < 4; beat++) {
      this.scheduleShaker(start + beat, beat === 0 ? 0.006 : 0.01);
    }
  }

  private schedulePad(notes: number[], start: number, duration: number) {
    const ctx = this.ctx;
    const bus = this.musicBus;
    if (!ctx || !bus) return;
    notes.forEach((midi, index) => {
      const frequency = midiToFrequency(midi);
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const level = 0.025 + (index === 0 ? 0.005 : 0);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(760 + index * 130, start);
      filter.Q.value = 0.55;

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(level, start + 1.15);
      gain.gain.setValueAtTime(level, start + duration - 0.95);
      gain.gain.linearRampToValueAtTime(0.0001, start + duration + 0.35);

      const oscA = ctx.createOscillator();
      oscA.type = index < 2 ? "sine" : "triangle";
      oscA.frequency.value = frequency;
      const oscB = ctx.createOscillator();
      oscB.type = "triangle";
      oscB.frequency.value = frequency;
      oscB.detune.value = 4;

      oscA.connect(gain);
      oscB.connect(gain);
      gain.connect(filter);
      filter.connect(bus);
      oscA.start(start);
      oscB.start(start);
      oscA.stop(start + duration + 0.45);
      oscB.stop(start + duration + 0.45);
    });
  }

  private scheduleBass(midi: number, start: number, duration: number, level: number) {
    const ctx = this.ctx;
    const bus = this.musicBus;
    if (!ctx || !bus) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = "sine";
    osc.frequency.value = midiToFrequency(midi);
    filter.type = "lowpass";
    filter.frequency.value = 210;

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(level, start + 0.045);
    gain.gain.setValueAtTime(level, start + duration * 0.58);
    gain.gain.linearRampToValueAtTime(0.0001, start + duration);

    osc.connect(gain);
    gain.connect(filter);
    filter.connect(bus);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }

  private schedulePluck(midi: number, start: number, duration: number, level: number) {
    const ctx = this.ctx;
    const bus = this.musicBus;
    if (!ctx || !bus) return;
    const frequency = midiToFrequency(midi);
    const osc = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const harmonicGain = ctx.createGain();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = "triangle";
    osc.frequency.value = frequency;
    harmonic.type = "sine";
    harmonic.frequency.value = frequency * 2;
    harmonicGain.gain.value = 0.16;
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(2400, start);
    filter.frequency.exponentialRampToValueAtTime(820, start + duration);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(level, start + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(gain);
    harmonic.connect(harmonicGain);
    harmonicGain.connect(gain);
    gain.connect(filter);
    filter.connect(bus);
    osc.start(start);
    harmonic.start(start);
    osc.stop(start + duration + 0.05);
    harmonic.stop(start + duration + 0.05);
  }

  private scheduleShaker(start: number, level: number) {
    const ctx = this.ctx;
    const bus = this.musicBus;
    const noise = this.noiseBuffer;
    if (!ctx || !bus || !noise) return;
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    source.buffer = noise;
    filter.type = "highpass";
    filter.frequency.value = 6200;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(level, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.055);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    source.start(start, Math.random() * 0.85, 0.07);
  }
}

export const gameAudio = new GameAudioEngine();
