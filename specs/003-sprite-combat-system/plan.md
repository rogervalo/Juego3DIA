# Implementation Plan: Sprites del protagonista y sistema de combate estilo Final Fight

**Branch**: `003-sprite-combat-system` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/003-sprite-combat-system/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command; its definition describes the execution workflow.

## Summary

Integrar los dos sprite sheets PNG del protagonista (carga asíncrona, recorte por
escaneo de alfa, anclaje de los pies al suelo, volteado flipX y fallback
rectangular) y el combate estilo Final Fight (combo terrestre de 7 golpes con
finisher reforzado, patada aérea persistente, placaje en carrera y bloqueo frontal
con K) sobre la arquitectura existente, sin dependencias nuevas.

Enfoque técnico: nuevo módulo `SpriteSheetLoader` (único punto de carga/recorte:
partición de celdas con redondeo, bounding box por celda vía `getImageData`,
escala global única derivada de la pose idle y `null` como fallback); `Player`
amplía su máquina de estados existente (comboStep 1..7 + timers de bloqueo,
hurt, patada aérea, placaje y retroceso) sin librerías de estados; `GameEngine`
resuelve los golpes sostenidos (patada aérea/placaje) por frame con
deduplicación por enemigo y conserva la colisión melee 2.5D por tolerancia de
profundidad en `groundY`; `InputHandler` añade la acción `block` (KeyK) y
`index.html` el grupo «Bloqueo». El placaje consume el estado de carrera
(`Player.running`) que define la spec 002, aún no implementada: seam con valor
por defecto `false`.

## Technical Context

**Language/Version**: TypeScript 5.6 con `strict: true` (sin tipos implícitos)

**Primary Dependencies**: Vite 5.4 (solo dev/build); cero dependencias de runtime; Canvas 2D nativo

**Storage**: N/A — sin persistencia; assets estáticos PNG en `public/sprites/`

**Testing**: Vitest (solo devDependency, sin runtime — constitución Principio I) con tests en `tests/unit/`; verificación = `npm run typecheck`, `npm test` (`vitest run`), `npm run build` y validación manual guiada por [quickstart.md](./quickstart.md)

**Target Platform**: Navegador de escritorio reciente (Chromium, Firefox, Safari); aplicación 100% estática

**Project Type**: Web game (frontend único, sin backend)

**Performance Goals**: 60 fps sostenidos; escaneo alfa único de arranque (~8 M de píxeles en <50 ms); dibujo por `drawImage` escalado sin coste por frame añadido relevante

**Constraints**: Constitución v2.1.0 — TS estricto + Canvas 2D + CSS puro + Vite; lógica confinada a `GameEngine`, `Player`, `Enemy`, `InputHandler`, `SoundSynth` y `SpriteSheetLoader`; arte del protagonista = sprites PNG con fallback rectangular; hitboxes dibujadas semitransparentes; sin librerías, motores ni backend; sin etiquetas `<img>`/`<audio>`/`<video>` en el código

**Scale/Scope**: 1 jugador, 15 poses (2 hojas), 7 pasos de combo, 1 tecla nueva (K); archivos fuente: 1 nuevo (`SpriteSheetLoader.ts`) + 5 modificados (`Player`, `GameEngine`, `InputHandler`, `Enemy`, `types.ts`) + `index.html`/`styles.css`

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Gate (Constitución v2.1.0) | Estado | Evidencia |
|---|---|---|
| I. Frontend estricto TS/Canvas/CSS/Vite | PASS | Sin dependencias nuevas; cambios en TS estricto; CSS puro solo para el grupo «Bloqueo» del panel |
| II. Runtime sin backend ni motores | PASS | Carga de PNG same-origin con `Image()` + canvas offscreen; audio vía `SoundSynth` existente; sin red ni persistencia |
| III. Arte geométrico con sprites del protagonista (enmienda 2.0.0) | PASS | Los dos PNG son el único asset binario permitido; fallback rectangular conservado; sombra/hitboxes siguen geométricas y semitransparentes |
| IV. Desacoplamiento en clases limpias (enmienda 2.1.0) | PASS | `SpriteSheetLoader` añadido a la enumeración durante esta fase a petición explícita del argumento del comando; carga/recorte confinados en ese módulo; lógica de juego en `Player`/`GameEngine` |
| V. Simplicidad y YAGNI | PASS | Combo = extensión del `comboStep` existente; sin librería de estados; sin funcionalidades fuera del spec; se reutilizan `AttackSpec`, `meleeHits` y el knockback de `Enemy` |
| Compuertas de calidad | PASS previsto | `npm run typecheck` y `npm run build` en cada tarea; revisión sin `<img>`/`<audio>`/`<video>`; revisión del fallback rectangular y de hitboxes semitransparentes |

**Gate failures**: ninguno. La única fricción (Principio IV vs. el módulo
`SpriteSheetLoader` pedido en el argumento) quedó resuelta con la enmienda
**2.1.0** (MENOR) aplicada antes de este gate, a petición explícita del usuario.

### Re-check post-diseño (tras Phase 1)

Vuelta a evaluar los gates con `research.md`, `data-model.md`, `contracts/` y
`quickstart.md` sobre la mesa:

- **I / II / III**: PASS — sin dependencias nuevas ni red; único asset binario
  = los dos PNG; fallback rectangular documentado en el contrato de assets;
  hitboxes (incluida la sostenida de jumpKick/placaje) semitransparentes.
- **IV**: PASS — `SpriteSheetLoader` confinado como único punto de carga y
  recorte (R2/R5); `Player` conserva su estado; `GameEngine` solo coordinación
  y resolución; `InputHandler` única fuente de entrada (KeyK, R12); sin lógica
  en `main.ts` (solo ensamblaje `allSettled` + `start`).
- **V**: PASS — combo = extensión de `comboStep`; «sustained hit» único para
  dos mecánicas (R8); sin librerías, sin multi-frame, sin worker; seam
  `running` evita duplicar la spec 002 (R11).
- **Compuertas**: quickstart §4 fija typecheck+build+revisión de fallback y
  confinamiento antes de dar por completa la tarea.

Sin gates fallidos tras el diseño → **Complexity Tracking sin justificaciones
pendientes**. El diseño es ejecutable por `/speckit.tasks`.

## Project Structure

### Documentation (this feature)

```text
specs/003-sprite-combat-system/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
│   ├── sprite-sheets.md # Contrato de las hojas de sprites (assets)
│   └── ui-input.md      # Contrato de teclado/panel (delta de la spec 001)
├── spec.md              # Feature specification
├── checklists/
│   └── requirements.md  # Checklist de calidad del spec
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
index.html                 # + grupo «Bloqueo» (KeyK) en el panel de controles
public/sprites/
├── mario_combat1.png      # 2 filas × 5 columnas: idle, walk, block, punch1,
│                          #   punch2, uppercut, knee, midKick, highKick, finisher
└── mario_combat2.png      # 1 fila × 5 columnas: run, dashShove, jump, jumpKick, hurt
src/
├── main.ts                # ensamblaje: carga de sprites (allSettled) + arranque
├── SpriteSheetLoader.ts   # NUEVO: carga, partición de celdas, escaneo alfa,
│                          #   bounding boxes, escala global; null si falla
├── GameEngine.ts          # dibujo con sprites + fallback, golpes sostenidos con
│                          #   deduplicación, daño con guarda frontal, visualización
├── Player.ts              # estados: combo 1..7, bloqueo, hurt, patada aérea,
│                          #   placaje, retroceso propio; seam Player.running
├── Enemy.ts               # receiveHit acepta knockbackScale (finisher reforzado)
├── InputHandler.ts        # acción block: ["KeyK"] + MAPPED_CODES + panel
├── types.ts               # PlayerPose, AttackSpec.knockbackScale, deltas mínimos
├── SoundSynth.ts          # sin cambios (reutiliza playPunch/playDamage/playJump)
└── styles.css             # ajuste mínimo del panel para el 5.º grupo de teclas
tests/
├── player-combo.test.ts   # US1: cadena de 7 pasos (T020)
└── player-guard.test.ts   # US4: guarda frontal (T021)
```

**Structure Decision**: proyecto único (frontend estático) — se conserva el árbol
`src/` plano del prototipo; no se crean directorios nuevos más allá de
`src/SpriteSheetLoader.ts`, `tests/` y `specs/003-sprite-combat-system/contracts/`.

## Complexity Tracking

Sin violaciones pendientes: la inclusión de `SpriteSheetLoader` quedó cubierta
por la enmienda 2.1.0 del Principio IV (ver Constitution Check); el resto de
gates pasan sin justificación adicional.
