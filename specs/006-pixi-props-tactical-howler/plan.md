# Implementation Plan: Render PixiJS con scroll, props rompibles, IA táctica y audio Howler

**Branch**: `006-pixi-props-tactical-howler` | **Date**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/006-pixi-props-tactical-howler/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command; its definition describes the execution workflow.

**Command Input (considerado)**: Ratificación del usuario (2026-12-22): enmienda constitucional **CAMBIO MAYOR v5.0.0** autorizando PixiJS (WebGL con fallback a Canvas 2D), Howler.js preparado para MP3 futuros pero operando por defecto con un sintetizador Web Audio **mejorado** (sin requerir archivos MP3 en `public/audio/` por ahora), los assets `bg_street.png` y `props.png`, y la creación de los nuevos módulos necesarios; mantener Vite + TypeScript y asegurar que pasen las pruebas y el build.

## Summary

Migrar la presentación del juego a **PixiJS 8 (WebGL)** con **fallback a Canvas 2D**, sobre el fondo urbano `bg_street.png` con **cámara scroll por ~3 zonas** y señal **GO →** al limpiar cada zona; añadir **props rompibles** (bote/caja de `props.png`) que sueltan **pollo de curación** (+30 HP); endurecer el combate con **derribos pegajosos** (tope de retroceso para aterrizar en pantalla) e **IA táctica** (máx. 2 atacantes frontales, el resto flanquea sin amontonarse); integrar **Howler.js** listo para MP3 futuros con **audio por defecto en el synth Web Audio mejorado** (`SoundSynth` sigue siendo la fachada única; la tecla M silencia Howler + synth).

Enfoque técnico: **enmienda constitucional v5.0.0** ratificada en este comando (Principios I–IV); dependencias de runtime `pixi.js@^8.24` y `howler@^2.2.4` (única excepción al stack “sin deps”); nuevo módulo `Renderer` (único punto Pixi/Canvas, Z-sorting por `groundY`, cámara y fondo); `SpriteSheetLoader` ampliado con `bg_street` y `props` (mismo escaneo alfa); `Enemy` con tope de vuelo + slots tácticos coordinados desde `GameEngine`; `Props` como módulo de una responsabilidad; `SoundSynth` ampliado con capa Howler opcional y timbres mejorados; tests unitarios de lógica pura (slots, tope de derribo, máquina de props, fallback de audio, cámara/zonas) sin tests de WebGL/DOM.

## Technical Context

**Language/Version**: TypeScript 5.6 con `strict: true` (sin tipos implícitos)

**Primary Dependencies**: Vite 5.4 (dev/build); **`pixi.js@^8.24`** y **`howler@^2.2.4`** (única dependencia de runtime ratificada, constitución v5.0.0); Canvas 2D nativo solo como fallback de render; Web Audio API nativa como motor de audio por defecto

**Storage**: N/A — sin persistencia; assets estáticos PNG en `public/sprites/` (verificados: `bg_street.png` 2688×1512 RGB; `props.png` 2688×1512 RGBA 1×4 → celdas 672×1512); **`public/audio/` NO existe y no se exige** (MP3 opcionales futuros para Howler)

**Testing**: Vitest (solo devDependency) con tests en `tests/unit/`; verificación = `npm run typecheck`, `npm test` (`vitest run`), `npm run build` y validación manual guiada por [quickstart.md](./quickstart.md)

**Target Platform**: Navegador de escritorio reciente con WebGL (Chromium, Firefox, Safari); fallback Canvas 2D si WebGL falla; aplicación 100% estática

**Project Type**: Web game (frontend único, sin backend)

**Performance Goals**: 60 fps sostenidos con Pixi (sprites compartidos, sin recreate de texturas por frame); escaneo alfa de `props.png` + `bg_street` una sola vez al arrancar (`Promise.allSettled`); Z-sorting = ordenar ≤ ~40 drawables por `groundY` por frame (coste despreciable); hit-stop sigue saltando `update(dt)`

**Constraints**: Constitución **v5.0.0** — TS estricto + Vite + CSS puro; render PixiJS/WebGL con fallback Canvas 2D; audio por defecto synth Web Audio mejorado + Howler preparado (sin MP3 requeridos); assets solo en `public/sprites/` (protagonista, enemigos, `bg_street.png`, `props.png`); lógica confinada a módulos existentes + nuevos `Renderer` y `Props` (una responsabilidad c/u); hitboxes de ataque NO dibujadas; sin etiquetas `<img>`/`<audio>`/`<video>`; sin red externa; `main.ts` solo ensambla

**Scale/Scope**: 1 jugador, ~3 zonas con scroll, 2 kinds de prop + pollo, 2 slots de ataque táctico, 4 clips Howler opcionales (BGM + 3 SFX), 2 dependencias nuevas; archivos: `src/` → 7 modificados (`SpriteSheetLoader`, `Enemy`, `GameEngine`, `SoundSynth`, `InputHandler`, `main.ts`, `types.ts`) + **2 nuevos** (`Renderer.ts`, `Props.ts`) + `Player`/`index.html`/`styles.css` menores + tests (2–3 nuevos); `package.json` + `package-lock.json`; contrato: 4 archivos en `contracts/`

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Gate (Constitución **v5.0.0**) | Estado | Evidencia |
|---|---|---|
| I. TS estricto + Vite + CSS puro; render PixiJS/WebGL con fallback Canvas 2D; deps permitidas `pixi.js` + `howler` | PASS | Se añaden exactamente `pixi.js` y `howler`; `Renderer` degrada a Canvas 2D si `Application`/WebGL falla; TS/CSS/Vite intactos |
| II. Sin backend ni motores; Howler preparado para MP3 futuros, synth mejorado por defecto sin exigir `public/audio/`; M silencia ambos | PASS | Sin red ni servidor; `SoundSynth` sigue fachada única: intenta Howler si el clip existe, si no synth mejorado; BGM solo si aparece el MP3; `toggleMute` → `Howler.mute` + `muted` |
| III. Sprites de proyecto con fallback: protagonista, enemigos, **`bg_street.png`**, **`props.png`**; sombras/HUD geométricos; hitboxes no dibujadas | PASS | Los 2 assets nuevos ya están en `public/sprites/`; degradación a fondo geométrico y props rectangulares; `spec.rect` solo en colisión |
| IV. Módulos de una responsabilidad: existentes conservan rol + **`Renderer`**, **`Props`** nuevos; `main.ts` solo ensambla | PASS | `Renderer` = pipeline Pixi/Canvas + cámara; `Props` = máquina bote/caja/pollo; IA táctica en `Enemy` + coordinación de slots en `GameEngine` (no se crea módulo redundante); audio confinado en `SoundSynth` |
| V. Simplicidad y YAGNI | PASS | Tinte/fallback reutilizan patrones 004/005; slots = contador simple, no grafo; props = array plano como `Spark`; Howler solo cablea 4 clips opcionales; sin sistema de partículas genérico nuevo |
| Compuertas de calidad | PASS previsto | `typecheck` + `build` en cada tarea; `npm test` verdes (44 existentes + nuevos); quickstart verifica fallback WebGL, fallback assets, M, sin `<img>/<audio>/<video>`, confinamiento, hitboxes |

**Gate failures**: ninguna bajo v5.0.0. Los Principios I–IV **sí** entraban en conflicto con la v4.0.0 vigente al abrir la feature; resueltos con la **enmienda 5.0.0 (CAMBIO MAYOR)** ratificada por el usuario durante este `/speckit.plan` (PixiJS con fallback, Howler sin MP3 requeridos + synth mejorado, `bg_street.png`/`props.png`, módulos nuevos). El gate vigente exige exactamente lo que esta feature entrega.

### Re-check post-diseño (tras Phase 1)

Vuelta a evaluar los gates con `research.md`, `data-model.md`, `contracts/` y `quickstart.md` sobre la mesa:

- **I / PASS**: `Renderer` es el único importador de `pixi.js`; fallback Canvas 2D = path actual de dibujo contenido en el mismo módulo (R1); typecheck cubre estricto + `noUncheckedIndexedAccess`.
- **II / PASS**: `contracts/audio-howler.md` fija matriz file-present/absent → Howler/synth; sin `public/audio/` el comportamiento por defecto es synth mejorado (R8); M unificado; cero fetch a CDN.
- **III / PASS**: contratos de render y props fijan degradación de `bg_street` y `props.png` (R1/R5); quickstart V7 renombra assets para probarlo; constitución ya en v5.0.0.
- **IV / PASS**: `Renderer` y `Props` documentados en `data-model.md` con responsabilidad única; slots tácticos viven en `GameEngine` (coordinación) + `Enemy` (política de estado), sin tercer módulo; audio solo en `SoundSynth`.
- **V / PASS**: sin librería de eventos, sin ECS, sin offscreen extra salvo los ya usados; Howler con 4 `Howl` lazy.
- **Compuertas**: quickstart §3 fija typecheck+tests+build, fallback WebGL/assets, audio sin MP3, M, confinamiento y “cero hitboxes dibujadas”.

Sin gates fallidos tras el diseño → **Complexity Tracking sin justificaciones pendientes** (las desviaciones de v4.0.0 ya están justificadas y ratificadas en la enmienda v5.0.0 del propio gate). El diseño es ejecutable por `/speckit.tasks`.

## Project Structure

### Documentation (this feature)

```text
specs/006-pixi-props-tactical-howler/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
│   ├── pixi-render.md          # Pixi/Canvas, Z-sorting, cámara/scroll, GO, luces, fallbacks
│   ├── props-lifecycle.md      # props.png, estados bote/caja, pollo, fallback
│   ├── tactical-ai.md          # tope de derribo, ≤2 atacantes, flanqueo, separación
│   └── audio-howler.md         # Howler opcional, synth mejorado, M, matriz fallback
├── spec.md              # Feature specification (4 US / 16 FR / 7 SC)
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
package.json / package-lock.json   # + dependencies: pixi.js ^8.24, howler ^2.2.4
public/sprites/
├── mario_*.png / enemy1*.png      # sin cambios
├── bg_street.png                  # EXISTE (2688×1512): fondo con scroll por zonas
└── props.png                      # EXISTE (2688×1512, 1×4): [0] bote, [1] bote roto,
                                   #   [2] caja, [3] pollo
src/
├── main.ts                # + promises de bg_street y props en Promise.allSettled;
│                          #   new Renderer(...) + createProps en ensamblaje
├── Renderer.ts            # NUEVO: único punto PixiJS; init WebGL→fallback Canvas 2D;
│                          #   contenedores (fondo, props, actores, fx), Z-sort por
│                          #   groundY, cámara scroll por zona, drawBackground/Actor/
│                          #   Sparks/Props/GO, farolas con luz cálida
├── Props.ts               # NUEVO: máquina bote intacto→roto→inerte / caja→destruida,
│                          #   soltar pollo, recogida +30 HP, distribución por zonas,
│                          #   degradación geométrica
├── SpriteSheetLoader.ts   # + loadStreetBg, loadPropsSheet, createStreetTexture,
│                          #   createPropsSheet (scanCells 4), degradación elegante
├── Enemy.ts               # + tope de retroceso del vuelo (KNOCKBACK_*), flag
│                          #   frontAttacker / espera de slot, política de flanqueo
│                          #   (costado + separación), liberación de slot al
│                          #   stagger/air/lying/gettingUp/muerte
├── GameEngine.ts          # + zonas y cámara, updateWave por zona + señal GO,
│                          #   slots máx. 2 atacantes frontales, colisión con props/
│                          #   pollos, spawn de props por zona, integración
│                          #   Renderer en vez de ctx directo, playBreak al
│                          #   destruir prop
├── SoundSynth.ts          # + synth mejorado (capas/ envelopes), capa Howler lazy
│                          #   (BGM loop + punch_light/heavy + break_crate si el
│                          #   archivo existe), toggleMute unificado Howler+synth,
│                          #   playBreak, mejora de timbres existentes
├── InputHandler.ts        # sin cambios de teclas (M ya existe)
├── Player.ts              # + heal(amount) para el pollo (clamp a maxHealth)
├── types.ts               # + Zone, PropKind/PropState/Prop, Chicken, RenderMode,
│                          #   DrawableKind, Camera, AudioSourceKey, etc.
├── index.html             # + nodo #go-signal (señal GO) — HUD/DOM, sin <img>/<audio>
└── styles.css             # + .go-signal (parpadeo), estilos mínimos de la señal
tests/
├── enemy-knockdown.test.ts          # existente (sin cambios o mínimos)
├── tactical-ai.test.ts              # NUEVO: ≤2 slots, liberación, flanqueo, tope derribo
├── props-lifecycle.test.ts          # NUEVO: bote/caja/pollo, heal, inerte, fallback
└── audio-fallback.test.ts           # NUEVO: matriz file→Howler/synth, mute unificado
```

**Structure Decision**: proyecto único (frontend estático). Se conserva el árbol `src/` plano. Se añaden exactamente **2 módulos nuevos** de una responsabilidad (`Renderer`, `Props`) autorizados por la constitución v5.0.0; la IA táctica se resuelve ampliando `Enemy` + coordinación en `GameEngine` (YAGNI: no se crea un tercer módulo); el audio permanece confinado en `SoundSynth` (fachada a Howler). `InputHandler` y la estructura HTML/CSS se tocan solo para la señal GO.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

Sin violaciones pendientes: la constitución vigente (**v5.0.0**) ya incorpora la enmienda CAMBIO MAYOR ratificada por el usuario en este comando (PixiJS + fallback, Howler sin MP3 requeridos + synth mejorado, `bg_street.png`/`props.png`, módulos nuevos `Renderer`/`Props`). Ningún gate requiere justificación adicional.
