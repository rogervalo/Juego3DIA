import { GameEngine } from "./GameEngine";
import { InputHandler } from "./InputHandler";
import { Renderer } from "./Renderer";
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
    enemyWalkSheet,
    enemyCombatSheet,
    enemyKnockdownSheet,
    zoneBgsResult,
    propsResult,
  ] = await Promise.allSettled([
    SpriteSheetLoader.loadSheet1(),
    SpriteSheetLoader.loadSheet2(),
    SpriteSheetLoader.loadSheet3(),
    SpriteSheetLoader.loadEnemyWalk(),
    SpriteSheetLoader.loadEnemyCombat(),
    SpriteSheetLoader.loadEnemyKnockdown(),
    SpriteSheetLoader.loadZoneBackgrounds(),
    SpriteSheetLoader.loadPropsSheet(),
  ]);

  const spriteSet = SpriteSheetLoader.createSpriteSet(
    firstSheet,
    secondSheet,
    thirdSheet,
  );
  const enemySprites = SpriteSheetLoader.createEnemySprites(
    enemyWalkSheet,
    enemyCombatSheet,
    enemyKnockdownSheet,
  );
  const zoneStreets = SpriteSheetLoader.createZoneTextures(zoneBgsResult);
  const propsSheet = SpriteSheetLoader.createPropsSheet(propsResult);

  const renderer = await Renderer.create(target, zoneStreets);

  const engine = new GameEngine(
    target,
    renderer,
    new InputHandler(),
    new SoundSynth(),
    spriteSet,
    enemySprites,
    propsSheet,
  );
  engine.start();
}

void boot(canvas);
