import { GameEngine } from "./GameEngine";
import { InputHandler } from "./InputHandler";
import { SoundSynth } from "./SoundSynth";
import { SpriteSheetLoader } from "./SpriteSheetLoader";

const canvas = document.querySelector<HTMLCanvasElement>("#game-canvas");

if (!canvas) {
  throw new Error("No se encontró el canvas del juego");
}

async function boot(target: HTMLCanvasElement): Promise<void> {
  const [
    firstSheet,
    secondSheet,
    thirdSheet,
    enemyMainSheet,
    enemyKnockdownSheet,
  ] = await Promise.allSettled([
    SpriteSheetLoader.loadSheet1(),
    SpriteSheetLoader.loadSheet2(),
    SpriteSheetLoader.loadSheet3(),
    SpriteSheetLoader.loadEnemyMain(),
    SpriteSheetLoader.loadEnemyKnockdown(),
  ]);
  const spriteSet = SpriteSheetLoader.createSpriteSet(
    firstSheet,
    secondSheet,
    thirdSheet,
  );
  const enemySprites = SpriteSheetLoader.createEnemySprites(
    enemyMainSheet,
    enemyKnockdownSheet,
  );
  const engine = new GameEngine(
    target,
    new InputHandler(),
    new SoundSynth(),
    spriteSet,
    enemySprites,
  );
  engine.start();
}

void boot(canvas);
