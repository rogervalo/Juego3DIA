import type { InputHandler } from "./InputHandler";
import type {
  ActorPosition,
  AttackSpec,
  Facing,
  PlayfieldBounds,
  PlayerJumpState,
  PlayerPose,
  Rect,
  SustainedAttack,
} from "./types";

const MAX_HEALTH = 100;
const SPEED_X = 220;
/** Sprint (doble toque A/D): 1.8× la velocidad de caminar. */
const RUN_SPEED_MULTIPLIER = 1.8;
const SPEED_DEPTH = 150;
const GRAVITY = 1700;
const JUMP_VELOCITY = 620;
export const COMBO_WINDOW = 0.7;
const ATTACK_DURATION = 0.18;
const SPECIAL_DURATION = 0.45;
const SPECIAL_COST_RATIO = 0.05;
const SPECIAL_RADIUS = 92;
/** Daño del especial: -40 % respecto al valor original (20). */
const SPECIAL_DAMAGE = 12;
/** Daño de los golpes 1-6: -40 % respecto al valor original (10). */
const LIGHT_DAMAGE = 6;
/** Daño del remate (paso 7): -40 % respecto al valor original (20). */
const FINISHER_DAMAGE = 12;
const MELEE_WIDTH = 64;
const MELEE_HEIGHT = 56;
export const MELEE_DEPTH_TOLERANCE = 42;
const BODY_WIDTH = 70;
const BODY_HEIGHT = 120;
const HURT_DURATION = 0.3;
const KNOCKBACK_DURATION = 0.18;
const KNOCKBACK_SPEED = 150;
const DASH_DURATION = 0.35;
const DASH_SPEED = 360;

const COMBO_POSES: readonly PlayerPose[] = [
  "punch1",
  "punch2",
  "uppercut",
  "knee",
  "midKick",
  "highKick",
  "finisher",
];

export class Player {
  readonly maxHealth = MAX_HEALTH;
  readonly bodyWidth = BODY_WIDTH;
  readonly bodyHeight = BODY_HEIGHT;
  readonly position: ActorPosition;

  health = MAX_HEALTH;
  facing: Facing = "right";
  jumpState: PlayerJumpState = "grounded";
  comboStep = 0;
  comboTimer = 0;
  hitConfirmed = false;
  attackTimer = 0;
  specialTimer = 0;
  hurtTimer = 0;
  blocking = false;
  knockbackTimer = 0;
  knockbackVx = 0;
  running = false;
  jumpKickActive = false;
  dashTimer = 0;
  sustained: SustainedAttack | null = null;
  moving = false;
  animTime = 0;
  private animPose: PlayerPose = "idle";

  constructor(x: number, groundY: number) {
    this.position = { x, groundY, elevation: 0, vy: 0 };
  }

  get isDead(): boolean {
    return this.health <= 0;
  }

  get pose(): PlayerPose {
    if (this.hurtTimer > 0) {
      return "hurt";
    }

    if (this.dashTimer > 0) {
      return "dashShove";
    }

    if (this.jumpState === "airborne") {
      return this.jumpKickActive ? "jumpKick" : "jump";
    }

    if (this.specialTimer === 0) {
      if (this.blocking) {
        return "block";
      }

      if (this.attackTimer > 0 && this.comboStep >= 1) {
        return COMBO_POSES[this.comboStep - 1] ?? "idle";
      }
    }

    if (this.running) {
      return "run";
    }

    if (this.moving) {
      return "walk";
    }

    return "idle";
  }

  update(dt: number, input: InputHandler, bounds: PlayfieldBounds): void {
    this.blocking =
      input.isHeld("block") &&
      this.jumpState === "grounded" &&
      this.attackTimer === 0 &&
      this.specialTimer === 0 &&
      this.hurtTimer === 0;

    const axisX = input.axisX();
    const axisY = input.axisY();
    this.running = input.isRunning();

    const movementLocked = this.blocking || this.attackTimer > 0;
    this.moving = !movementLocked && (axisX !== 0 || axisY !== 0);

    if (this.moving) {
      const length = Math.hypot(axisX, axisY);
      // Sprint: velocidad horizontal claramente superior mientras running
      // y se mantenga pulsada la dirección (1.8× walk = 396 px/s).
      const horizontalSpeed =
        this.running && axisX !== 0 ? SPEED_X * RUN_SPEED_MULTIPLIER : SPEED_X;
      this.position.x += (axisX / length) * horizontalSpeed * dt;
      this.position.groundY += (axisY / length) * SPEED_DEPTH * dt;

      if (axisX !== 0) {
        this.facing = axisX < 0 ? "left" : "right";
      }
    }

    if (this.knockbackTimer > 0) {
      this.position.x += this.knockbackVx * KNOCKBACK_SPEED * dt;
    }

    if (this.dashTimer > 0) {
      this.position.x +=
        (this.facing === "right" ? 1 : -1) * DASH_SPEED * dt;
    }

    this.position.x = clamp(this.position.x, bounds.minX, bounds.maxX);
    this.position.groundY = clamp(
      this.position.groundY,
      bounds.minGroundY,
      bounds.maxGroundY,
    );

    this.comboTimer = Math.max(0, this.comboTimer - dt);
    this.attackTimer = Math.max(0, this.attackTimer - dt);
    this.specialTimer = Math.max(0, this.specialTimer - dt);
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    this.knockbackTimer = Math.max(0, this.knockbackTimer - dt);
    this.dashTimer = Math.max(0, this.dashTimer - dt);

    if (this.comboTimer === 0) {
      this.comboStep = 0;
      this.hitConfirmed = false;
    }

    if (this.jumpState === "airborne") {
      this.position.vy -= GRAVITY * dt;
      this.position.elevation += this.position.vy * dt;

      if (this.position.elevation <= 0) {
        this.position.elevation = 0;
        this.position.vy = 0;
        this.jumpState = "grounded";
        this.jumpKickActive = false;
      }
    }

    this.computeSustained();

    const pose = this.pose;

    if (pose !== this.animPose) {
      this.animPose = pose;
      this.animTime = 0;
    } else {
      this.animTime += dt;
    }
  }

  punch(): AttackSpec | null {
    if (this.blocking || this.specialTimer > 0) {
      return null;
    }

    if (this.jumpState === "airborne") {
      this.jumpKickActive = true;
      this.computeSustained();
      return null;
    }

    if (this.dashTimer > 0) {
      return null;
    }

    if (this.running) {
      this.dashTimer = DASH_DURATION;
      this.computeSustained();
      return null;
    }

    const advance = this.comboTimer > 0 && this.hitConfirmed;
    this.comboStep = advance ? (this.comboStep % 7) + 1 : 1;
    this.comboTimer = COMBO_WINDOW;
    this.attackTimer = ATTACK_DURATION;
    this.blocking = false;
    this.hitConfirmed = false;
    const finisher = this.comboStep === 7;

    return {
      source: "player",
      shape: "melee",
      rect: this.frontRect(),
      damage: finisher ? FINISHER_DAMAGE : LIGHT_DAMAGE,
      depthTolerance: MELEE_DEPTH_TOLERANCE,
      knockbackScale: finisher ? 2 : 1,
      knockdown: finisher,
    };
  }

  jump(): boolean {
    if (this.blocking || this.jumpState !== "grounded") {
      return false;
    }

    this.jumpState = "airborne";
    this.position.vy = JUMP_VELOCITY;
    return true;
  }

  special(): AttackSpec | null {
    if (this.blocking || this.specialTimer > 0) {
      return null;
    }

    this.specialTimer = SPECIAL_DURATION;
    this.blocking = false;
    this.health = Math.max(
      0,
      this.health - Math.ceil(this.maxHealth * SPECIAL_COST_RATIO),
    );

    return {
      source: "player",
      shape: "radial",
      rect: {
        x: this.position.x - SPECIAL_RADIUS,
        y: this.position.groundY - SPECIAL_RADIUS,
        width: SPECIAL_RADIUS * 2,
        height: SPECIAL_RADIUS * 2,
      },
      damage: SPECIAL_DAMAGE,
      depthTolerance: SPECIAL_RADIUS,
      knockdown: true,
    };
  }

  receiveDamage(amount: number): void {
    if (amount <= 0) {
      return;
    }

    this.health = Math.max(0, this.health - amount);
    this.comboStep = 0;
    this.comboTimer = 0;
    this.hitConfirmed = false;
  }

  heal(amount: number): void {
    if (amount <= 0) {
      return;
    }

    this.health = Math.min(this.maxHealth, this.health + amount);
  }

  receiveEnemyHit(amount: number, sourceX: number): boolean {
    if (amount <= 0) {
      return false;
    }

    const facingSign = this.facing === "right" ? 1 : -1;
    const frontal = (sourceX - this.position.x) * facingSign >= 0;
    const blocked = this.blocking && frontal;
    const applied = blocked ? Math.floor(amount * 0.3) : amount;

    this.health = Math.max(0, this.health - applied);

    if (blocked) {
      return true;
    }

    this.comboStep = 0;
    this.comboTimer = 0;
    this.hitConfirmed = false;
    this.hurtTimer = HURT_DURATION;
    this.blocking = false;
    this.knockbackVx = sourceX <= this.position.x ? 1 : -1;
    this.knockbackTimer = KNOCKBACK_DURATION;
    return false;
  }

  private frontRect(): Rect {
    const x =
      this.facing === "right"
        ? this.position.x + 6
        : this.position.x - 6 - MELEE_WIDTH;
    const y =
      this.position.groundY - this.position.elevation - BODY_HEIGHT - 4;

    return { x, y, width: MELEE_WIDTH, height: MELEE_HEIGHT };
  }

  private computeSustained(): void {
    if (this.jumpKickActive && this.jumpState === "airborne") {
      this.sustained = { kind: "jumpKick", rect: this.frontRect() };
    } else if (this.dashTimer > 0) {
      this.sustained = { kind: "dashShove", rect: this.frontRect() };
    } else {
      this.sustained = null;
    }
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
