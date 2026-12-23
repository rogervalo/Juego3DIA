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

const ATTACK_WINDUP = 0.22;
const HESITATION_MIN = 0.35;
const HESITATION_MAX = 0.52;
const POST_COMBO_RETREAT = 0.32;
const STAGGER_DURATION = 0.25;
const LYING_DURATION = 1.5;
const GETTING_UP_DURATION = 0.4;
const DEATH_LYING_DURATION = 1.0;
const LAUNCH_VELOCITY = 480;
const AIR_GRAVITY = 1700;
const KNOCKBACK_MAX_SPEED = 200;
const KNOCKBACK_MAX_TRAVEL = 140;
export const FLANK_OFFSET_X = 90;
const FLANK_DEPTH_OFFSET = 30;
/** Probabilidad de bloqueo frontal de enemigos estándar/tanque (20-25 %). */
const BLOCK_CHANCE = 0.22;
/** Golpes frontales seguidos mínimos antes de poder bloquear. */
const BLOCK_CHAIN_MIN = 2;
/** Segundos sin presión frontal tras los que se olvida la cadena. */
const BLOCK_CHAIN_WINDOW = 1.2;
/** Cadencia del rodeo: cambio de carril / búsqueda de la espalda. */
const ORBIT_INTERVAL_MIN = 0.6;
const ORBIT_INTERVAL_MAX = 1.1;
/** Probabilidad de cruzar al otro lado cuando Mario mira hacia el enemigo. */
const ORBIT_FLANK_FLIP_CHANCE = 0.6;

const TUNING: Record<EnemyKind, EnemyTuning> = {
  basic: {
    speed: 64,
    maxHealth: 60,
    attackRange: 94,
    attackDamage: 11,
    attackCooldown: 1.0,
    knockbackSpeed: 170,
    bodyWidth: 70,
    bodyHeight: 120,
  },
  fast: {
    speed: 128,
    maxHealth: 42,
    attackRange: 85,
    attackDamage: 8,
    attackCooldown: 0.75,
    knockbackSpeed: 230,
    bodyWidth: 62,
    bodyHeight: 122,
  },
};

const TANK_HEIGHT_SCALE = 1.1;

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
  wantsAttack = false;
  frontAttacker = false;
  flankSide: 1 | -1 = 1;
  knockbackTravel = 0;

  private animKey = "idle";
  private readonly attackRange: number;
  private readonly attackDamage: number;
  private readonly attackCooldownTime: number;
  private readonly knockbackSpeed: number;
  private attackLanded = false;
  private hSpeed = 0;
  private postRecoverTimer = 0;
  private orbitTimer = 0;
  private orbitDepth: number =
    Math.random() < 0.5 ? -FLANK_DEPTH_OFFSET : FLANK_DEPTH_OFFSET;
  private frontalPressure = 0;
  private pressureSide: 1 | -1 = 1;
  private pressureTimer = 0;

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
    this.bodyHeight = tank
      ? Math.round(tuning.bodyHeight * TANK_HEIGHT_SCALE)
      : tuning.bodyHeight;
    this.attackRange = tuning.attackRange;
    this.attackDamage = tuning.attackDamage;
    this.attackCooldownTime = tuning.attackCooldown;
    this.knockbackSpeed = tuning.knockbackSpeed;
    this.position = { x, groundY, elevation: 0, vy: 0 };
    this.frozen = frozen;
    this.orbitTimer =
      ORBIT_INTERVAL_MIN +
      Math.random() * (ORBIT_INTERVAL_MAX - ORBIT_INTERVAL_MIN);
  }

  static createDummy(x: number, groundY: number): Enemy {
    return new Enemy("basic", x, groundY, true);
  }

  get isRemovable(): boolean {
    return (
      this.health <= 0 && this.state === "lying" && this.stateTimer <= 0
    );
  }

  get isBusyState(): boolean {
    return (
      this.state === "stagger" ||
      this.state === "air" ||
      this.state === "lying" ||
      this.state === "gettingUp" ||
      this.health <= 0
    );
  }

  releaseSlot(): void {
    this.frontAttacker = false;
  }

  update(
    dt: number,
    target: ActorPosition,
    bounds: PlayfieldBounds,
    targetFacing?: Facing,
  ): number {
    let damageToPlayer = 0;

    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.orbitTimer -= dt;
    this.pressureTimer = Math.max(0, this.pressureTimer - dt);

    if (this.pressureTimer === 0) {
      this.frontalPressure = 0;
    }

    const facingDx = target.x - this.position.x;
    // La dirección queda congelada en aire, tirado y levantándose: el
    // enemigo derribado nunca se voltea en el piso aunque Mario cruce.
    const canTurn =
      this.state !== "air" &&
      this.state !== "lying" &&
      this.state !== "gettingUp";

    if (canTurn && facingDx !== 0) {
      this.facing = facingDx < 0 ? "left" : "right";
    }

    if (this.state !== "chase") {
      this.moving = false;
    }

    if (this.state === "stagger" || this.state === "air" || this.state === "lying" || this.state === "gettingUp") {
      this.releaseSlot();
    }

    if (this.health <= 0) {
      this.releaseSlot();
    }

    if (this.frozen && this.state === "chase") {
      this.updateAnimClock(dt);
      return 0;
    }

    if (this.health <= 0 && this.state !== "lying") {
      this.state = "lying";
      this.stateTimer = DEATH_LYING_DURATION;
      this.position.elevation = 0;
      this.position.vy = 0;
      this.hSpeed = 0;
      this.releaseSlot();
      this.updateAnimClock(dt);
      return 0;
    }

    switch (this.state) {
      case "chase": {
        this.moving = false;

        if (this.postRecoverTimer > 0) {
          this.postRecoverTimer -= dt;
          this.releaseSlot();
          const awayX = this.position.x - target.x;
          const direction =
            Math.abs(awayX) > 1 ? Math.sign(awayX) : this.flankSide;
          this.position.x += direction * this.speed * 0.9 * dt;
          this.position.groundY += (this.flankSide > 0 ? 1 : -1) * this.speed * 0.25 * dt;
          this.moving = true;
          break;
        }

        const dx = target.x - this.position.x;
        const dy = target.groundY - this.position.groundY;
        const distance = Math.hypot(dx, dy);
        const canAttack = this.frontAttacker;

        if (
          canAttack &&
          distance <= this.attackRange &&
          this.attackCooldown <= 0
        ) {
          this.state = "hesitate";
          this.stateTimer =
            HESITATION_MIN + Math.random() * (HESITATION_MAX - HESITATION_MIN);
          this.attackLanded = false;
          break;
        }

        if (this.frontAttacker && distance > this.attackRange * 0.85) {
          const beforeX = this.position.x;
          this.moveToward(dx, dy, distance, this.speed, dt);
          this.moving = Math.abs(this.position.x - beforeX) > 0.001;
          break;
        }

        // Rodeo activo de los enemigos en espera: cambian de carril (Y) y,
        // cuando Mario mira hacia ellos, cruzan al otro lado buscando su
        // espalda en lugar de quedarse estáticos esperando turno.
        if (this.orbitTimer <= 0) {
          this.orbitTimer =
            ORBIT_INTERVAL_MIN +
            Math.random() * (ORBIT_INTERVAL_MAX - ORBIT_INTERVAL_MIN);
          this.orbitDepth =
            this.orbitDepth > 0 ? -FLANK_DEPTH_OFFSET : FLANK_DEPTH_OFFSET;

          if (targetFacing) {
            const marioLooksHere =
              (targetFacing === "right" && this.position.x >= target.x) ||
              (targetFacing === "left" && this.position.x < target.x);

            if (marioLooksHere && Math.random() < ORBIT_FLANK_FLIP_CHANCE) {
              this.flankSide = this.flankSide === 1 ? -1 : 1;
            }
          }
        }

        const flankX = target.x + this.flankSide * FLANK_OFFSET_X;
        const flankY = target.groundY + this.orbitDepth;
        const flankDx = flankX - this.position.x;
        const flankDy = flankY - this.position.groundY;
        const flankDistance = Math.hypot(flankDx, flankDy);
        const beforeX = this.position.x;
        const beforeY = this.position.groundY;

        if (flankDistance > 4) {
          this.moveToward(flankDx, flankDy, flankDistance, this.speed, dt);
        } else {
          // Deriva continua en profundidad: nunca del todo inmóvil.
          this.position.groundY +=
            Math.sign(this.orbitDepth) * this.speed * 0.25 * dt;
        }

        this.moving =
          Math.abs(this.position.x - beforeX) +
            Math.abs(this.position.groundY - beforeY) >
          0.001;

        break;
      }
      case "hesitate": {
        this.hSpeed = 0;
        this.moving = false;
        this.stateTimer -= dt;

        if (this.stateTimer <= 0) {
          const dx = target.x - this.position.x;
          const dy = target.groundY - this.position.groundY;
          const distance = Math.hypot(dx, dy);

          if (
            this.frontAttacker &&
            distance <= this.attackRange * 1.15 &&
            this.attackCooldown <= 0 &&
            this.health > 0
          ) {
            this.state = "attack";
            this.stateTimer = ATTACK_WINDUP;
            this.attackLanded = false;
            this.attackCooldown = this.attackCooldownTime;
          } else {
            this.state = "chase";
            this.postRecoverTimer = Math.max(this.postRecoverTimer, 0.01);
          }
        }
        break;
      }
      case "attack": {
        this.hSpeed = 0;
        this.moving = false;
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
          this.releaseSlot();
        }
        break;
      }
      case "stagger": {
        this.stateTimer -= dt;

        if (this.stateTimer <= 0) {
          this.state = "chase";
          this.postRecoverTimer = POST_COMBO_RETREAT;
        }
        break;
      }
      case "air": {
        this.position.vy -= AIR_GRAVITY * dt;
        this.position.elevation += this.position.vy * dt;
        this.position.x += this.hSpeed * dt;
        this.knockbackTravel += Math.abs(this.hSpeed) * dt;

        if (this.knockbackTravel >= KNOCKBACK_MAX_TRAVEL) {
          this.hSpeed = 0;
        }

        if (this.position.elevation <= 0) {
          this.position.elevation = 0;
          this.position.vy = 0;
          this.hSpeed = 0;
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
          this.state = "hesitate";
          this.stateTimer =
            HESITATION_MIN + Math.random() * (HESITATION_MAX - HESITATION_MIN);
          this.attackLanded = false;
          this.postRecoverTimer = POST_COMBO_RETREAT;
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

    this.health = Math.max(0, this.health - damage);

    if (this.health <= 0) {
      this.state = "lying";
      this.stateTimer = DEATH_LYING_DURATION;
      this.position.elevation = 0;
      this.position.vy = 0;
      this.hSpeed = 0;
      this.releaseSlot();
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
      const raw = direction * this.knockbackSpeed * knockbackScale;
      this.hSpeed = clamp(raw, -KNOCKBACK_MAX_SPEED, KNOCKBACK_MAX_SPEED);
      this.knockbackTravel = 0;
      this.state = "air";
      this.position.vy = LAUNCH_VELOCITY;
      this.releaseSlot();
      return true;
    }

    this.state = "stagger";
    this.stateTimer = STAGGER_DURATION;
    this.releaseSlot();
    return true;
  }

  /**
   * Bloqueo frontal estilo Final Fight: solo los enemigos estándar/tanque
   * bloquean, y solo si Mario los presiona repetidamente desde el mismo
   * ángulo frontal. Los remates, patada aérea y especial rompen la cadena.
   * La presión se acumula también durante el aturdimiento, pero solo se
   * bloquea cuando el enemigo vuelve a estar en guarda (chase/hesitate).
   */
  tryBlockFrontal(fromX: number, bypassGuard: boolean): boolean {
    const blockable = !this.frozen && (this.kind === "basic" || this.tank);
    const frontal =
      (this.facing === "right" && fromX >= this.position.x) ||
      (this.facing === "left" && fromX <= this.position.x);
    const vulnerable =
      this.state !== "air" &&
      this.state !== "lying" &&
      this.state !== "gettingUp" &&
      this.health > 0;

    if (bypassGuard || !blockable || !frontal || !vulnerable) {
      this.frontalPressure = 0;
      this.pressureTimer = 0;
      return false;
    }

    const side: 1 | -1 = fromX >= this.position.x ? 1 : -1;

    if (this.pressureTimer > 0 && side === this.pressureSide) {
      this.frontalPressure += 1;
    } else {
      this.frontalPressure = 1;
    }

    this.pressureSide = side;
    this.pressureTimer = BLOCK_CHAIN_WINDOW;

    const guarding = this.state === "chase" || this.state === "hesitate";

    return (
      guarding &&
      this.frontalPressure >= BLOCK_CHAIN_MIN &&
      Math.random() < BLOCK_CHANCE
    );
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
