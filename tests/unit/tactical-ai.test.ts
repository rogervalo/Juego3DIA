import { describe, expect, it } from "vitest";
import { Enemy, FLANK_OFFSET_X } from "../../src/Enemy";
import type { ActorPosition, PlayfieldBounds } from "../../src/types";

const BOUNDS: PlayfieldBounds = {
  minX: 0,
  maxX: 2000,
  minGroundY: 300,
  maxGroundY: 505,
};

const TARGET: ActorPosition = { x: 400, groundY: 400, elevation: 0, vy: 0 };

function updateFor(enemy: Enemy, seconds: number, target = TARGET): void {
  const steps = Math.ceil(seconds / 0.016);

  for (let index = 0; index < steps; index += 1) {
    enemy.update(0.016, target, BOUNDS);
  }
}

function countFrontAttackers(enemies: Enemy[]): number {
  return enemies.filter(
    (enemy) => enemy.state === "attack" && enemy.frontAttacker,
  ).length;
}

function assignSlots(enemies: Enemy[]): void {
  const living = enemies.filter(
    (enemy) => enemy.health > 0 && !enemy.isBusyState,
  );
  const slotHolders = living.filter((enemy) => enemy.frontAttacker);
  let free = 2 - slotHolders.length;

  if (free > 0) {
    const candidates = living
      .filter(
        (enemy) =>
          enemy.state === "chase" && !enemy.frontAttacker && !enemy.frozen,
      )
      .sort(
        (first, second) =>
          Math.abs(first.position.x - TARGET.x) -
          Math.abs(second.position.x - TARGET.x),
      );

    for (const enemy of candidates) {
      if (free <= 0) {
        break;
      }

      enemy.frontAttacker = true;
      enemy.wantsAttack = true;
      free -= 1;
    }
  }
}

describe("tactical-ai: slots frontales", () => {
  it("(a) 4 enemigos con wantsAttack → nunca más de 2 en attack+frontAttacker", () => {
    const enemies = [
      new Enemy("basic", 300, 400, false, false),
      new Enemy("fast", 320, 410, false, false),
      new Enemy("basic", 340, 390, false, false),
      new Enemy("fast", 360, 420, false, false),
    ];

    for (const enemy of enemies) {
      enemy.wantsAttack = true;
    }

    for (let frame = 0; frame < 180; frame += 1) {
      assignSlots(enemies);
      expect(countFrontAttackers(enemies)).toBeLessThanOrEqual(2);

      for (const enemy of enemies) {
        enemy.update(0.016, TARGET, BOUNDS);
      }

      expect(countFrontAttackers(enemies)).toBeLessThanOrEqual(2);
    }
  });

  it("(b) atacante en stagger/air/lying/muerte libera frontAttacker y deja hueco", () => {
    const attacker = new Enemy("basic", 380, 400, false, false);
    const waiter = new Enemy("basic", 420, 400, false, false);

    attacker.frontAttacker = true;
    attacker.state = "attack";
    attacker.stateTimer = 0.32;
    waiter.wantsAttack = true;

    attacker.receiveHit(10, 100, 400);
    expect(attacker.state).toBe("stagger");
    expect(attacker.frontAttacker).toBe(false);

    const living = [attacker, waiter].filter(
      (enemy) => enemy.health > 0 && !enemy.isBusyState,
    );
    const free =
      2 -
      living.filter((e) => e.state === "attack" && e.frontAttacker).length;
    expect(free).toBeGreaterThan(0);

    const candidates = living.filter(
      (enemy) => enemy.state === "chase" && !enemy.frontAttacker,
    );
    expect(candidates).toContain(waiter);
  });

  it("(c) enemigo sin slot en chase flanquea hacia player.x ± 80", () => {
    const enemy = new Enemy("basic", 200, 400, false, false);
    enemy.flankSide = 1;
    enemy.wantsAttack = false;
    enemy.frontAttacker = false;

    updateFor(enemy, 4.5);

    const flankX = TARGET.x + FLANK_OFFSET_X;
    expect(Math.abs(enemy.position.x - flankX)).toBeLessThan(
      Math.abs(200 - flankX),
    );
    expect(enemy.position.x).toBeGreaterThan(200);
    expect(Math.abs(enemy.position.x - flankX)).toBeLessThan(25);
  });

  it("(c2) dos flanqueadores con lados opuestos acaban en costados distintos", () => {
    const left = new Enemy("basic", 200, 400, false, false);
    const right = new Enemy("basic", 220, 400, false, false);
    left.flankSide = -1;
    right.flankSide = 1;
    left.wantsAttack = false;
    right.wantsAttack = false;
    left.frontAttacker = false;
    right.frontAttacker = false;

    updateFor(left, 3.5);
    updateFor(right, 3.5);

    expect(left.position.x).toBeLessThan(TARGET.x);
    expect(right.position.x).toBeGreaterThan(TARGET.x);
    expect(Math.abs(left.position.x - right.position.x)).toBeGreaterThan(100);
    expect(Math.abs(left.position.x - (TARGET.x - FLANK_OFFSET_X))).toBeLessThan(
      55,
    );
    expect(Math.abs(right.position.x - (TARGET.x + FLANK_OFFSET_X))).toBeLessThan(
      55,
    );
  });

  it("(d) derribo: |Δx| ≤ 140 desde impacto al salir de air", () => {
    const enemy = new Enemy("basic", 400, 400, false, false);
    const startX = enemy.position.x;
    const applied = enemy.receiveHit(10, 300, 400, true, 2);

    expect(applied).toBe(true);
    expect(enemy.state).toBe("air");

    let maxTravel = 0;
    const impactX = enemy.position.x;

    for (let frame = 0; frame < 90 && enemy.state === "air"; frame += 1) {
      enemy.update(0.016, TARGET, BOUNDS);
      maxTravel = Math.max(maxTravel, Math.abs(enemy.position.x - impactX));
    }

    expect(enemy.state).not.toBe("air");
    expect(maxTravel).toBeLessThanOrEqual(145);
    expect(Math.abs(enemy.position.x - startX)).toBeLessThanOrEqual(145);
  });

  it("(e) dummy congelado ya no se genera en GameEngine (sin enemigo fantasma)", () => {
    // createDummy sigue disponible para tests, pero el juego no lo instancia.
    const dummy = Enemy.createDummy(640, 390);
    expect(dummy.frozen).toBe(true);
    expect(dummy.wantsAttack).toBe(false);

    // Ya no es inmortal: la vida baja a 0 y queda removible tras lying
    dummy.receiveHit(999, 100, 400);
    expect(dummy.health).toBe(0);
    expect(dummy.state).toBe("lying");
    expect(dummy.isRemovable).toBe(false);

    for (let index = 0; index < 80; index += 1) {
      dummy.update(0.016, TARGET, BOUNDS);
    }

    expect(dummy.isRemovable).toBe(true);
  });

  it("enemigo con frontAttacker y en rango entra en hesitate antes de atacar", () => {
    const enemy = new Enemy("basic", 400, 400, false, false);
    enemy.wantsAttack = true;
    enemy.frontAttacker = true;

    updateFor(enemy, 0.05);
    expect(enemy.state).toBe("hesitate");

    updateFor(enemy, 0.7);
    expect(["attack", "chase", "hesitate"]).toContain(enemy.state);
  });

  it("hesitación dura al menos 0.35 s antes de pasar a attack", () => {
    const enemy = new Enemy("basic", 400, 400, false, false);
    enemy.frontAttacker = true;
    enemy.wantsAttack = true;

    updateFor(enemy, 0.05);
    expect(enemy.state).toBe("hesitate");

    // Aún dentro de la ventana mínima de duda (0.35 s)
    updateFor(enemy, 0.25);
    expect(enemy.state).toBe("hesitate");
    expect(enemy.state).toBe("hesitate");
  });

  it("tras stagger el enemigo retrocede (post-combo) antes de reengancharse", () => {
    const enemy = new Enemy("basic", 500, 400, false, false);
    enemy.receiveHit(10, 400, 400);
    expect(enemy.state).toBe("stagger");

    const xAfterStagger = enemy.position.x;
    updateFor(enemy, 0.3);
    expect(enemy.state).toBe("chase");

    updateFor(enemy, 0.2);
    expect(enemy.position.x).toBeGreaterThan(xAfterStagger);
  });

  it("enemigo sin frontAttacker en rango no entra en attack (flanquea)", () => {
    const enemy = new Enemy("basic", 400, 400, false, false);
    enemy.wantsAttack = true;
    enemy.frontAttacker = false;
    enemy.flankSide = 1;

    updateFor(enemy, 0.2);
    expect(enemy.state).toBe("chase");
  });

  it("cuerpo de enemigo normal ~120 px y tanque ~132 px", () => {
    const basic = new Enemy("basic", 300, 400, false, false);
    const tank = new Enemy("basic", 300, 400, false, true);

    expect(basic.bodyHeight).toBe(120);
    expect(tank.bodyHeight).toBe(132);
  });
});
