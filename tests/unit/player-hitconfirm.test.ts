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

describe("combo terrestre con hit-confirm", () => {
  it("whiff: sin confirmación, cada pulsación vuelve a ser el jab (paso 1)", () => {
    const player = createPlayer();

    player.punch();
    expect(player.hitConfirmed).toBe(false);
    expect(player.comboStep).toBe(1);

    player.punch();
    expect(player.comboStep).toBe(1);
    expect(player.pose).toBe("punch1");
  });

  it("confirmación: hitConfirmed=true permite avanzar al paso n+1", () => {
    const player = createPlayer();

    player.punch();
    player.hitConfirmed = true;
    player.punch();
    expect(player.comboStep).toBe(2);

    player.hitConfirmed = true;
    player.punch();
    expect(player.comboStep).toBe(3);
  });

  it("cada punch deja hitConfirmed en false (a la espera del resultado)", () => {
    const player = createPlayer();

    player.punch();
    expect(player.hitConfirmed).toBe(false);

    player.hitConfirmed = true;
    player.punch();
    expect(player.hitConfirmed).toBe(false);
  });

  it("el daño recibido cancela la cadena (bandera, paso y ventana)", () => {
    const player = createPlayer();

    player.punch();
    player.hitConfirmed = true;
    player.punch();
    expect(player.comboStep).toBe(2);

    player.receiveDamage(5);
    expect(player.hitConfirmed).toBe(false);
    expect(player.comboStep).toBe(0);
    expect(player.comboTimer).toBe(0);

    player.punch();
    expect(player.comboStep).toBe(1);
  });

  it("recibir daño de enemigo sin bloquear reinicia la bandera", () => {
    const player = createPlayer();

    player.punch();
    player.hitConfirmed = true;
    player.receiveEnemyHit(8, 500);

    expect(player.hitConfirmed).toBe(false);
    expect(player.comboStep).toBe(0);
  });

  it("el bloqueo frontal no cancela la cadena", () => {
    const player = createPlayer();
    player.facing = "right";

    player.punch();
    player.hitConfirmed = true;
    player.blocking = true;
    player.receiveEnemyHit(8, 150);

    expect(player.hitConfirmed).toBe(true);
    expect(player.comboStep).toBe(1);

    player.blocking = false;
    player.punch();
    expect(player.comboStep).toBe(2);
  });

  it("la expiración de la ventana reinicia la bandera y el paso", () => {
    const player = createPlayer();

    player.punch();
    player.hitConfirmed = true;
    player.update(0.75, createInput(), BOUNDS);

    expect(player.comboStep).toBe(0);
    expect(player.hitConfirmed).toBe(false);

    player.punch();
    expect(player.comboStep).toBe(1);
  });

  it("finisher confirmado: la siguiente pulsación vuelve al jab", () => {
    const player = createPlayer();

    for (let step = 0; step < 7; step += 1) {
      player.punch();

      if (step < 6) {
        player.hitConfirmed = true;
      }
    }

    expect(player.comboStep).toBe(7);
    expect(player.pose).toBe("finisher");

    player.hitConfirmed = true;
    player.punch();
    expect(player.comboStep).toBe(1);
    expect(player.pose).toBe("punch1");
  });
});
