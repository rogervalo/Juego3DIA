# Implementation Plan: Animación de caminata/carrera y combo con hit-confirm

**Branch**: `004-walk-run-hitconfirm-combo` | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/004-walk-run-hitconfirm-combo/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command; its definition describes the execution workflow.

**Command Input (considerado)**: "Mantener la arquitectura actual del proyecto con Vite, TypeScript y HTML5 Canvas puro. Ampliar el cargador de sprites existente para soportar el ciclo multi-frame de caminata/carrera desde `public/sprites/mario_walk_run.png`, actualizar la máquina de estados de combate con una bandera `hitConfirmed` para controlar el avance del combo de 7 golpes entre múltiples enemigos, y desactivar el dibujo de debug de las hitboxes."

## Summary

Ampliar la arquitectura existente (Vite + TS estricto + Canvas 2D puro, sin dependencias
nuevas) en tres frentes: (1) el cargador `SpriteSheetLoader` carga una tercera hoja
opcional `mario_walk_run.png` (1×6) y expone clips de animación multi-frame para
caminata (cuadros 0-3 @110 ms) y carrera (cuadros 4-5 del sheet nuevo + cuadro 0 de
`mario_combat2.png` @90 ms), con degradación elegante si la hoja falta; (2) `Player`
gana la bandera `hitConfirmed` y la regla de avance condicionada del combo de 7 golpes
(avanza solo si el golpe anterior impactó; whiff → jab; impacto a otro enemigo dentro
de la ventana continúa la cadena); (3) `GameEngine` elimina el dibujo de hitboxes de
ataque y toda la maquinaria visual que queda huérfana (arrays de ataques, visual
sostenido, spawn de hitbox enemiga), conservando intacta la lógica de daño.

Enfoque técnico: extensión de `SpriteSet` con `animations` (clips `{frameMs, scale,
frames[]}`) sin librerías de estados; reloj de animación `animTime` en `Player` con
reset al cambiar de pose; selección de cuadro por `frameIndexAt` (función pura
testeable) en `drawPlayer`; `hitConfirmed` como bandera pública escrita por
`GameEngine.resolveAttack` (solo melee del combo) y leída por `Player.punch()` para
elegir el paso; constitución v3.0.0 (enmienda ya ratificada) exige que las hitboxes
NO se dibujen en renderizado normal.

## Technical Context

**Language/Version**: TypeScript 5.6 con `strict: true` (sin tipos implícitos)

**Primary Dependencies**: Vite 5.4 (solo dev/build); cero dependencias de runtime; Canvas 2D nativo

**Storage**: N/A — sin persistencia; assets estáticos PNG en `public/sprites/` (3.º asset: `mario_walk_run.png`, 2986×1280, 1 fila × 6 columnas, RGBA)

**Testing**: Vitest (solo devDependency — constitución Principio I) con tests en `tests/unit/`; verificación = `npm run typecheck`, `npm test` (`vitest run`), `npm run build` y validación manual guiada por [quickstart.md](./quickstart.md)

**Target Platform**: Navegador de escritorio reciente (Chromium, Firefox, Safari); aplicación 100% estática

**Project Type**: Web game (frontend único, sin backend)

**Performance Goals**: 60 fps sostenidos; escaneo alfa del 3.º sheet una sola vez (~3,8 M px < 50 ms); el bucle de animación añade solo `drawImage` (mismo coste por frame que hoy)

**Constraints**: Constitución v3.0.0 — TS estricto + Canvas 2D + CSS puro + Vite; lógica confinada a `GameEngine`, `Player`, `Enemy`, `InputHandler`, `SoundSynth` y `SpriteSheetLoader`; arte del protagonista = sprites PNG con fallback rectangular; **hitboxes de ataque NO dibujadas en renderizado normal** (enmienda 3.0.0); sin librerías, motores ni backend; sin etiquetas `<img>`/`<audio>`/`<video>` en el código

**Scale/Scope**: 1 jugador, 15 poses + 2 clips multi-frame (4 y 3 cuadros), 7 pasos de combo con hit-confirm, 0 teclas nuevas; archivos: `src/` → 5 modificados (`SpriteSheetLoader`, `Player`, `GameEngine`, `main.ts`, `types.ts`) + tests (1 actualizado, 2 nuevos); `index.html`/`styles.css`/`InputHandler`/`Enemy`/`SoundSynth` sin cambios

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Gate (Constitución v3.0.0) | Estado | Evidencia |
|---|---|---|
| I. Frontend estricto TS/Canvas/CSS/Vite | PASS | Sin dependencias nuevas; cambios en TS estricto; sin tocar CSS (sin grupos de teclas nuevos) |
| II. Runtime sin backend ni motores | PASS | Carga de PNG same-origin con `Image()` + canvas offscreen; audio vía `SoundSynth` existente; sin red ni persistencia |
| III. Arte geométrico con sprites del protagonista (enmienda 3.0.0) | PASS | El 3.er PNG es un sprite del protagonista en `public/sprites/` (asset binario permitido); fallback rectangular conservado + degradación elegante del sheet3 (FR-010); **las hitboxes de ataque NO se dibujan** (nuevo mandato del gate de calidad) |
| IV. Desacoplamiento en clases limpias | PASS | `SpriteSheetLoader` sigue siendo el único punto de carga/recorte (se amplía, no se duplica); reloj de animación y combo en `Player`; coordinación/dibujo en `GameEngine`; `main.ts` solo ensambla; sin lógica en archivos nuevos |
| V. Simplicidad y YAGNI | PASS | Sin librerías de estados; extensión de tipos existentes (`AnimationClip`); la bandera `hitConfirmed` sustituye lógica en lugar de añadirla; se **elimina** código visual muerto en vez de apagarlo con flags; sin modos de depuración especulativos |
| Compuertas de calidad | PASS previsto | `npm run typecheck` y `npm run build` en cada tarea; verificación explícita de que no quedan `fillRect`/`strokeRect` de hitboxes de ataque; revisión sin `<img>`/`<audio>`/`<video>`; tests verdes |

**Gate failures**: ninguno. El conflicto con el Principio III original quedó
resuelto con la **enmienda 3.0.0 (CAMBIO MAYOR)** ratificada por el usuario durante
`/speckit.specify` (decisión Q3=A), por lo que el gate vigente exige exactamente lo
que esta feature entrega: no dibujar hitboxes de ataque.

### Re-check post-diseño (tras Phase 1)

Vuelta a evaluar los gates con `research.md`, `data-model.md`, `contracts/` y
`quickstart.md` sobre la mesa:

- **I / II / III**: PASS — sin dependencias ni red; único asset añadido = el PNG del
  protagonista; degradación del sheet3 documentada en el contrato de animaciones;
  contrato `hitbox-visibility.md` fija "cero rectángulos de ataque" como verificación
  manual del quickstart (V5).
- **IV**: PASS — `loadSheet3`/`scanCells`/`frameIndexAt` confinados en
  `SpriteSheetLoader` (R1/R4); `Player` conserva combo y reloj de animación (R3/R5);
  `GameEngine` solo resuelve golpes y dibuja (R7); sin lógica nueva en `main.ts`.
- **V**: PASS — clips de animación en vez de pseudo-poses (R1); una bandera en vez de
  una máquina de estados nueva (R5); eliminación de maquinaria visual muerta (R6);
  sin toggle de debug (supuesto del spec).
- **Compuertas**: quickstart §3 fija typecheck+build+tests y la revisión de "cero
  hitboxes dibujadas" antes de dar por completa la tarea.

Sin gates fallidos tras el diseño → **Complexity Tracking sin justificaciones
pendientes**. El diseño es ejecutable por `/speckit.tasks`.

## Project Structure

### Documentation (this feature)

```text
specs/004-walk-run-hitconfirm-combo/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
│   ├── sprite-animations.md   # Hoja3 + clips multi-frame (delta de sprite-sheets.md)
│   ├── combo-hit-confirm.md   # Protocolo hitConfirmed del combo terrestre
│   └── hitbox-visibility.md   # Cero hitboxes de ataque dibujadas (supera ui-input §3)
├── spec.md              # Feature specification
├── checklists/
│   └── requirements.md  # Checklist de calidad del spec
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
public/sprites/
├── mario_combat1.png      # sin cambios: 2 filas × 5 columnas (poses estáticas)
├── mario_combat2.png      # sin cambios: 1 fila × 5 columnas; su cuadro [0] (run)
│                          #   se reutiliza en el clip de carrera
└── mario_walk_run.png     # NUEVO (ya en repo): 1 fila × 6 columnas,
                           #   [0-3] caminata, [4-5] carrera
src/
├── main.ts                # + loadSheet3 en Promise.allSettled; createSpriteSet(3 args)
├── SpriteSheetLoader.ts   # + loadSheet3, scanCells (generaliza scanPoses),
│                          #   createSpriteSet(first, second, third?), frameIndexAt;
│                          #   animations con degradación elegante (third opcional)
├── Player.ts              # + hitConfirmed, animTime/animPose (reloj de animación);
│                          #   punch() avanza solo si comboTimer>0 && hitConfirmed;
│                          #   reset de hitConfirmed en daño y expiración de ventana
├── GameEngine.ts          # - drawAttacks, attacks, updateAttacks,
│                          #   spawnEnemyAttackHitbox, sustainedVisual, ActiveAttack;
│                          #   resolveAttack → boolean; punch confirma hitConfirmed;
│                          #   drawPlayer con clip de animación (frameIndexAt)
├── types.ts               # + SpriteSet.animations, AnimationClip, SpriteFrame;
│                          #   - AttackSpec.duration (huérfano tras R6)
├── Enemy.ts               # sin cambios
├── InputHandler.ts        # sin cambios (sin teclas nuevas)
├── SoundSynth.ts          # sin cambios
└── styles.css             # sin cambios
tests/
├── player-combo.test.ts   # ACTUALIZAR: inyectar hitConfirmed=true entre pulsaciones
│                          #   para simular el resolve del motor
├── player-hitconfirm.test.ts  # NUEVO: whiff→jab, hit→avance, resets, finisher
└── player-anim.test.ts    # NUEVO: animTime reset por pose + frameIndexAt
```

**Structure Decision**: proyecto único (frontend estático) — se conserva el árbol
`src/` plano; no se crean directorios nuevos más allá de `specs/004-walk-run-hitconfirm-combo/contracts/`
y los dos archivos de test nuevos. `index.html` no cambia (sin controles nuevos).

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

Sin violaciones: la constitución vigente (v3.0.0) ya incorpora la enmienda
ratificada en la fase de specify; ningún gate requiere justificación.
