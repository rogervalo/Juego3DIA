import { describe, expect, it } from "vitest";
import { Player } from "../../src/Player";
import type { InputHandler } from "../../src/InputHandler";
import type { PlayfieldBounds } from "../../src/types";

const BOUNDS: PlayfieldBounds = {
  minX: 0,
  maxX: 1000,
  minGroundY: 0,
  maxGroundY: 600,
};

function createInput(axisX = 0, running = false): InputHandler {
  return {
    axisX: () => axisX,
    axisY: () => 0,
    isHeld: () => false,
    isRunning: () => running,
  } as unknown as InputHandler;
}

describe("inmovilidad durante los golpes del combo terrestre", () => {
  it("mientras se ejecuta el golpe no hay desplazamiento por WASD", () => {
    const player = new Player(100, 400);
    player.update(0.016, createInput(0), BOUNDS);

    const spec = player.punch();
    expect(spec).not.toBeNull();

    player.update(0.016, createInput(1), BOUNDS);
    expect(player.position.x).toBe(100);
    expect(player.moving).toBe(false);
    expect(player.pose).toBe("punch1");

    for (let step = 0; step < 4; step += 1) {
      player.update(0.05, createInput(1), BOUNDS);
    }

    expect(player.position.x).toBe(100);

    player.update(0.05, createInput(1), BOUNDS);
    expect(player.moving).toBe(true);
    expect(player.position.x).toBeGreaterThan(100);
  });

  it("la ventana de combo entre golpes no bloquea el desplazamiento", () => {
    const player = new Player(100, 400);
    player.update(0.016, createInput(0), BOUNDS);
    player.punch();

    for (let step = 0; step < 4; step += 1) {
      player.update(0.05, createInput(0), BOUNDS);
    }

    expect(player.attackTimer).toBe(0);
    expect(player.comboStep).toBe(1);

    player.update(0.05, createInput(1), BOUNDS);
    expect(player.moving).toBe(true);
    expect(player.position.x).toBeGreaterThan(100);
  });
});

describe("bandera running desde el doble toque", () => {
  it("isRunning() del input enciende running y la pose run", () => {
    const player = new Player(100, 400);

    player.update(0.016, createInput(1, true), BOUNDS);
    expect(player.running).toBe(true);
    expect(player.moving).toBe(true);
    expect(player.pose).toBe("run");
  });

  it("al soltar la dirección running apaga y vuelve a walk", () => {
    const player = new Player(100, 400);

    player.update(0.016, createInput(1, true), BOUNDS);
    expect(player.pose).toBe("run");

    player.update(0.016, createInput(1, false), BOUNDS);
    expect(player.running).toBe(false);
    expect(player.pose).toBe("walk");
  });

  it("sprint horizontal ≈ 1.8× la velocidad de caminar", () => {
    const walker = new Player(100, 400);
    const runner = new Player(100, 400);
    const dt = 0.05;

    walker.update(dt, createInput(1, false), BOUNDS);
    runner.update(dt, createInput(1, true), BOUNDS);

    const walkDx = walker.position.x - 100;
    const runDx = runner.position.x - 100;

    expect(walkDx).toBeGreaterThan(0);
    expect(runDx).toBeGreaterThan(walkDx * 1.75);
    expect(runDx).toBeLessThanOrEqual(walkDx * 1.85 + 0.01);
  });

  it("mantiene la velocidad de sprint en frames consecutivos", () => {
    const player = new Player(100, 400);
    const dt = 0.05;

    player.update(dt, createInput(1, true), BOUNDS);
    const first = player.position.x - 100;

    const mid = player.position.x;
    player.update(dt, createInput(1, true), BOUNDS);
    const second = player.position.x - mid;

    expect(first).toBeGreaterThan(0);
    expect(second).toBeCloseTo(first, 5);
  });

  it("la guarda tiene prioridad sobre la pose run", () => {
    const player = new Player(100, 400);
    const guarding = {
      axisX: () => 1,
      axisY: () => 0,
      isHeld: (action: string) => action === "block",
      isRunning: () => true,
    } as unknown as InputHandler;

    player.update(0.016, guarding, BOUNDS);
    expect(player.blocking).toBe(true);
    expect(player.moving).toBe(false);
    expect(player.pose).toBe("block");
  });
});
