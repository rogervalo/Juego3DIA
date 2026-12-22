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

function createInput(block: boolean, axisX = 0): InputHandler {
  return {
    axisX: () => axisX,
    axisY: () => 0,
    isHeld: (action: string) => action === "block" && block,
    isRunning: () => false,
  } as unknown as InputHandler;
}

function createGuardingPlayer(): Player {
  const player = new Player(100, 400);
  player.facing = "right";
  player.update(0.016, createInput(true), BOUNDS);
  return player;
}

describe("bloqueo frontal con la tecla K", () => {
  it("reduce el daño frontal a ≤ 30 % (daños reales 6 y 8) sin retroceso", () => {
    const player = createGuardingPlayer();
    expect(player.blocking).toBe(true);

    player.receiveEnemyHit(8, 150);
    expect(player.health).toBe(100 - Math.floor(8 * 0.3));
    expect(player.knockbackTimer).toBe(0);
    expect(player.hurtTimer).toBe(0);

    player.receiveEnemyHit(6, 150);
    expect(player.health).toBe(100 - 2 - Math.floor(6 * 0.3));
    expect(player.knockbackTimer).toBe(0);
    expect(player.hurtTimer).toBe(0);
  });

  it("el golpe dorsal con guarda aplica el 100 % con retroceso", () => {
    const player = createGuardingPlayer();
    expect(player.blocking).toBe(true);

    player.receiveEnemyHit(8, 50);
    expect(player.health).toBe(92);
    expect(player.knockbackTimer).toBeGreaterThan(0);
    expect(player.knockbackVx).toBe(1);
    expect(player.hurtTimer).toBeGreaterThan(0);
  });

  it("en el aire no bloquea", () => {
    const player = new Player(100, 400);
    player.facing = "right";
    player.jump();
    player.update(0.016, createInput(true), BOUNDS);

    expect(player.jumpState).toBe("airborne");
    expect(player.blocking).toBe(false);

    player.receiveEnemyHit(8, 150);
    expect(player.health).toBe(92);
  });

  it("attackTimer > 0 limpia blocking tras avanzar update()", () => {
    const player = new Player(100, 400);
    player.update(0.016, createInput(false), BOUNDS);
    expect(player.blocking).toBe(false);

    player.punch();
    expect(player.attackTimer).toBeGreaterThan(0);

    player.update(0.016, createInput(true), BOUNDS);
    expect(player.blocking).toBe(false);
  });

  it("soltar K limpia blocking en el siguiente update()", () => {
    const player = new Player(100, 400);
    player.update(0.016, createInput(true), BOUNDS);
    expect(player.blocking).toBe(true);

    player.update(0.016, createInput(false), BOUNDS);
    expect(player.blocking).toBe(false);
  });

  it("la guarda frontal mantiene la pose block (sin hurt)", () => {
    const player = createGuardingPlayer();
    expect(player.pose).toBe("block");

    player.receiveEnemyHit(8, 150);
    expect(player.pose).toBe("block");
    expect(player.hurtTimer).toBe(0);
  });

  it("con K no hay desplazamiento por WASD", () => {
    const player = new Player(100, 400);
    player.update(0.016, createInput(true), BOUNDS);
    expect(player.blocking).toBe(true);

    player.update(0.016, createInput(true, 1), BOUNDS);
    expect(player.position.x).toBe(100);
    expect(player.position.groundY).toBe(400);
    expect(player.moving).toBe(false);
    expect(player.pose).toBe("block");
  });

  it("con K no se puede atacar ni saltar hasta soltarlo", () => {
    const player = new Player(100, 400);
    player.update(0.016, createInput(true), BOUNDS);
    expect(player.blocking).toBe(true);

    expect(player.punch()).toBeNull();
    expect(player.special()).toBeNull();
    expect(player.jump()).toBe(false);
    expect(player.attackTimer).toBe(0);
    expect(player.specialTimer).toBe(0);
    expect(player.jumpState).toBe("grounded");
    expect(player.blocking).toBe(true);

    player.update(0.016, createInput(false), BOUNDS);
    expect(player.blocking).toBe(false);
    expect(player.punch()).not.toBeNull();
    expect(player.jump()).toBe(true);
  });
});
