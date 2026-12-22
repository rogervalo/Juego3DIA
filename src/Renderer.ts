import {
  Application,
  Container,
  Graphics,
  ImageSource,
  Rectangle,
  Sprite,
  Texture,
} from "pixi.js";
import type { Drawable, FrameCamera, PoseRect, RenderMode } from "./types";

const VIEW_W = 960;
const VIEW_H = 540;
const ZONE_WIDTH = 1920;
const HORIZON_Y = 250;
const BUILDINGS = [0, 90, 210, 330, 470, 610, 740, 870] as const;

interface Lamp {
  x: number;
  y: number;
}

export class Renderer {
  readonly mode: RenderMode;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly app: Application | null;
  private readonly stage: Container | null;
  private readonly zoneStreets: (HTMLImageElement | null)[];
  private readonly sourceCache = new Map<HTMLImageElement, ImageSource>();
  private readonly textureCache = new Map<string, Texture>();
  private drawables: Drawable[] = [];
  private camera: FrameCamera = { x: 0, shakeX: 0, shakeY: 0 };

  private constructor(
    mode: RenderMode,
    canvas: HTMLCanvasElement,
    ctx: CanvasRenderingContext2D | null,
    app: Application | null,
    zoneStreets: (HTMLImageElement | null)[],
  ) {
    this.mode = mode;
    this.canvas = canvas;
    this.ctx = ctx;
    this.app = app;
    this.stage = app ? app.stage : null;
    this.zoneStreets = zoneStreets;
  }

  static async create(
    canvas: HTMLCanvasElement,
    zoneStreets: (HTMLImageElement | null)[],
  ): Promise<Renderer> {
    const supportsWebgl = (() => {
      try {
        const probe = document.createElement("canvas");
        return Boolean(probe.getContext("webgl2") || probe.getContext("webgl"));
      } catch {
        return false;
      }
    })();

    if (supportsWebgl) {
      try {
        const app = new Application();
        await app.init({
          width: VIEW_W,
          height: VIEW_H,
          backgroundAlpha: 0,
          antialias: true,
          canvas,
        });
        return new Renderer("pixi", canvas, null, app, zoneStreets);
      } catch {
        // degradación a Canvas 2D
      }
    }

    const ctx = canvas.getContext("2d");

    if (!ctx) {
      throw new Error("No se pudo obtener el contexto 2D del canvas");
    }

    return new Renderer("canvas", canvas, ctx, null, zoneStreets);
  }

  beginFrame(camera: FrameCamera): void {
    this.camera = camera;
    this.drawables = [];

    if (this.mode === "canvas" && this.ctx) {
      const { ctx } = this;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.save();
      ctx.translate(camera.shakeX - camera.x, camera.shakeY);
    }
  }

  drawBackground(zoneIndex: number, zoneMinX: number): void {
    const street = this.zoneStreets[zoneIndex] ?? this.zoneStreets[0] ?? null;
    const zoneMaxX = zoneMinX + ZONE_WIDTH;
    const viewLeft = this.camera.x;
    const viewRight = this.camera.x + VIEW_W;

    if (zoneMaxX <= viewLeft || zoneMinX >= viewRight) {
      return;
    }

    if (street && this.mode === "pixi" && this.stage) {
      this.drawZonePixi(street, zoneMinX);
      return;
    }

    if (street && this.mode === "canvas" && this.ctx) {
      this.drawZoneCanvas(street, zoneMinX);
      return;
    }

    this.drawGeometricBackground();
  }

  drawLights(lamps: readonly Lamp[]): void {
    for (const lamp of lamps) {
      if (this.mode === "canvas" && this.ctx) {
        this.drawLightCanvas(lamp);
        continue;
      }

      if (this.stage) {
        this.drawLightPixi(lamp);
      }
    }
  }

  push(drawable: Drawable): void {
    this.drawables.push(drawable);
  }

  endFrame(): void {
    const sorted = [...this.drawables].sort(
      (first, second) =>
        first.groundY + first.zBias - (second.groundY + second.zBias),
    );

    if (this.mode === "canvas" && this.ctx) {
      for (const drawable of sorted) {
        this.paintCanvas(drawable);
      }

      this.ctx.restore();
      return;
    }

    if (this.stage) {
      this.stage.removeChildren();
      const offsetX = this.camera.shakeX - this.camera.x;
      const offsetY = this.camera.shakeY;

      for (const drawable of sorted) {
        const node = this.buildPixiNode(drawable, offsetX, offsetY);

        if (node) {
          this.stage.addChild(node);
        }
      }
    }
  }

  dispose(): void {
    if (this.app) {
      void this.app.destroy(true, { children: true, texture: true });
    }

    this.sourceCache.clear();
    this.textureCache.clear();
  }

  private drawZonePixi(street: HTMLImageElement, zoneMinX: number): void {
    if (!this.stage) {
      this.drawGeometricBackground();
      return;
    }

    const texture = this.getFullTexture(street);
    const sprite = new Sprite(texture);
    sprite.x = zoneMinX + this.camera.shakeX - this.camera.x;
    sprite.y = this.camera.shakeY;
    sprite.width = ZONE_WIDTH;
    sprite.height = VIEW_H;
    this.stage.addChild(sprite);
  }

  private drawZoneCanvas(street: HTMLImageElement, zoneMinX: number): void {
    const { ctx } = this;

    if (!ctx) {
      this.drawGeometricBackground();
      return;
    }

    // beginFrame ya aplicó translate(shakeX - camera.x, shakeY)
    ctx.drawImage(street, zoneMinX, 0, ZONE_WIDTH, VIEW_H);
  }

  private drawGeometricBackground(): void {
    const { ctx } = this;

    if (this.mode === "canvas" && ctx) {
      this.paintGeometric(
        ctx,
        this.camera.x + VIEW_W + Math.abs(this.camera.x) + 960,
      );
      return;
    }

    if (this.stage) {
      const offsetX = this.camera.shakeX - this.camera.x;
      const offsetY = this.camera.shakeY;
      const worldW = VIEW_W + Math.abs(this.camera.x) + 960;
      const graphics = new Graphics();
      graphics.rect(offsetX, offsetY, worldW, HORIZON_Y);
      graphics.fill({ color: 0x101a2e, alpha: 1 });
      graphics.rect(
        offsetX,
        offsetY + HORIZON_Y,
        worldW,
        VIEW_H - HORIZON_Y,
      );
      graphics.fill({ color: 0x2b3446, alpha: 1 });
      this.stage.addChild(graphics);
    }
  }

  private paintGeometric(ctx: CanvasRenderingContext2D, worldWidth: number): void {
    const startX = 0;
    const width = Math.max(worldWidth, VIEW_W + 960);

    ctx.fillStyle = "#101a2e";
    ctx.fillRect(startX, 0, width, HORIZON_Y);

    ctx.fillStyle = "#16213a";

    for (let index = 0; index < BUILDINGS.length; index += 1) {
      const base = BUILDINGS[index] ?? 0;

      for (let repeat = -1; repeat <= Math.ceil(width / 960); repeat += 1) {
        const x = base + repeat * 960;
        const buildingHeight = 40 + (index % 4) * 22;
        ctx.fillRect(x, HORIZON_Y - buildingHeight, 70, buildingHeight);
      }
    }

    ctx.fillStyle = "#2b3446";
    ctx.fillRect(startX, HORIZON_Y, width, VIEW_H - HORIZON_Y);

    ctx.fillStyle = "#3b4658";
    ctx.fillRect(startX, HORIZON_Y, width, 12);

    ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
    ctx.lineWidth = 2;

    for (let y = HORIZON_Y + 40; y < VIEW_H; y += 48) {
      ctx.beginPath();
      ctx.moveTo(startX, y);
      ctx.lineTo(startX + width, y);
      ctx.stroke();
    }
  }

  private drawLightCanvas(lamp: Lamp): void {
    const { ctx } = this;

    if (!ctx) {
      return;
    }

    // beginFrame ya aplicó translate(shake - camera)
    const screenX = lamp.x;
    const screenY = lamp.y;
    const gradient = ctx.createRadialGradient(
      screenX,
      screenY,
      8,
      screenX,
      screenY,
      110,
    );
    gradient.addColorStop(0, "rgba(255, 179, 71, 0.32)");
    gradient.addColorStop(0.45, "rgba(255, 179, 71, 0.12)");
    gradient.addColorStop(1, "rgba(255, 179, 71, 0)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(screenX, screenY, 110, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawLightPixi(lamp: Lamp): void {
    if (!this.stage) {
      return;
    }

    const x = lamp.x + this.camera.shakeX - this.camera.x;
    const y = lamp.y + this.camera.shakeY;
    const glow = new Graphics();

    for (let ring = 5; ring >= 1; ring -= 1) {
      const radius = 22 * ring;
      glow.circle(x, y, radius);
      glow.fill({ color: 0xffb347, alpha: 0.06 });
    }

    this.stage.addChild(glow);
  }

  private paintCanvas(drawable: Drawable): void {
    const { ctx } = this;

    if (!ctx) {
      return;
    }

    const screenX = drawable.x;
    const screenY = drawable.y;

    ctx.save();

    if (drawable.filter) {
      ctx.filter = drawable.filter;
    }

    if (drawable.alpha !== undefined) {
      ctx.globalAlpha = drawable.alpha;
    }

    if (drawable.kind === "sprite" && drawable.image && drawable.rect) {
      const rect = drawable.rect;

      if (drawable.flipX) {
        ctx.translate(screenX + drawable.w / 2, 0);
        ctx.scale(-1, 1);
        ctx.translate(-(screenX + drawable.w / 2), 0);
      }

      // Dibuja el rect fuente completo (bbox alfa) en drawable.w/h sin recorte
      ctx.drawImage(
        drawable.image,
        rect.sx,
        rect.sy,
        rect.sw,
        rect.sh,
        screenX,
        screenY,
        drawable.w,
        drawable.h,
      );
    } else if (drawable.kind === "ellipse") {
      ctx.beginPath();
      ctx.ellipse(
        screenX + drawable.w / 2,
        screenY + drawable.h / 2,
        drawable.w / 2,
        drawable.h / 2,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = drawable.fill ?? "rgba(0,0,0,0.35)";
      ctx.fill();
    } else {
      ctx.fillStyle = drawable.fill ?? "#ffffff";
      ctx.fillRect(screenX, screenY, drawable.w, drawable.h);
    }

    ctx.restore();
  }

  private buildPixiNode(
    drawable: Drawable,
    offsetX: number,
    offsetY: number,
  ): Sprite | Graphics | null {
    const x = drawable.x + offsetX;
    const y = drawable.y + offsetY;

    if (drawable.kind === "sprite" && drawable.image && drawable.rect) {
      const texture = this.getFrameTexture(drawable.image, drawable.rect);
      const sprite = new Sprite(texture);
      sprite.x = x;
      sprite.y = y;
      sprite.width = drawable.w;
      sprite.height = drawable.h;

      if (drawable.flipX) {
        sprite.anchor.set(0.5, 0);
        sprite.x = x + drawable.w / 2;
        sprite.scale.x = -Math.abs(drawable.w / drawable.rect.sw);
      }

      if (drawable.tint != null) {
        sprite.tint = drawable.tint;
      }

      if (drawable.alpha !== undefined) {
        sprite.alpha = drawable.alpha;
      }

      return sprite;
    }

    const graphics = new Graphics();

    if (drawable.kind === "ellipse") {
      graphics.ellipse(
        x + drawable.w / 2,
        y + drawable.h / 2,
        drawable.w / 2,
        drawable.h / 2,
      );
    } else {
      graphics.rect(x, y, drawable.w, drawable.h);
    }

    const fill = drawable.fill ?? "#ffffff";
    graphics.fill(fillToNumber(fill));

    if (drawable.alpha !== undefined) {
      graphics.alpha = drawable.alpha;
    }

    return graphics;
  }

  private getSource(image: HTMLImageElement): ImageSource {
    let source = this.sourceCache.get(image);

    if (!source) {
      source = new ImageSource({ resource: image });
      this.sourceCache.set(image, source);
    }

    return source;
  }

  private getFullTexture(image: HTMLImageElement): Texture {
    const key = `full:${image.src}`;

    let texture = this.textureCache.get(key);

    if (!texture) {
      texture = new Texture({ source: this.getSource(image) });
      this.textureCache.set(key, texture);
    }

    return texture;
  }

  private getFrameTexture(image: HTMLImageElement, rect: PoseRect): Texture {
    const key = `frame:${image.src}:${rect.sx},${rect.sy},${rect.sw},${rect.sh}`;

    let texture = this.textureCache.get(key);

    if (!texture) {
      texture = new Texture({
        source: this.getSource(image),
        frame: new Rectangle(rect.sx, rect.sy, rect.sw, rect.sh),
      });
      this.textureCache.set(key, texture);
    }

    return texture;
  }
}

function fillToNumber(fill: string): number {
  if (fill.startsWith("#") && fill.length === 7) {
    return Number.parseInt(fill.slice(1), 16);
  }

  if (fill.startsWith("#") && fill.length === 4) {
    const r = fill[1] ?? "0";
    const g = fill[2] ?? "0";
    const b = fill[3] ?? "0";
    return Number.parseInt(`${r}${r}${g}${g}${b}${b}`, 16);
  }

  return 0xffffff;
}
