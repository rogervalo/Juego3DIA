import { Howl, Howler } from "howler";
import type { AudioSourceKey } from "./types";

type Wave = OscillatorType;

interface ClipDef {
  src: string;
  volume: number;
  loop: boolean;
}

const CLIP_DEFS: Record<AudioSourceKey, ClipDef> = {
  bgm: { src: "/audio/bgm_street.mp3", volume: 0.4, loop: true },
  punchLight: { src: "/audio/punch_light.mp3", volume: 0.6, loop: false },
  punchHeavy: { src: "/audio/punch_heavy.mp3", volume: 0.6, loop: false },
  breakCrate: { src: "/audio/break_crate.mp3", volume: 0.6, loop: false },
};

const BGM_BPM = 128;
const BGM_STEPS = 16;
const BGM_STEP_SECONDS = 60 / BGM_BPM / 4;
const BGM_LOOKAHEAD_SECONDS = 0.12;
const BGM_TICK_MS = 25;

/** Root Hz por paso (línea de bajo estilo arcade / Streets of Rage). */
const BASS_PATTERN: readonly number[] = [
  55, 0, 55, 0, 82.41, 0, 55, 0, 73.42, 0, 73.42, 0, 61.74, 0, 55, 0,
];

/** [step] → tipo de percusión. */
const KICK_STEPS = new Set([0, 4, 8, 12]);
const SNARE_STEPS = new Set([4, 12]);
const HAT_STEPS = new Set([0, 2, 4, 6, 8, 10, 12, 14]);

/** Melodía: semitonos relativos a A2 (110 Hz); -1 = silencio. */
const MELODY_PATTERN: readonly number[] = [
  0, -1, 3, -1, 7, -1, 10, -1, 12, -1, 10, 7, 3, -1, 0, -1,
];

const MELODY_BASE_HZ = 220;

export class SoundSynth {
  muted = false;
  private context: AudioContext | null = null;
  private readonly clips = new Map<AudioSourceKey, Howl>();
  private clipsProbed = false;
  private bgmStarted = false;
  private bgmTimer: ReturnType<typeof setInterval> | null = null;
  private bgmStep = 0;
  private bgmNextTime = 0;
  private bgmNoiseBuffer: AudioBuffer | null = null;

  constructor() {
    if (typeof window === "undefined") {
      return;
    }

    const unlock = (): void => {
      this.unlock();
      window.removeEventListener("keydown", unlock);
      window.removeEventListener("pointerdown", unlock);
    };

    window.addEventListener("keydown", unlock);
    window.addEventListener("pointerdown", unlock);
  }

  toggleMute(): boolean {
    this.muted = !this.muted;

    try {
      Howler.mute(this.muted);
    } catch {
      // Howler no disponible en este entorno
    }

    if (this.muted) {
      this.stopBgmSequencer();
    } else if (this.context && this.context.state === "running") {
      this.startBgmSequencer();
    }

    return this.muted;
  }

  playPunch(): void {
    this.tone("square", 190, 90, 0.11, 0.16);
  }

  playJump(): void {
    this.tone("triangle", 320, 680, 0.18, 0.12);
  }

  playDamage(): void {
    this.tone("sawtooth", 170, 48, 0.28, 0.18);
  }

  playPlayerHurt(): void {
    this.playDamage();
  }

  playHitLight(): void {
    if (this.playClip("punchLight")) {
      return;
    }

    this.tone("square", 480, 200, 0.07, 0.18);
    this.tone("triangle", 240, 120, 0.05, 0.1);
    this.noise(0.05, 0.07, 4200);
  }

  playHitMedium(): void {
    this.tone("square", 260, 90, 0.12, 0.17);
    this.noise(0.08, 0.09, 3200);
  }

  playHitHeavy(): void {
    if (this.playClip("punchHeavy")) {
      return;
    }

    this.playChestPunch();
  }

  playKnockdown(): void {
    this.tone("sawtooth", 300, 60, 0.3, 0.18);
    this.noise(0.2, 0.1, 1600);
  }

  playLand(): void {
    this.tone("sine", 120, 50, 0.15, 0.2);
  }

  playJumpKick(): void {
    this.tone("triangle", 500, 950, 0.1, 0.12);
    this.playChestPunch(0.22, 0.26);
  }

  playShove(): void {
    this.playChestPunch(0.2, 0.24);
  }

  playBlock(): void {
    this.tone("square", 1200, 1200, 0.08, 0.1);
    this.tone("square", 1600, 1600, 0.08, 0.08);
  }

  playEnemyDefeat(): void {
    this.tone("sawtooth", 220, 40, 0.4, 0.18);
    this.noise(0.25, 0.1, 2000);
  }

  playBreak(): void {
    if (this.playClip("breakCrate")) {
      return;
    }

    this.noise(0.18, 0.14, 1800);
    this.tone("triangle", 320, 70, 0.16, 0.14);
    this.tone("square", 140, 50, 0.12, 0.1);
  }

  playBgm(): void {
    if (this.playClip("bgm")) {
      return;
    }

    this.startBgmSequencer();
  }

  /** Golpe pesado: onda grave 150→45 Hz + ruido filtrado seco de impacto. */
  private playChestPunch(duration = 0.24, volume = 0.3): void {
    this.tone("sine", 150, 45, duration, volume);
    this.tone("triangle", 150, 48, duration * 0.7, volume * 0.45);
    this.noise(0.1, volume * 0.55, 900);
    this.noise(0.04, volume * 0.35, 2400);
  }

  private ensureClips(): void {
    if (this.clipsProbed) {
      return;
    }

    this.clipsProbed = true;

    if (typeof window === "undefined") {
      return;
    }

    for (const key of Object.keys(CLIP_DEFS) as AudioSourceKey[]) {
      const def = CLIP_DEFS[key];

      if (!def) {
        continue;
      }

      try {
        const howl = new Howl({
          src: [def.src],
          preload: true,
          volume: def.volume,
          loop: def.loop,
          onloaderror: (): void => {
            this.clips.delete(key);
          },
          onplayerror: (): void => {
            this.clips.delete(key);
          },
        });

        this.clips.set(key, howl);
      } catch {
        // Howler no inicializa → solo synth
      }
    }

    void this.probeMissingClips();
  }

  private async probeMissingClips(): Promise<void> {
    if (typeof fetch === "undefined") {
      return;
    }

    for (const [key, howl] of [...this.clips]) {
      const def = CLIP_DEFS[key];

      if (!def) {
        continue;
      }

      try {
        const response = await fetch(def.src, { method: "HEAD" });

        if (!response.ok) {
          howl.unload();
          this.clips.delete(key);
        }
      } catch {
        howl.unload();
        this.clips.delete(key);
      }
    }
  }

  private playClip(key: AudioSourceKey): boolean {
    this.ensureClips();
    const howl = this.clips.get(key);

    if (!howl) {
      return false;
    }

    try {
      if (howl.state() !== "loaded") {
        return false;
      }

      howl.play();
      return true;
    } catch {
      this.clips.delete(key);
      return false;
    }
  }

  private unlock(): void {
    if (!this.context) {
      try {
        this.context = new AudioContext();
      } catch {
        this.context = null;
        return;
      }
    }

    if (this.context.state === "suspended") {
      void this.context.resume().catch(() => undefined);
    }

    this.ensureClips();

    if (this.muted || this.bgmStarted) {
      return;
    }

    const bgm = this.clips.get("bgm");

    if (bgm && bgm.state() === "loaded") {
      try {
        bgm.play();
        this.bgmStarted = true;
        return;
      } catch {
        // autoplay bloqueado → secuenciador procedural
      }
    }

    this.startBgmSequencer();
    this.bgmStarted = true;
  }

  // —— Secuenciador BGM procedural (16-bit arcade) ——

  private startBgmSequencer(): void {
    const context = this.context;

    if (!context || this.muted || this.bgmTimer !== null) {
      return;
    }

    if (context.state === "suspended") {
      void context.resume().catch(() => undefined);
    }

    this.ensureNoiseBuffer(context);
    this.bgmStep = 0;
    this.bgmNextTime = context.currentTime + 0.08;
    this.bgmTimer = setInterval(() => this.bgmTick(), BGM_TICK_MS);
  }

  private stopBgmSequencer(): void {
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private bgmTick(): void {
    const context = this.context;

    if (!context || this.muted || context.state === "closed") {
      this.stopBgmSequencer();
      return;
    }

    while (this.bgmNextTime < context.currentTime + BGM_LOOKAHEAD_SECONDS) {
      this.scheduleBgmStep(this.bgmStep, this.bgmNextTime);
      this.bgmNextTime += BGM_STEP_SECONDS;
      this.bgmStep = (this.bgmStep + 1) % BGM_STEPS;
    }
  }

  private scheduleBgmStep(step: number, time: number): void {
    const context = this.context;

    if (!context || this.muted) {
      return;
    }

    const bassHz = BASS_PATTERN[step] ?? 0;

    if (bassHz > 0) {
      this.scheduleBass(context, time, bassHz);
    }

    if (KICK_STEPS.has(step)) {
      this.scheduleKick(context, time);
    }

    if (SNARE_STEPS.has(step)) {
      this.scheduleSnare(context, time);
    }

    if (HAT_STEPS.has(step)) {
      this.scheduleHat(context, time);
    }

    const semitone = MELODY_PATTERN[step] ?? -1;

    if (semitone >= 0) {
      const hz = MELODY_BASE_HZ * 2 ** (semitone / 12);
      this.scheduleLead(context, time, hz);
    }
  }

  private scheduleBass(context: AudioContext, time: number, hz: number): void {
    const osc = context.createOscillator();
    const sub = context.createOscillator();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    const duration = BGM_STEP_SECONDS * 0.9;

    osc.type = "square";
    osc.frequency.setValueAtTime(hz, time);

    sub.type = "sine";
    sub.frequency.setValueAtTime(hz / 2, time);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(900, time);
    filter.Q.value = 4;

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.16, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(context.destination);

    osc.start(time);
    osc.stop(time + duration);
    sub.start(time);
    sub.stop(time + duration);
  }

  private scheduleKick(context: AudioContext, time: number): void {
    const osc = context.createOscillator();
    const gain = context.createGain();
    const duration = 0.16;

    osc.type = "sine";
    osc.frequency.setValueAtTime(150, time);
    osc.frequency.exponentialRampToValueAtTime(40, time + 0.1);

    gain.gain.setValueAtTime(0.45, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(gain);
    gain.connect(context.destination);
    osc.start(time);
    osc.stop(time + duration);
  }

  private scheduleSnare(context: AudioContext, time: number): void {
    const buffer = this.bgmNoiseBuffer;

    if (!buffer) {
      return;
    }

    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    const tone = context.createOscillator();
    const toneGain = context.createGain();
    const duration = 0.14;

    source.buffer = buffer;

    filter.type = "bandpass";
    filter.frequency.value = 1800;
    filter.Q.value = 1.2;

    gain.gain.setValueAtTime(0.28, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    tone.type = "triangle";
    tone.frequency.setValueAtTime(220, time);
    toneGain.gain.setValueAtTime(0.12, time);
    toneGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.08);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(context.destination);

    tone.connect(toneGain);
    toneGain.connect(context.destination);

    source.start(time);
    source.stop(time + duration);
    tone.start(time);
    tone.stop(time + 0.08);
  }

  private scheduleHat(context: AudioContext, time: number): void {
    const buffer = this.bgmNoiseBuffer;

    if (!buffer) {
      return;
    }

    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    const duration = 0.04;

    source.buffer = buffer;
    filter.type = "highpass";
    filter.frequency.value = 7000;
    gain.gain.setValueAtTime(0.08, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(context.destination);
    source.start(time);
    source.stop(time + duration);
  }

  private scheduleLead(context: AudioContext, time: number, hz: number): void {
    const osc = context.createOscillator();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    const duration = BGM_STEP_SECONDS * 1.4;

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(hz, time);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(2400, time);
    filter.frequency.exponentialRampToValueAtTime(600, time + duration);
    filter.Q.value = 3;

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.07, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(context.destination);
    osc.start(time);
    osc.stop(time + duration);
  }

  private ensureNoiseBuffer(context: AudioContext): void {
    if (this.bgmNoiseBuffer) {
      return;
    }

    const length = Math.floor(context.sampleRate * 0.3);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);

    for (let index = 0; index < length; index += 1) {
      data[index] = Math.random() * 2 - 1;
    }

    this.bgmNoiseBuffer = buffer;
  }

  private tone(
    type: Wave,
    fromFrequency: number,
    toFrequency: number,
    duration: number,
    volume: number,
  ): void {
    if (this.muted) {
      return;
    }

    const context = this.context;

    if (!context || context.state === "closed") {
      return;
    }

    if (context.state === "suspended") {
      void context.resume().catch(() => undefined);
    }

    const now = context.currentTime;
    const attack = Math.min(0.01, duration * 0.15);
    const oscillator = context.createOscillator();
    const sub = context.createOscillator();
    const gain = context.createGain();
    const subGain = context.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(fromFrequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(
      Math.max(1, toFrequency),
      now + duration,
    );

    sub.type = "sine";
    sub.frequency.setValueAtTime(Math.max(20, fromFrequency * 0.5), now);
    sub.frequency.exponentialRampToValueAtTime(
      Math.max(1, toFrequency * 0.5),
      now + Math.min(duration, 0.08),
    );

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.linearRampToValueAtTime(volume * 0.45, now + attack);
    subGain.gain.exponentialRampToValueAtTime(
      0.0001,
      now + Math.min(duration, 0.09),
    );

    oscillator.connect(gain);
    sub.connect(subGain);
    gain.connect(context.destination);
    subGain.connect(context.destination);

    const stopAt = now + duration;
    const stopSubAt = now + Math.min(duration, 0.1);

    oscillator.onended = (): void => {
      oscillator.disconnect();
      gain.disconnect();
    };
    sub.onended = (): void => {
      sub.disconnect();
      subGain.disconnect();
    };

    oscillator.start(now);
    oscillator.stop(stopAt);
    sub.start(now);
    sub.stop(stopSubAt);
  }

  private noise(duration: number, volume: number, filterHz: number): void {
    if (this.muted) {
      return;
    }

    const context = this.context;

    if (!context || context.state === "closed") {
      return;
    }

    if (context.state === "suspended") {
      void context.resume().catch(() => undefined);
    }

    const now = context.currentTime;
    const frameCount = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, frameCount, context.sampleRate);
    const data = buffer.getChannelData(0);

    for (let index = 0; index < frameCount; index += 1) {
      data[index] = Math.random() * 2 - 1;
    }

    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();

    source.buffer = buffer;
    filter.type = "lowpass";
    filter.frequency.value = filterHz;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(context.destination);

    source.onended = (): void => {
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
    };

    source.start(now);
    source.stop(now + duration);
  }
}
