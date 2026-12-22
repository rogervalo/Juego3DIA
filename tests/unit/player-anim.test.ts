import { describe, expect, it } from "vitest";
import { Player } from "../../src/Player";
import type { InputHandler } from "../../src/InputHandler";
import type { PlayfieldBounds } from "../../src/types";
import { frameIndexAt } from "../../src/SpriteSheetLoader";

const BOUNDS: PlayfieldBounds = {
  minX: 0,
  maxX: 1000,
  minGroundY: 0,
  maxGroundY: 600,
};

function createInput(moving: boolean): InputHandler {
  return {
    axisX: () => (moving ? 1 : 0),
    axisY: () => 0,
    isHeld: () => false,
    isRunning: () => false,
  } as unknown as InputHandler;
}

describe("reloj de animación Player.animTime", () => {
  it("acumula en pose estable después del reset inicial", () => {
    const player = new Player(100, 400);

    player.update(0.016, createInput(true), BOUNDS);
    expect(player.animTime).toBe(0);

    player.update(0.016, createInput(true), BOUNDS);
    expect(player.animTime).toBeCloseTo(0.016, 5);
  });

  it("resetea a 0 al cambiar de pose y vuelve a arrancar", () => {
    const player = new Player(100, 400);

    player.update(0.016, createInput(true), BOUNDS);
    player.update(0.016, createInput(true), BOUNDS);
    expect(player.animTime).toBeCloseTo(0.016, 5);

    player.update(0.05, createInput(false), BOUNDS);
    expect(player.animTime).toBe(0);

    player.update(0.016, createInput(true), BOUNDS);
    expect(player.animTime).toBe(0);
  });
});

describe("frameIndexAt", () => {
  it("devuelve 0 para tiempo 0 y avanza con el tiempo", () => {
    expect(frameIndexAt(0, 110, 4)).toBe(0);
    expect(frameIndexAt(55, 110, 4)).toBe(0);
    expect(frameIndexAt(110, 110, 4)).toBe(1);
    expect(frameIndexAt(330, 110, 4)).toBe(3);
  });

  it("hace bucle al superar la duración total", () => {
    expect(frameIndexAt(440, 110, 4)).toBe(0);
    expect(frameIndexAt(495, 110, 4)).toBe(0);
    expect(frameIndexAt(550, 110, 4)).toBe(1);
    expect(frameIndexAt(95, 90, 3)).toBe(1);
    expect(frameIndexAt(270, 90, 3)).toBe(0);
  });

  it("soporta un solo cuadro", () => {
    expect(frameIndexAt(0, 90, 1)).toBe(0);
    expect(frameIndexAt(9999, 90, 1)).toBe(0);
  });
});
