# Tasks: Animación de caminata/carrera y combo con hit-confirm

**Input**: Design documents from `/specs/004-walk-run-hitconfirm-combo/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: **Incluidos** — solicitados explícitamente en el argumento del comando
("actualizar las pruebas unitarias del sistema de combate") y en plan.md §árbol
(R9). Se escriben ANTES de la implementación de cada historia (TDD).

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

**Contexto del argumento**: "cargar `mario_walk_run.png` y configurar los ciclos
temporizados de caminata y carrera (US1), implementar la lógica hit-confirm del
combo de 7 hits permitiendo cambiar de enemigo (US2), ocultar el rectángulo de
debug (US3), y actualizar las pruebas unitarias del sistema de combate (US1/US2)".

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- **Single project**: `src/`, `tests/` at repository root (según plan.md)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Confirmar la línea base verde antes de tocar código

- [X] T001 Verificar la línea base en la raíz del proyecto: ejecutar `npm run typecheck`, `npm test` y `npm run build` y confirmar que los tres pasan sin cambios (si alguno falla, corregirlo antes de continuar)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Tipos compartidos que US1 necesita antes de tocar el cargador

**⚠️ CRITICAL**: US1 no puede comenzar hasta completar esta fase. US2/US3 solo
comparten archivos (`Player.ts`, `GameEngine.ts`) con US1 → se ejecutan después en
orden de prioridad (ver Dependencies).

- [X] T002 Añadir los tipos de animación en `src/types.ts`: interfaces `SpriteFrame` (`image`, `rect`) y `AnimationClip` (`frameMs`, `scale`, `frames`) y campo opcional `SpriteSet.animations`, según `data-model.md` §1 con sus restricciones (`AnimationClip.frameMs > 0`; `AnimationClip.scale > 0` y finito; `AnimationClip.frames.length >= 1`) — bloquea US1

**Checkpoint**: Fundación lista — la implementación de historias puede comenzar

---

## Phase 3: User Story 1 - Animación fluida de caminata y carrera (Priority: P1) 🎯 MVP

**Goal**: Caminata en bucle de 4 cuadros @110 ms y carrera de 3 cuadros @90 ms
desde `public/sprites/mario_walk_run.png`, con recorte por alfa, anclaje de pies
≤1 px y degradación elegante si el asset falta (FR-001..FR-003, FR-010).

**Independent Test**: `npm test` con `player-anim.test.ts` verde; en el navegador,
mover a Mario → ciclo de 4 cuadros a 110 ms (quickstart V1); forzando
`running = true` → ciclo de 3 cuadros a 90 ms (V2); sin el PNG → paso estático
sin errores (V6).

**Contrato**: `contracts/sprite-animations.md` (este es su test de contrato).

### Tests for User Story 1 (TDD ⚠️ — escribir primero y verificar que fallan)

- [X] T003 [P] [US1] Crear `tests/unit/player-anim.test.ts`: acumulación de `Player.animTime` en pose estable, reset a 0 al cambiar de pose (walk→idle→walk) y casos de `frameIndexAt` (bucle modular, `timeMs` menor que `frameMs`, `frameCount = 1`); importar `frameIndexAt` desde `src/SpriteSheetLoader.ts` — DEBE FALLAR todavía (TDD)

### Implementation for User Story 1

- [X] T004 [P] [US1] Extraer `scanCells(image, columns, rows, count)` en `src/SpriteSheetLoader.ts` a partir de `scanPoses` (partición `Math.round(i * width / columns)` + `scanAlphaBox` por celda), sin cambio de comportamiento para las hojas 1-2
- [X] T005 [US1] Implementar en `src/SpriteSheetLoader.ts`: `loadSheet3()` (1 fila × 6 columnas de `/sprites/mario_walk_run.png`), exportar `frameIndexAt(timeMs, frameMs, frameCount)` y ampliar `createSpriteSet(first, second, third?)` para construir `animations.walk` (cuadros `[0,1,2,3]` @110 ms) y `animations.run` (cuadros `[4,5]` de hoja3 + `rects.run` de hoja2 @90 ms) con `scale3 = TARGET_HEIGHT / frames[0].sh` aplicado a ambos clips y degradación elegante (`animations = undefined`) si `third` falla — `data-model.md` §3, `contracts/sprite-animations.md` §1-2, research R2/R4
- [X] T006 [US1] Actualizar `src/main.ts`: añadir `SpriteSheetLoader.loadSheet3()` al `Promise.allSettled` y pasar el tercer resultado a `createSpriteSet(first, second, third)` (sin lógica nueva, solo ensamblaje)
- [X] T007 [P] [US1] Añadir en `src/Player.ts` el reloj de animación: campos `animTime` (inicio 0) y `animPose` (inicio `"idle"`), con reset a 0 y cambio de `animPose` cuando `this.pose` difiere, o `animTime += dt` si persiste, al final de `update()` — `data-model.md` §2 (`Player.animTime`, `Player.animPose`)
- [X] T008 [US1] Modificar `GameEngine.drawPlayer` en `src/GameEngine.ts`: resolver `{image, rect, scale}` con `set.animations?.[pose]` + `frameIndexAt(player.animTime * 1000, clip.frameMs, clip.frames.length)` cuando exista el clip, o la rama estática actual cuando no; un único bloque de dibujo con flipX + `drawImage` + tinte del especial; fallback rectangular intacto — research R7, `data-model.md` §4
- [X] T009 [US1] Ejecutar `npm test` y `npm run typecheck`: `player-anim.test.ts` en verde y sin regresiones en los tests de la spec 003

**Checkpoint**: User Story 1 funcional y testeable de forma independiente (MVP)

---

## Phase 4: User Story 2 - Combo terrestre con hit-confirm (Priority: P2)

**Goal**: El combo de 7 golpes avanza solo si el golpe anterior impactó; whiff →
jab; impacto a otro enemigo dentro de la ventana continúa la cadena; finisher solo
tras 6 confirmaciones (FR-004..FR-007).

**Independent Test**: `npm test` con `player-hitconfirm.test.ts` y
`player-combo.test.ts` verdes; en el navegador, quickstart V4 (whiff → siempre jab;
confirmar → paso n+1; cambio de enemigo → cadena continúa; 7 confirmaciones →
finisher).

**Contrato**: `contracts/combo-hit-confirm.md` (su test de contrato son las
unidades de `player-hitconfirm`).

### Tests for User Story 2 (TDD ⚠️ — escribir primero y verificar que fallan)

- [X] T010 [P] [US2] Crear `tests/unit/player-hitconfirm.test.ts`: whiff (punch sin impacto simulado) → siguiente punch = paso 1; `hitConfirmed = true` entre punches → paso n+1; `receiveDamage` y `receiveEnemyHit` sin bloquear → reset a paso 1; expiración de ventana → reset; finisher confirmado → siguiente punch = paso 1; `hitConfirmed` en `false` tras cada `punch()` — `contracts/combo-hit-confirm.md` §2 (TDD: falla contra el avance actual al presionar)

### Implementation for User Story 2

- [X] T011 [US2] Implementar en `src/Player.ts`: campo público `hitConfirmed` (inicio `false`) y regla de avance en `punch()` — `avanza = comboTimer > 0 && hitConfirmed`; `comboStep = avanza ? (comboStep % 7) + 1 : 1`; tras elegir paso, `hitConfirmed = false`; resets a `false` en `receiveDamage()`, `receiveEnemyHit()` (sin bloquear) y en la expiración de ventana junto con `comboStep = 0` — `data-model.md` §2 (`Player.hitConfirmed`) y §6
- [X] T012 [US2] Cambiar `resolveAttack` en `src/GameEngine.ts` para devolver `boolean` (`hitAny`) y, en la rama de `punch()` de `handleActions`, ejecutar `if (hit) this.player.hitConfirmed = true`; la rama `special()` ignora el retorno y los golpes sostenidos (`updateSustained`) no tocan la bandera — `contracts/combo-hit-confirm.md` §1, §3
- [X] T013 [US2] Actualizar `tests/unit/player-combo.test.ts` a la semántica hit-confirm: inyectar `player.hitConfirmed = true` después de cada `punch()` en los tests que encadenan pasos («encadena punch1 → finisher», «el finisher hace 20…», «la cadena cierra…», «el daño recibido cancela…»); los tests de expiración y de pasos 1-6 se mantienen — research R9
- [X] T014 [US2] Ejecutar `npm test`: `player-hitconfirm`, `player-combo` y `player-anim` todos verdes

**Checkpoint**: US1 y US2 funcionan de forma independiente

---

## Phase 5: User Story 3 - Limpieza visual de hitboxes (Priority: P3)

**Goal**: Cero rectángulos de hitbox de ataque en el renderizado normal, con la
maquinaria visual eliminada (no solo apagada) (FR-008..FR-009).

**Independent Test**: greps de `quickstart.md` V5 §2 sin resultados +
`npm run typecheck`/`npm run build`; en el navegador, 60 s sin rectángulos de
ataque (V5) con el resto de la interfaz intacta.

**Contrato**: `contracts/hitbox-visibility.md` (§2 es el alcance de T015/T016).

### Tests for User Story 3

> Sin tests unitarios nuevos: es un cambio de render (precedente 003). La
> verificación es estática (T017) + manual (T019/V5).

### Implementation for User Story 3

- [X] T015 [US3] Eliminar en `src/GameEngine.ts` el dibujo y la maquinaria visual huérfana: método `drawAttacks()` y su llamada en el render, array `attacks` (+ sus `push`), `updateAttacks()` (+ llamada), `spawnEnemyAttackHitbox()` (+ llamada al transicionar a `attack`), `sustainedVisual`, interfaz `ActiveAttack`, constantes `SUSTAINED_VISUAL_DURATION` y `ENEMY_ATTACK_DURATION`, y su reset en `resetGame()`; **conservar** `sustainedHits`, `sustainedKind` y toda la lógica de daño (`resolveAttack`, `meleeHits`, `radialHits`, bucle de `updateSustained`) — `contracts/hitbox-visibility.md` §2
- [X] T016 [US3] Eliminar el campo `AttackSpec.duration` de `src/types.ts` y sus asignaciones en `src/Player.ts` (`punch`, `special`) y `src/GameEngine.ts` (spec de `updateSustained` y la que quede huérfana) — `data-model.md` §1 (`AttackSpec.duration`), `contracts/hitbox-visibility.md` §2
- [X] T017 [US3] Verificar FR-008: ejecutar los greps de `quickstart.md` V5 §2 (`drawAttacks|spawnEnemyAttackHitbox|sustainedVisual|ActiveAttack|ENEMY_ATTACK_DURATION|SUSTAINED_VISUAL_DURATION` en `src/`) sin resultados, revisar que `spec.rect` solo se usa en colisión, y pasar `npm run typecheck` + `npm run build`

**Checkpoint**: Las tres historias funcionan de forma independiente

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Batería completa, validación manual y revisión constitucional

- [X] T018 Ejecutar la batería completa en la raíz: `npm run typecheck`, `npm test`, `npm run build` — los tres verdes (`quickstart.md` §1)
- [ ] T019 Ejecutar la validación manual `quickstart.md` V1-V7 y anotar resultados: V1 caminata 4 cuadros @110 ms; V2 carrera forzada (`running = true` temporal, **revertir**); V3 anclaje ≤1 px y tamaño estable; V4 hit-confirm completo; V5 cero hitboxes 60 s; V6 hoja3 renombrada → fallback y restauración; V7 regresión spec 003 (flipX, sombra, tinte, bloqueo, panel)
- [X] T020 Revisión final constitucional v3.0.0: sin etiquetas `<img>`/`<audio>`/`<video>` ni llamadas de red; lógica confinada a `GameEngine`, `Player`, `Enemy`, `InputHandler`, `SoundSynth`, `SpriteSheetLoader` (sin clases nuevas); fallback rectangular operativo (V6); cero hitboxes de ataque dibujadas (V5/`quickstart.md` §3)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Sin dependencias — arranca de inmediato
- **Foundational (Phase 2)**: Depende de Setup — **bloquea US1** (tipos de animación)
- **User Story 1 (Phase 3)**: Depende de Foundational
- **User Story 2 (Phase 4)**: Lógicamente independiente, pero comparte `src/Player.ts` y `src/GameEngine.ts` con US1 → se ejecuta **después** de US1 para evitar conflictos de archivo
- **User Story 3 (Phase 5)**: Comparte `src/GameEngine.ts`, `src/Player.ts` y `src/types.ts` con US1/US2 → se ejecuta **después** de US2
- **Polish (Phase 6)**: Depende de todas las historias deseadas

### User Story Dependencies

- **User Story 1 (P1)**: Tras Foundational — sin dependencias de otras historias
- **User Story 2 (P2)**: Tras Foundational; recomendado después de US1 (archivos compartidos); testeable en solitario
- **User Story 3 (P3)**: Tras Foundational; recomendado después de US2 (archivos compartidos); testeable en solitario

### Within Each User Story

- Tests TDD primero (deben FALLAR) → implementación → ejecutar la suite
- En US1: `scanCells`/tipos antes que `loadSheet3`; `loadSheet3` antes que `main.ts`; reloj (`Player`) y loader antes que `drawPlayer`
- En US2: test nuevo → `Player` (bandera) → `GameEngine` (cableado) → actualizar tests viejos → suite
- Historia completa antes de pasar a la siguiente prioridad

### Parallel Opportunities

- **US1**: `T003` (tests) ∥ `T004` (loader refactor) ∥ `T007` (Player reloj) — tres archivos distintos sin dependencias; luego `T005` → `T006` ∥ (`T008` requiere T005+T007) → `T009`
- **US2**: `T010` (test nuevo) puede iniciarse en paralelo con las tareas finales de US1 (archivo propio); `T011` ∥ `T012` comparten solo el nombre de campo (mínimo acoplamiento) pero se recomienda secuencial por claridad; `T013` depende de `T011`
- **Setup/Foundational**: `T001` solo; `T002` solo
- Historias distintas: paralelismo lógico posible entre US1/US2/US3 si no se comparten ramas, pero **no** en paralelo en el mismo repo (mismos archivos fuente)

---

## Parallel Example: User Story 1

```text
# Lanzar juntas al empezar US1 (archivos distintos, sin dependencias):
Task: "T003 Crear tests/unit/player-anim.test.ts (TDD)"
Task: "T004 Extraer scanCells en src/SpriteSheetLoader.ts"
Task: "T007 Añadir reloj animTime/animPose en src/Player.ts"

# Después, en cadena:
Task: "T005 loadSheet3 + frameIndexAt + createSpriteSet(3 args)"   # requiere T004
Task: "T006 Cargar sheet3 en src/main.ts"                          # requiere T005
Task: "T008 drawPlayer con clips en src/GameEngine.ts"             # requiere T005 + T007
Task: "T009 npm test + typecheck"                                  # requiere todo US1
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Completar Phase 1: Setup (T001)
2. Completar Phase 2: Foundational (T002) — CRÍTICO
3. Completar Phase 3: User Story 1 (T003-T009)
4. **PARAR Y VALIDAR**: quickstart V1/V2/V3/V6 + `npm test` en verde
5. Demo listo: caminata/carrera animadas (valor visible inmediato)

### Incremental Delivery

1. Setup + Foundational → base lista
2. **US1** → test independiente → demo (MVP)
3. **US2** → `player-hitconfirm` + `player-combo` verdes → demo del combo hit-confirm
4. **US3** → greps limpios + V5 → demo sin rectángulos de debug
5. Polish (T018-T020) → batería completa + quickstart + revisión constitucional

### Sequential Delivery (recomendado en este repo)

Como US1/US2/US3 comparten `src/Player.ts`, `src/GameEngine.ts` y `src/types.ts`,
la entrega por prioridad P1 → P2 → P3 evita conflictos y mantiene cada checkpoint
verde con `npm test`.

---

## Notes

- [P] = archivos distintos, sin dependencias de tareas incompletas
- [Story] solo en fases de historia (US1/US2/US3); Setup/Foundational/Polish sin label
- Cada tarea incluye la ruta exacta del archivo
- Citar `data-model.md` = fuente canónica de restricciones de campos (§1 tipos, §2 Player)
- Ejecutar `npm test` tras cada historia; `npm run typecheck`/`npm run build` en T017/T018
- Detenerse en cada checkpoint para validar la historia de forma independiente
