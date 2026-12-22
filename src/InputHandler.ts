export type Action =
  | "left"
  | "right"
  | "up"
  | "down"
  | "punch"
  | "jump"
  | "special"
  | "block"
  | "restart";

const ACTION_KEYS: Record<Action, readonly string[]> = {
  left: ["KeyA"],
  right: ["KeyD"],
  up: ["KeyW"],
  down: ["KeyS"],
  punch: ["KeyO"],
  jump: ["KeyJ"],
  special: ["KeyC"],
  block: ["KeyK"],
  restart: ["Enter"],
};

const MAPPED_CODES = new Set<string>([
  "KeyA",
  "KeyD",
  "KeyW",
  "KeyS",
  "KeyO",
  "KeyJ",
  "KeyC",
  "KeyK",
  "KeyM",
  "KeyP",
  "Enter",
]);

const DOUBLE_TAP_MS = 260;

type RunSide = "left" | "right";

export class InputHandler {
  private readonly held = new Set<string>();
  private punchPresses = 0;
  private jumpPressed = false;
  private specialPressed = false;
  private restartPressed = false;
  private pausePressed = false;
  private mutePressed = false;
  private runSide: RunSide | null = null;
  private readonly lastTapTime = new Map<string, number>();

  constructor() {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    document.addEventListener("visibilitychange", this.onVisibilityChange);
  }

  isHeld(action: Action): boolean {
    return ACTION_KEYS[action].some((code) => this.held.has(code));
  }

  isCodeHeld(code: string): boolean {
    return this.held.has(code);
  }

  isRunning(): boolean {
    return this.runSide !== null;
  }

  axisX(): number {
    const left = this.isHeld("left") ? 1 : 0;
    const right = this.isHeld("right") ? 1 : 0;
    return right - left;
  }

  axisY(): number {
    const up = this.isHeld("up") ? 1 : 0;
    const down = this.isHeld("down") ? 1 : 0;
    return down - up;
  }

  consumePunches(): number {
    const presses = this.punchPresses;
    this.punchPresses = 0;
    return presses;
  }

  consumeJump(): boolean {
    const pressed = this.jumpPressed;
    this.jumpPressed = false;
    return pressed;
  }

  consumeSpecial(): boolean {
    const pressed = this.specialPressed;
    this.specialPressed = false;
    return pressed;
  }

  consumeRestart(): boolean {
    const pressed = this.restartPressed;
    this.restartPressed = false;
    return pressed;
  }

  consumePause(): boolean {
    const pressed = this.pausePressed;
    this.pausePressed = false;
    return pressed;
  }

  consumeMute(): boolean {
    const pressed = this.mutePressed;
    this.mutePressed = false;
    return pressed;
  }

  private registerDirectionTap(side: RunSide): void {
    const now = performance.now();
    const last = this.lastTapTime.get(side) ?? -Infinity;

    if (this.runSide !== null && this.runSide !== side) {
      this.runSide = null;
    }

    if (now - last <= DOUBLE_TAP_MS) {
      this.runSide = side;
    }

    this.lastTapTime.set(side, now);
  }

  private releaseDirection(side: RunSide): void {
    if (this.runSide === side) {
      this.runSide = null;
    }
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (!MAPPED_CODES.has(event.code)) {
      return;
    }

    event.preventDefault();

    if (event.repeat) {
      return;
    }

    this.held.add(event.code);

    switch (event.code) {
      case "KeyA":
        this.registerDirectionTap("left");
        break;
      case "KeyD":
        this.registerDirectionTap("right");
        break;
      case "KeyO":
        this.punchPresses += 1;
        break;
      case "KeyJ":
        this.jumpPressed = true;
        break;
      case "KeyC":
        this.specialPressed = true;
        break;
      case "KeyP":
        this.pausePressed = true;
        break;
      case "KeyM":
        this.mutePressed = true;
        break;
      case "Enter":
        this.restartPressed = true;
        break;
      default:
        break;
    }
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    if (!MAPPED_CODES.has(event.code)) {
      return;
    }

    event.preventDefault();
    this.held.delete(event.code);

    if (event.code === "KeyA") {
      this.releaseDirection("left");
    } else if (event.code === "KeyD") {
      this.releaseDirection("right");
    }
  };

  private readonly onBlur = (): void => {
    this.clearHeld();
  };

  private readonly onVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearHeld();
    }
  };

  private clearHeld(): void {
    this.held.clear();
    this.punchPresses = 0;
    this.jumpPressed = false;
    this.specialPressed = false;
    this.pausePressed = false;
    this.mutePressed = false;
    this.runSide = null;
    this.lastTapTime.clear();
  }
}
