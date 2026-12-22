# Implementation Plan: Prototipo Beat 'em Up 2.5D

**Branch**: `001-beat-em-up-prototype` | **Date**: 2026-11-19 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-beat-em-up-prototype/spec.md`

## Summary

Construir un prototipo jugable de beat 'em up de scroll lateral con sensación 2.5D:
movimiento en ocho direcciones (calle + profundidad), orden de dibujo por posición
vertical, combo de tres golpes, salto con sombra fija, ataque especial giratorio con
coste de vida, oleadas de dos tipos de enemigos con IA simple, HUD arcade con panel
de teclas iluminadas y efectos sonoros sintetizados. El enfoque técnico es un único
bucle `requestAnimationFrame` con `update`/`render` separados, estado en memoria,
dibujo exclusivo de primitivas geométricas en Canvas 2D, entrada centralizada y
audio Web Audio sin assets, todo en TypeScript estricto empaquetado con Vite.

## Technical Context

**Language/Version**: TypeScript 5.x en modo estricto (`strict: true`,
`noImplicitAny`, `strictNullChecks`, `noUnusedLocals`, `noUnusedParameters`,
`noUncheckedIndexedAccess`).

**Primary Dependencies**: Vite como única herramienta de desarrollo/build; en runtime
solo plataforma web estándar (Canvas 2D, DOM/CSS, Web Audio API). Cero dependencias
de runtime, cero motores de juegos, cero librerías de renderizado.

**Storage**: N/A. Estado en memoria; sin persistencia, backend ni red.

**Testing**: `npm run typecheck` (`tsc --noEmit`) y `npm run build` (`vite build`)
como compuertas automáticas, más validación manual en navegador según
[quickstart.md](./quickstart.md). Sin framework de pruebas ni dependencias extra.

**Target Platform**: Navegadores de escritorio recientes (Chromium, Firefox,
Safari) con teclado físico; aplicación 100% estática servida por Vite.

**Project Type**: Aplicación web de cliente único (juego de navegador).

**Performance Goals**: 60 fps en escritorio; `dt` limitado a 50 ms para evitar
saltos tras cambiar de pestaña; sin assets que cargar.

**Constraints**: TypeScript estricto, Canvas 2D, CSS puro y Vite exclusivamente;
sin backend, motores, imágenes, sprites ni archivos de audio; arte limitado a
rectángulos, sombras ovaladas e hitboxes semitransparentes; lógica confinada a las
clases `GameEngine`, `Player`, `Enemy`, `InputHandler` y `SoundSynth`.

**Scale/Scope**: Una escena, un jugador, dos tipos de enemigo, oleadas continuas,
una barra de vida, un panel de controles y tres efectos sonoros. Sin guardado,
multijugador, menús elaborados ni móvil táctil.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle / Gate | Result | Evidence in design |
|------------------|--------|--------------------|
| I. TypeScript estricto, Canvas 2D, CSS puro, Vite | PASS | `tsconfig.json` con `strict: true`; Vite solo como herramienta; Canvas para todo el juego; CSS para HUD y panel. |
| II. Sin backend ni motores; audio sintetizado | PASS | Sin servidor, red ni librerías de runtime; `SoundSynth` usa Web Audio con osciladores; sin archivos de audio. |
| III. Arte geométrico en Canvas | PASS | Rectángulos para personajes, óvalos para sombras, rectángulos semitransparentes para hitboxes; sin imágenes. |
| IV. Clases limpias obligatorias | PASS | `GameEngine` (bucle, oleadas, render, HUD), `Player`, `Enemy`, `InputHandler`, `SoundSynth`; `main.ts` solo arranca el motor. |
| V. Simplicidad y YAGNI | PASS | Una escena, sin frameworks, sin ORM/estado global, sin abstracciones especulativas. |
| Compuerta: `tsc --noEmit` | PASS | Script `typecheck` y verificación en cada entrega. |
| Compuerta: `vite build` sin errores | PASS | Script `build` verificado antes de reportar finalización. |
| Compuerta: sin `<img>`, `<audio>`, `<video>` ni llamadas de red | PASS | `index.html` solo contiene `canvas`, contenedores de HUD y módulo TS. |

**Gate verdict**: PASS. No requiere justificaciones en Complexity Tracking.

**Re-check posterior al diseño (Phase 1)**: PASS. `research.md`, `data-model.md`,
`contracts/ui-input.md` y `quickstart.md` mantienen el stack sin dependencias de
runtime, el arte geométrico, las cinco clases y las compuertas de tipos/build; no se
introdujeron violaciones ni complejidad adicional.

## Project Structure

### Documentation (this feature)

```text
specs/001-beat-em-up-prototype/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
│   └── ui-input.md      # Keyboard + HUD + visual rendering contract
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
index.html               # Canvas, HUD arcade, panel de teclas, entrada al módulo TS
package.json             # scripts: dev, build, preview, typecheck
tsconfig.json            # strict: true + flags estrictas adicionales
src/
├── main.ts              # Punto de entrada: solo crea/arranca GameEngine
├── types.ts             # Tipos compartidos (estados, configs); sin lógica
├── GameEngine.ts        # Bucle, estado del juego, oleadas, render y actualización del HUD
├── Player.ts            # Movimiento, salto, combo, especial y vida del jugador
├── Enemy.ts             # Persecución, ataque, retroceso y derribo por tipo
├── InputHandler.ts      # Única fuente de entrada: teclas sostenidas y acciones únicas
├── SoundSynth.ts        # Única fuente de audio: tres efectos sintetizados
└── styles.css           # Diseño arcade del HUD, panel de teclas y canvas
```

**Structure Decision**: Proyecto único y plano: el juego es una sola escena sin
separación cliente/servidor; mantener los archivos en `src/` evita capas
innecesarias y deja visible el cumplimiento de la regla de cinco clases.
`pom.xml` y `src/` vacío son restos de andamiaje inicial; no se usa Maven.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

Sin violaciones detectadas; no se requiere justificación.
