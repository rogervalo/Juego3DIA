# Tasks: Sprites del protagonista y sistema de combate estilo Final Fight

**Input**: Design documents from `/specs/003-sprite-combat-system/`

**Prerequisites**: [plan.md](./plan.md) (required), [spec.md](./spec.md) (required for user stories), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: Sí — solicitadas explícitamente en el argumento del comando («pruebas unitarias para la lógica del combo y el bloqueo»). Se generan en la fase final (orden pedido: implementación → tests), no en TDD-first.

**Organization**: Tareas agrupadas por user story; el **orden de fases sigue el argumento del comando**: (1) carga y recorte de sprites → (2) estados de combate con hitboxes → (3) renderizado con flipX y sombra → (4) pruebas unitarias. Las etiquetas [USx] conservan la numeración del spec.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- **Single project**: `src/`, `tests/` at repository root (según plan.md — estructura `src/` plano)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Infraestructura de verificación compartida (los tests unitarios pedidos requieren un runner; solo como devDependency, sin dependencias de runtime — constitución v2.1.0 Principio I)

- [ ] T001 Add `vitest` as devDependency and `"test": "vitest run"` script in package.json (dev-only tool; no runtime dependency)
- [ ] T002 Run `npm run typecheck && npm run build` to confirm a green baseline before any change

**Checkpoint**: Baseline verificado; herramienta de tests disponible.

---

## Phase 2: Foundational — Carga y recorte automático de los sprite sheets (Blocking Prerequisites)

**Purpose**: Cargador de hojas con recorte por transparencia — prerequisito del renderizado (US2) y base de verificación visual de los estados de combate. Orden fijado por el argumento del comando («primero la carga y recorte»).

**⚠️ CRITICAL**: El US2 (renderizado) no puede comenzar hasta que esta fase esté completa.

- [ ] T003 Add `PlayerPose` union (15 valores), `PoseRect` and `SpriteSet` types to src/types.ts (data-model.md §1 `PlayerPose`, §2 `PoseRect`/`SpriteSet`)
- [ ] T004 Create src/SpriteSheetLoader.ts: load `/sprites/mario_combat1.png` (2×5) and `/sprites/mario_combat2.png` (1×5) per contracts/sprite-sheets.md §1-2; cell partition `x_i = round(i × 2688 / 5)` (data-model.md §2, research R1); per-cell alpha bounding-box scan via offscreen canvas `getImageData` (research R2); global `scale = 74 / altoBBox(idle)` (data-model.md §2 `SpriteSet.scale`); resolve `SpriteSet | null`, `null` on any failure (data-model.md §2 validación, contracts/sprite-sheets.md §4, research R5)
- [ ] T005 Wire sprite plumbing: src/main.ts `Promise.allSettled` over both sheets before `engine.start()`; src/GameEngine.ts constructor gains `spriteSet: SpriteSet | null` stored as readonly field, no render change yet (research R5)

**Checkpoint**: Foundation ready — el loader produce `SpriteSet` o `null` y llega al motor; las user stories pueden comenzar.

---

## Phase 3: User Story 1 - Combo terrestre de 7 golpes con finisher (Priority: P1) 🎯 MVP

**Goal**: Cadena punch1 → punch2 → uppercut → knee → midKick → highKick → finisher con ventana de 0,7 s; finisher con doble de daño y knockback ×2.

**Independent Test**: Con enemigo a distancia, pulsar Z 7 veces < 0,7 s entre pulsaciones → 7 poses en orden y finisher con daño ≥ 2× y retroceso claramente mayor; tras esperar > 0,7 s la siguiente pulsación empieza por punch1 (quickstart V4/V5). Funciona también con fallback rectangular.

### Implementation for User Story 1

- [ ] T006 [US1] Extend `Player.punch()` in src/Player.ts to the 7-step chain: `comboStep` cycles `(comboStep % 7) + 1` while `comboTimer > 0`, `COMBO_WINDOW = 0.7` (data-model.md §3 `Player.comboStep`, `Player.comboTimer`, `Player.attackTimer`: 0,18 s por paso, > 0 ⇒ pose; research R7); damage 10 steps 1-6, 20 step 7 with `knockbackScale: 2` (data-model.md §3 constantes, §5 `AttackSpec.knockbackScale`); finisher closes the chain so the next press restarts at punch1 (data-model.md §4, spec FR-007)
- [ ] T007 [US1] Add optional `knockbackScale` param (default 1) to `Enemy.receiveHit` in src/Enemy.ts and multiply the effective knockback speed by it (data-model.md §5, research R9)
- [ ] T008 [US1] Pass `spec.knockbackScale` through `GameEngine.resolveAttack` → `Enemy.receiveHit` in src/GameEngine.ts (data-model.md §5)
- [ ] T009 [US1] Cancel the active combo on damage: `Player.receiveDamage` in src/Player.ts resets `comboStep` and `comboTimer` to 0 (spec US1 scenario 6, data-model.md §4)

**Checkpoint**: US1 funcional y testeable de forma independiente (V4/V5).

---

## Phase 4: User Story 4 - Bloqueo frontal con la tecla K (Priority: P4)

**Goal**: K mantenido en el suelo → postura block: −70 % daño frontal sin retroceso; dorsal completo con retroceso; Z/C cancelan la guarda; sin efecto en el aire.

**Independent Test**: Enemigo al frente ataca con K mantenido → daño ≤ 30 % base y retroceso del jugador 0; por la espalda → 100 % con retroceso; K en el aire → sin bloqueo; Z con K → punch1 (quickstart V8-V11).

### Implementation for User Story 4

- [ ] T010 [US4] Add action `block: ["KeyK"]` to `ACTION_KEYS` and `"KeyK"` to `MAPPED_CODES` in src/InputHandler.ts (contracts/ui-input.md §1, research R12)
- [ ] T011 [US4] Add to src/Player.ts: `hurtTimer` (0,3 s), `knockbackTimer`/`knockbackVx` (0,18 s × 150 px/s) and derive `blocking` per frame = `isHeld("block") ∧ grounded ∧ attackTimer === 0 ∧ specialTimer === 0 ∧ hurtTimer === 0`, applying self-knockback inside `BOUNDS` in `update()` (data-model.md §3 `Player.blocking`, `Player.hurtTimer`, `Player.knockbackTimer`, `Player.knockbackVx`; §7; research R6/R10)
- [ ] T012 [US4] Implement `Player.receiveEnemyHit(amount, sourceX)` in src/Player.ts: frontal rule `(sourceX − x) × facingSign ≥ 0` (solape en X ⇒ frontal); blocking+frontal → `floor(amount × 0,3)` and no self-knockback; otherwise full damage + knockback; sets `hurtTimer` when not blocked-frontally (data-model.md §7, research R10; spec FR-011/FR-012)
- [ ] T013 [US4] Route enemy damage in `GameEngine.updateEnemies` through `player.receiveEnemyHit` instead of `receiveDamage` in src/GameEngine.ts (data-model.md §7)
- [ ] T014 [US4] Add «Bloqueo» control group with `<kbd data-keys="KeyK">K</kbd>` to index.html and `flex-wrap` adjustment in src/styles.css if the 5th group overflows (spec FR-015, contracts/ui-input.md §2)

**Checkpoint**: US4 funcional; guarda verificable con V8-V11.

---

## Phase 5: User Story 3 - Patada aérea y placaje en carrera (Priority: P3)

**Goal**: Z en el aire → jumpKick con hitbox hasta aterrizar (1 golpe/enemigo/salto); Z con carrera → dashShove que golpea y empuja enemigos de la trayectoria.

**Independent Test**: Saltar y pulsar Z sobre un enemigo → daño 1× y hitbox desaparece al aterrizar; con carrera (spec 002) activa, Z → placaje dañando/empujando a todo enemigo en la ruta (quickstart V6/V7; V7 inalcanzable hasta la spec 002 — seam `running`).

### Implementation for User Story 3

- [ ] T015 [US3] Add to src/Player.ts: `running` (default `false`, seam de la spec 002 — research R11), `jumpKickActive`, `dashTimer` (0,35 s) and branch `punch()`: airborne → activate jumpKick; ground with `running === true` → activate dashShove that advances at run speed while `dashTimer > 0` (data-model.md §3 `Player.running`, `Player.jumpKickActive`, `Player.dashTimer`; §4)
- [ ] T016 [US3] Compute `Player.sustained { kind, rect }` each frame (frontal melee rect `MELEE_WIDTH × MELEE_HEIGHT` with `MELEE_DEPTH_TOLERANCE`) and clear it on landing / dash end / kind change in src/Player.ts (data-model.md §6 `Player.sustained`, research R8)
- [ ] T017 [US3] Implement sustained-hit resolution in src/GameEngine.ts: per-frame `meleeHits` for enemies not in the `sustainedHits` Set (one hit per enemy per activation, FR-009), `receiveHit` with `knockbackScale: 1.5` for dashShove, refresh the visual `ActiveAttack` while active and remove it on end (data-model.md §6 y nota §3; research R8/R13)

**Checkpoint**: US3 funcional (V6 siempre; V7 tras la spec 002).

---

## Phase 6: User Story 2 - Renderizado del protagonista con sprites anclados (Priority: P2)

**Goal**: Pose de sprite por estado, pies anclados al suelo, flipX al mirar a la izquierda, sombra visible durante el salto y fallback rectangular si `SpriteSet` es `null`.

**Independent Test**: Estados con pose correcta sin «saltos» visuales entre frames; volteo al cambiar de dirección; sombra durante el vuelo; PNG bloqueado → rectángulo azul jugable (quickstart V1-V3, V12).

> **Nota**: Esta historia se sitúa tras las de combate por orden explícito del argumento; su `Player.pose` lee los campos implementados en US1/US3/US4 (data-model.md §1).

### Implementation for User Story 2

- [ ] T018 [US2] Add `Player.pose` getter in src/Player.ts with fixed priority `hurt > dashShove > jumpKick > jump > block > combo(punch*) > run > walk > idle` (data-model.md §1; consumes `hurtTimer` de US4, `comboStep`/`attackTimer` de US1, `jumpKickActive`/`dashTimer`/`running` de US3)
- [ ] T019 [US2] Rewrite `GameEngine.drawPlayer` in src/GameEngine.ts: with `spriteSet` present, draw the pose rect scaled by `spriteSet.scale` anchored center-bottom at `position.x` / `groundY − elevation` with a `-1` X transform when `facing === "left"`; apply the existing special-cue tint (`#a5b4fc`) as an overlay while `specialTimer > 0` so SC-009 stays observable; keep the current rect drawing as fallback when `spriteSet === null`; confirm the existing ground shadow ellipse remains visible during jumps (contracts/sprite-sheets.md §3-4, spec FR-002/FR-003/FR-004/FR-005; research R3/R4/R5)

**Checkpoint**: Las 4 user stories funcionan de forma independiente; valor visual completo entregado.

---

## Phase 7: Unit Tests — lógica de combo y bloqueo (solicitadas en el argumento)

**Purpose**: Pruebas unitarias pedidas «finalmente», escritas tras la implementación (orden del argumento; no TDD-first). Entorno node de vitest; `InputHandler` se sustituye por un stub sin DOM (Player no toca `window` en estos caminos).

- [ ] T020 [P] [US1] Create tests/unit/player-combo.test.ts covering: 7-step order punch1→finisher, window expiry restarts at punch1, finisher damage 20 + `knockbackScale` 2, chain closes after finisher, incoming damage cancels the chain (data-model.md §3 `Player.comboStep`, `Player.comboTimer`, §5; spec US1 scenarios 1-6)
- [ ] T021 [P] [US4] Create tests/unit/player-guard.test.ts covering: frontal damage ≤ 30 % (`floor(amount × 0,3)`; test con daños reales 6 y 8 del enemigo) with self-knockback 0, dorsal full damage + knockback, airborne does not block, `attackTimer > 0` clears `blocking` (tras avanzar `player.update(dt)`), releasing K clears `blocking` (data-model.md §7, §3 `Player.blocking`; spec US4 scenarios 1-7)
- [ ] T022 Run `npm test`, `npm run typecheck` and `npm run build`; fix until all green (quickstart §2)

---

## Phase N: Polish & Cross-Cutting Concerns

**Purpose**: Cumplimiento de contratos, validación end-to-end y compuertas constitucionales

- [ ] T023 [P] Review implementation against contracts/sprite-sheets.md §2 pose order and contracts/ui-input.md §1-2 key behavior; fix any mismatch
- [ ] T024 Execute the full quickstart.md §3 scenarios V1-V15 (including fallback V12 and the V7 seam note) and record results
- [ ] T025 [P] Constitution quality gates review per quickstart.md §4: typecheck/build green, no `<img>`/`<audio>`/`<video>` nor network calls in src/, logic confined to `GameEngine`, `Player`, `Enemy`, `InputHandler`, `SoundSynth`, `SpriteSheetLoader`, semitransparent hitboxes, rectangular fallback verified

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Setup (T003 tipos antes que T004 loader; T005 cableado tras T004) — **BLOCKS US2**; es además el primer paso pedido por el argumento
- **US1 (Phase 3)**: Depends on Foundational (puede probarse con fallback aunque no lo use)
- **US4 (Phase 4)**: Depends on Foundational; orden del argumento tras US1
- **US3 (Phase 5)**: Depends on Foundational; orden del argumento tras US4
- **US2 (Phase 6)**: Depends on Foundational **y lee campos de US1/US3/US4** (`Player.pose`, data-model.md §1) — debe ir después de las tres historias de combate (coincide con el argumento)
- **Tests (Phase 7)**: Depend on US1 y US4 implementadas (orden del argumento: «finalmente pruebas»)
- **Polish (Final)**: Depends on all stories + tests

### User Story Dependencies

- **US1 (P1)**: Tras Foundational — sin dependencias de otras stories
- **US4 (P4)**: Tras Foundational — sin dependencias lógicas de otras stories
- **US3 (P3)**: Tras Foundational — sin dependencias lógicas; requiere seam `running` (spec 002 externa)
- **US2 (P2)**: Tras Foundational **+ US1 + US3 + US4** (lee `comboStep`, `blocking`/`hurtTimer`, `jumpKickActive`/`dashTimer`/`running` en la resolución de pose)
- Nota: US1/US4/US3 comparten `src/Player.ts` y `src/GameEngine.ts` → ejecución secuencial recomendada aunque son independientes en objetivo.

### Within Each User Story

- Types/fields before logic; Player before GameEngine wiring; implementation before manual quickstart checks
- Story complete (checkpoint Vx) before moving to the next phase

### Parallel Opportunities

- T001 ∥ T002 (distintos ámbitos: package.json vs verificación) — opcional
- T020 ∥ T021 (archivos de test distintos)
- T023 ∥ T025 (revisión de contratos vs compuertas constitucionales)
- Historias de combate NO paralelizables entre sí (mismos ficheros `Player.ts`/`GameEngine.ts`)

---

## Parallel Example: Tests (Phase 7)

```bash
# Launch both unit test files together:
Task: "Create tests/unit/player-combo.test.ts"
Task: "Create tests/unit/player-guard.test.ts"

# Then run the suite once:
npm test && npm run typecheck && npm run build
```

## Parallel Example: Setup (Phase 1)

```bash
Task: "Add vitest devDependency and test script in package.json"
Task: "Run npm run typecheck && npm run build to confirm green baseline"
```

---

## Implementation Strategy

### MVP First (Foundational + User Story 1)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL — loader de sprites)
3. Complete Phase 3: US1 (combo de 7 golpes)
4. **STOP and VALIDATE**: quickstart V4/V5 (el combo es jugable incluso con fallback rectangular)
5. Demo if ready

### Incremental Delivery

1. Setup + Foundational → SpriteSheetLoader listo (`SpriteSet | null`)
2. Add US1 → combo de 7 con finisher reforzado → demo (MVP)
3. Add US4 → bloqueo con K → demo (V8-V11)
4. Add US3 → patada aérea y placaje → demo (V6; V7 con la spec 002)
5. Add US2 → renderizado completo con sprites anclados y flipX → demo (V1-V3, V12)
6. Add tests → suite verde (T020-T022)
7. Polish → quickstart V1-V15 + compuertas (T023-T025)

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together
2. Combate en secuencial por ficheros compartidos: US1 → US4 → US3
3. En paralelo con US3: redacción de tests (T020/T021) — o al final, como pide el argumento
4. US2 tras las tres stories de combate
5. Polish en paralelo (T023 ∥ T025)

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability; fases 1, 2, 7 (T022) y 8 sin label de story según las reglas de formato
- Each user story is independently completable and testable (criteria en cada fase)
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- Avoid: vague tasks, same file conflicts, cross-story dependencies that break independence
