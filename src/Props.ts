import type { Player } from "./Player";
import type {
  AttackSpec,
  Chicken,
  Prop,
  PropHitResult,
  PropsSheet,
} from "./types";

const BOTTLE_TARGET_H = 68;
const CRATE_TARGET_H = 68;

interface ZonePropLayout {
  kind: "bottle" | "crate";
  x: number;
  groundY: number;
}

const ZONE_LAYOUTS: readonly (readonly ZonePropLayout[])[] = [
  [
    { kind: "bottle", x: 280, groundY: 420 },
    { kind: "crate", x: 720, groundY: 395 },
    { kind: "bottle", x: 1280, groundY: 470 },
  ],
  [
    { kind: "crate", x: 400, groundY: 450 },
    { kind: "bottle", x: 900, groundY: 395 },
    { kind: "bottle", x: 1500, groundY: 430 },
  ],
  [
    { kind: "bottle", x: 350, groundY: 400 },
    { kind: "crate", x: 980, groundY: 470 },
    { kind: "bottle", x: 1600, groundY: 395 },
  ],
];

export class Props {
  readonly fallback: boolean;
  private nextId = 1;

  constructor(private readonly sheet: PropsSheet | null) {
    this.fallback = !sheet;
  }

  spawnForZone(zoneIndex: number): Prop[] {
    const layout = ZONE_LAYOUTS[zoneIndex] ?? ZONE_LAYOUTS[0] ?? [];
    const zoneOffset = zoneIndex * 1920;

    return layout.map((entry) => {
      const targetH =
        entry.kind === "crate" ? CRATE_TARGET_H : BOTTLE_TARGET_H;
      const frameIndex = entry.kind === "crate" ? 2 : 0;
      const rect = this.sheet?.rects[frameIndex];
      const width = rect ? Math.max(24, (rect.sw / rect.sh) * targetH) : 40;

      return {
        id: this.nextId++,
        kind: entry.kind,
        state: "intact" as const,
        x: zoneOffset + entry.x,
        groundY: entry.groundY,
        frameIndex,
        width,
        height: targetH,
      };
    });
  }

  hit(prop: Prop, spec: AttackSpec): PropHitResult {
    if (prop.state !== "intact" || spec.source !== "player") {
      return "none";
    }

    if (prop.kind === "bottle") {
      prop.state = "broken";
      prop.frameIndex = 1;
      return "broke";
    }

    prop.state = "destroyed";
    return "destroyed";
  }

  collectChicken(chicken: Chicken, player: Player): boolean {
    if (chicken.collected) {
      return false;
    }

    chicken.collected = true;
    player.heal(30);
    return true;
  }

  drawableFrame(prop: Prop): number {
    if (prop.state === "destroyed") {
      return -1;
    }

    if (prop.state === "broken") {
      return 1;
    }

    return prop.kind === "crate" ? 2 : 0;
  }

  fallbackColor(prop: Prop): string {
    if (prop.kind === "crate") {
      return prop.state === "destroyed" ? "#5a4632" : "#a0522d";
    }

    return prop.state === "broken" ? "#4a7a99" : "#6aa7c9";
  }

  propRect(
    prop: Prop,
  ): { sx: number; sy: number; sw: number; sh: number } | null {
    const frame = this.drawableFrame(prop);

    if (frame < 0) {
      return null;
    }

    return this.sheet?.rects[frame] ?? null;
  }

  chickenRect(): { sx: number; sy: number; sw: number; sh: number } | null {
    return this.sheet?.rects[3] ?? null;
  }
}
