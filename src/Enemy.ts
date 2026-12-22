import type {
  ActorPosition,
  EnemyKind,
  EnemyState,
  Facing,
  PlayfieldBounds,
} from "./types";

interface EnemyTuning {
  speed: number;
  maxHealth: number;
  attackRange: number;
  attackDamage: number;
  attackCooldown: number;
  knockbackSpeed: number;
  bodyWidth: number;
  bodyHeight: number;
}

const ATTACK_WINDUP = 0.32;
const STAGGER_DURATION = 0.25;
const LYING_DURATION = 1.5;
const GETTING_UP_DURATION = 0.4;
const DEATH_LYING_DURATION = 1.0;
const LAUNCH_VELOCITY = 480;
const AIR_GRAVITY = 1700;

const TUNING: Record<EnemyKind, EnemyTuning> = {
  basic: {
    speed: 64,
    maxHealth: 60,
    attackRange: 58,
    attackDamage: 8,
    attackCooldown: 1.25,
    knockbackSpeed: 170,
    bodyWidth: 42,
    bodyHeight: 68,
  },
  fast: {
    speed: 128,
    maxHealth: 42,
    attackRange: 54,
    attackDamage: 6,
    attackCooldown: 0.9,
    knockbackSpeed: 230,
    bodyWidth: 34,
    bodyHeight: 60,
  },
};

export class Enemy {
  readonly kind: EnemyKind;
  readonly maxHealth: number;
  readonly bodyWidth: number;
  readonly bodyHeight: number;
  readonly position: ActorPosition;
  readonly frozen: boolean;
  readonly tank: boolean;

  health: number;
  speed: number;
  state: EnemyState = "chase";
  stateTimer = 0;
  attackCooldown = 0;
  facing: Facing = "left";
  moving = false;
  animTime = 0;

  private animKey = "idle";
  private readonly attackRange: number;
  private readonly attackDamage: number;
  private readonly attackCooldownTime: number;
  private readonly knockbackSpeed: number;
  private attackLanded = false;
  private hSpeed = 0;

  constructor(
    kind: EnemyKind,
    x: number,
    groundY: number,
    frozen = false,
    tank: boolean = Math.random() < 1 / 3,
  ) {
    const tuning = TUNING[kind];

    this.kind = kind;
    this.tank = tank;
    this.maxHealth = tuning.maxHealth * (tank ? 2 : 1);
    this.health = this.maxHealth;
    this.speed = tuning.speed;
    this.bodyWidth = tuning.bodyWidth;
    this.bodyHeight = tuning.bodyHeight;
    this.attackRange = tuning.attackRange;
    this.attackDamage = tuning.attackDamage;
    this.attackCooldownTime = tuning.attackCooldown;
    this.knockbackSpeed = tuning.knockbackSpeed;
    this.position = { x, groundY, elevation: 0, vy: 0 };
    this.frozen = frozen;
  }

  static createDummy(x: number, groundY: number): Enemy {
    return new Enemy("basic", x, groundY, true);
  }

  get isRemovable(): boolean {
    return (
      this.health <= 0 && this.state === "lying" && this.stateTimer <= 0
    );
  }

  update(
    dt: number,
    target: ActorPosition,
    bounds: PlayfieldBounds,
  ): number {
    let damageToPlayer = 0;

    this.attackCooldown = Math.max(0, this.attackCooldown - dt);

    const facingDx = target.x - this.position.x;

    if (facingDx !== 0) {
      this.facing = facingDx < 0 ? "left" : "right";
    }

    if (this.state !== "chase") {
      this.moving = false;
    }

    if (this.frozen && this.state === "chase") {
      this.updateAnimClock(dt);
      return 0;
    }

    switch (this.state) {
      case "chase": {
        this.moving = false;
        const dx = target.x - this.position.x;
        const dy = target.groundY - this.position.groundY;
        const distance = Math.hypot(dx, dy);

        if (distance <= this.attackRange && this.attackCooldown <= 0) {
          this.state = "attack";
          this.stateTimer = ATTACK_WINDUP;
          this.attackLanded = false;
          this.attackCooldown = this.attackCooldownTime;
        } else if (distance > this.attackRange * 0.85) {
          const beforeX = this.position.x;
          this.moveToward(dx, dy, distance, this.speed, dt);
          this.moving = Math.abs(this.position.x - beforeX) > 0.001;
        }
        break;
      }
      case "attack": {
        this.stateTimer -= dt;

        if (this.stateTimer <= 0 && !this.attackLanded) {
          this.attackLanded = true;

          const dx = target.x - this.position.x;
          const dy = target.groundY - this.position.groundY;

          if (
            Math.abs(dx) <= this.attackRange * 1.2 &&
            Math.abs(dy) <= this.attackRange
          ) {
            damageToPlayer = this.attackDamage;
          }

          this.state = "chase";
        }
        break;
      }
      case "stagger": {
        this.stateTimer -= dt;

        if (this.stateTimer <= 0) {
          this.state = "chase";
        }
        break;
      }
      case "air": {
        this.position.vy -= AIR_GRAVITY * dt;
        this.position.elevation += this.position.vy * dt;
        this.position.x += this.hSpeed * dt;

        if (this.position.elevation <= 0) {
          this.position.elevation = 0;
          this.position.vy = 0;
          this.state = "lying";
          this.stateTimer = LYING_DURATION;
        }
        break;
      }
      case "lying": {
        this.stateTimer -= dt;

        if (this.stateTimer <= 0 && this.health > 0) {
          this.state = "gettingUp";
          this.stateTimer = GETTING_UP_DURATION;
        }
        break;
      }
      case "gettingUp": {
        this.stateTimer -= dt;

        if (this.stateTimer <= 0) {
          this.state = "chase";
        }
        break;
      }
      default:
        break;
    }

    this.position.x = clamp(this.position.x, bounds.minX, bounds.maxX);
    this.position.groundY = clamp(
      this.position.groundY,
      bounds.minGroundY,
      bounds.maxGroundY,
    );

    this.updateAnimClock(dt);

    return damageToPlayer;
  }

  receiveHit(
    damage: number,
    fromX: number,
    _fromGroundY: number,
    knockdown = false,
    knockbackScale = 1,
  ): boolean {
    if (
      this.state === "air" ||
      this.state === "lying" ||
      this.state === "gettingUp"
    ) {
      return false;
    }

    this.health = this.frozen
      ? Math.max(1, this.health - damage)
      : Math.max(0, this.health - damage);

    if (this.health <= 0) {
      this.state = "lying";
      this.stateTimer = DEATH_LYING_DURATION;
      this.position.elevation = 0;
      this.position.vy = 0;
      return true;
    }

    if (knockdown) {
      const dx = this.position.x - fromX;
      const direction =
        Math.abs(dx) > 0.001
          ? Math.sign(dx)
          : this.facing === "left"
            ? 1
            : -1;
      this.hSpeed = direction * this.knockbackSpeed * knockbackScale;
      this.state = "air";
      this.position.vy = LAUNCH_VELOCITY;
      return true;
    }

    this.state = "stagger";
    this.stateTimer = STAGGER_DURATION;
    return true;
  }

  private updateAnimClock(dt: number): void {
    const key =
      this.state === "chase"
        ? this.moving
          ? "walk"
          : "idle"
        : this.state;

    if (key !== this.animKey) {
      this.animKey = key;
      this.animTime = 0;
    } else {
      this.animTime += dt;
    }
  }

  private moveToward(
    dx: number,
    dy: number,
    distance: number,
    speed: number,
    dt: number,
  ): void {
    if (distance <= 0.001) {
      return;
    }

    this.position.x += (dx / distance) * speed * dt;
    this.position.groundY += (dy / distance) * speed * 0.7 * dt;
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
