# Implementation Plan: Sprites de enemigos, derribo, HUD de vida y audio retro

**Branch**: `005-enemy-sprites-knockdown-audio` | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/005-enemy-sprites-knockdown-audio/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command; its definition describes the execution workflow.

**Command Input (considerado)**: "Mantener arquitectura pura en Vite, TypeScript, HTML5 Canvas y Web Audio API nativa sin dependencias externas."

## Summary

Ampliar la arquitectura existente (Vite + TS estricto + Canvas 2D + Web Audio nativa, cero
dependencias de runtime) en cuatro frentes: (1) `SpriteSheetLoader` carga dos hojas nuevas
opcionales `enemy1.png` y `enemy1_knockdown.png` (ambas 1×5, 2688×1512) con escaneo alfa y
anclaje en los pies, y `GameEngine.drawEnemy` resuelve el cuadro por estado con flipX hacia
Mario, degradando a solo `enemy1.png` o al render procedural actual; (2) `Enemy` reemplaza el
estado `knockback` por la máquina `stagger` (0.25 s por golpe 1-6, sin desplazamiento) /
`air` (parábola con retroceso) / `lying` (1.5 s) / `gettingUp` (0.4 s) con invulnerabilidad
en vuelo/tirado/levantándose y muerte sin gettingUp; `AttackSpec.knockdown` comunica los
derribos (finisher, patada aérea, empuje, especial) desde `Player` y `GameEngine`; (3) HUD
DOM superior con barra de vida actual/máxima del último enemigo golpeado + variante tanque
(~1/3, vida ×2, tinte oscuro vía `ctx.filter`); (4) `SoundSynth` gana ~10 efectos
sintetizados (ligero/medio/remate, derribo, caída, patada aérea, empuje, bloqueo, daño propio,
derrota) + mute `M` con indicador, y `GameEngine` añade chispas de impacto, hit-stop ~45 ms y
screen shake solo en derribos.

Enfoque técnico: extensión de tipos existentes (`EnemyState`, `AttackSpec`, nuevos
`EnemySprites`/`Spark` sin clases nuevas); reloj de animación `animTime` en `Enemy` con reset
por `animKey` (patrón de `Player` de la spec 004); `receiveHit` pasa a devolver `boolean`
(aplicado) para que el motor dispare sonidos/chispas/HUD solo en impactos reales y la
invulnerabilidad sea verificable; constitución **v4.0.0** (enmienda CAMBIO MAYOR ratificada
en este comando, decisión Q1=A) permite sprites PNG de enemigos con fallback geométrico.

## Technical Context

**Language/Version**: TypeScript 5.6 con `strict: true` (sin tipos implícitos)

**Primary Dependencies**: Vite 5.4 (solo dev/build); cero dependencias de runtime; Canvas 2D nativo; Web Audio API nativa

**Storage**: N/A — sin persistencia; assets estáticos PNG en `public/sprites/` (2 nuevos: `enemy1.png`, `enemy1_knockdown.png`, 2688×1512 RGBA, 1 fila × 5 columnas, celdas de 537.6 px)

**Testing**: Vitest (solo devDependency — constitución Principio I) con tests en `tests/unit/`; verificación = `npm run typecheck`, `npm test` (`vitest run`), `npm run build` y validación manual guiada por [quickstart.md](./quickstart.md)

**Target Platform**: Navegador de escritorio reciente (Chromium, Firefox, Safari); aplicación 100% estática

**Project Type**: Web game (frontend único, sin backend)

**Performance Goals**: 60 fps sostenidos; escaneo alfa de 2 sheets (~16 M px) una sola vez al arrancar (`Promise.allSettled` en paralelo); hit-stop = saltar `update(dt)` ~45 ms (coste cero); chispas = array de ≤ ~40 partículas con `fillRect`

**Constraints**: Constitución v4.0.0 — TS estricto + Canvas 2D + CSS puro + Vite; Web Audio API nativa sin archivos de audio; lógica confinada a `GameEngine`, `Player`, `Enemy`, `InputHandler`, `SoundSynth`, `SpriteSheetLoader` y `types`; arte de protagonista y enemigos = sprites PNG con fallback geométrico; **hitboxes de ataque NO dibujadas** (chispas = partículas, no hitboxes); sin librerías, motores ni backend; sin etiquetas `<img>`/`<audio>`/`<video>` en el código

**Scale/Scope**: 1 jugador, 2 nuevas hojas enemigas (10 cuadros), 6 estados de enemigo, 10 categorías de audio, 1 tecla nueva (M); archivos: `src/` → 7 modificados (`SpriteSheetLoader`, `Enemy`, `GameEngine`, `SoundSynth`, `InputHandler`, `main.ts`, `types.ts`) + `Player`/`index.html`/`styles.css` menores + tests (1 nuevo); contrato: 3 archivos en `contracts/`

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Gate (Constitución v4.0.0) | Estado | Evidencia |
|---|---|---|
| I. Frontend estricto TS/Canvas/CSS/Vite | PASS | Sin dependencias nuevas; audio vía Web Audio API nativa (no archivos); CSS solo para la barra de vida enemiga y el badge de mute |
| II. Runtime sin backend ni motores | PASS | Carga de PNG same-origin con `Image()` + canvas offscreen (mismo patrón); efectos por osciladores `OscillatorNode` + ruido con `AudioBuffer`; sin red ni persistencia |
| III. Arte geométrico con sprites del proyecto (enmienda **4.0.0**) | PASS | Los 2 PNG nuevos son sprites de **enemigos** en `public/sprites/` (asset binario permitido tras la enmienda ratificada en este comando, Q1=A); fallback rectangular conservado para ambos (FR-007); fondo/sombras/HUD siguen geométricos; **las hitboxes de ataque NO se dibujan** (chispas = partículas) |
| IV. Desacoplamiento en clases limpias | PASS | `SpriteSheetLoader` único punto de carga/recorte (ampliado, no duplicado); máquina de estados y reloj de animación en `Enemy`; efectos en `SoundSynth`; partículas/hit-stop/shake/HUD en `GameEngine`; tecla en `InputHandler`; `main.ts` solo ensambla; **sin clases nuevas** (solo interfaces/tipos en `types.ts`) |
| V. Simplicidad y YAGNI | PASS | Sin librerías de estados (switch existente ampliado); `boolean` de retorno en `receiveHit` en vez de eventos; array plano de `Spark` en vez de sistema de partículas; `ctx.filter` para tinte en vez de offscreen extra; sin modos de depuración |
| Compuertas de calidad | PASS previsto | `npm run typecheck` y `npm run build` en cada tarea; verificación de fallback de **ambas** hojas enemigas (quickstart V8); revisión sin `<img>`/`<audio>`/`<video>`; sin hitboxes dibujadas; tests verdes (32 existentes + nuevos) |

**Gate failures**: el Principio III original (v3.0.0) **sí** entraba en conflicto
(sprites de enemigos prohibidos); resuelto con la **enmienda 4.0.0 (CAMBIO MAYOR)**
ratificada por el usuario durante este `/speckit.plan` (pregunta Q1=A). El gate vigente
exige exactamente lo que esta feature entrega.

### Re-check post-diseño (tras Phase 1)

Vuelta a evaluar los gates con `research.md`, `data-model.md`, `contracts/` y
`quickstart.md` sobre la mesa:

- **I / II / PASS**: sin dependencias ni red; audio 100 % sintetizado (R8); 2 PNG new
  enemigos con carga `Image()` + escaneo alfa (R1); contratos `enemy-sprites.md` y
  `combat-feedback.md` fijan degradación y verificación manual.
- **III**: PASS — `enemy-sprites.md` detalla la matriz de degradación (knockdown ausente →
  main; ambas ausentes → procedural) y el quickstart V8 la prueba renombrando hojas;
  constitución ya actualizada a v4.0.0 en este comando.
- **IV**: PASS — `loadEnemySheets`/`createEnemySprites`/`scanCells` confinados en
  `SpriteSheetLoader` (R1); máquina de estados + `animTime` en `Enemy` (R2);
  `resolveAttack`/`applyEnemyHit`/`drawEnemy`/HUD/chispas en `GameEngine` (R3/R4/R7);
  10 efectos + mute en `SoundSynth` (R8); `KeyM` en `InputHandler` (R9); sin lógica en
  `main.ts` más allá del ensamblaje de 2 promises.
- **V**: PASS — `boolean` de `receiveHit` (R3); array `Spark` plano (R7); `ctx.filter`
  para tinte (R6); sin eventos/observadores nuevos; se reutiliza `frameIndexAt` y el
  patrón `animTime` ya probado en 004.
- **Compuertas**: quickstart §3 fija typecheck+build+tests, fallback de ambas hojas,
  "cero hitboxes dibujadas" y confinamiento antes de dar por completa la tarea.

Sin gates fallidos tras el diseño → **Complexity Tracking sin justificaciones
pendientes**. El diseño es ejecutable por `/speckit.tasks`.

## Project Structure

### Documentation (this feature)

```text
specs/005-enemy-sprites-knockdown-audio/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
│   ├── enemy-sprites.md         # Hojas enemigas, estados→cuadros, flipX, escala, degradación
│   ├── knockdown-lifecycle.md   # stagger/air/lying/gettingUp, invulnerabilidad, muerte
│   └── combat-feedback.md       # HUD barra enemiga, tanques, 10 audio, M, chispas, hit-stop/shake
├── spec.md              # Feature specification (4 US / 17 FR / 7 SC)
├── checklists/
│   └── requirements.md  # Checklist de calidad del spec (16/16)
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
public/sprites/
├── mario_combat1.png / mario_combat2.png / mario_walk_run.png   # sin cambios
├── enemy1.png               # NUEVO: 2688×1512, 1×5 → [0] idle, [1] walk1, [2] walk2,
│                            #   [3] punch, [4] hurt1
└── enemy1_knockdown.png     # NUEVO: 2688×1512, 1×5 → [0] hurt2, [1] airKnockback1,
                             #   [2] airKnockback2, [3] lyingDown, [4] gettingUp
src/
├── main.ts                # + 2 promises en Promise.allSettled; createEnemySprites en ensamblaje
├── SpriteSheetLoader.ts   # + loadEnemyMain, loadEnemyKnockdown, createEnemySprites
│                          #   (degradación elegante), refHeight para escala por tipo
├── Enemy.ts               # + estados stagger/air/lying/gettingUp (quita knockback),
│                          #   STAGGER/LYING/GETTING_UP durations, elevación/vy del vuelo,
│                          #   animTime/animKey, moving, tank (vida×2), facing siempre a Mario,
│                          #   receiveHit → boolean (invulnerable = false), isRemovable
├── GameEngine.ts          # + enemySprites, drawEnemy con cuadros/flipX/tinte/fallback,
│                          #   applyEnemyHit (daño+sonido+chispas+HUD+derrota+derribo),
│                          #   hudEnemy + updateHud barra DOM, sparks[], hitStopTimer,
│                          #   shakeTimer, consumeMute, playLand al transair→lying
├── SoundSynth.ts          # + muted/toggleMute, playHitLight/Medium/Heavy, playKnockdown,
│                          #   playLand, playJumpKick, playShove, playBlock,
│                          #   playEnemyDefeat, helper noise() privado
├── InputHandler.ts        # + KeyM, mutePressed, consumeMute()
├── Player.ts              # + AttackSpec.knockdown en punch (finisher) y special;
│                          #   updateSustained marca knockdown en jumpKick/dashShove
├── types.ts               # + EnemyState ampliado, AttackSpec.knockdown,
│                          #   EnemySpriteSheet, EnemySprites, Spark
├── index.html             # + bloque #enemy-hud (barra), badge #mute-indicator,
│                          #   grupo de teclas M en el panel
└── styles.css             # + .health--enemy (color de relleno), .is-hidden local,
                           #   .mute-indicator
tests/
└── enemy-knockdown.test.ts  # NUEVO: máquina stagger/air/lying/gettingUp, invulnerabilidad,
                             #   muerte sin gettingUp, tanque ×2, retorno boolean de receiveHit
```

**Structure Decision**: proyecto único (frontend estático) — se conserva el árbol
`src/` plano y el patrón de clases existente (sin archivos de lógica nuevos: solo se
amplían los 7 módulos confinados + 3 archivos de estilo/markup menores). No se crean
clases nuevas (solo interfaces `EnemySprites`/`Spark` en `types.ts`, que no es clase).

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

Sin violaciones: la constitución vigente (v4.0.0) ya incorpora la enmienda ratificada
en este comando; ningún gate requiere justificación.
