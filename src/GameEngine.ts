import { Enemy } from "./Enemy";
import { MELEE_DEPTH_TOLERANCE, Player } from "./Player";
import { frameIndexAt, imageForPose } from "./SpriteSheetLoader";
import type { InputHandler } from "./InputHandler";
import type { SoundSynth } from "./SoundSynth";
import type {
  AttackSpec,
  EnemySprites,
  PlayfieldBounds,
  PoseRect,
  Spark,
  SpriteSet,
  SustainedKind,
} from "./types";

const ENEMY_ANIM_FRAME_MS = 140;
const HIT_STOP_DURATION = 0.045;
const SHAKE_DURATION = 0.18;
const SHAKE_AMPLITUDE = 6;
const SPARK_GRAVITY = 420;
const SPARK_COLORS_IMPACT = ["#ffd23f", "#ffffff"] as const;
const SPARK_COLORS_BLOCK = ["#4aa8ff"] as const;
const EMPTY_RECT: PoseRect = { sx: 0, sy: 0, sw: 0, sh: 0 };

const BOUNDS: PlayfieldBounds = {
  minX: 50,
  maxX: 910,
  minGroundY: 300,
  maxGroundY: 505,
};

const PLAYER_START_X = 480;
const PLAYER_START_Y = 430;
const DUMMY_X = 640;
const DUMMY_Y = 390;
const HORIZON_Y = 250;
const WAVE_PAUSE = 1.2;
const INITIAL_WAVE_DELAY = 0.8;
const ENEMY_SEPARATION = 42;
const SUSTAINED_DAMAGE = 10;
const SUSTAINED_DASH_KNOCKBACK_SCALE = 1.5;
const BUILDINGS = [0, 90, 210, 330, 470, 610, 740, 870];

interface KeyCap {
  element: HTMLElement;
  codes: string[];
  held: boolean;
}

type DrawableActor = Player | Enemy;

export class GameEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly input: InputHandler;
  private readonly sound: SoundSynth;

  private readonly healthFill: HTMLElement;
  private readonly healthBar: HTMLElement;
  private readonly enemyHud: HTMLElement;
  private readonly enemyHealthFill: HTMLElement;
  private readonly enemyHealthBar: HTMLElement;
  private readonly muteIndicator: HTMLElement;
  private readonly overlay: HTMLElement;
  private readonly keyCaps: KeyCap[];

  private player = new Player(PLAYER_START_X, PLAYER_START_Y);
  private readonly dummy = Enemy.createDummy(DUMMY_X, DUMMY_Y);
  private enemies: Enemy[] = [];
  private hudEnemy: Enemy | null = null;
  private sparks: Spark[] = [];
  private hitStopTimer = 0;
  private shakeTimer = 0;
  private sustainedKind: SustainedKind | null = null;
  private readonly sustainedHits = new Set<Enemy>();
  private waveNumber = 0;
  private waveTimer = INITIAL_WAVE_DELAY;
  private gameOver = false;
  private userPaused = false;
  private lastTime = 0;
  private lastHealthPercent = -1;
  private lastEnemyHealthPercent = -1;

  constructor(
    canvas: HTMLCanvasElement,
    input: InputHandler,
    sound: SoundSynth,
    readonly spriteSet: SpriteSet | null,
    readonly enemySprites: EnemySprites | null = null,
  ) {
    const context = canvas.getContext("2d");

    if (!context) {
      throw new Error("No se pudo obtener el contexto 2D del canvas");
    }

    this.canvas = canvas;
    this.ctx = context;
    this.input = input;
    this.sound = sound;

    this.healthFill = this.requireElement("#health-fill");
    this.healthBar = this.requireElement(".health__bar");
    this.enemyHud = this.requireElement("#enemy-hud");
    this.enemyHealthFill = this.requireElement("#enemy-health-fill");
    this.enemyHealthBar = this.requireElement(".health--enemy .health__bar");
    this.muteIndicator = this.requireElement("#mute-indicator");
    this.overlay = this.requireElement("#game-over");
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
    this.lastHealthPercent = -1;
    this.hudEnemy = null;
    this.lastEnemyHealthPercent = -1;
    this.sparks = [];
    this.hitStopTimer = 0;
    this.shakeTimer = 0;
    this.enemyHud.classList.add("is-hidden");
    this.enemyHealthFill.style.width = "100%";
    this.enemyHealthBar.setAttribute("aria-valuenow", "100");
    this.updateHud();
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

    this.player.update(dt, this.input, BOUNDS);
    this.handleActions();
    this.updateSustained();
    this.updateEnemies(dt);
    this.separateEnemies();
    this.enemies = this.enemies.filter((enemy) => !enemy.isRemovable);
    this.updateWave(dt);

    if (this.player.isDead) {
      this.gameOver = true;
      this.sound.playPlayerHurt();
      this.overlay.classList.remove("is-hidden");
    }

    this.updateHud();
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

  private updateEnemies(dt: number): void {
    for (const enemy of [this.dummy, ...this.enemies]) {
      const previousState = enemy.state;
      const damage = enemy.update(dt, this.player.position, BOUNDS);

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

    for (const enemy of [this.dummy, ...this.enemies]) {
      if (this.sustainedHits.has(enemy)) {
        continue;
      }

      if (this.meleeHits(spec, enemy)) {
        this.sustainedHits.add(enemy);
        this.applyEnemyHit(enemy, spec);
      }
    }
  }

  private separateEnemies(): void {
    const actors: Enemy[] = [this.dummy, ...this.enemies];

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

        const dx = second.position.x - first.position.x;
        const dy = second.position.groundY - first.position.groundY;
        const distance = Math.hypot(dx, dy);

        if (distance <= 0.001 || distance >= ENEMY_SEPARATION) {
          continue;
        }

        const overlap = ENEMY_SEPARATION - distance;
        const nx = dx / distance;
        const ny = dy / distance;
        const pushFirst = first.frozen ? 0 : second.frozen ? overlap : overlap / 2;
        const pushSecond = second.frozen ? 0 : first.frozen ? overlap : overlap / 2;

        first.position.x -= nx * pushFirst;
        first.position.groundY -= ny * pushFirst;
        second.position.x += nx * pushSecond;
        second.position.groundY += ny * pushSecond;

        first.position.x = clamp(first.position.x, BOUNDS.minX, BOUNDS.maxX);
        first.position.groundY = clamp(
          first.position.groundY,
          BOUNDS.minGroundY,
          BOUNDS.maxGroundY,
        );
        second.position.x = clamp(second.position.x, BOUNDS.minX, BOUNDS.maxX);
        second.position.groundY = clamp(
          second.position.groundY,
          BOUNDS.minGroundY,
          BOUNDS.maxGroundY,
        );
      }
    }
  }

  private updateWave(dt: number): void {
    if (this.enemies.length > 0) {
      return;
    }

    this.waveTimer -= dt;

    if (this.waveTimer <= 0) {
      this.spawnWave();
    }
  }

  private spawnWave(): void {
    this.waveNumber += 1;
    this.waveTimer = WAVE_PAUSE;

    const extraPairs = Math.min(2, Math.floor((this.waveNumber - 1) / 2));

    this.enemies.push(new Enemy("basic", 130, 370));
    this.enemies.push(new Enemy("fast", 830, 470));

    for (let index = 0; index < extraPairs; index += 1) {
      this.enemies.push(new Enemy("basic", 110 + index * 50, 330));
      this.enemies.push(new Enemy("fast", 850 - index * 50, 500));
    }
  }

  private resolveAttack(spec: AttackSpec): boolean {
    let hitAny = false;

    for (const enemy of [this.dummy, ...this.enemies]) {
      const hit =
        spec.shape === "radial"
          ? this.radialHits(spec, enemy)
          : this.meleeHits(spec, enemy);

      if (hit && this.applyEnemyHit(enemy, spec)) {
        hitAny = true;
      }
    }

    return hitAny;
  }

  private applyEnemyHit(enemy: Enemy, spec: AttackSpec): boolean {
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

  private drawSparks(): void {
    const { ctx } = this;

    for (const spark of this.sparks) {
      ctx.globalAlpha = Math.max(0, spark.life / spark.maxLife);
      ctx.fillStyle = spark.color;
      ctx.fillRect(spark.x, spark.y, spark.size, spark.size);
    }

    ctx.globalAlpha = 1;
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

    this.syncMuteBadge();

    for (const keyCap of this.keyCaps) {
      const held = keyCap.codes.some((code) => this.input.isCodeHeld(code));

      if (held !== keyCap.held) {
        keyCap.held = held;
        keyCap.element.classList.toggle("is-held", held);
      }
    }
  }

  private syncMuteBadge(): void {
    this.muteIndicator.classList.toggle("is-hidden", !this.sound.muted);
  }

  private render(): void {
    const { ctx } = this;
    const width = this.canvas.width;
    const height = this.canvas.height;

    ctx.clearRect(0, 0, width, height);
    ctx.save();

    if (this.shakeTimer > 0) {
      const amplitude = SHAKE_AMPLITUDE * (this.shakeTimer / SHAKE_DURATION);
      ctx.translate(
        (Math.random() * 2 - 1) * amplitude,
        (Math.random() * 2 - 1) * amplitude,
      );
    }

    this.drawBackground(width, height);

    const actors: DrawableActor[] = [this.player, this.dummy, ...this.enemies];
    actors.sort(
      (first, second) =>
        first.position.groundY - second.position.groundY ||
        first.position.x - second.position.x,
    );

    for (const actor of actors) {
      this.drawShadow(actor);
      this.drawActor(actor);
    }

    this.drawSparks();
    ctx.restore();
  }

  private drawBackground(width: number, height: number): void {
    const { ctx } = this;

    ctx.fillStyle = "#101a2e";
    ctx.fillRect(0, 0, width, HORIZON_Y);

    ctx.fillStyle = "#16213a";

    for (let index = 0; index < BUILDINGS.length; index += 1) {
      const x = BUILDINGS[index] ?? 0;
      const buildingHeight = 40 + (index % 4) * 22;
      ctx.fillRect(x, HORIZON_Y - buildingHeight, 70, buildingHeight);
    }

    ctx.fillStyle = "#2b3446";
    ctx.fillRect(0, HORIZON_Y, width, height - HORIZON_Y);

    ctx.fillStyle = "#3b4658";
    ctx.fillRect(0, HORIZON_Y, width, 12);

    ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
    ctx.lineWidth = 2;

    for (let y = HORIZON_Y + 40; y < height; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  }

  private drawShadow(actor: DrawableActor): void {
    const { ctx } = this;
    const radiusX = actor.bodyWidth * 0.62;

    ctx.beginPath();
    ctx.ellipse(
      actor.position.x,
      actor.position.groundY,
      radiusX,
      10,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.fill();
  }

  private drawActor(actor: DrawableActor): void {
    if (actor instanceof Player) {
      this.drawPlayer(actor);
    } else {
      this.drawEnemy(actor);
    }
  }

  private drawPlayer(player: Player): void {
    const { ctx } = this;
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

      if (player.facing === "left") {
        ctx.save();
        ctx.translate(player.position.x, 0);
        ctx.scale(-1, 1);
        ctx.translate(-player.position.x, 0);
        ctx.drawImage(
          image,
          rect.sx,
          rect.sy,
          rect.sw,
          rect.sh,
          x,
          y,
          width,
          height,
        );
        ctx.restore();
      } else {
        ctx.drawImage(
          image,
          rect.sx,
          rect.sy,
          rect.sw,
          rect.sh,
          x,
          y,
          width,
          height,
        );
      }

      if (player.specialTimer > 0) {
        ctx.fillStyle = "rgba(165, 180, 252, 0.4)";
        ctx.fillRect(x, y, width, height);
      }

      return;
    }

    const width = player.bodyWidth;
    const height = player.bodyHeight;
    const x = player.position.x - width / 2;
    const y = bottomY - height;

    ctx.fillStyle = player.specialTimer > 0 ? "#a5b4fc" : "#4da3ff";
    ctx.fillRect(x, y, width, height);

    ctx.fillStyle = "#2d6fd1";
    ctx.fillRect(x, y, width, 18);

    ctx.fillStyle = "#e8f4ff";
    const eyeX = player.facing === "right" ? x + width - 14 : x + 8;
    ctx.fillRect(eyeX, y + 6, 7, 6);
  }

  private drawEnemy(enemy: Enemy): void {
    const { ctx } = this;
    const sprites = this.enemySprites;
    const bottomY = enemy.position.groundY - enemy.position.elevation;
    const tint = enemy.tank ? 0.72 : 1;

    if (!sprites) {
      const width = enemy.bodyWidth;
      const height = enemy.bodyHeight;
      const x = enemy.position.x - width / 2;
      const baseY = enemy.position.groundY;

      if (enemy.state === "lying") {
        const downWidth = width * 1.4;
        const downHeight = 24;
        ctx.fillStyle = darken(
          enemy.kind === "fast" ? "#b06a24" : "#9c3f3f",
          tint,
        );
        ctx.fillRect(
          enemy.position.x - downWidth / 2,
          baseY - downHeight,
          downWidth,
          downHeight,
        );
        return;
      }

      const y = baseY - height;
      ctx.fillStyle = darken(
        enemy.state === "stagger"
          ? "#f7c873"
          : enemy.kind === "fast"
            ? "#f2a541"
            : "#e05d5d",
        tint,
      );
      ctx.fillRect(x, y, width, height);

      ctx.fillStyle = darken(
        enemy.kind === "fast" ? "#a86b18" : "#a33b3b",
        tint,
      );
      ctx.fillRect(x, y, width, 16);

      ctx.fillStyle = darken("#1b0d0d", tint);
      const eyeX = enemy.facing === "right" ? x + width - 13 : x + 7;
      ctx.fillRect(eyeX, y + 5, 6, 6);
      return;
    }

    const frame = this.resolveEnemyFrame(enemy, sprites);
    const scale = enemy.bodyHeight / sprites.refHeight;
    const width = frame.rect.sw * scale;
    const height = frame.rect.sh * scale;
    const x = enemy.position.x - width / 2;
    const y = bottomY - height;

    if (enemy.tank) {
      ctx.filter = "brightness(0.72)";
    }

    if (enemy.facing === "left") {
      ctx.save();
      ctx.translate(enemy.position.x, 0);
      ctx.scale(-1, 1);
      ctx.translate(-enemy.position.x, 0);
      ctx.drawImage(
        frame.image,
        frame.rect.sx,
        frame.rect.sy,
        frame.rect.sw,
        frame.rect.sh,
        x,
        y,
        width,
        height,
      );
      ctx.restore();
    } else {
      ctx.drawImage(
        frame.image,
        frame.rect.sx,
        frame.rect.sy,
        frame.rect.sw,
        frame.rect.sh,
        x,
        y,
        width,
        height,
      );
    }

    ctx.filter = "none";
  }

  private resolveEnemyFrame(
    enemy: Enemy,
    sprites: EnemySprites,
  ): { image: HTMLImageElement; rect: PoseRect } {
    const main = sprites.main;
    const knock = sprites.knockdown;
    const mainFrame = (
      index: number,
    ): { image: HTMLImageElement; rect: PoseRect } => ({
      image: main.image,
      rect: main.rects[index] ?? main.rects[0] ?? EMPTY_RECT,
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
    ): { image: HTMLImageElement; rect: PoseRect } =>
      frameIndexAt(enemy.animTime * 1000, ENEMY_ANIM_FRAME_MS, 2) === 0
        ? first
        : second;

    switch (enemy.state) {
      case "chase":
        return enemy.moving
          ? alternate(mainFrame(0), mainFrame(1))
          : mainFrame(0);
      case "attack":
        return mainFrame(3);
      case "stagger":
        return alternate(mainFrame(4), knockFrame(0, mainFrame(4)));
      case "air":
        return alternate(knockFrame(1, mainFrame(4)), knockFrame(2, mainFrame(4)));
      case "lying":
        return knockFrame(3, mainFrame(4));
      case "gettingUp":
        return knockFrame(4, mainFrame(4));
      default:
        return mainFrame(0);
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
