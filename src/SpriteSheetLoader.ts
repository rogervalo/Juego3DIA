import type {
  AnimationClip,
  EnemySprites,
  PlayerPose,
  PoseRect,
  SpriteFrame,
  SpriteSet,
} from "./types";

const TARGET_HEIGHT = 74;

const SHEET1_POSES: readonly PlayerPose[] = [
  "idle",
  "walk",
  "block",
  "punch1",
  "punch2",
  "uppercut",
  "knee",
  "midKick",
  "highKick",
  "finisher",
];

const SHEET2_POSES: readonly PlayerPose[] = [
  "run",
  "dashShove",
  "jump",
  "jumpKick",
  "hurt",
];

const ALL_POSES: readonly PlayerPose[] = [...SHEET1_POSES, ...SHEET2_POSES];

const WALK_SHEET3_FRAMES = [0, 1] as const;
const RUN_SHEET3_FRAMES = [4, 5] as const;
const WALK_FRAME_MS = 140;
const RUN_FRAME_MS = 90;

export interface LoadedSheet {
  image: HTMLImageElement;
  rects: Partial<Record<PlayerPose, PoseRect>>;
}

export interface LoadedAnimationSheet {
  image: HTMLImageElement;
  frames: PoseRect[];
}

export function imageForPose(
  set: SpriteSet,
  pose: PlayerPose,
): HTMLImageElement {
  return SHEET2_POSES.includes(pose) ? set.sheet2 : set.sheet1;
}

export function frameIndexAt(
  timeMs: number,
  frameMs: number,
  frameCount: number,
): number {
  return Math.floor(timeMs / frameMs) % frameCount;
}

export class SpriteSheetLoader {
  static loadSheet1(): Promise<LoadedSheet | null> {
    return this.loadSheet("/sprites/mario_combat1.png", SHEET1_POSES, 5, 2);
  }

  static loadSheet2(): Promise<LoadedSheet | null> {
    return this.loadSheet("/sprites/mario_combat2.png", SHEET2_POSES, 5, 1);
  }

  static loadSheet3(): Promise<LoadedAnimationSheet | null> {
    return this.loadAnimationSheet("/sprites/mario_walk_run.png", 6, 1);
  }

  static loadEnemyMain(): Promise<LoadedAnimationSheet | null> {
    return this.loadAnimationSheet("/sprites/enemy1.png", 5, 1);
  }

  static loadEnemyKnockdown(): Promise<LoadedAnimationSheet | null> {
    return this.loadAnimationSheet("/sprites/enemy1_knockdown.png", 5, 1);
  }

  static createEnemySprites(
    first: PromiseSettledResult<LoadedAnimationSheet | null>,
    second?: PromiseSettledResult<LoadedAnimationSheet | null>,
  ): EnemySprites | null {
    if (first.status !== "fulfilled") {
      return null;
    }

    const main = first.value;

    if (!main || main.frames.length !== 5) {
      return null;
    }

    for (const rect of main.frames) {
      if (rect.sw <= 0 || rect.sh <= 0) {
        return null;
      }
    }

    const ref = main.frames[0];

    if (!ref) {
      return null;
    }

    const refHeight = ref.sh;

    if (!Number.isFinite(refHeight) || refHeight <= 0) {
      return null;
    }

    if (second && second.status === "fulfilled") {
      const knockdown = second.value;

      if (
        knockdown &&
        knockdown.frames.length === 5 &&
        knockdown.frames.every((rect) => rect.sw > 0 && rect.sh > 0)
      ) {
        return {
          main: { image: main.image, rects: main.frames },
          knockdown: { image: knockdown.image, rects: knockdown.frames },
          refHeight,
        };
      }
    }

    return {
      main: { image: main.image, rects: main.frames },
      refHeight,
    };
  }

  static createSpriteSet(
    first: PromiseSettledResult<LoadedSheet | null>,
    second: PromiseSettledResult<LoadedSheet | null>,
    third?: PromiseSettledResult<LoadedAnimationSheet | null>,
  ): SpriteSet | null {
    if (first.status !== "fulfilled" || second.status !== "fulfilled") {
      return null;
    }

    const sheet1 = first.value;
    const sheet2 = second.value;

    if (!sheet1 || !sheet2) {
      return null;
    }

    const rects: Partial<Record<PlayerPose, PoseRect>> = {
      ...sheet1.rects,
      ...sheet2.rects,
    };

    for (const pose of ALL_POSES) {
      const rect = rects[pose];

      if (!rect || rect.sw <= 0 || rect.sh <= 0) {
        return null;
      }
    }

    const idle = rects.idle;

    if (!idle) {
      return null;
    }

    const scale = TARGET_HEIGHT / idle.sh;

    if (!Number.isFinite(scale) || scale <= 0) {
      return null;
    }

    const animations = this.buildAnimations(third, sheet2);

    return {
      sheet1: sheet1.image,
      sheet2: sheet2.image,
      rects: rects as Record<PlayerPose, PoseRect>,
      scale,
      ...(animations ? { animations } : {}),
    };
  }

  private static buildAnimations(
    third: PromiseSettledResult<LoadedAnimationSheet | null> | undefined,
    sheet2: LoadedSheet,
  ): Partial<Record<"walk" | "run", AnimationClip>> | undefined {
    if (!third || third.status !== "fulfilled") {
      return undefined;
    }

    const sheet3 = third.value;

    if (!sheet3) {
      return undefined;
    }

    const frames = sheet3.frames;

    if (frames.length !== 6) {
      return undefined;
    }

    for (const rect of frames) {
      if (rect.sw <= 0 || rect.sh <= 0) {
        return undefined;
      }
    }

    const ref = frames[0];

    if (!ref) {
      return undefined;
    }

    const scale = TARGET_HEIGHT / ref.sh;

    if (!Number.isFinite(scale) || scale <= 0) {
      return undefined;
    }

    const runRect = sheet2.rects.run;

    if (!runRect || runRect.sw <= 0 || runRect.sh <= 0) {
      return undefined;
    }

    const walkFrames: SpriteFrame[] = [];
    let walkTop = Number.POSITIVE_INFINITY;
    let walkBottom = Number.NEGATIVE_INFINITY;

    for (const index of WALK_SHEET3_FRAMES) {
      const rect = frames[index];

      if (!rect) {
        return undefined;
      }

      walkTop = Math.min(walkTop, rect.sy);
      walkBottom = Math.max(walkBottom, rect.sy + rect.sh);
    }

    const walkHeight = walkBottom - walkTop;

    if (!Number.isFinite(walkHeight) || walkHeight <= 0) {
      return undefined;
    }

    const walkScale = TARGET_HEIGHT / walkHeight;

    for (const index of WALK_SHEET3_FRAMES) {
      const rect = frames[index];

      if (!rect) {
        return undefined;
      }

      walkFrames.push({
        image: sheet3.image,
        rect: { sx: rect.sx, sy: walkTop, sw: rect.sw, sh: walkHeight },
      });
    }

    const runFrames: SpriteFrame[] = [];

    for (const index of RUN_SHEET3_FRAMES) {
      const rect = frames[index];

      if (!rect) {
        return undefined;
      }

      runFrames.push({ image: sheet3.image, rect });
    }

    runFrames.push({ image: sheet2.image, rect: runRect });

    return {
      walk: { frameMs: WALK_FRAME_MS, scale: walkScale, frames: walkFrames },
      run: { frameMs: RUN_FRAME_MS, scale, frames: runFrames },
    };
  }

  private static async loadSheet(
    path: string,
    poses: readonly PlayerPose[],
    columns: number,
    rows: number,
  ): Promise<LoadedSheet | null> {
    try {
      const image = await this.loadImage(path);

      if (!image) {
        return null;
      }

      const rects = this.scanPoses(image, poses, columns, rows);

      if (!rects) {
        return null;
      }

      return { image, rects };
    } catch {
      return null;
    }
  }

  private static async loadAnimationSheet(
    path: string,
    columns: number,
    rows: number,
  ): Promise<LoadedAnimationSheet | null> {
    try {
      const image = await this.loadImage(path);

      if (!image) {
        return null;
      }

      const frames = this.scanCells(image, columns, rows, columns * rows);

      if (!frames) {
        return null;
      }

      return { image, frames };
    } catch {
      return null;
    }
  }

  private static loadImage(path: string): Promise<HTMLImageElement | null> {
    return new Promise((resolve) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => resolve(null);
      image.src = path;
    });
  }

  private static scanPoses(
    image: HTMLImageElement,
    poses: readonly PlayerPose[],
    columns: number,
    rows: number,
  ): Partial<Record<PlayerPose, PoseRect>> | null {
    const cells = this.scanCells(image, columns, rows, poses.length);

    if (!cells) {
      return null;
    }

    const rects: Partial<Record<PlayerPose, PoseRect>> = {};

    for (let index = 0; index < poses.length; index += 1) {
      const pose = poses[index];
      const rect = cells[index];

      if (!pose || !rect) {
        return null;
      }

      rects[pose] = rect;
    }

    return rects;
  }

  private static scanCells(
    image: HTMLImageElement,
    columns: number,
    rows: number,
    count: number,
  ): PoseRect[] | null {
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;

    const context = canvas.getContext("2d", { willReadFrequently: true });

    if (!context) {
      return null;
    }

    context.drawImage(image, 0, 0);

    const cells: PoseRect[] = [];

    for (let index = 0; index < count; index += 1) {
      const column = index % columns;
      const row = Math.floor(index / columns);
      const x0 = Math.round((column * canvas.width) / columns);
      const x1 = Math.round(((column + 1) * canvas.width) / columns);
      const y0 = Math.round((row * canvas.height) / rows);
      const y1 = Math.round(((row + 1) * canvas.height) / rows);
      const rect = this.scanAlphaBox(
        context,
        x0,
        y0,
        x1 - x0,
        y1 - y0,
      );

      if (!rect) {
        return null;
      }

      cells.push(rect);
    }

    return cells;
  }

  private static scanAlphaBox(
    context: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
  ): PoseRect | null {
    const data = context.getImageData(x, y, width, height).data;
    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;

    for (let row = 0; row < height; row += 1) {
      for (let column = 0; column < width; column += 1) {
        const alpha = data[(row * width + column) * 4 + 3] ?? 0;

        if (alpha > 0) {
          if (column < minX) {
            minX = column;
          }

          if (column > maxX) {
            maxX = column;
          }

          if (row < minY) {
            minY = row;
          }

          if (row > maxY) {
            maxY = row;
          }
        }
      }
    }

    if (maxX < 0 || maxY < 0) {
      return null;
    }

    return {
      sx: x + minX,
      sy: y + minY,
      sw: maxX - minX + 1,
      sh: maxY - minY + 1,
    };
  }
}
