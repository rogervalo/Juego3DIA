# Tasks: Render PixiJS con scroll, props rompibles, IA táctica y audio Howler

**Input**: Design documents from `/specs/006-pixi-props-tactical-howler/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: **Incluidos** — el spec lo exige en SC-001 ("los nuevos comportamientos
lógicos (slots de IA, tope de derribo, estados de props, fallback de audio)
quedan cubiertos por tests unitarios"). Se escriben ANTES de la implementación
de cada historia (TDD). Renderer/Dibujo/DOM no llevan tests WebGL/DOM
(sin precedente en el proyecto) → quickstart.

**Organization**: Tasks are grouped by user story. **Orden de ejecución
solicitado** (2026-12-22): instalación → render Pixi + `bg_street` + scroll/GO
→ props rompibles → combate con IA táctica → audio synth mejorado (sin MP3) →
verificación de tests y build. El label [USx] preserva la trazabilidad del spec
(prioridades P1/P1/P2/P3) aunque el orden de fases siga la petición.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, US3, US4)
- Include exact file paths in descriptions

## Path Conventions

- **Single project**: `src/`, `tests/` at repository root (según plan.md)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Dependencias nuevas + línea base verde antes de tocar código

- [x] T001 Verificar la línea base en la raíz del proyecto: ejecutar `npm run typecheck`, `npm test` y `npm run build` y confirmar que los tres pasan sin cambios (si alguno falla, corregirlo antes de continuar)
- [x] T002 Instalar las dependencias de runtime ratificadas (constitución v5.0.0): `npm install pixi.js howler` (fija `pixi.js@^8.24` y `howler@^2.2.4` en `package.json` `dependencies`); comprobar que `npm run typecheck`, `npm test` y `npm run build` siguen verdes con las deps presentes pero **sin importarlas aún en `src/`** — plan.md §Technical Context, research R1/R8

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Tipos compartidos que US1, US3, US2 y US4 necesitan antes de tocar código

**⚠️ CRITICAL**: Ninguna historia puede comenzar hasta completar esta fase.

- [x] T003 Ampliar `src/types.ts` según `data-model.md` §1: `RenderMode` (`"pixi" | "canvas"`); `Drawable` (`kind`, `groundY`, `x`, `y`, `w`, `h`, `image`, `rect`, `flipX`, `fill`, `alpha`, `zBias`); `Zone` (`index`, `minX`, `maxX`, `bounds`, `props`, `cleared`, `waveActive`); `Camera` (`x`, `shakeOffsetX/Y`); `PropKind` / `PropState` / `Prop` (`id`, `kind`, `state`, `x`, `groundY`, `frameIndex`, `width`, `height`); `Chicken` (`x`, `groundY`, `collected`); `AudioSourceKey` (`"bgm" | "punchLight" | "punchHeavy" | "breakCrate"`) — bloquea US1, US3, US2 y US4

**Checkpoint**: Fundación lista — la implementación de historias puede comenzar en el orden solicitado

---

## Phase 3: User Story 1 - Render PixiJS, fondo con scroll y señal GO (Priority: P1) 🎯 MVP

**Goal**: PixiJS/WebGL con fallback Canvas 2D, Z-sorting por `groundY`,
`bg_street.png` con scroll por ~3 zonas, señal "GO →" parpadeante, farolas con
luz cálida; animaciones 005 intactas (FR-001..FR-005).

**Independent Test**: En el navegador, quickstart V1 (Pixi + Z-sort + animaciones
idénticas), V2 (scroll + GO), V3 (farolas); V7.4 fallback WebGL y V7.1
`bg_street` renombrado; `npm test` sin regresiones.

**Contrato**: `contracts/pixi-render.md` (este es su test de contrato).

### Tests for User Story 1

> Sin tests unitarios nuevos: renderer + cámara + DOM GO (precedente 003–005:
> sin jsdom/canvas/WebGL en el proyecto). Verificación: typecheck + quickstart
> V1–V3/V7.

### Implementation for User Story 1

- [x] T004 [P] [US1] Implementar en `src/SpriteSheetLoader.ts`: `loadStreetBg()` (carga `/sprites/bg_street.png` con `Image()`) y `createStreetTexture(sheet): HTMLImageElement | null` (degradación elegante: imagen válida → `image`; ausente/corrupta → `null`) — `data-model.md` §1/§2, `contracts/pixi-render.md` §1/§5, research R1/R2
- [x] T005 [P] [US1] Crear `src/Renderer.ts`: único importador de `pixi.js`; `createRenderer(canvas, streetTexture)` con init de `Application` 960×540 en try/catch → `mode: "pixi" | "canvas"`; API `beginFrame(camera)`, `push(drawable)`, `endFrame()` (sort por `groundY + zBias` ascendente y pintar), `drawBackground(camera)` (tiles de 960 px de `bg_street` o fallback geométrico con `HORIZON_Y`/`BUILDINGS`), `drawLights(camera, lamps)`, `dispose()`; en `mode === "canvas"` el mismo API pinta con `CanvasRenderingContext2D` — `data-model.md` §2, `contracts/pixi-render.md` §1-§2/§5-§6, research R1/R4
- [x] T006 [US1] Migrar el dibujo en `src/GameEngine.ts`: eliminar el uso directo de `ctx` en `render()`; construir drawables (fondo/luces, actores con `groundY` real, sombras `zBias −0.5`, chispas `zBias +1`) y delegar en `renderer.beginFrame/push/endFrame`; resolver cuadros/flipX/tinte en el motor (lógica intacta) y entregar descriptor — `data-model.md` §2/§4, `contracts/pixi-render.md` §3-§4, FR-001
- [x] T007 [US1] Zonas y cámara en `src/GameEngine.ts`: constantes `ZONES = 3`, `ZONE_WIDTH = 1920`, `ZONE_MARGIN = 50`; construir `zones: Zone[]`; bounds de actores **por zona** (sustituir el `BOUNDS` global); `updateCamera()` con `camera.x = clamp(player.x − 480, zone.minX, zone.maxX − 960)`; fondo tileado según `camera.x` — `data-model.md` §1/§4, `contracts/pixi-render.md` §4-§5, research R2, FR-002
- [x] T008 [P] [US1] Añadir la señal GO en `index.html` + `src/styles.css`: nodo `#go-signal` dentro de `#stage` (clase `go-signal is-hidden`, `aria-live="polite"`, texto `GO →`; **sin** `<img>`/`<audio>`/`<video>`); keyframes de parpadeo (opacity) en CSS — `data-model.md` §6, `contracts/pixi-render.md` §7, FR-003
- [x] T009 [US1] Progresión de zona en `src/GameEngine.ts`: `updateZoneProgress()` — enemigos vivos de la zona === 0 → `zone.cleared = true` y retirar `is-hidden` de `#go-signal`; al cruzar `zone.maxX` con `cleared` → `zoneIndex++`, ocultar GO, spawn de la siguiente oleada y props de la nueva zona; en la última zona sin GO final — `data-model.md` §1/§4, `contracts/pixi-render.md` §4/§7, research R2, FR-003
- [x] T010 [P] [US1] Farolas y luz cálida: constantes de lámparas por zona (2–3, `x`/`y` en `GameEngine` o junto a `ZONES`); `drawLights` en `Renderer` con radial cálido (`#ffb347` alpha bajo, radio ~80–120 px) **detrás** de actores (misma pasada que fondo) — `contracts/pixi-render.md` §6, research R4, FR-004
- [x] T011 [US1] Actualizar `src/main.ts`: añadir `loadStreetBg()` al `Promise.allSettled` (6 promises) y `createRenderer(target, streetTexture)` + pasar `renderer` a `new GameEngine(...)` (sin lógica de negocio, solo ensamblaje) — `data-model.md` §6, research R11
- [x] T012 [US1] Ejecutar `npm test` y `npm run typecheck`: sin regresiones en la suite existente (44 tests) y con tipos/renderer nuevos compilando

**Checkpoint**: User Story 1 funcional y testeable de forma independiente (MVP: Pixi + scroll + GO)

---

## Phase 4: User Story 3 - Objetos rompibles y pollo de curación (Priority: P2)

**Goal**: `props.png` 1×4 (bote/caja/pollo), distribución por zonas, ruptura con
cualquier ataque del jugador (sonido + partículas + frame roto/eliminación) y
pollo que cura +30 HP al tocarlo; fallback geométrico (FR-009..FR-012).

**Independent Test**: `npm test` con `props-lifecycle.test.ts` verde; en el
navegador, quickstart V4 (romper bote/caja, pollo, heal, inerte) y V7.2
(`props.png` renombrado → rects).

**Contrato**: `contracts/props-lifecycle.md`.

**Nota de orden**: tras US1 (el renderer ya pinta drawables); label US3 según spec.

### Tests for User Story 3 (TDD ⚠️ — escribir primero y verificar que fallan)

- [x] T013 [P] [US3] Crear `tests/unit/props-lifecycle.test.ts` (harness `Props` sin canvas): (a) bote `intact` + golpe → `broken`, suelta **exactamente 1** pollo, segundo golpe → `hit` devuelve `"none"` (inerte); (b) caja `intact` + golpe → `destroyed` + 1 pollo; (c) `collectChicken` con vida llena → `collected = true` y vida intacta; (d) con vida parcial → `health = min(maxHealth, health + 30)`; (e) sin sheet → `fallback === true` y drawables `kind === "rect"` — `contracts/props-lifecycle.md` §3-§5 (TDD: falla contra el código actual sin `Props`)

### Implementation for User Story 3

- [x] T014 [P] [US3] Implementar en `src/SpriteSheetLoader.ts`: `loadPropsSheet()` (carga `/sprites/props.png` con `scanCells(image, 4)`) y `createPropsSheet(sheet): PropsSheet | null` (`rects[4]` + degradación a `null`) — `contracts/props-lifecycle.md` §1, research R5, FR-009/FR-012
- [x] T015 [US3] Crear `src/Props.ts`: máquina bote `intact→broken` / caja `intact→destroyed`; `spawnForZone(zoneIndex)` con posiciones fijas 2–3 props por zona (`groundY ∈ [300,505]`); `hit(prop, spec): "none" | "broke" | "destroyed"` (solo `source === "player"`); `collectChicken(chicken, player)` → `player.heal(30)` + retiro; `fallback` + drawables rectangulares de respaldo (bote azul, roto más oscuro, caja marrón, pollo crema) — `data-model.md` §1/§3, `contracts/props-lifecycle.md` §2-§5, research R5
- [x] T016 [US3] Añadir `Player.heal(amount: number): void` en `src/Player.ts`: `health = min(maxHealth, health + amount)` — `data-model.md` §1, FR-011
- [x] T017 [US3] Integrar props en `src/GameEngine.ts`: campo `props`/`chickens`; instanciar `spawnForZone` al entrar/en cada zona (junto a `updateZoneProgress`); en `resolveAttack`/`applyEnemyHit` aplicar `props.hit` a prop intacto en alcance → si `"broke"|"destroyed"`: `sound.playBreak()`, partículas (colores impacto), y en `"destroyed"` retirar prop + spawn pollo; colisión pollo↔jugador en `update()` → `collectChicken` — `data-model.md` §4, `contracts/props-lifecycle.md` §3-§4, FR-010/FR-011
- [x] T018 [US3] Pintar props y pollos en `src/GameEngine.ts` → `Renderer`: drawables con `groundY` del prop/pollos (orden natural con actores), sprite de celda o rect fallback; chispas de ruptura en capa fx — `contracts/pixi-render.md` §3, `contracts/props-lifecycle.md` §5, FR-009
- [x] T019 [US3] Ejecutar `npm test` y `npm run typecheck`: `props-lifecycle.test.ts` en verde y sin regresiones en la suite existente

**Checkpoint**: US1 y US3 funcionan de forma independiente (render + props)

---

## Phase 5: User Story 2 - Combate pegajoso e IA táctica en grupo (Priority: P1)

**Goal**: Tope de retroceso del derribo (aterrizar en pantalla, ≤ ~140 px);
máx. 2 atacantes frontales; el resto flanquea costados sin amontonarse
(separación ≥ 42 px); liberación de slot al stagger/air/lying/muerte (FR-006..FR-008).

**Independent Test**: `npm test` con `tactical-ai.test.ts` verde; en el
navegador, quickstart V5 (derribo corto) y V6 (≤2 atacantes, flanqueo, hueco).

**Contrato**: `contracts/tactical-ai.md`.

**Nota de orden**: tras US1 (bounds/cámara por zona ya existen); label US2 según spec (P1).

### Tests for User Story 2 (TDD ⚠️ — escribir primero y verificar que fallan)

- [x] T020 [P] [US2] Crear `tests/unit/tactical-ai.test.ts` (harness `Enemy`/`GameEngine` sin canvas): (a) 4 enemigos con `wantsAttack` → en frames sucesivos **nunca > 2** con `state === "attack" && frontAttacker`; (b) atacante entra `stagger`/`air`/`lying`/muere → `frontAttacker === false` y al siguiente frame otro candidato puede ocupar el hueco; (c) enemigo sin slot en `chase` tiende a `player.x ± FLANK_OFFSET_X` (80 px), no a la misma x que otro (separación ≥ 42); (d) derribo: `|Δx| desde impacto hasta salir de air| ≤ 140` (`KNOCKBACK_MAX_TRAVEL`); (e) dummy nunca `wantsAttack`/`frontAttacker` — `contracts/tactical-ai.md` §1-§3 (TDD: falla contra el código actual sin caps ni slots)

### Implementation for User Story 2

- [x] T021 [US2] Tope de retroceso en `src/Enemy.ts`: constantes `KNOCKBACK_MAX_SPEED = 200`, `KNOCKBACK_MAX_TRAVEL = 140`; campo `knockbackTravel` (inicio 0); en `receiveHit` rama `knockdown`: `hSpeed = clamp(dir · knockbackSpeed · knockbackScale, ±200)` y reset `knockbackTravel = 0`; en `update()` rama `air`: `knockbackTravel += |hSpeed|·dt` y si `≥ 140` → `hSpeed = 0`; resto del ciclo 005 intacto — `data-model.md` §1, `contracts/tactical-ai.md` §1, research R6, FR-006
- [x] T022 [US2] Política de flanqueo y slots en `src/Enemy.ts`: campos `wantsAttack` (inicio `false`), `frontAttacker` (inicio `false`), `flankSide` (`1 | -1`, inicio `1`); en `chase` sin slot: steering hacia `(player.x + flankSide · 80, groundY ≈ player.groundY ± 30)` con velocidad de chase actual; transición a `attack` solo si `wantsAttack &&` en rango (o ya `frontAttacker`); al entrar `stagger|air|lying|gettingUp` o morir → `frontAttacker = false`; dummy nunca `wantsAttack` — `data-model.md` §1, `contracts/tactical-ai.md` §2-§3, research R7, FR-007/FR-008
- [x] T023 [US2] Coordinación en `src/GameEngine.ts`: constante `MAX_FRONT_ATTACKERS = 2`; método `updateTacticalSlots()` antes de la IA individual — contar `state === "attack" && frontAttacker` (excluir dummy/muertos/estados no chase-attack), promover candidatos en espera por distancia a Mario hasta 2 huecos; `updateEnemies` pasa bounds de la **zona activa** a `enemy.update` (ya en US1, verificar) y conserva `separateEnemies`/`ENEMY_SEPARATION = 42` — `data-model.md` §4, `contracts/tactical-ai.md` §2-§4, FR-007/FR-008
- [x] T024 [US2] Ejecutar `npm test` y `npm run typecheck`: `tactical-ai.test.ts` en verde y sin regresiones en la suite existente

**Checkpoint**: US1, US3 y US2 funcionan de forma independiente

---

## Phase 6: User Story 4 - Audio synth mejorado con Howler preparado (Priority: P3)

**Goal**: `howler` cableado y listo para MP3 futuros **sin exigir**
`public/audio/`; por defecto synth Web Audio **mejorado** (ligero/pesado/rotura);
BGM en bucle solo si aparece el mp3; M silencia Howler + synth al instante
(FR-013..FR-016).

**Independent Test**: `npm test` con `audio-fallback.test.ts` verde; en el
navegador, quickstart V8 (synth sin mp3, M unificado, 0 errores 404 en bucle);
V8.4 opcional con mp3 copiado/retirado.

**Contrato**: `contracts/audio-howler.md`.

**Nota de orden**: al final del orden solicitado (deps ya instaladas en T002); label US4 según spec.

### Tests for User Story 4 (TDD ⚠️ — escribir primero y verificar que fallan)

- [x] T025 [P] [US4] Crear `tests/unit/audio-fallback.test.ts` (mock liviano de `Howl`/`Howler` o inyección): (a) sin clips cargados → `playHitLight`/`playHitHeavy`/`playBreak` van al synth (no a `Howl.play`); (b) con mock cargado → `Howl.play` se invoca; (c) `toggleMute()` invoca `Howler.mute(true/false)` además de cambiar `muted`; (d) `playBreak` es método público; (e) sin archivo BGM → `playBgm` no lanza excepción (no-op) — `contracts/audio-howler.md` §2-§5 (TDD: falla sin capa Howler ni `playBreak`)

### Implementation for User Story 4

- [x] T026 [P] [US4] Capa Howler opcional en `src/SoundSynth.ts`: import de `howler` (**único** importador del paquete); `clips: Map<AudioSourceKey, Howl>`; al unlock o en constructor lazy: intentar `new Howl({ src: ["/audio/…"], preload: true, volume })` para `bgm` (0.4, loop), `punchLight`, `punchHeavy`, `breakCrate` (0.6); `onloaderror` → retirar del map (sin retry); helper `playClip(key): boolean` — `data-model.md` §5, `contracts/audio-howler.md` §1-§2, research R8, FR-013/FR-014
- [x] T027 [US4] Synth mejorado + `playBreak` en `src/SoundSynth.ts`: refinar `tone()`/`noise()` (capa doble osc+sub corto, attack breve + decay); presets más nítidos para `playHitLight`/`playHitHeavy`; nuevo `playBreak()` (ruido filtrado + caída tonal) usado cuando no hay clip `breakCrate`; re-mapear: `playHitLight`/`playHitHeavy` → `playClip` si loaded, si no synth; `playBgm()` → `playClip("bgm")` si loaded, si no no-op — `data-model.md` §5, `contracts/audio-howler.md` §3-§4, research R8, FR-015
- [x] T028 [US4] Mute unificado en `src/SoundSynth.ts`: `toggleMute()` → `muted = !muted` + `Howler.mute(muted)` + synth ya respeta `muted`; en `unlock()`: reanudar `AudioContext` + si `bgm` loaded y `!muted` → `playBgm()` — `contracts/audio-howler.md` §5-§6, FR-013/FR-016
- [x] T029 [US4] Cablear eventos nuevos en `src/GameEngine.ts`: al romper prop (`"broke"|"destroyed"`) → `sound.playBreak()` (sustituye/acompaña al uso en US3 según contrato §3); badge MUTE y `consumeMute` **sin cambios** (ya consumen `sound.toggleMute()` que ahora silencia Howler) — `contracts/audio-howler.md` §3/§5, FR-010/FR-016
- [x] T030 [US4] Ejecutar `npm test` y `npm run typecheck`: `audio-fallback.test.ts` en verde y sin regresiones en la suite existente

**Checkpoint**: Las cuatro historias funcionan de forma independiente

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Batería completa, validación manual y revisión constitucional v5.0.0

- [x] T031 Ejecutar la batería completa en la raíz: `npm run typecheck`, `npm test`, `npm run build` — los tres verdes (`quickstart.md` §1); la suite debe incluir los 3 archivos nuevos (táctica, props, audio) además de los 44 existentes
- [ ] T032 Ejecutar la validación manual `quickstart.md` V1-V9 y anotar resultados: V1 Pixi + Z-sort + animaciones idénticas; V2 scroll por zonas + GO al limpiar y ocultar al cruzar; V3 farolas; V4 props/pollo/heal/inerte/fallback; V5 derribo ≤ ~140 px en pantalla; V6 ≤2 atacantes + flanqueo + hueco; V7 degradación WebGL/`bg_street`/`props` con renombres y restauración; V8 audio sin mp3 (synth mejorado, M unificado, sin bucles 404) + opcional con mp3; V9 regresión 001-005 (controles, hit-confirm, cero hitboxes)
- [x] T033 Revisión final constitucional **v5.0.0**: `grep 'from "pixi.js"'` solo en `src/Renderer.ts`; `grep 'from "howler"'` solo en `src/SoundSynth.ts`; sin etiquetas `<img>`/`<audio>`/`<video>` ni red externa; audio operativo **sin** archivos en `public/audio/` (synth por defecto, Howler preparado); lógica confinada a `GameEngine`, `Player`, `Enemy`, `InputHandler`, `SoundSynth`, `SpriteSheetLoader` + **`Renderer`, `Props`**, `types`, `main.ts` (solo ensambla); fallback WebGL→Canvas 2D jugable (V7.4); fallback `bg_street`/`props` (V7.1–V7.2); cero hitboxes de ataque dibujadas (V9.3); enmienda v5.0.0 presente en `.specify/memory/constitution.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Sin dependencias — arranca de inmediato (`T001` → `T002`)
- **Foundational (Phase 2)**: Depende de Setup — **bloquea US1, US3, US2 y US4** (tipos)
- **User Story 1 (Phase 3)**: Depende de Foundational — **MVP**; base de zonas/cámara/renderer para el resto
- **User Story 3 (Phase 4)**: Depende de US1 (renderer + zonas para `spawnForZone`); orden solicitado **antes** que US2
- **User Story 2 (Phase 5)**: Depende de US1 (bounds por zona); independiente de US3; label P1 en spec
- **User Story 4 (Phase 6)**: Depende de Setup (`howler` instalado) y de US3 (`playBreak` al romper props); independiente del render
- **Polish (Phase 7)**: Depende de todas las historias deseadas

### User Story Dependencies

- **User Story 1 (P1)**: Tras Foundational — sin dependencias de otras historias
- **User Story 3 (P2)**: Tras US1 (renderer/drawables + zonas); testeable en solitario
- **User Story 2 (P1)**: Tras US1 (bounds de zona); no depende de US3/US4; testeable en solitario
- **User Story 4 (P3)**: Tras US3 (usa `playBreak` en ruptura); `howler` ya en T002; testeable en solitario

### Within Each User Story

- Tests TDD primero (deben FALLAR) → implementación → ejecutar la suite
- En US1: loader street (`T004`) ∥ `Renderer` (`T005`); `GameEngine` dibujo (`T006`) requiere `T003 + T005`; zonas (`T007`) ∥ GO HTML (`T008`) ∥ farolas (`T010`) tras `T006`; `updateZoneProgress` (`T009`) requiere `T007 + T008`; `main.ts` (`T011`) requiere `T004 + T005`; `T012` al final
- En US3: test (`T013`) ∥ loader props (`T014`); `Props.ts` (`T015`) requiere `T003 + T014`; `Player.heal` (`T016`) ∥ `T015`; integración (`T017`) requiere `T015 + T016`; dibujo (`T018`) requiere `T005 + T017`; `T019` al final
- En US2: test (`T020`) ∥ caps knockback (`T021`) ∥ campos/flanqueo (`T022`) — tres frentes; `T023` requiere `T021 + T022`; `T024` al final
- En US4: test (`T025`) ∥ capa Howler (`T026`); synth+`playBreak` (`T027`) requiere `T026`; mute (`T028`) requiere `T026`; cableado GameEngine (`T029`) requiere `T027`; `T030` al final
- Historia completa antes de pasar a la siguiente en el orden solicitado

### Parallel Opportunities

- **Setup**: `T001` → `T002` (secuencial: deps tras base verde)
- **Foundational**: `T003` solo
- **US1**: `T004` ∥ `T005` → `T006` → `T007` ∥ `T008` ∥ `T010` → `T009` → `T011` → `T012`
- **US3**: `T013` ∥ `T014` → `T015` ∥ `T016` → `T017` → `T018` → `T019`
- **US2**: `T020` ∥ `T021` ∥ `T022` → `T023` → `T024`
- **US4**: `T025` ∥ `T026` → `T027` ∥ `T028` → `T029` → `T030`
- Historias distintas: paralelismo lógico posible, pero **no** en paralelo en el
  mismo repo (mismos archivos fuente: `GameEngine.ts` es compartido por las 4)

---

## Parallel Example: User Story 1

```text
# Lanzar juntas al empezar US1 (archivos distintos, sin dependencias):
Task: "T004 loadStreetBg/createStreetTexture en src/SpriteSheetLoader.ts"
Task: "T005 Crear src/Renderer.ts (Pixi + fallback Canvas)"

# Después, en cadena:
Task: "T006 Migrar render() de GameEngine a drawables + Renderer"   # requiere T003 + T005
Task: "T007 Zonas + cámara + bounds por zona"                      # requiere T006
Task: "T008 #go-signal HTML/CSS  ∥  T010 Farolas/lights"           # archivos distintos
Task: "T009 updateZoneProgress (GO + cruce)"                       # requiere T007 + T008
Task: "T011 main.ts ensamblaje"                                    # requiere T004 + T005
Task: "T012 npm test + typecheck"                                  # requiere todo US1
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Completar Phase 1: Setup (T001–T002)
2. Completar Phase 2: Foundational (T003) — CRÍTICO
3. Completar Phase 3: User Story 1 (T004–T012)
4. **PARAR Y VALIDAR**: quickstart V1 + V2 + V7.4 + `npm test` en verde
5. Demo listo: Pixi/WebGL + scroll por zonas + GO (valor visible inmediato)

### Incremental Delivery (orden solicitado)

1. Setup + Foundational → base lista (deps + tipos)
2. **US1** → sin regresiones → demo de render Pixi + scroll + GO
3. **US3** → `props-lifecycle` verde → demo de props rompibles + pollo
4. **US2** → `tactical-ai` verde → demo de derribo corto + ≤2 atacantes
5. **US4** → `audio-fallback` verde → demo de synth mejorado + M unificado
6. Polish (T031–T033) → batería completa + quickstart V1-V9 + revisión v5.0.0

### Sequential Delivery (recomendado en este repo)

Como las 4 historias comparten `src/GameEngine.ts` (y US1 es base de zonas para
US3/US2; US3 aporta `playBreak` a US4), la entrega en el **orden solicitado**
P1 render → P2 props → P1 táctica → P3 audio evita conflictos y mantiene cada
checkpoint verde con `npm test`.

---

## Notes

- [P] = archivos distintos, sin dependencias de tareas incompletas
- [Story] solo en fases de historia (US1–US4); Setup/Foundational/Polish sin label
- Cada tarea incluye la ruta exacta del archivo
- Citar `data-model.md` = fuente canónica de restricciones de campos (§1 tipos, §2 Renderer, §3 Props, §4 GameEngine, §5 SoundSynth)
- Ejecutar `npm test` tras cada historia; `npm run typecheck`/`npm run build` en T012/T019/T024/T030/T031
- **Sin MP3 en `public/audio/`**: FR-013/FR-014 se cumplen con Howler cableado + fallback synth (ratificación 2026-12-22); el BGM solo suena si el archivo aparece (no es bloqueante)
- `playBreak` se cablea en US3 (T017) con el método provisorio actual si US4 aún no existe, y se re-mapea/enriquece en T027–T029 — encadenamiento documentado, no deuda
- Detenerse en cada checkpoint para validar la historia de forma independiente
