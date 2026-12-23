import { describe, expect, it } from "vitest";
import { Enemy, FLANK_OFFSET_X } from "../../src/Enemy";
import type { ActorPosition, Facing, PlayfieldBounds } from "../../src/types";

const BOUNDS: PlayfieldBounds = {
  minX: 0,
  maxX: 2000,
  minGroundY: 300,
  maxGroundY: 505,
};

const TARGET: ActorPosition = { x: 400, groundY: 400, elevation: 0, vy: 0 };

function updateFor(
  enemy: Enemy,
  seconds: number,
  target: ActorPosition = TARGET,
  targetFacing?: Facing,
): void {
  const steps = Math.ceil(seconds / 0.016);

  for (let index = 0; index < steps; index += 1) {
    enemy.update(0.016, target, BOUNDS, targetFacing);
  }
}

describe("facing congelado en derribos (flipX)", () => {
  it("no se voltea en aire, tirado ni levantándose aunque el objetivo cruce", () => {
    const enemy = new Enemy("basic", 300, 400, false, false);
    const left: ActorPosition = { ...TARGET, x: 100 };
    const right: ActorPosition = { ...TARGET, x: 700 };

    updateFor(enemy, 0.05, left);
    expect(enemy.facing).toBe("left");

    enemy.receiveHit(10, 100, 400, true);
    expect(enemy.state).toBe("air");

    // Mario cruza al otro lado mientras el enemigo está en el aire.
    for (let index = 0; index < 90 && enemy.state === "air"; index += 1) {
      enemy.update(0.016, right, BOUNDS);
    }

    expect(enemy.state).toBe("lying");
    expect(enemy.facing).toBe("left");

    updateFor(enemy, 1.6, right);
    expect(enemy.state).toBe("gettingUp");
    expect(enemy.facing).toBe("left");

    // Al terminar de levantarse vuelve a orientarse hacia Mario.
    updateFor(enemy, 0.6, right);
    expect(["hesitate", "chase", "attack"]).toContain(enemy.state);
    expect(enemy.facing).toBe("right");
  });

  it("en chase sigue girando hacia el objetivo con normalidad", () => {
    const enemy = new Enemy("basic", 300, 400, false, false);

    updateFor(enemy, 0.05, TARGET);
    expect(enemy.facing).toBe("right");

    updateFor(enemy, 0.05, { ...TARGET, x: 100 });
    expect(enemy.facing).toBe("left");
  });
});

describe("bloqueo frontal estilo Final Fight", () => {
  it("el primer golpe frontal nunca bloquea (cadena mínima de 2)", () => {
    const enemy = new Enemy("basic", 300, 400, false, false);
    enemy.facing = "right";

    expect(enemy.tryBlockFrontal(360, false)).toBe(false);
  });

  it("los enemigos rápidos sin tanque nunca bloquean", () => {
    const enemy = new Enemy("fast", 300, 400, false, false);
    enemy.facing = "right";

    for (let index = 0; index < 200; index += 1) {
      expect(enemy.tryBlockFrontal(360, false)).toBe(false);
    }
  });

  it("los estándar bloquean en torno al 22 % tras la presión frontal", () => {
    const enemy = new Enemy("basic", 300, 400, false, false);
    enemy.facing = "right";
    const tries = 600;
    let blocks = 0;

    for (let index = 0; index < tries; index += 1) {
      if (enemy.tryBlockFrontal(360, false)) {
        blocks += 1;
      }
    }

    const rate = blocks / tries;

    expect(rate).toBeGreaterThan(0.12);
    expect(rate).toBeLessThan(0.35);
  });

  it("los tanques también bloquean", () => {
    const tank = new Enemy("basic", 300, 400, false, true);
    tank.facing = "right";
    let blocked = false;

    for (let index = 0; index < 200 && !blocked; index += 1) {
      blocked = tank.tryBlockFrontal(360, false);
    }

    expect(blocked).toBe(true);
  });

  it("por la espalda nunca bloquea", () => {
    const enemy = new Enemy("basic", 300, 400, false, false);
    enemy.facing = "right";

    for (let index = 0; index < 50; index += 1) {
      expect(enemy.tryBlockFrontal(240, false)).toBe(false);
    }
  });

  it("acumula presión durante el aturdimiento y bloquea al recuperar", () => {
    const enemy = new Enemy("basic", 300, 400, false, false);
    enemy.facing = "right";
    enemy.state = "stagger";

    // Aturdido no puede guardar, pero la presión frontal sigue sumando.
    expect(enemy.tryBlockFrontal(360, false)).toBe(false);
    expect(enemy.tryBlockFrontal(360, false)).toBe(false);

    enemy.state = "chase";
    let blocked = false;

    for (let index = 0; index < 100 && !blocked; index += 1) {
      blocked = enemy.tryBlockFrontal(360, false);
    }

    expect(blocked).toBe(true);
  });

  it("el remate / patada aérea rompe la cadena de presión", () => {
    const enemy = new Enemy("basic", 300, 400, false, false);
    enemy.facing = "right";

    expect(enemy.tryBlockFrontal(360, false)).toBe(false);
    // Remate (bypass): corta la presión frontal acumulada.
    expect(enemy.tryBlockFrontal(360, true)).toBe(false);
    // El siguiente golpe frontal vuelve a contar desde la primera presión,
    // de modo que todavía no puede bloquear.
    expect(enemy.tryBlockFrontal(360, false)).toBe(false);
  });
});

describe("rodeo activo de los enemigos en espera", () => {
  it("cambia de carril (Y) en lugar de quedarse estático", () => {
    const enemy = new Enemy("basic", 200, 400, false, false);
    enemy.flankSide = 1;
    const startY = enemy.position.groundY;

    updateFor(enemy, 5);

    expect(enemy.position.groundY).not.toBe(startY);
    expect(
      Math.abs(enemy.position.x - (TARGET.x + FLANK_OFFSET_X)),
    ).toBeLessThan(30);
    expect(enemy.moving).toBe(true);
  });

  it("cuando Mario mira hacia él cruza al otro lado buscando su espalda", () => {
    const enemy = new Enemy("basic", 520, 400, false, false);
    enemy.flankSide = 1;
    let crossed = false;

    for (let index = 0; index < 1250 && !crossed; index += 1) {
      enemy.update(0.016, TARGET, BOUNDS, "right");
      crossed = enemy.flankSide === -1;
    }

    expect(crossed).toBe(true);
  });
});
