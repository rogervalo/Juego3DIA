import { describe, expect, it } from "vitest";
import { Enemy } from "../../src/Enemy";
import { Player } from "../../src/Player";

interface ComboDamage {
  total: number;
  light: number;
  finisher: number;
}

/** Ejecuta el combo terrestre completo (7 golpes confirmados). */
function fullComboDamage(): ComboDamage {
  const player = new Player(100, 400);
  let total = 0;
  let light = 0;
  let finisher = 0;

  for (let step = 0; step < 7; step += 1) {
    const spec = player.punch();

    if (spec) {
      total += spec.damage;

      if (step < 6) {
        light = spec.damage;
      } else {
        finisher = spec.damage;
      }
    }

    player.hitConfirmed = true;
  }

  return { total, light, finisher };
}

describe("balanceo de daño de Mario (-40 %)", () => {
  it("golpes 1-6 = 6, remate = 12, especial = 12", () => {
    const { light, finisher } = fullComboDamage();

    expect(light).toBe(6);
    expect(finisher).toBe(12);

    const player = new Player(100, 400);
    const special = player.special();

    expect(special?.damage).toBe(12);
  });

  it("la patada aérea y el empuje sostenidos bajan de 10 a 6", async () => {
    const { SUSTAINED_DAMAGE } = await import("../../src/GameEngine");

    expect(SUSTAINED_DAMAGE).toBe(6);
    expect(SUSTAINED_DAMAGE).toBe(Math.round(10 * 0.6));
  });

  it("un enemigo normal aguanta un combo completo y aun así requiere golpes extra", () => {
    const enemy = new Enemy("basic", 300, 400, false, false);
    const { total, light } = fullComboDamage();

    expect(enemy.maxHealth).toBe(60);
    expect(total).toBeLessThan(enemy.maxHealth);
    expect(total + light).toBeLessThan(enemy.maxHealth);
    expect(total + light * 2).toBeGreaterThanOrEqual(enemy.maxHealth);
  });

  it("un tanque aguanta más de dos combos completos", () => {
    const tank = new Enemy("basic", 300, 400, false, true);
    const { total } = fullComboDamage();

    expect(tank.maxHealth).toBe(120);
    expect(total * 2).toBeLessThan(tank.maxHealth);
    expect(Math.ceil(tank.maxHealth / total)).toBeGreaterThan(2);
  });
});
