import { Enemy } from "./Enemy";
import { COMBO_WINDOW, MELEE_DEPTH_TOLERANCE, Player } from "./Player";
import { Props } from "./Props";
import type { Renderer } from "./Renderer";
import { frameIndexAt, imageForPose } from "./SpriteSheetLoader";
import type { InputHandler } from "./InputHandler";
import type { SoundSynth } from "./SoundSynth";
import type {
  AttackSpec,
  Camera,
  CameraLock,
  Chicken,
  EnemyKind,
  EnemySprites,
  PlayfieldBounds,
  PoseRect,
  Prop,
  PropsSheet,
  Spark,
  SpriteSet,
  SustainedKind,
  Zone,
} from "./types";

const ENEMY_ANIM_FRAME_MS = 140;
const ENEMY_WALK_FRAME_MS = 130;
const ENEMY_ATTACK_PREP_MS = 120;
const HIT_STOP_DURATION = 0.045;
const SHAKE_DURATION = 0.18;
const SHAKE_AMPLITUDE = 6;
const SPARK_GRAVITY = 420;
const SPARK_COLORS_IMPACT = ["#ffd23f", "#ffffff"] as const;
const SPARK_COLORS_BLOCK = ["#4aa8ff"] as const;
const EMPTY_RECT: PoseRect = { sx: 0, sy: 0, sw: 0, sh: 0 };

const VIEW_W = 960;
const ZONES = 3;
const ZONE_WIDTH = 1920;
const ZONE_MARGIN = 50;
const MAX_FRONT_ATTACKERS = 2;
const GROUND_MIN_Y = 390;
const GROUND_MAX_Y = 505;

const PLAYER_START_X = 80;
const PLAYER_START_Y = 430;
const WAVE_PAUSE = 1.2;
const INITIAL_WAVE_DELAY = 0.8;
const ENEMY_SEPARATION = 68;
/** Daño de patada aérea y empuje sostenidos: -40 % respecto a 10. */
export const SUSTAINED_DAMAGE = 6;
const SUSTAINED_DASH_KNOCKBACK_SCALE = 1.5;
/** Sub-oleadas consecutivas por Camera Lock (3, 4 y 3 enemigos). */
export const SUB_WAVE_SIZES = [3, 4, 3] as const;
/** Carriles de profundidad (Y) alternos para las entradas laterales. */
const SPAWN_LANES = [398, 452, 498, 424] as const;
const HIT_COUNTER_FINISH_HITS = 7;
const CHICKEN_PICKUP_DX = 28;
const CHICKEN_PICKUP_DY = 24;
const CAMERA_LOCK_LEAD = 40;
/** Velocidad máxima de paneo de cámara al liberar el Camera Lock (px/s). */
const CAMERA_PAN_SPEED = 320;
/** Tope de dt para el paneo: evita un salto grande tras una pausa larga. */
const CAMERA_PAN_MAX_DT = 0.05;

const LAMPS: readonly (readonly { x: number; y: number }[])[] = [
  [{ x: 400, y: 260 }, { x: 1400, y: 260 }],
  [{ x: 2300, y: 260 }, { x: 3300, y: 260 }],
  [{ x: 4200, y: 260 }, { x: 5200, y: 260 }],
];

/** Puntos de emboscada por zona (coords mundo): trigger, cámara fija, arena. */
const ZONE_LOCKS: readonly (readonly Omit<
  CameraLock,
  "triggered" | "cleared"
>[])[] = [
  [
    {
      triggerX: 560,
      cameraX: 40,
      arenaMinX: 50,
      arenaMaxX: 960,
    },
    {
      triggerX: 1280,
      cameraX: 960,
      arenaMinX: 980,
      arenaMaxX: 1870,
    },
  ],
  [
    {
      triggerX: 2480,
      cameraX: 1960,
      arenaMinX: 1970,
      arenaMaxX: 2880,
    },
    {
      triggerX: 3200,
      cameraX: 2880,
      arenaMinX: 2900,
      arenaMaxX: 3790,
    },
  ],
  [
    {
      triggerX: 4400,
      cameraX: 3880,
      arenaMinX: 3890,
      arenaMaxX: 4800,
    },
    {
      triggerX: 5120,
      cameraX: 4800,
      arenaMinX: 4820,
      arenaMaxX: 5710,
    },
  ],
];

interface KeyCap {
  element: HTMLElement;
  codes: string[];
  held: boolean;
}

type DrawableActor = Player | Enemy;

export class GameEngine {
  private readonly renderer: Renderer;
  private readonly input: InputHandler;
  private readonly sound: SoundSynth;
  private readonly propsApi: Props;

  private readonly healthFill: HTMLElement;
  private readonly healthBar: HTMLElement;
  private readonly enemyHud: HTMLElement;
  private readonly enemyHealthFill: HTMLElement;
  private readonly enemyHealthBar: HTMLElement;
  private readonly muteIndicator: HTMLElement;
  private readonly overlay: HTMLElement;
  private readonly goSignal: HTMLElement;
  private readonly hitCounter: HTMLElement;
  private readonly keyCaps: KeyCap[];

  private player = new Player(PLAYER_START_X, PLAYER_START_Y);
  private enemies: Enemy[] = [];
  private hudEnemy: Enemy | null = null;
  private sparks: Spark[] = [];
  private hitStopTimer = 0;
  private shakeTimer = 0;
  private sustainedKind: SustainedKind | null = null;
  private readonly sustainedHits = new Set<Enemy>();
  private zones: Zone[] = [];
  private zoneIndex = 0;
  private chickens: Chicken[] = [];
  private camera: Camera = { x: 0, shakeOffsetX: 0, shakeOffsetY: 0 };
  private activeLock: CameraLock | null = null;
  private waveNumber = 0;
  private waveTimer = INITIAL_WAVE_DELAY;
  private gameOver = false;
  private userPaused = false;
  private lastTime = 0;
  private lastHealthPercent = -1;
  private lastEnemyHealthPercent = -1;
  private comboHitCount = 0;
  private comboHitWindow = 0;
  private lastHitCounterText = "";

  constructor(
    _canvas: HTMLCanvasElement,
    renderer: Renderer,
    input: InputHandler,
    sound: SoundSynth,
    readonly spriteSet: SpriteSet | null,
    readonly enemySprites: EnemySprites | null = null,
    readonly propsSheet: PropsSheet | null = null,
  ) {
    this.renderer = renderer;
    this.input = input;
    this.sound = sound;
    this.propsApi = new Props(propsSheet);

    this.healthFill = this.requireElement("#health-fill");
    this.healthBar = this.requireElement(".health__bar");
    this.enemyHud = this.requireElement("#enemy-hud");
    this.enemyHealthFill = this.requireElement("#enemy-health-fill");
    this.enemyHealthBar = this.requireElement(".health--enemy .health__bar");
    this.muteIndicator = this.requireElement("#mute-indicator");
    this.overlay = this.requireElement("#game-over");
    this.goSignal = this.requireElement("#go-signal");
    this.hitCounter = this.requireElement("#hit-counter");
    this.keyCaps = Array.from(
      document.querySelectorAll<HTMLElement>("[data-keys]"),
    ).map((element) => ({
      element,
      codes: (element.getAttribute("data-keys") ?? "")
        .split(" ")
        .filter((code) => code.length > 0),
      held: false,
    }));

    document.addEventListener("visibilitychange", this.onVisibilityChange);

    this.resetGame();
  }

  start(): void {
    this.lastTime = performance.now();
    requestAnimationFrame(this.loop);
  }

  private resetGame(): void {
    this.player = new Player(PLAYER_START_X, PLAYER_START_Y);
    this.enemies = [];
    this.sustainedKind = null;
    this.sustainedHits.clear();
    this.waveNumber = 0;
    this.waveTimer = INITIAL_WAVE_DELAY;
    this.gameOver = false;
    this.overlay.classList.add("is-hidden");
    this.goSignal.classList.add("is-hidden");
    this.lastHealthPercent = -1;
    this.hudEnemy = null;
    this.lastEnemyHealthPercent = -1;
    this.comboHitCount = 0;
    this.comboHitWindow = 0;
    this.lastHitCounterText = "";
    this.hitCounter.classList.add("is-hidden");
    this.hitCounter.classList.remove("is-pop", "is-finish");
    this.hitCounter.textContent = "";
    this.sparks = [];
    this.hitStopTimer = 0;
    this.shakeTimer = 0;
    this.chickens = [];
    this.zoneIndex = 0;
    this.camera = { x: 0, shakeOffsetX: 0, shakeOffsetY: 0 };
    this.activeLock = null;
    this.zones = this.buildZones();
    this.enterZone(0);
    this.enemyHud.classList.add("is-hidden");
    this.enemyHealthFill.style.width = "100%";
    this.enemyHealthBar.setAttribute("aria-valuenow", "100");
    this.updateHud();
  }

  private buildZones(): Zone[] {
    const zones: Zone[] = [];

    for (let index = 0; index < ZONES; index += 1) {
      const minX = index * ZONE_WIDTH;
      const maxX = minX + ZONE_WIDTH;
      const bounds: PlayfieldBounds = {
        minX: minX + ZONE_MARGIN,
        maxX: maxX - ZONE_MARGIN,
        minGroundY: GROUND_MIN_Y,
        maxGroundY: GROUND_MAX_Y,
      };
      const lockDefs = ZONE_LOCKS[index] ?? ZONE_LOCKS[0] ?? [];

      zones.push({
        index,
        minX,
        maxX,
        bounds,
        props: [],
        cleared: false,
        waveActive: false,
        locks: lockDefs.map((def) => ({
          ...def,
          triggered: false,
          cleared: false,
        })),
      });
    }

    return zones;
  }

  private enterZone(index: number): void {
    const zone = this.zones[index];

    if (!zone) {
      return;
    }

    zone.cleared = false;
    zone.waveActive = false;
    zone.locks = (ZONE_LOCKS[index] ?? ZONE_LOCKS[0] ?? []).map((def) => ({
      ...def,
      triggered: false,
      cleared: false,
    }));
    zone.props = this.propsApi.spawnForZone(index);
    this.chickens = [];
    this.waveTimer = INITIAL_WAVE_DELAY;
    this.waveNumber = 0;
    this.activeLock = null;
    this.goSignal.classList.add("is-hidden");
    this.camera.x = zone.minX;
  }

  private activeZone(): Zone {
    return (
      this.zones[this.zoneIndex] ?? {
        index: 0,
        minX: 0,
        maxX: ZONE_WIDTH,
        bounds: {
          minX: ZONE_MARGIN,
          maxX: ZONE_WIDTH - ZONE_MARGIN,
          minGroundY: GROUND_MIN_Y,
          maxGroundY: GROUND_MAX_Y,
        },
        props: [],
        cleared: true,
        waveActive: false,
        locks: [],
      }
    );
  }

  private activeBounds(): PlayfieldBounds {
    const zone = this.activeZone();

    if (this.activeLock) {
      // Arena = vista visible actual (sin teletransporte de cámara)
      const viewMin = this.camera.x;
      const viewMax = this.camera.x + VIEW_W;
      const margin = 24;
      return {
        minX: clamp(viewMin + margin, zone.minX + ZONE_MARGIN, zone.maxX - ZONE_MARGIN - 120),
        maxX: clamp(viewMax - margin, zone.minX + ZONE_MARGIN + 120, zone.maxX - ZONE_MARGIN),
        minGroundY: GROUND_MIN_Y,
        maxGroundY: GROUND_MAX_Y,
      };
    }

    const isLast = this.zoneIndex >= ZONES - 1;
    const allLocksCleared = zone.locks.every((lock) => lock.cleared);
    const nextLock = zone.locks.find((lock) => !lock.triggered);

    if (!allLocksCleared && nextLock) {
      return {
        minX: zone.minX + ZONE_MARGIN,
        maxX: Math.max(
          zone.minX + ZONE_MARGIN + 120,
          nextLock.triggerX + CAMERA_LOCK_LEAD,
        ),
        minGroundY: GROUND_MIN_Y,
        maxGroundY: GROUND_MAX_Y,
      };
    }

    const maxX = zone.cleared || allLocksCleared
      ? isLast
        ? zone.maxX
        : zone.maxX + 80
      : zone.maxX - ZONE_MARGIN;

    return {
      minX: zone.minX + ZONE_MARGIN,
      maxX: Math.max(zone.minX + ZONE_MARGIN + 120, maxX),
      minGroundY: GROUND_MIN_Y,
      maxGroundY: GROUND_MAX_Y,
    };
  }

  private readonly loop = (timestamp: number): void => {
    const elapsed = Math.max(0, timestamp - this.lastTime);
    const dt = Math.min(elapsed / 1000, 0.05);

    this.lastTime = timestamp;

    if (this.input.consumePause()) {
      this.userPaused = !this.userPaused;
    }

    if (this.input.consumeMute()) {
      this.sound.toggleMute();
      this.syncMuteBadge();
    }

    if (!this.userPaused && !document.hidden) {
      if (this.hitStopTimer > 0) {
        this.hitStopTimer -= dt;
      } else {
        this.update(dt);
      }
    }

    this.render();
    requestAnimationFrame(this.loop);
  };

  private readonly onVisibilityChange = (): void => {
    if (!document.hidden) {
      this.lastTime = performance.now();
    }
  };

  private update(dt: number): void {
    this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    this.updateSparks(dt);

    if (this.gameOver) {
      if (this.input.consumeRestart()) {
        this.resetGame();
      }

      return;
    }

    const bounds = this.activeBounds();
    this.player.update(dt, this.input, bounds);
    this.handleActions();
    this.updateSustained();
    this.updateTacticalSlots();
    this.updateEnemies(dt, bounds);
    this.separateEnemies(bounds);
    this.enemies = this.enemies.filter((enemy) => !enemy.isRemovable);
    this.updateWave(dt);
    this.updateZoneProgress();
    this.updateChickens();
    this.updateCamera(dt);
    this.updateComboCounter(dt);

    if (this.player.isDead) {
      this.gameOver = true;
      this.sound.playPlayerHurt();
      this.overlay.classList.remove("is-hidden");
    }

    this.updateHud();
  }

  /** Ventana del contador "X HITS!": cadencia de golpes sin recibir daño. */
  private updateComboCounter(dt: number): void {
    this.comboHitWindow = Math.max(0, this.comboHitWindow - dt);

    if (this.comboHitWindow === 0) {
      this.comboHitCount = 0;
    }
  }

  private resetComboCounter(): void {
    this.comboHitCount = 0;
    this.comboHitWindow = 0;
  }

  private handleActions(): void {
    const punches = this.input.consumePunches();

    for (let index = 0; index < punches; index += 1) {
      const jumpKickWasActive = this.player.jumpKickActive;
      const dashWasActive = this.player.dashTimer > 0;
      const attack = this.player.punch();

      if (attack) {
        const hit = this.resolveAttack(attack);

        if (hit) {
          this.player.hitConfirmed = true;
        }

        this.sound.playPunch();
      } else if (
        (this.player.jumpKickActive && !jumpKickWasActive) ||
        (this.player.dashTimer > 0 && !dashWasActive)
      ) {
        this.sound.playPunch();
      }
    }

    if (this.input.consumeJump() && this.player.jump()) {
      this.sound.playJump();
    }

    if (this.input.consumeSpecial()) {
      const attack = this.player.special();

      if (attack) {
        this.resolveAttack(attack);
      }
    }
  }

  private updateTacticalSlots(): void {
    if (this.player.isDead) {
      return;
    }

    const living = this.enemies.filter(
      (enemy) => enemy.health > 0 && !enemy.isBusyState && !enemy.frozen,
    );

    const slotHolders = living.filter((enemy) => enemy.frontAttacker);
    let freeSlots = MAX_FRONT_ATTACKERS - slotHolders.length;

    if (freeSlots <= 0) {
      return;
    }

    const candidates = living
      .filter(
        (enemy) =>
          enemy.state === "chase" &&
          !enemy.frontAttacker &&
          !enemy.frozen,
      )
      .sort(
        (first, second) =>
          Math.abs(first.position.x - this.player.position.x) -
          Math.abs(second.position.x - this.player.position.x),
      );

    for (const enemy of candidates) {
      if (freeSlots <= 0) {
        break;
      }

      enemy.wantsAttack = true;
      enemy.frontAttacker = true;
      freeSlots -= 1;
    }
  }

  private updateEnemies(dt: number, bounds: PlayfieldBounds): void {
    for (const enemy of this.enemies) {
      const previousState = enemy.state;
      const damage = enemy.update(
        dt,
        this.player.position,
        bounds,
        this.player.facing,
      );

      if (previousState === "air" && enemy.state === "lying") {
        this.sound.playLand();
      }

      if (damage > 0) {
        const blocked = this.player.receiveEnemyHit(
          damage,
          enemy.position.x,
        );

        if (blocked) {
          this.spawnSparks(
            this.player.position.x,
            this.player.position.groundY - this.player.bodyHeight / 2,
            SPARK_COLORS_BLOCK,
          );
          this.sound.playBlock();
        } else {
          // Recibir un golpe limpio corta el contador de combo.
          this.resetComboCounter();
          this.sound.playPlayerHurt();
        }
      }
    }
  }

  private updateSustained(): void {
    const sustained = this.player.sustained;

    if (!sustained) {
      this.sustainedKind = null;
      this.sustainedHits.clear();
      return;
    }

    if (this.sustainedKind !== sustained.kind) {
      this.sustainedKind = sustained.kind;
      this.sustainedHits.clear();
    }

    const spec: AttackSpec = {
      source: "player",
      shape: "melee",
      rect: { ...sustained.rect },
      damage: SUSTAINED_DAMAGE,
      depthTolerance: MELEE_DEPTH_TOLERANCE,
      knockbackScale:
        sustained.kind === "dashShove" ? SUSTAINED_DASH_KNOCKBACK_SCALE : 1,
      knockdown: true,
    };

    for (const enemy of this.enemies) {
      if (this.sustainedHits.has(enemy)) {
        continue;
      }

      if (this.meleeHits(spec, enemy)) {
        this.sustainedHits.add(enemy);
        this.applyEnemyHit(enemy, spec);
      }
    }

    this.resolvePropHits(spec);
  }

  private separateEnemies(bounds: PlayfieldBounds): void {
    const actors: Enemy[] = this.enemies;

    for (let i = 0; i < actors.length; i += 1) {
      const first = actors[i];

      if (!first) {
        continue;
      }

      for (let j = i + 1; j < actors.length; j += 1) {
        const second = actors[j];

        if (!second) {
          continue;
        }

        const firstImmobile = first.state === "attack";
        const secondImmobile = second.state === "attack";

        if (firstImmobile && secondImmobile) {
          continue;
        }

        const dx = second.position.x - first.position.x;
        const dy = second.position.groundY - first.position.groundY;
        const distance = Math.hypot(dx, dy);

        if (distance <= 0.001 || distance >= ENEMY_SEPARATION) {
          continue;
        }

        const overlap = ENEMY_SEPARATION - distance;
        const nx = dx / distance;
        const ny = dy / distance;
        const pushFirst = firstImmobile || first.frozen
          ? 0
          : second.frozen
            ? overlap
            : overlap / 2;
        const pushSecond = secondImmobile || second.frozen
          ? 0
          : first.frozen
            ? overlap
            : overlap / 2;

        first.position.x -= nx * pushFirst;
        first.position.groundY -= ny * pushFirst;
        second.position.x += nx * pushSecond;
        second.position.groundY += ny * pushSecond;

        first.position.x = clamp(first.position.x, bounds.minX, bounds.maxX);
        first.position.groundY = clamp(
          first.position.groundY,
          bounds.minGroundY,
          bounds.maxGroundY,
        );
        second.position.x = clamp(second.position.x, bounds.minX, bounds.maxX);
        second.position.groundY = clamp(
          second.position.groundY,
          bounds.minGroundY,
          bounds.maxGroundY,
        );
      }
    }
  }

  private updateWave(dt: number): void {
    const zone = this.activeZone();

    if (!this.activeLock || !zone.waveActive || this.activeLock.cleared) {
      return;
    }

    // Todas las sub-oleadas del bloqueo ya fueron generadas.
    if (this.waveNumber >= SUB_WAVE_SIZES.length) {
      return;
    }

    if (this.enemies.length > 0) {
      return;
    }

    this.waveTimer -= dt;

    if (this.waveTimer <= 0) {
      this.spawnWave();
    }
  }

  private spawnWave(): void {
    const lock = this.activeLock;
    // Emboscada dentro de la vista actual (o zona si no hay lock)
    const arenaMin = lock ? this.camera.x : this.activeZone().minX + 200;
    const arenaMax = lock ? this.camera.x + VIEW_W : this.activeZone().maxX - 200;
    this.waveNumber += 1;
    this.waveTimer = WAVE_PAUSE;

    const size =
      SUB_WAVE_SIZES[Math.min(this.waveNumber - 1, SUB_WAVE_SIZES.length - 1)] ??
      3;
    const leftX = arenaMin + 120;
    const rightX = arenaMax - 120;
    // Sub-oleadas 2 y 3 añaden un tanque a la mezcla.
    const tankIndex = this.waveNumber >= 2 ? size - 1 : -1;

    for (let index = 0; index < size; index += 1) {
      const fromLeft = index % 2 === 0;
      const kind: EnemyKind = fromLeft ? "basic" : "fast";
      const jitter = Math.floor(index / 2) * 46;
      const x = fromLeft ? leftX + jitter : rightX - jitter;
      const groundY = SPAWN_LANES[index % SPAWN_LANES.length] ?? 440;

      this.enemies.push(new Enemy(kind, x, groundY, false, index === tankIndex));
    }

    const living = this.enemies.filter(
      (enemy) => enemy.health > 0 && enemy.state !== "lying",
    );
    living.forEach((enemy, index) => {
      enemy.flankSide = index % 2 === 0 ? 1 : -1;
    });
  }

  private updateZoneProgress(): void {
    const zone = this.activeZone();

    if (this.activeLock) {
      if (
        this.activeLock.triggered &&
        !this.activeLock.cleared &&
        this.enemies.length === 0 &&
        this.waveNumber >= SUB_WAVE_SIZES.length
      ) {
        this.activeLock.cleared = true;
        this.activeLock = null;
        zone.waveActive = false;
        this.enemies = [];
        this.updateGoSignal();
      }

      return;
    }

    const nextLock = zone.locks.find((lock) => !lock.triggered);

    if (nextLock && this.player.position.x >= nextLock.triggerX) {
      this.triggerLock(zone, nextLock);
      return;
    }

    const allLocksCleared = zone.locks.every((lock) => lock.cleared);

    if (allLocksCleared) {
      zone.cleared = true;
      zone.waveActive = false;

      if (
        this.zoneIndex < ZONES - 1 &&
        this.player.position.x >= zone.maxX
      ) {
        this.zoneIndex += 1;
        this.player.position.x = Math.max(
          this.player.position.x,
          this.activeZone().minX + ZONE_MARGIN + 10,
        );
        this.enterZone(this.zoneIndex);
        return;
      }

      this.updateGoSignal();
    }
  }

  private triggerLock(zone: Zone, lock: CameraLock): void {
    lock.triggered = true;
    this.activeLock = lock;
    zone.waveActive = true;
    this.waveNumber = 0;
    this.waveTimer = INITIAL_WAVE_DELAY;
    // Sin teletransporte: la cámara se queda donde está; el arena
    // de combate se deriva de la vista visible en activeBounds()/spawnWave().
    this.goSignal.classList.add("is-hidden");
  }

  private updateGoSignal(): void {
    const zone = this.activeZone();

    if (this.activeLock) {
      this.goSignal.classList.add("is-hidden");
      return;
    }

    const hasPendingLocks = zone.locks.some((lock) => !lock.cleared);

    if (hasPendingLocks || this.zoneIndex < ZONES - 1) {
      this.goSignal.classList.remove("is-hidden");
    } else {
      this.goSignal.classList.add("is-hidden");
    }
  }

  private updateChickens(): void {
    const remaining: Chicken[] = [];

    for (const chicken of this.chickens) {
      if (chicken.collected) {
        continue;
      }

      const dx = Math.abs(chicken.x - this.player.position.x);
      const dy = Math.abs(chicken.groundY - this.player.position.groundY);

      if (dx <= CHICKEN_PICKUP_DX && dy <= CHICKEN_PICKUP_DY) {
        this.propsApi.collectChicken(chicken, this.player);
        continue;
      }

      remaining.push(chicken);
    }

    this.chickens = remaining;
  }

  private updateCamera(dt: number): void {
    const zone = this.activeZone();
    const shakeActive = this.shakeTimer > 0;
    const amplitude = shakeActive
      ? SHAKE_AMPLITUDE * (this.shakeTimer / SHAKE_DURATION)
      : 0;
    const maxCameraX = Math.max(zone.minX, zone.maxX - VIEW_W);

    if (this.activeLock) {
      // Camera Lock suave: se clava en la posición actual (ya fijada
      // al trigger) sin lerp forzado ni salto hacia lock.cameraX.
      this.camera.x = clamp(this.camera.x, zone.minX, maxCameraX);
    } else {
      const target = this.player.position.x - VIEW_W / 2;

      // Solo avanza a la derecha, a velocidad limitada (~320 px/s):
      // al desbloquear (GO) el paneo es fluido, sin salto de un frame.
      if (target > this.camera.x) {
        const safeDt = Math.min(Math.max(dt, 0), CAMERA_PAN_MAX_DT);
        const maxStep = CAMERA_PAN_SPEED * safeDt;
        this.camera.x = Math.min(
          this.camera.x + maxStep,
          target,
          maxCameraX,
        );
      }

      this.camera.x = clamp(this.camera.x, zone.minX, maxCameraX);
    }

    this.camera.shakeOffsetX = shakeActive
      ? (Math.random() * 2 - 1) * amplitude
      : 0;
    this.camera.shakeOffsetY = shakeActive
      ? (Math.random() * 2 - 1) * amplitude
      : 0;
  }

  private resolveAttack(spec: AttackSpec): boolean {
    let hitAny = false;

    for (const enemy of this.enemies) {
      const hit =
        spec.shape === "radial"
          ? this.radialHits(spec, enemy)
          : this.meleeHits(spec, enemy);

      if (hit && this.applyEnemyHit(enemy, spec)) {
        hitAny = true;
      }
    }

    if (this.resolvePropHits(spec)) {
      hitAny = true;
    }

    return hitAny;
  }

  private resolvePropHits(spec: AttackSpec): boolean {
    if (spec.source !== "player") {
      return false;
    }

    const zone = this.activeZone();
    let brokeAny = false;

    for (const prop of zone.props) {
      if (prop.state !== "intact") {
        continue;
      }

      if (!this.propHits(spec, prop)) {
        continue;
      }

      const result = this.propsApi.hit(prop, spec);

      if (result === "none") {
        continue;
      }

      brokeAny = true;
      this.sound.playBreak();
      this.spawnSparks(
        prop.x,
        prop.groundY - prop.height / 2,
        SPARK_COLORS_IMPACT,
      );

      this.chickens.push({
        x: prop.x,
        groundY: prop.groundY - 8,
        collected: false,
        frameIndex: 3,
      });

      if (result === "destroyed") {
        prop.state = "destroyed";
      }
    }

    zone.props = zone.props.filter((prop) => prop.state !== "destroyed");

    return brokeAny;
  }

  private propHits(spec: AttackSpec, prop: Prop): boolean {
    if (spec.shape === "radial") {
      const centerX = spec.rect.x + spec.rect.width / 2;
      const centerY = spec.rect.y + spec.rect.height / 2;
      const radius = spec.rect.width / 2;
      const dx = prop.x - centerX;
      const dy = prop.groundY - centerY;
      return Math.hypot(dx, dy) <= radius;
    }

    const halfWidth = prop.width / 2;
    const propLeft = prop.x - halfWidth;
    const propRight = prop.x + halfWidth;
    const attackLeft = spec.rect.x;
    const attackRight = spec.rect.x + spec.rect.width;
    const horizontalOverlap =
      propRight >= attackLeft && propLeft <= attackRight;
    const depthAligned =
      Math.abs(prop.groundY - this.player.position.groundY) <=
      spec.depthTolerance;

    return horizontalOverlap && depthAligned;
  }

  private applyEnemyHit(enemy: Enemy, spec: AttackSpec): boolean {
    if (spec.source === "player") {
      // Remates, patada aérea y especial rompen el bloqueo frontal.
      const guarded = enemy.tryBlockFrontal(
        this.player.position.x,
        spec.knockdown === true,
      );

      if (guarded) {
        this.spawnSparks(
          enemy.position.x,
          enemy.position.groundY - enemy.bodyHeight / 2,
          SPARK_COLORS_BLOCK,
        );
        this.sound.playBlock();
        this.hitStopTimer = Math.max(
          this.hitStopTimer,
          HIT_STOP_DURATION * 0.6,
        );
        return false;
      }
    }

    const applied = enemy.receiveHit(
      spec.damage,
      this.player.position.x,
      this.player.position.groundY,
      spec.knockdown ?? false,
      spec.knockbackScale ?? 1,
    );

    if (!applied) {
      return false;
    }

    if (spec.source === "player") {
      this.comboHitCount += 1;
      this.comboHitWindow = COMBO_WINDOW;
    }

    this.hudEnemy = enemy;
    this.lastEnemyHealthPercent = -1;
    this.spawnImpactSparks(spec, enemy);
    this.playImpactSound(spec, enemy);

    if (spec.knockdown) {
      this.hitStopTimer = HIT_STOP_DURATION;
      this.shakeTimer = SHAKE_DURATION;
    }

    return applied;
  }

  private playImpactSound(spec: AttackSpec, enemy: Enemy): void {
    if (spec.shape === "radial") {
      this.sound.playKnockdown();
    } else {
      const sustained = this.player.sustained;

      if (sustained?.kind === "jumpKick") {
        this.sound.playJumpKick();
      } else if (sustained?.kind === "dashShove") {
        this.sound.playShove();
      } else if (this.player.comboStep <= 3) {
        this.sound.playHitLight();
      } else if (this.player.comboStep <= 6) {
        this.sound.playHitMedium();
      } else {
        this.sound.playHitHeavy();
      }
    }

    if (enemy.health <= 0) {
      this.sound.playEnemyDefeat();
    }
  }

  private spawnImpactSparks(spec: AttackSpec, enemy: Enemy): void {
    const specX = spec.rect.x + spec.rect.width / 2;
    const specY = spec.rect.y + spec.rect.height / 2;
    const enemyX = enemy.position.x;
    const enemyY = enemy.position.groundY - enemy.bodyHeight / 2;

    this.spawnSparks(
      (specX + enemyX) / 2,
      (specY + enemyY) / 2,
      SPARK_COLORS_IMPACT,
    );
  }

  private spawnSparks(
    x: number,
    y: number,
    colors: readonly string[],
  ): void {
    const count = 6 + Math.floor(Math.random() * 5);
    const fallback = colors[0] ?? "#ffffff";

    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 60 + Math.random() * 150;
      const maxLife = 0.12 + Math.random() * 0.16;
      const color =
        colors[Math.floor(Math.random() * colors.length)] ?? fallback;

      this.sparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        life: maxLife,
        maxLife,
        color,
        size: 2 + Math.floor(Math.random() * 3),
      });
    }
  }

  private updateSparks(dt: number): void {
    for (const spark of this.sparks) {
      spark.vy += SPARK_GRAVITY * dt;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.life -= dt;
    }

    this.sparks = this.sparks.filter((spark) => spark.life > 0);
  }

  private meleeHits(spec: AttackSpec, enemy: Enemy): boolean {
    const halfWidth = enemy.bodyWidth / 2;
    const enemyLeft = enemy.position.x - halfWidth;
    const enemyRight = enemy.position.x + halfWidth;
    const attackLeft = spec.rect.x;
    const attackRight = spec.rect.x + spec.rect.width;

    const horizontalOverlap =
      enemyRight >= attackLeft && enemyLeft <= attackRight;
    const depthAligned =
      Math.abs(enemy.position.groundY - this.player.position.groundY) <=
      spec.depthTolerance;

    return horizontalOverlap && depthAligned;
  }

  private radialHits(spec: AttackSpec, enemy: Enemy): boolean {
    const centerX = spec.rect.x + spec.rect.width / 2;
    const centerY = spec.rect.y + spec.rect.height / 2;
    const radius = spec.rect.width / 2;
    const dx = enemy.position.x - centerX;
    const dy = enemy.position.groundY - centerY;

    return Math.hypot(dx, dy) <= radius;
  }

  private updateHud(): void {
    const percent = Math.round(
      (this.player.health / this.player.maxHealth) * 100,
    );

    if (percent !== this.lastHealthPercent) {
      this.lastHealthPercent = percent;
      this.healthFill.style.width = `${percent}%`;
      this.healthBar.setAttribute("aria-valuenow", String(percent));
    }

    if (this.hudEnemy) {
      const enemyPercent = Math.max(
        0,
        Math.round((this.hudEnemy.health / this.hudEnemy.maxHealth) * 100),
      );

      if (enemyPercent !== this.lastEnemyHealthPercent) {
        this.lastEnemyHealthPercent = enemyPercent;
        this.enemyHealthFill.style.width = `${enemyPercent}%`;
        this.enemyHealthBar.setAttribute("aria-valuenow", String(enemyPercent));
      }

      if (this.enemyHud.classList.contains("is-hidden")) {
        this.enemyHud.classList.remove("is-hidden");
      }
    }

    this.updateHitCounterHud();
    this.syncMuteBadge();

    for (const keyCap of this.keyCaps) {
      const held = keyCap.codes.some((code) => this.input.isCodeHeld(code));

      if (held !== keyCap.held) {
        keyCap.held = held;
        keyCap.element.classList.toggle("is-held", held);
      }
    }
  }

  /** Contador dinámico "X HITS!" (y "FINISH" al cerrar la cadena de 7). */
  private updateHitCounterHud(): void {
    if (this.comboHitCount < 2) {
      if (this.lastHitCounterText !== "") {
        this.lastHitCounterText = "";
        this.hitCounter.textContent = "";
        this.hitCounter.classList.add("is-hidden");
        this.hitCounter.classList.remove("is-pop", "is-finish");
      }

      return;
    }

    const finish = this.comboHitCount >= HIT_COUNTER_FINISH_HITS;
    const text = finish
      ? `${this.comboHitCount} HITS! FINISH`
      : `${this.comboHitCount} HITS!`;

    if (text === this.lastHitCounterText) {
      return;
    }

    this.lastHitCounterText = text;
    this.hitCounter.textContent = text;
    this.hitCounter.classList.remove("is-hidden", "is-pop", "is-finish");

    if (finish) {
      this.hitCounter.classList.add("is-finish");
    }

    // Reinicia la animación de pop en cada golpe nuevo del combo.
    void this.hitCounter.offsetWidth;
    this.hitCounter.classList.add("is-pop");
  }

  private syncMuteBadge(): void {
    this.muteIndicator.classList.toggle("is-hidden", !this.sound.muted);
  }

  private render(): void {
    const frameCamera = {
      x: this.camera.x,
      shakeX: this.camera.shakeOffsetX,
      shakeY: this.camera.shakeOffsetY,
    };

    this.renderer.beginFrame(frameCamera);
    this.renderer.drawBackground(this.zoneIndex, this.activeZone().minX);

    const lamps = LAMPS[this.zoneIndex] ?? LAMPS[0] ?? [];
    this.renderer.drawLights(lamps);

    const zone = this.activeZone();

    for (const prop of zone.props) {
      this.pushProp(prop);
    }

    for (const chicken of this.chickens) {
      if (!chicken.collected) {
        this.pushChicken(chicken);
      }
    }

    const actors: DrawableActor[] = [this.player, ...this.enemies];
    actors.sort(
      (first, second) =>
        first.position.groundY - second.position.groundY ||
        first.position.x - second.position.x,
    );

    for (const actor of actors) {
      this.pushShadow(actor);
      this.pushActor(actor);
    }

    for (const spark of this.sparks) {
      this.renderer.push({
        kind: "rect",
        groundY: spark.y,
        zBias: 1,
        x: spark.x,
        y: spark.y,
        w: spark.size,
        h: spark.size,
        fill: spark.color,
        alpha: Math.max(0, spark.life / spark.maxLife),
        image: null,
        rect: null,
        flipX: false,
        tint: null,
        filter: null,
      });
    }

    this.renderer.endFrame();
  }

  private pushProp(prop: Prop): void {
    const frame = this.propsApi.drawableFrame(prop);

    if (frame < 0) {
      return;
    }

    const rect = this.propsApi.propRect(prop);
    const x = prop.x - prop.width / 2;
    const y = prop.groundY - prop.height;

    this.renderer.push({
      kind: rect ? "sprite" : "rect",
      groundY: prop.groundY,
      zBias: 0,
      x,
      y,
      w: prop.width,
      h: prop.height,
      fill: this.propsApi.fallbackColor(prop),
      alpha: 1,
      image: rect ? this.propsSheet?.image ?? null : null,
      rect: rect ?? null,
      flipX: false,
      tint: null,
      filter: null,
    });
  }

  private pushChicken(chicken: Chicken): void {
    const rect = this.propsApi.chickenRect();
    const height = 32;
    const width = rect ? Math.max(24, (rect.sw / rect.sh) * height) : 28;
    const x = chicken.x - width / 2;
    const y = chicken.groundY - height;

    this.renderer.push({
      kind: rect ? "sprite" : "rect",
      groundY: chicken.groundY,
      zBias: 0,
      x,
      y,
      w: width,
      h: height,
      fill: "#f5e6c8",
      alpha: 1,
      image: rect ? this.propsSheet?.image ?? null : null,
      rect: rect ?? null,
      flipX: false,
      tint: null,
      filter: null,
    });
  }

  private pushShadow(actor: DrawableActor): void {
    const radiusX = actor.bodyWidth * 0.62;

    this.renderer.push({
      kind: "ellipse",
      groundY: actor.position.groundY,
      zBias: -0.5,
      x: actor.position.x - radiusX,
      y: actor.position.groundY - 10,
      w: radiusX * 2,
      h: 20,
      fill: "rgba(0, 0, 0, 0.35)",
      alpha: 1,
      image: null,
      rect: null,
      flipX: false,
      tint: null,
      filter: null,
    });
  }

  private pushActor(actor: DrawableActor): void {
    if (actor instanceof Player) {
      this.pushPlayer(actor);
    } else {
      this.pushEnemy(actor);
    }
  }

  private pushPlayer(player: Player): void {
    const bottomY = player.position.groundY - player.position.elevation;
    const set = this.spriteSet;

    if (set) {
      const pose = player.pose;
      const clip =
        pose === "walk" || pose === "run" ? set.animations?.[pose] : undefined;
      const frameIndex = clip
        ? frameIndexAt(player.animTime * 1000, clip.frameMs, clip.frames.length)
        : -1;
      const frame =
        clip && frameIndex >= 0 ? clip.frames[frameIndex] : undefined;
      const image = frame ? frame.image : imageForPose(set, pose);
      const rect = frame ? frame.rect : set.rects[pose];
      const scale = frame && clip ? clip.scale : set.scale;
      const width = rect.sw * scale;
      const height = rect.sh * scale;
      const x = player.position.x - width / 2;
      const y = bottomY - height;

      this.renderer.push({
        kind: "sprite",
        groundY: player.position.groundY,
        zBias: 0,
        x,
        y,
        w: width,
        h: height,
        fill: null,
        alpha: player.specialTimer > 0 ? 0.85 : 1,
        image,
        rect,
        flipX: player.facing === "left",
        tint: player.specialTimer > 0 ? 0xa5b4fc : null,
        filter: null,
      });

      return;
    }

    const width = player.bodyWidth;
    const height = player.bodyHeight;
    const x = player.position.x - width / 2;
    const y = bottomY - height;

    this.renderer.push({
      kind: "rect",
      groundY: player.position.groundY,
      zBias: 0,
      x,
      y,
      w: width,
      h: height,
      fill: player.specialTimer > 0 ? "#a5b4fc" : "#4da3ff",
      alpha: 1,
      image: null,
      rect: null,
      flipX: false,
      tint: null,
      filter: null,
    });
  }

  private pushEnemy(enemy: Enemy): void {
    const sprites = this.enemySprites;
    const bottomY = enemy.position.groundY - enemy.position.elevation;

    if (!sprites) {
      const width = enemy.bodyWidth;
      const height = enemy.bodyHeight;
      const x = enemy.position.x - width / 2;
      const baseY = enemy.position.groundY;

      if (enemy.state === "lying") {
        const downWidth = width * 1.4;
        const downHeight = 24;
        this.renderer.push({
          kind: "rect",
          groundY: enemy.position.groundY,
          zBias: 0,
          x: enemy.position.x - downWidth / 2,
          y: baseY - downHeight,
          w: downWidth,
          h: downHeight,
          fill: darken(
            enemy.kind === "fast" ? "#b06a24" : "#9c3f3f",
            enemy.tank ? 0.72 : 1,
          ),
          alpha: 1,
          image: null,
          rect: null,
          flipX: false,
          tint: null,
          filter: null,
        });
        return;
      }

      const y = baseY - height;
      this.renderer.push({
        kind: "rect",
        groundY: enemy.position.groundY,
        zBias: 0,
        x,
        y,
        w: width,
        h: height,
        fill: darken(
          enemy.state === "stagger"
            ? "#f7c873"
            : enemy.kind === "fast"
              ? "#f2a541"
              : "#e05d5d",
          enemy.tank ? 0.72 : 1,
        ),
        alpha: 1,
        image: null,
        rect: null,
        flipX: false,
        tint: null,
        filter: null,
      });
      return;
    }

    const frame = this.resolveEnemyFrame(enemy, sprites);
    const rect = frame.rect;
    const scale = enemy.bodyHeight / sprites.refHeight;
    const width = rect.sw * scale;
    const height = rect.sh * scale;

    const x = enemy.position.x - width / 2;
    const y = bottomY - height;

    this.renderer.push({
      kind: "sprite",
      groundY: enemy.position.groundY,
      zBias: 0,
      x,
      y,
      w: width,
      h: height,
      fill: null,
      alpha: 1,
      image: frame.image,
      rect: frame.rect,
      flipX: enemy.facing === "left",
      tint: enemy.tank ? 0xb8b8b8 : null,
      filter: null,
    });
  }

  private resolveEnemyFrame(
    enemy: Enemy,
    sprites: EnemySprites,
  ): { image: HTMLImageElement; rect: PoseRect } {
    const walk = sprites.walk;
    const combat = sprites.combat;
    const knock = sprites.knockdown;
    const walkFrame = (
      index: number,
    ): { image: HTMLImageElement; rect: PoseRect } => ({
      image: walk.image,
      rect: walk.rects[index] ?? walk.rects[0] ?? EMPTY_RECT,
    });
    const combatFrame = (
      index: number,
    ): { image: HTMLImageElement; rect: PoseRect } => ({
      image: combat.image,
      rect: combat.rects[index] ?? combat.rects[0] ?? EMPTY_RECT,
    });
    const knockFrame = (
      index: number,
      fallback: { image: HTMLImageElement; rect: PoseRect },
    ): { image: HTMLImageElement; rect: PoseRect } =>
      knock
        ? { image: knock.image, rect: knock.rects[index] ?? fallback.rect }
        : fallback;
    const alternate = (
      first: { image: HTMLImageElement; rect: PoseRect },
      second: { image: HTMLImageElement; rect: PoseRect },
      frameMs: number,
    ): { image: HTMLImageElement; rect: PoseRect } =>
      frameIndexAt(enemy.animTime * 1000, frameMs, 2) === 0 ? first : second;

    switch (enemy.state) {
      case "chase":
        return enemy.moving
          ? alternate(
              walkFrame(1),
              walkFrame(2),
              ENEMY_WALK_FRAME_MS,
            )
          : walkFrame(0);
      case "attack":
        return enemy.animTime * 1000 < ENEMY_ATTACK_PREP_MS
          ? combatFrame(0)
          : combatFrame(1);
      case "stagger":
        return alternate(
          combatFrame(2),
          combatFrame(3),
          ENEMY_ANIM_FRAME_MS,
        );
      case "air":
        return enemy.position.vy > 0
          ? knockFrame(0, combatFrame(2))
          : knockFrame(1, combatFrame(2));
      case "lying":
        return knockFrame(2, combatFrame(2));
      case "gettingUp":
        return knockFrame(3, combatFrame(2));
      default:
        return walkFrame(0);
    }
  }

  private requireElement(selector: string): HTMLElement {
    const element = document.querySelector<HTMLElement>(selector);

    if (!element) {
      throw new Error(`No se encontró el elemento ${selector}`);
    }

    return element;
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function darken(color: string, factor: number): string {
  if (factor >= 1 || !color.startsWith("#") || color.length !== 7) {
    return color;
  }

  const value = Number.parseInt(color.slice(1), 16);
  const red = Math.round(((value >> 16) & 0xff) * factor);
  const green = Math.round(((value >> 8) & 0xff) * factor);
  const blue = Math.round((value & 0xff) * factor);

  return `rgb(${red}, ${green}, ${blue})`;
}
