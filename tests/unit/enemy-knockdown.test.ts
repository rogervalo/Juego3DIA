import { describe, expect, it } from "vitest";
import { Enemy } from "../../src/Enemy";
import type { ActorPosition, PlayfieldBounds } from "../../src/types";

const BOUNDS: PlayfieldBounds = {
  minX: 0,
  maxX: 1000,
  minGroundY: 0,
  maxGroundY: 600,
};

const TARGET: ActorPosition = { x: 100, groundY: 400, elevation: 0, vy: 0 };

function updateFor(enemy: Enemy, seconds: number): void {
  const steps = Math.ceil(seconds / 0.016);

  for (let index = 0; index < steps; index += 1) {
    enemy.update(0.016, TARGET, BOUNDS);
  }
}

describe("aturdimiento sin retroceso (golpes 1-6)", () => {
  it("recibe el golpe en stagger sin desplazamiento y con timer de 0.25 s", () => {
    const enemy = new Enemy("basic", 300, 400);
    const startX = enemy.position.x;
    const startY = enemy.position.groundY;

    const applied = enemy.receiveHit(10, 100, 400);

    expect(applied).toBe(true);
    expect(enemy.state).toBe("stagger");
    expect(enemy.stateTimer).toBeCloseTo(0.25, 5);

    updateFor(enemy, 0.1);

    expect(enemy.state).toBe("stagger");
    expect(Math.abs(enemy.position.x - startX)).toBeLessThanOrEqual(1);
    expect(Math.abs(enemy.position.groundY - startY)).toBeLessThanOrEqual(1);
  });

  it("cada impacto reinicia el timer a 0.25 s y al expirar reanuda chase (con retreat)", () => {
    const enemy = new Enemy("basic", 300, 400);
    enemy.receiveHit(10, 100, 400);
    updateFor(enemy, 0.15);
    expect(enemy.stateTimer).toBeLessThan(0.25);

    enemy.receiveHit(10, 100, 400);
    expect(enemy.state).toBe("stagger");
    expect(enemy.stateTimer).toBeCloseTo(0.25, 5);

    updateFor(enemy, 0.35);
    expect(enemy.state).toBe("chase");
  });

  it("cancela un ataque en curso al recibir el golpe normal", () => {
    const enemy = new Enemy("basic", 300, 400);
    enemy.state = "attack";
    enemy.stateTimer = 0.32;

    enemy.receiveHit(10, 100, 400);

    expect(enemy.state).toBe("stagger");
    expect(enemy.stateTimer).toBeCloseTo(0.25, 5);
  });
});

describe("ciclo de derribo (FR-009)", () => {
  it("con vida > 0 el derribo lanza en parábola y recorre air → lying → gettingUp → chase", () => {
    const enemy = new Enemy("basic", 300, 400);
    const applied = enemy.receiveHit(10, 100, 400, true);

    expect(applied).toBe(true);
    expect(enemy.state).toBe("air");

    let peak = 0;

    for (let index = 0; index < 60 && enemy.state === "air"; index += 1) {
      enemy.update(0.016, TARGET, BOUNDS);
      peak = Math.max(peak, enemy.position.elevation);
    }

    expect(peak).toBeGreaterThan(0);
    expect(enemy.state).toBe("lying");
    expect(enemy.position.elevation).toBe(0);

    updateFor(enemy, 1.6);
    expect(enemy.state).toBe("gettingUp");

    updateFor(enemy, 0.5);
    expect(["hesitate", "chase"]).toContain(enemy.state);
  });

  it("el vuelo incluye retroceso horizontal", () => {
    const enemy = new Enemy("basic", 300, 400);
    const startX = enemy.position.x;
    enemy.receiveHit(10, 100, 400, true);

    for (let index = 0; index < 10 && enemy.state === "air"; index += 1) {
      enemy.update(0.016, TARGET, BOUNDS);
    }

    expect(Math.abs(enemy.position.x - startX)).toBeGreaterThan(1);
  });
});

describe("invulnerabilidad en vuelo, tirado y levantándose (FR-010)", () => {
  it("ignora por completo los ataques en air, lying y gettingUp", () => {
    const enemy = new Enemy("basic", 300, 400, false, false);
    enemy.receiveHit(10, 100, 400, true);
    expect(enemy.state).toBe("air");

    expect(enemy.receiveHit(50, 100, 400, true)).toBe(false);
    expect(enemy.health).toBe(50);

    enemy.state = "lying";
    enemy.stateTimer = 1.5;
    expect(enemy.receiveHit(50, 100, 400, true)).toBe(false);
    expect(enemy.health).toBe(50);
    expect(enemy.state).toBe("lying");
    expect(enemy.stateTimer).toBeCloseTo(1.5, 5);

    enemy.state = "gettingUp";
    enemy.stateTimer = 0.4;
    expect(enemy.receiveHit(50, 100, 400)).toBe(false);
    expect(enemy.health).toBe(50);
    expect(enemy.state).toBe("gettingUp");
    expect(enemy.stateTimer).toBeCloseTo(0.4, 5);
  });
});

describe("muerte sin gettingUp (FR-011)", () => {
  it("un golpe normal que mata va directo a lying muerto y es removible", () => {
    const enemy = new Enemy("basic", 300, 400, false, false);
    const applied = enemy.receiveHit(60, 100, 400);

    expect(applied).toBe(true);
    expect(enemy.health).toBe(0);
    expect(enemy.state).toBe("lying");

    updateFor(enemy, 1.1);
    expect(enemy.state).toBe("lying");
    expect(enemy.isRemovable).toBe(true);
  });

  it("el derribo que mata no lanza: cae y desvanece sin gettingUp", () => {
    const enemy = new Enemy("basic", 300, 400, false, false);
    enemy.receiveHit(100, 100, 400, true);

    expect(enemy.state).toBe("lying");
    expect(enemy.health).toBe(0);

    updateFor(enemy, 2.5);
    expect(enemy.state).toBe("lying");
    expect(enemy.isRemovable).toBe(true);
  });

  it("el enemigo vivo en lying sí pasa a gettingUp (no confundir con muerte)", () => {
    const enemy = new Enemy("basic", 300, 400);
    enemy.receiveHit(10, 100, 400, true);

    for (let index = 0; index < 60 && enemy.state === "air"; index += 1) {
      enemy.update(0.016, TARGET, BOUNDS);
    }

    expect(enemy.state).toBe("lying");
    expect(enemy.isRemovable).toBe(false);

    updateFor(enemy, 1.6);
    expect(enemy.state).toBe("gettingUp");
  });
});

describe("variante tanque (FR-012)", () => {
  it("tank = true duplica la vida máxima y marca la instancia", () => {
    const standard = new Enemy("basic", 300, 400, false, false);
    const tank = new Enemy("basic", 300, 400, false, true);

    expect(tank.tank).toBe(true);
    expect(tank.maxHealth).toBe(standard.maxHealth * 2);
    expect(tank.health).toBe(standard.maxHealth * 2);
  });

  it("tank = false conserva la vida estándar", () => {
    const enemy = new Enemy("basic", 300, 400, false, false);

    expect(enemy.tank).toBe(false);
    expect(enemy.maxHealth).toBe(60);
    expect(enemy.health).toBe(60);
  });

  it("el sorteo por defecto produce tanques y estándares sin romper el ciclo", () => {
    const enemy = new Enemy("basic", 300, 400);

    expect([60, 120]).toContain(enemy.maxHealth);
    expect(enemy.tank).toBe(enemy.maxHealth === 120);
  });
});
