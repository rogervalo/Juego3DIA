import { describe, expect, it } from "vitest";
import { planHorizontalIslands } from "../../src/SpriteSheetLoader";

function occupancyRuns(
  width: number,
  segments: readonly (readonly [number, number])[],
): { counts: number[]; tops: number[] } {
  const counts = Array.from({ length: width }, () => 0);
  const tops = Array.from({ length: width }, () => -1);

  for (const [from, to] of segments) {
    for (let x = from; x <= to; x += 1) {
      counts[x] = 100;
      tops[x] = 50;
    }
  }

  return { counts, tops };
}

describe("planHorizontalIslands", () => {
  it("usa islas ya separadas por columnas vacías sin partir nada", () => {
    const segments = [
      [10, 90],
      [120, 200],
      [230, 310],
      [340, 420],
      [450, 530],
    ] as const;
    const { counts, tops } = occupancyRuns(600, segments);

    expect(planHorizontalIslands(counts, tops, 5)).toEqual([
      [10, 90],
      [120, 200],
      [230, 310],
      [340, 420],
      [450, 530],
    ]);
  });

  it("parte islas demasiado anchas hasta alcanzar el recuento esperado", () => {
    // Dos islas: una corta y una muy ancha que contiene tres poses pegadas
    const segments = [
      [10, 90],
      [120, 900],
    ] as const;
    const { counts, tops } = occupancyRuns(1000, segments);

    // Silueta: la isla ancha tiene un valle claro en el centro (pose tumbada
    // más baja) para que el split no parta a mitad de una pose de pie.
    for (let x = 120; x <= 900; x += 1) {
      tops[x] = x >= 500 && x <= 900 ? 200 : 40;
    }

    const planned = planHorizontalIslands(counts, tops, 5);

    expect(planned).not.toBeNull();
    expect(planned).toHaveLength(5);

    if (!planned) {
      return;
    }

    expect(planned[0]).toEqual([10, 90]);
    expect(planned[4]?.[0]).toBeGreaterThanOrEqual(500);
    expect(planned[4]?.[1]).toBe(900);

    for (let index = 1; index < planned.length; index += 1) {
      const previous = planned[index - 1];
      const current = planned[index];

      expect(previous?.[1]).toBeLessThan(current?.[0] ?? Infinity);
    }
  });

  it("descarta islas de ruido menores de 5 px", () => {
    const segments = [
      [10, 90],
      [95, 95],
      [120, 200],
      [230, 310],
      [340, 420],
      [450, 530],
    ] as const;
    const { counts, tops } = occupancyRuns(600, segments);

    const planned = planHorizontalIslands(counts, tops, 5);

    expect(planned).toEqual([
      [10, 90],
      [120, 200],
      [230, 310],
      [340, 420],
      [450, 530],
    ]);
  });

  it("devuelve null si no puede alcanzar el recuento", () => {
    const { counts, tops } = occupancyRuns(50, [[10, 40]]);

    expect(planHorizontalIslands(counts, tops, 5)).toBeNull();
  });
});
