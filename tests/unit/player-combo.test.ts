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

const COMBO_ORDER = [
  "punch1",
  "punch2",
  "uppercut",
  "knee",
  "midKick",
  "highKick",
  "finisher",
] as const;

function createInput(): InputHandler {
  return {
    axisX: () => 0,
    axisY: () => 0,
    isHeld: () => false,
    isRunning: () => false,
  } as unknown as InputHandler;
}

function createPlayer(): Player {
  return new Player(100, 400);
}

describe("combo terrestre de 7 golpes", () => {
  it("encadena punch1 → finisher en orden con golpes confirmados", () => {
    const player = createPlayer();
    const input = createInput();

    for (const pose of COMBO_ORDER) {
      const spec = player.punch();

      expect(spec).not.toBeNull();
      expect(player.pose).toBe(pose);
      player.hitConfirmed = true;
      player.update(0.05, input, BOUNDS);
    }
  });

  it("al expirar la ventana la cadena reinicia por punch1", () => {
    const player = createPlayer();
    const input = createInput();

    player.punch();
    expect(player.comboStep).toBe(1);

    player.update(0.75, input, BOUNDS);
    expect(player.comboStep).toBe(0);
    expect(player.comboTimer).toBe(0);

    player.punch();
    expect(player.comboStep).toBe(1);
    expect(player.pose).toBe("punch1");
  });

  it("los pasos 1-6 hacen 6 de daño con knockbackScale 1 (-40 %)", () => {
    const player = createPlayer();

    for (let step = 0; step < 6; step += 1) {
      const spec = player.punch();

      expect(spec?.damage).toBe(6);
      expect(spec?.knockbackScale).toBe(1);
      player.hitConfirmed = true;
    }
  });

  it("el finisher hace 12 de daño con knockbackScale 2 (-40 %)", () => {
    const player = createPlayer();

    for (let step = 0; step < 6; step += 1) {
      player.punch();
      player.hitConfirmed = true;
    }

    const finisher = player.punch();

    expect(finisher?.damage).toBe(12);
    expect(finisher?.knockbackScale).toBe(2);
    expect(player.comboStep).toBe(7);
    expect(player.pose).toBe("finisher");
  });

  it("la cadena cierra tras el finisher: la siguiente pulsación es punch1", () => {
    const player = createPlayer();

    for (let step = 0; step < 7; step += 1) {
      player.punch();

      if (step < 6) {
        player.hitConfirmed = true;
      }
    }

    expect(player.comboStep).toBe(7);

    player.punch();
    expect(player.comboStep).toBe(1);
    expect(player.pose).toBe("punch1");
  });

  it("el daño recibido cancela la cadena activa", () => {
    const player = createPlayer();

    player.punch();
    player.hitConfirmed = true;
    player.punch();
    expect(player.comboStep).toBe(2);

    player.receiveDamage(5);
    expect(player.comboStep).toBe(0);
    expect(player.comboTimer).toBe(0);
    expect(player.health).toBe(95);
  });
});
