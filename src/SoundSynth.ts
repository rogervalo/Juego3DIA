type Wave = OscillatorType;

export class SoundSynth {
  muted = false;
  private context: AudioContext | null = null;

  constructor() {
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
    this.tone("square", 420, 180, 0.07, 0.16);
  }

  playHitMedium(): void {
    this.tone("square", 260, 90, 0.12, 0.17);
    this.noise(0.08, 0.09, 3200);
  }

  playHitHeavy(): void {
    this.tone("sawtooth", 160, 40, 0.22, 0.2);
    this.noise(0.14, 0.11, 2400);
  }

  playKnockdown(): void {
    this.tone("sawtooth", 300, 60, 0.3, 0.18);
    this.noise(0.2, 0.1, 1600);
  }

  playLand(): void {
    this.tone("sine", 120, 50, 0.15, 0.2);
  }

  playJumpKick(): void {
    this.tone("triangle", 500, 950, 0.12, 0.14);
  }

  playShove(): void {
    this.tone("square", 140, 70, 0.14, 0.16);
  }

  playBlock(): void {
    this.tone("square", 1200, 1200, 0.08, 0.1);
    this.tone("square", 1600, 1600, 0.08, 0.08);
  }

  playEnemyDefeat(): void {
    this.tone("sawtooth", 220, 40, 0.4, 0.18);
    this.noise(0.25, 0.1, 2000);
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
    const oscillator = context.createOscillator();
    const gain = context.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(fromFrequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(
      Math.max(1, toFrequency),
      now + duration,
    );

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    oscillator.connect(gain);
    gain.connect(context.destination);

    oscillator.onended = (): void => {
      oscillator.disconnect();
      gain.disconnect();
    };

    oscillator.start(now);
    oscillator.stop(now + duration);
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
