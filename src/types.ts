export type Facing = "left" | "right";

export type PlayerJumpState = "grounded" | "airborne";

export type EnemyKind = "basic" | "fast";

export type EnemyState =
  | "chase"
  | "hesitate"
  | "attack"
  | "stagger"
  | "air"
  | "lying"
  | "gettingUp";

export type AttackSource = "player" | "enemy";

export type AttackShape = "melee" | "radial";

export type PlayerPose =
  | "idle"
  | "walk"
  | "block"
  | "punch1"
  | "punch2"
  | "uppercut"
  | "knee"
  | "midKick"
  | "highKick"
  | "finisher"
  | "run"
  | "dashShove"
  | "jump"
  | "jumpKick"
  | "hurt";

export type SustainedKind = "jumpKick" | "dashShove";

export interface PoseRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export interface SpriteSet {
  sheet1: HTMLImageElement;
  sheet2: HTMLImageElement;
  rects: Record<PlayerPose, PoseRect>;
  scale: number;
  animations?: Partial<Record<"walk" | "run", AnimationClip>>;
}

export interface SpriteFrame {
  image: HTMLImageElement;
  rect: PoseRect;
}

export interface AnimationClip {
  frameMs: number;
  scale: number;
  frames: readonly SpriteFrame[];
}

export interface SustainedAttack {
  kind: SustainedKind;
  rect: Rect;
}

export interface ActorPosition {
  x: number;
  groundY: number;
  elevation: number;
  vy: number;
}

export interface PlayfieldBounds {
  minX: number;
  maxX: number;
  minGroundY: number;
  maxGroundY: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface AttackSpec {
  source: AttackSource;
  shape: AttackShape;
  rect: Rect;
  damage: number;
  depthTolerance: number;
  knockbackScale?: number;
  knockdown?: boolean;
}

export interface EnemySpriteSheet {
  image: HTMLImageElement;
  rects: PoseRect[];
}

export interface EnemySprites {
  walk: EnemySpriteSheet;
  combat: EnemySpriteSheet;
  knockdown?: EnemySpriteSheet;
  refHeight: number;
}

export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export type RenderMode = "pixi" | "canvas";

export interface Drawable {
  kind: "sprite" | "rect" | "ellipse";
  groundY: number;
  zBias: number;
  x: number;
  y: number;
  w: number;
  h: number;
  fill?: string | null;
  alpha?: number;
  image?: HTMLImageElement | null;
  rect?: PoseRect | null;
  flipX?: boolean;
  tint?: number | null;
  filter?: string | null;
}

export interface FrameCamera {
  x: number;
  shakeX: number;
  shakeY: number;
}

export interface CameraLock {
  triggerX: number;
  cameraX: number;
  arenaMinX: number;
  arenaMaxX: number;
  triggered: boolean;
  cleared: boolean;
}

export interface Zone {
  index: number;
  minX: number;
  maxX: number;
  bounds: PlayfieldBounds;
  props: Prop[];
  cleared: boolean;
  waveActive: boolean;
  locks: CameraLock[];
}

export interface Camera {
  x: number;
  shakeOffsetX: number;
  shakeOffsetY: number;
}

export type PropKind = "bottle" | "crate";

export type PropState = "intact" | "broken" | "destroyed";

export interface Prop {
  id: number;
  kind: PropKind;
  state: PropState;
  x: number;
  groundY: number;
  frameIndex: number;
  width: number;
  height: number;
}

export interface Chicken {
  x: number;
  groundY: number;
  collected: boolean;
  frameIndex: number;
}

export interface PropsSheet {
  image: HTMLImageElement;
  rects: PoseRect[];
}

export type AudioSourceKey = "bgm" | "punchLight" | "punchHeavy" | "breakCrate";

export type PropHitResult = "none" | "broke" | "destroyed";
