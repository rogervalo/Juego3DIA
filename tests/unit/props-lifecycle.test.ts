import { describe, expect, it } from "vitest";
import { Player } from "../../src/Player";
import { Props } from "../../src/Props";
import type { AttackSpec, Prop, PropsSheet } from "../../src/types";

function makeSpec(overrides: Partial<AttackSpec> = {}): AttackSpec {
  return {
    source: "player",
    shape: "melee",
    rect: { x: 0, y: 0, width: 64, height: 56 },
    damage: 10,
    depthTolerance: 42,
    ...overrides,
  };
}

function firstProp(props: Props, zone = 0): Prop {
  const list = props.spawnForZone(zone);
  const prop = list[0];

  if (!prop) {
    throw new Error("spawnForZone no devolvió props");
  }

  return prop;
}

describe("props-lifecycle", () => {
  it("(a) bote intacto + golpe → broken, suelta 1 pollo, segundo golpe inerte", () => {
    const props = new Props(null);
    const prop = firstProp(props);
    expect(prop.kind).toBe("bottle");
    expect(prop.state).toBe("intact");

    const result = props.hit(prop, makeSpec());
    expect(result).toBe("broke");
    expect(prop.state).toBe("broken");
    expect(prop.frameIndex).toBe(1);

    const second = props.hit(prop, makeSpec());
    expect(second).toBe("none");
    expect(prop.state).toBe("broken");
  });

  it("(b) caja intacta + golpe → destroyed", () => {
    const props = new Props(null);
    const list = props.spawnForZone(0);
    const crate = list.find((entry) => entry.kind === "crate");

    if (!crate) {
      throw new Error("no hay caja en zona 0");
    }

    expect(crate.state).toBe("intact");
    const result = props.hit(crate, makeSpec());
    expect(result).toBe("destroyed");
    expect(crate.state).toBe("destroyed");
    expect(props.drawableFrame(crate)).toBe(-1);
  });

  it("golpe de enemigo no afecta props", () => {
    const props = new Props(null);
    const prop = firstProp(props);
    const result = props.hit(prop, makeSpec({ source: "enemy" }));
    expect(result).toBe("none");
    expect(prop.state).toBe("intact");
  });

  it("(c) collectChicken con vida llena → collected y vida intacta", () => {
    const props = new Props(null);
    const player = new Player(100, 400);
    const chicken = {
      x: 100,
      groundY: 400,
      collected: false,
      frameIndex: 3,
    };

    const healed = props.collectChicken(chicken, player);
    expect(healed).toBe(true);
    expect(chicken.collected).toBe(true);
    expect(player.health).toBe(player.maxHealth);

    const again = props.collectChicken(chicken, player);
    expect(again).toBe(false);
  });

  it("(d) con vida parcial → health = min(maxHealth, health + 30)", () => {
    const props = new Props(null);
    const player = new Player(100, 400);
    player.health = 50;
    const chicken = {
      x: 100,
      groundY: 400,
      collected: false,
      frameIndex: 3,
    };

    props.collectChicken(chicken, player);
    expect(player.health).toBe(80);

    player.health = 90;
    const second = {
      x: 100,
      groundY: 400,
      collected: false,
      frameIndex: 3,
    };
    props.collectChicken(second, player);
    expect(player.health).toBe(100);
  });

  it("(e) sin sheet → fallback === true y drawables rectangulares", () => {
    const props = new Props(null);
    expect(props.fallback).toBe(true);

    const prop = firstProp(props);
    const rect = props.propRect(prop);
    expect(rect).toBeNull();
    expect(typeof props.fallbackColor(prop)).toBe("string");
    expect(props.fallbackColor(prop).startsWith("#")).toBe(true);
  });

  it("con sheet válido → fallback false y rects de celda", () => {
    const sheet: PropsSheet = {
      image: { src: "props.png" } as HTMLImageElement,
      rects: [
        { sx: 0, sy: 0, sw: 100, sh: 200 },
        { sx: 100, sy: 0, sw: 100, sh: 200 },
        { sx: 200, sy: 0, sw: 100, sh: 200 },
        { sx: 300, sy: 0, sw: 100, sh: 200 },
      ],
    };

    const props = new Props(sheet);
    expect(props.fallback).toBe(false);

    const prop = firstProp(props);
    const rect = props.propRect(prop);
    expect(rect).not.toBeNull();
    expect(rect?.sw).toBe(100);
  });

  it("spawnForZone devuelve 2-3 props con groundY en rango", () => {
    const props = new Props(null);

    for (let zone = 0; zone < 3; zone += 1) {
      const list = props.spawnForZone(zone);
      expect(list.length).toBeGreaterThanOrEqual(2);
      expect(list.length).toBeLessThanOrEqual(3);

      for (const prop of list) {
        expect(prop.groundY).toBeGreaterThanOrEqual(300);
        expect(prop.groundY).toBeLessThanOrEqual(505);
        expect(prop.x).toBeGreaterThanOrEqual(zone * 1920);
        expect(prop.x).toBeLessThan((zone + 1) * 1920);
      }
    }
  });
});
