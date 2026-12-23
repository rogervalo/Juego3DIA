import type {
  AnimationClip,
  EnemySprites,
  PlayerPose,
  PoseRect,
  PropsSheet,
  SpriteFrame,
  SpriteSet,
} from "./types";

const TARGET_HEIGHT = 120;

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

/**
 * Partición en islas horizontales a partir de ocupación de columna.
 * - Une columnas contiguas con alfa > 0 separadas por columnas vacías.
 * - Descarta ruido (islas de < 5 px de ancho).
 * - Si hay menos islas que `expectedCount`, parte la más ancha en su
 *   mejor valle (salto de silueta + dip de ocupación).
 * - Si hay más, fusiona el par adyacente con menor coste.
 * Devuelve pares [x0, x1] inclusivos o null si no se puede planificar.
 */
export function planHorizontalIslands(
  counts: readonly number[],
  tops: readonly number[],
  expectedCount: number,
): [number, number][] | null {
  if (expectedCount <= 0 || counts.length === 0) {
    return null;
  }

  const width = counts.length;
  let runs: [number, number][] = [];
  let start = -1;

  for (let x = 0; x <= width; x += 1) {
    const occupied = x < width && (counts[x] ?? 0) > 0;

    if (occupied && start < 0) {
      start = x;
    }

    if (!occupied && start >= 0) {
      runs.push([start, x - 1]);
      start = -1;
    }
  }

  runs = runs.filter(([first, last]) => last - first + 1 >= 5);

  const smooth = smoothSeries(counts, 41);

  while (runs.length < expectedCount) {
    let widestIndex = -1;
    let widestWidth = -1;

    for (let index = 0; index < runs.length; index += 1) {
      const run = runs[index];
      const runWidth = run ? run[1] - run[0] + 1 : 0;

      if (runWidth > widestWidth) {
        widestWidth = runWidth;
        widestIndex = index;
      }
    }

    if (widestIndex < 0) {
      return null;
    }

    const widest = runs[widestIndex];

    if (!widest || widestWidth < 4) {
      return null;
    }

    const splitAt = pickValleyColumn(counts, tops, smooth, widest[0], widest[1]);

    if (
      splitAt === null ||
      splitAt <= widest[0] ||
      splitAt > widest[1] ||
      splitAt - widest[0] < 5 ||
      widest[1] - splitAt + 1 < 5
    ) {
      return null;
    }

    runs[widestIndex] = [widest[0], splitAt - 1];
    runs.push([splitAt, widest[1]]);
    runs.sort((first, second) => first[0] - second[0]);
  }

  while (runs.length > expectedCount) {
    let mergeIndex = -1;
    let mergeCost = Infinity;

    for (let index = 0; index + 1 < runs.length; index += 1) {
      const left = runs[index];
      const right = runs[index + 1];

      if (!left || !right) {
        continue;
      }

      const gap = right[0] - left[1] - 1;
      const leftWidth = left[1] - left[0] + 1;
      const rightWidth = right[1] - right[0] + 1;
      const cost = gap * 10 + Math.min(leftWidth, rightWidth);

      if (cost < mergeCost) {
        mergeCost = cost;
        mergeIndex = index;
      }
    }

    if (mergeIndex < 0) {
      return null;
    }

    const left = runs[mergeIndex];
    const right = runs[mergeIndex + 1];

    if (!left || !right) {
      return null;
    }

    runs[mergeIndex] = [left[0], right[1]];
    runs.splice(mergeIndex + 1, 1);
  }

  if (runs.length !== expectedCount) {
    return null;
  }

  return runs;
}

function smoothSeries(values: readonly number[], window: number): number[] {
  const half = Math.floor(window / 2);
  const smoothed: number[] = [];

  for (let index = 0; index < values.length; index += 1) {
    const from = Math.max(0, index - half);
    const to = Math.min(values.length, index + half + 1);
    let sum = 0;

    for (let cursor = from; cursor < to; cursor += 1) {
      sum += values[cursor] ?? 0;
    }

    smoothed.push(sum / Math.max(1, to - from));
  }

  return smoothed;
}

function pickValleyColumn(
  _counts: readonly number[],
  tops: readonly number[],
  smooth: readonly number[],
  start: number,
  end: number,
): number | null {
  const runWidth = end - start + 1;

  if (runWidth < 4) {
    return null;
  }

  const from = start + Math.max(1, Math.floor(runWidth * 0.2));
  const to = end - Math.max(1, Math.floor(runWidth * 0.2));

  if (from > to) {
    return null;
  }

  let best = -1;
  let bestScore = -Infinity;

  for (let column = from; column <= to; column += 1) {
    const leftTop = averageTop(tops, column - 20, column - 5);
    const rightTop = averageTop(tops, column + 5, column + 20);
    const topJump =
      leftTop >= 0 && rightTop >= 0 ? Math.abs(rightTop - leftTop) : 0;
    const leftSmooth = smooth[Math.max(0, column - 25)] ?? 0;
    const rightSmooth =
      smooth[Math.min(smooth.length - 1, column + 25)] ?? 0;
    const dip = (leftSmooth + rightSmooth) / 2 - (smooth[column] ?? 0);
    const score = topJump + dip * 2;

    if (score > bestScore) {
      bestScore = score;
      best = column;
    }
  }

  return best >= 0 ? best : null;
}

function averageTop(
  tops: readonly number[],
  from: number,
  to: number,
): number {
  const low = Math.max(0, from);
  const high = Math.min(tops.length - 1, to);
  let sum = 0;
  let count = 0;

  for (let column = low; column <= high; column += 1) {
    const top = tops[column] ?? -1;

    if (top >= 0) {
      sum += top;
      count += 1;
    }
  }

  return count > 0 ? sum / count : -1;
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

  static loadEnemyWalk(): Promise<LoadedAnimationSheet | null> {
    return this.loadIslandSheet("/sprites/enemy1_walk.png", 4);
  }

  static loadEnemyCombat(): Promise<LoadedAnimationSheet | null> {
    return this.loadIslandSheet("/sprites/enemy1_combat.png", 4);
  }

  static loadEnemyKnockdown(): Promise<LoadedAnimationSheet | null> {
    return this.loadIslandSheet("/sprites/enemy1_knockdown.png", 4);
  }

  static loadStreetBg(): Promise<HTMLImageElement | null> {
    return this.loadImage("/sprites/bg_street.png");
  }

  static async loadZoneBackgrounds(): Promise<(HTMLImageElement | null)[]> {
    const paths = [
      "/sprites/bg_street.png",
      "/sprites/bg_subway.png",
      "/sprites/bg_boss.png",
    ];
    const images = await Promise.all(paths.map((path) => this.loadImage(path)));
    const fallback = images[0] && images[0].naturalWidth > 0 ? images[0] : null;

    return images.map((image) => {
      if (image && image.naturalWidth > 0 && image.naturalHeight > 0) {
        return image;
      }

      return fallback;
    });
  }

  static createZoneTextures(
    result: PromiseSettledResult<(HTMLImageElement | null)[]>,
  ): (HTMLImageElement | null)[] {
    if (result.status !== "fulfilled") {
      return [null, null, null];
    }

    const images = result.value;
    const fallback =
      images[0] && images[0].naturalWidth > 0 ? images[0] : null;

    return [0, 1, 2].map((index) => {
      const image = images[index];

      if (image && image.naturalWidth > 0 && image.naturalHeight > 0) {
        return image;
      }

      return fallback;
    });
  }

  static loadPropsSheet(): Promise<LoadedAnimationSheet | null> {
    return this.loadAnimationSheet("/sprites/props.png", 4, 1);
  }

  static createStreetTexture(
    result: PromiseSettledResult<HTMLImageElement | null>,
  ): HTMLImageElement | null {
    if (result.status !== "fulfilled") {
      return null;
    }

    const image = result.value;

    if (!image || image.naturalWidth <= 0 || image.naturalHeight <= 0) {
      return null;
    }

    return image;
  }

  static createPropsSheet(
    result: PromiseSettledResult<LoadedAnimationSheet | null>,
  ): PropsSheet | null {
    if (result.status !== "fulfilled") {
      return null;
    }

    const sheet = result.value;

    if (!sheet || sheet.frames.length !== 4) {
      return null;
    }

    if (!sheet.frames.every((rect) => rect.sw > 0 && rect.sh > 0)) {
      return null;
    }

    return { image: sheet.image, rects: sheet.frames };
  }

  static createEnemySprites(
    walkResult: PromiseSettledResult<LoadedAnimationSheet | null>,
    combatResult: PromiseSettledResult<LoadedAnimationSheet | null>,
    knockdownResult?: PromiseSettledResult<LoadedAnimationSheet | null>,
  ): EnemySprites | null {
    if (
      walkResult.status !== "fulfilled" ||
      combatResult.status !== "fulfilled"
    ) {
      return null;
    }

    const walk = walkResult.value;
    const combat = combatResult.value;

    if (
      !walk ||
      !combat ||
      walk.frames.length !== 4 ||
      combat.frames.length !== 4 ||
      !this.areValidFrames(walk.frames) ||
      !this.areValidFrames(combat.frames)
    ) {
      return null;
    }

    const ref = walk.frames[0];

    if (!ref) {
      return null;
    }

    const refHeight = ref.sh;

    if (!Number.isFinite(refHeight) || refHeight <= 0) {
      return null;
    }

    const sprites: EnemySprites = {
      walk: { image: walk.image, rects: walk.frames },
      combat: { image: combat.image, rects: combat.frames },
      refHeight,
    };

    if (knockdownResult && knockdownResult.status === "fulfilled") {
      const knockdown = knockdownResult.value;

      if (
        knockdown &&
        knockdown.frames.length === 4 &&
        this.areValidFrames(knockdown.frames)
      ) {
        sprites.knockdown = { image: knockdown.image, rects: knockdown.frames };
      }
    }

    return sprites;
  }

  private static areValidFrames(frames: readonly PoseRect[]): boolean {
    return frames.every((rect) => rect.sw > 0 && rect.sh > 0);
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

  /**
   * Carga una hoja de poses separadas por columnas vacías (islas de
   * píxeles no transparentes) en lugar de dividir el ancho en una
   * rejilla fija que recortaría poses acostadas o estiradas.
   */
  private static async loadIslandSheet(
    path: string,
    expectedCount: number,
  ): Promise<LoadedAnimationSheet | null> {
    try {
      const image = await this.loadImage(path);

      if (!image) {
        return null;
      }

      const frames = this.scanIslands(image, expectedCount);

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
      const x0 = Math.max(
        0,
        Math.round((column * canvas.width) / columns),
      );
      const x1 = Math.min(
        canvas.width,
        Math.round(((column + 1) * canvas.width) / columns),
      );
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

  /**
   * Escanea la hoja de izquierda a derecha detectando los grupos/islas
   * horizontales de píxeles no transparentes (alfa > 0) separados por
   * columnas vacías, y devuelve el rectángulo alfa exacto de cada isla.
   */
  private static scanIslands(
    image: HTMLImageElement,
    expectedCount: number,
  ): PoseRect[] | null {
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;

    const context = canvas.getContext("2d", { willReadFrequently: true });

    if (!context) {
      return null;
    }

    context.drawImage(image, 0, 0);

    const { width, height } = canvas;
    const data = context.getImageData(0, 0, width, height).data;
    const counts = new Array<number>(width).fill(0);
    const tops = new Array<number>(width).fill(-1);

    for (let x = 0; x < width; x += 1) {
      let count = 0;
      let top = -1;

      for (let y = 0; y < height; y += 1) {
        const alpha = data[(y * width + x) * 4 + 3] ?? 0;

        if (alpha > 0) {
          count += 1;

          if (top < 0) {
            top = y;
          }
        }
      }

      counts[x] = count;
      tops[x] = top;
    }

    const runs = planHorizontalIslands(counts, tops, expectedCount);

    if (!runs) {
      return null;
    }

    const frames: PoseRect[] = [];

    for (const [start, end] of runs) {
      const rect = this.scanAlphaBox(context, start, 0, end - start + 1, height);

      if (!rect) {
        return null;
      }

      frames.push(rect);
    }

    return frames;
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
