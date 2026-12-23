import { describe, expect, it } from "vitest";
import { GameEngine, SUB_WAVE_SIZES } from "../../src/GameEngine";
import type { InputHandler } from "../../src/InputHandler";
import type { SoundSynth } from "../../src/SoundSynth";
import type { Renderer } from "../../src/Renderer";

const VIEW_W = 960;

class FakeClassList {
  private readonly values = new Set<string>();

  add(...names: string[]): void {
    for (const name of names) this.values.add(name);
  }

  remove(...names: string[]): void {
    for (const name of names) this.values.delete(name);
  }

  contains(name: string): boolean {
    return this.values.has(name);
  }

  toggle(name: string, force?: boolean): void {
    const next = force ?? !this.values.has(name);

    if (next) {
      this.values.add(name);
    } else {
      this.values.delete(name);
    }
  }
}

class FakeElement {
  readonly classList = new FakeClassList();
  readonly style: Record<string, string> = {};
  textContent = "";
  offsetWidth = 320;

  setAttribute(): void {}
  getAttribute(): null {
    return null;
  }
}

const elements = new Map<string, FakeElement>();

function fakeElement(selector: string): FakeElement {
  let element = elements.get(selector);

  if (!element) {
    element = new FakeElement();
    elements.set(selector, element);
  }

  return element;
}

function createInput(): InputHandler {
  return {
    axisX: () => 0,
    axisY: () => 0,
    isHeld: () => false,
    isRunning: () => false,
    isCodeHeld: () => false,
    consumePause: () => false,
    consumeMute: () => false,
    consumeRestart: () => false,
    consumePunches: () => 0,
    consumeJump: () => false,
    consumeSpecial: () => false,
  } as unknown as InputHandler;
}

function createSound(): SoundSynth {
  return {
    muted: false,
    toggleMute: () => {},
    playPunch: () => {},
    playJump: () => {},
    playLand: () => {},
    playBlock: () => {},
    playBreak: () => {},
    playKnockdown: () => {},
    playHitLight: () => {},
    playHitMedium: () => {},
    playHitHeavy: () => {},
    playJumpKick: () => {},
    playShove: () => {},
    playEnemyDefeat: () => {},
    playPlayerHurt: () => {},
  } as unknown as SoundSynth;
}

function createEngine(): GameEngine {
  (globalThis as Record<string, unknown>)["document"] = {
    hidden: false,
    querySelector: (selector: string) => fakeElement(selector),
    querySelectorAll: () => [],
    addEventListener: () => {},
  };

  elements.clear();

  return new GameEngine(
    null as unknown as HTMLCanvasElement,
    null as unknown as Renderer,
    createInput(),
    createSound(),
    null,
    null,
    null,
  );
}

/** Acceso de test a los campos internos del motor. */
function internals(engine: GameEngine): Record<string, any> {
  return engine as unknown as Record<string, any>;
}

function defeatAll(engine: GameEngine): void {
  const state = internals(engine);

  for (const enemy of state["enemies"] as any[]) {
    enemy.health = 0;
    enemy.state = "lying";
    enemy.stateTimer = 0;
  }
}

describe("sub-oleadas por Camera Lock", () => {
  it("cada bloqueo encadena 3 sub-oleadas de 3, 4 y 3 enemigos", () => {
    expect([...SUB_WAVE_SIZES]).toEqual([3, 4, 3]);
    expect(SUB_WAVE_SIZES.every((size) => size >= 3 && size <= 4)).toBe(true);
  });

  it("la cámara sigue bloqueada hasta las 3 sub-oleadas y solo entonces sale GO", () => {
    const engine = createEngine();
    const state = internals(engine);

    state["player"].position.x = 620;
    engine["update"](0.016);

    expect(state["activeLock"]).not.toBeNull();
    expect(fakeElement("#go-signal").classList.contains("is-hidden")).toBe(
      true,
    );

    const sizes: number[] = [];

    for (let subWave = 0; subWave < SUB_WAVE_SIZES.length; subWave += 1) {
      state["waveTimer"] = 0;
      engine["update"](0.016);

      const enemies = state["enemies"] as any[];
      sizes.push(enemies.length);

      // Entras por ambos bordes de la pantalla actual.
      const cameraX = state["camera"].x as number;
      const xs = enemies.map((enemy) => enemy.position.x as number);
      expect(Math.min(...xs)).toBeLessThan(cameraX + VIEW_W / 2);
      expect(Math.max(...xs)).toBeGreaterThan(cameraX + VIEW_W / 2);

      // Sub-oleadas 2 y 3 añaden al menos un tanque.
      if (subWave > 0) {
        expect(enemies.some((enemy) => enemy.tank === true)).toBe(true);
      }

      expect(state["activeLock"]).not.toBeNull();
      expect(fakeElement("#go-signal").classList.contains("is-hidden")).toBe(
        true,
      );

      defeatAll(engine);
      engine["update"](0.016);
    }

    expect(sizes).toEqual([3, 4, 3]);
    expect(state["enemies"]).toEqual([]);
    expect(state["activeLock"]).toBeNull();
    expect(fakeElement("#go-signal").classList.contains("is-hidden")).toBe(
      false,
    );
  });
});
