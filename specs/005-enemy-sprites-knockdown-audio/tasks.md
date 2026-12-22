# Tasks: Sprites de enemigos, derribo, HUD de vida y audio retro

**Input**: Design documents from `/specs/005-enemy-sprites-knockdown-audio/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: **Incluidos** — el spec lo exige en SC-007 ("los nuevos comportamientos
quedan cubiertos por tests unitarios") y plan.md §árbol (R10). Se escriben ANTES de
la implementación de cada historia (TDD). Loader/Dibujo/HUD/audio no llevan tests
de DOM (sin precedente en el proyecto) → quickstart.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

**Contexto del argumento**: "Mantener arquitectura pura en Vite, TypeScript, HTML5
Canvas y Web Audio API nativa sin dependencias externas."

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, US3, US4)
- Include exact file paths in descriptions

## Path Conventions

- **Single project**: `src/`, `tests/` at repository root (según plan.md)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Confirmar la línea base verde antes de tocar código

- [x] T001 Verificar la línea base en la raíz del proyecto: ejecutar `npm run typecheck`, `npm test` y `npm run build` y confirmar que los tres pasan sin cambios (si alguno falla, corregirlo antes de continuar)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Tipos compartidos que US1 y US2 necesitan antes de tocar código

**⚠️ CRITICAL**: US1 no puede comenzar hasta completar esta fase. US2/US3/US4 solo
comparten archivos con US1 → se ejecutan después en orden de prioridad (ver
Dependencies).

- [x] T002 Ampliar `src/types.ts` según `data-model.md` §1: `EnemyState` pasa a `"chase" | "attack" | "stagger" | "air" | "lying" | "gettingUp"` (elimina `knockback`/`down`); `AttackSpec` gana `knockdown?: boolean`; interfaces nuevas `EnemySpriteSheet` (`image`, `rects`), `EnemySprites` (`main`, `knockdown?`, `refHeight`) y `Spark` (`x`, `y`, `vx`, `vy`, `life`, `maxLife`, `color`, `size`) — bloquea US1 y US2

**Checkpoint**: Fundación lista — la implementación de historias puede comenzar

---

## Phase 3: User Story 1 - Sprites completos de enemigos con animación por estados (Priority: P1) 🎯 MVP

**Goal**: Enemigos renderizados con `enemy1.png` + `enemy1_knockdown.png` (caminata
2 cuadros @140 ms, ataque [3], hurt1/hurt2, flipX hacia Mario, pies anclados) con
degradación a solo `enemy1.png` o al render procedural (FR-001..FR-007).

**Independent Test**: En el navegador, quickstart V1 (caminata 2 cuadros @140 ms +
flipX) y la parte de ataque de V2 ([3] durante la ventana); V7 renombrando hojas →
degradación sin errores.

**Contrato**: `contracts/enemy-sprites.md` §1-§3 y §5 (este es su test de contrato).

### Tests for User Story 1

> Sin tests unitarios nuevos: loader + render (precedente 003/004: sin jsdom/canvas
> en el proyecto). La verificación es por typecheck + quickstart V1/V2/V7.

### Implementation for User Story 1

- [x] T003 [P] [US1] Implementar en `src/SpriteSheetLoader.ts`: `loadEnemyMain()` y `loadEnemyKnockdown()` (1 fila × 5 columnas con `scanCells(image, 5)` sobre `/sprites/enemy1.png` y `/sprites/enemy1_knockdown.png`) y `createEnemySprites(first, second?): EnemySprites | null` con la matriz de degradación (main válido + knockdown opcional; main ausente → `null`) y `refHeight = main.rects[0].sh` — `data-model.md` §3, `contracts/enemy-sprites.md` §1/§5, research R1
- [x] T004 [US1] Actualizar `src/main.ts`: añadir `loadEnemyMain()` y `loadEnemyKnockdown()` al `Promise.allSettled` (5 promises) y pasar `createEnemySprites(enemyMain, enemyKnockdown)` como 5.º argumento a `new GameEngine(...)` (sin lógica nueva, solo ensamblaje) — `data-model.md` §9
- [x] T005 [P] [US1] Añadir en `src/Enemy.ts` el reloj de animación y la orientación global: campos `animTime` (inicio 0), `animKey` (privado, inicio `"idle"`), `moving` (inicio `false`), con reset de `animTime` al cambiar la clave derivada (`chase→moving?"walk":"idle"`, resto → estado) o `animTime += dt` si persiste, al final de `update()`; asignar `moving` según desplazamiento real en `chase`; recalcular `facing` hacia el objetivo **antes del switch** en todos los estados (FR-006) — `data-model.md` §2, research R2/R3
- [x] T006 [US1] Modificar `GameEngine.drawEnemy` en `src/GameEngine.ts`: resolver `{image, rect, scale}` con la tabla estado→cuadro de `data-model.md` §4 (walk `[0]/[1]` y stagger/air con `frameIndexAt(enemy.animTime * 1000, 140, 2)`; idle `[0]`, attack `[3]`, lying `[3]`, gettingUp `[4]` fijos), `scale = enemy.bodyHeight / enemySprites.refHeight`, anclaje `y = bottomY - rect.sh * scale` con `bottomY = groundY - enemy.position.elevation`, flipX cuando `facing === "left"`; degradación sin `knockdown` sheet → cuadro `[4]` de main; `enemySprites === null` → rama procedural actual intacta (FR-007) — `contracts/enemy-sprites.md` §2-§3, research R2
- [x] T007 [US1] Ejecutar `npm test` y `npm run typecheck`: sin regresiones en la suite existente (32 tests) y con los tipos nuevos compilando

**Checkpoint**: User Story 1 funcional y testeable de forma independiente (MVP)

---

## Phase 4: User Story 2 - Física de impacto: aturdimiento sin retroceso y derribo (Priority: P1)

**Goal**: Hits 1-6 → stagger 0.25 s en el sitio (sin retroceso, IA pausada, ataque
cancelado); finisher/patada/empuje/especial → parábola → lying 1.5 s → gettingUp
0.4 s → combate; invulnerable en vuelo/tirado/levantándose; muerte sin gettingUp
(FR-008..FR-011).

**Independent Test**: `npm test` con `enemy-knockdown.test.ts` verde; en el
navegador, quickstart V2 (6 golpes sin desplazamiento) y V3 (ciclo completo +
invulnerabilidad + muerte).

**Contrato**: `contracts/knockdown-lifecycle.md` (su test de contrato son las
unidades de `enemy-knockdown`).

### Tests for User Story 2 (TDD ⚠️ — escribir primero y verificar que fallan)

- [x] T008 [P] [US2] Crear `tests/unit/enemy-knockdown.test.ts` (harness `Enemy` sin canvas): (a) golpe normal → `state === "stagger"`, `stateTimer ≈ 0.25`, Δx/Δy ≤ 1 px tras varios updates, re-stun reinicia el timer, `receiveHit → true`; (b) derribo con vida → `air` (`vy > 0`, elevación sube/baja con dt simulados) → `lying` (1.5 s) → `gettingUp` (0.4 s) → `chase`; (c) invulnerabilidad: `receiveHit` en `air`/`lying`/`gettingUp` → `false` con vida y timers intactos; (d) muerte por golpe normal o derribo → `lying` sin `air`/`gettingUp`, `isRemovable` al expirar; (e) `attack` recibe golpe → cancelado a `stagger` — `contracts/knockdown-lifecycle.md` §3 (TDD: falla contra la máquina actual `knockback`/`down`)

### Implementation for User Story 2

- [x] T009 [US2] Reescribir la máquina de estados en `src/Enemy.ts`: eliminar `knockback`/`down`; constantes `STAGGER_DURATION = 0.25`, `LYING_DURATION = 1.5`, `GETTING_UP_DURATION = 0.4`, `DEATH_LYING_DURATION = 1.0`, `LAUNCH_VELOCITY`, `AIR_GRAVITY`; `receiveHit(...)` con guard de invulnerabilidad al inicio (→ `false`), rama `health <= 0` → `lying` de muerte (sin lanzamiento), rama `knockdown` → `air` (`vy`/`hSpeed` desde `fromX` y `knockbackScale`), resto → `stagger` sin desplazamiento, **devolviendo `boolean`**; `update()` por estados: `stagger` cuenta timer → `chase`, `air` integra física (`vy -= AIR_GRAVITY*dt; elevation += vy*dt; x += hSpeed*dt` + clamp) al aterrizar → `lying`, `lying`/`gettingUp` cuentan timer (vivo → `gettingUp` → `chase`; muerto → `isRemovable` sobre `lying`); `moving = false` fuera de `chase` — `data-model.md` §2, `contracts/knockdown-lifecycle.md` §2-§3, research R3
- [x] T010 [US2] Marcar el flag de derribo en `src/Player.ts`: en `punch()` añadir `knockdown: this.comboStep === 7` al `AttackSpec` (tras el cálculo de paso); en `special()` añadir `knockdown: true` — `data-model.md` §7, `contracts/knockdown-lifecycle.md` §1
- [x] T011 [US2] Centralizar efectos de impacto en `src/GameEngine.ts`: nuevo método privado `applyEnemyHit(enemy, spec)` que llama `enemy.receiveHit(spec.damage, ..., spec.knockdown ?? false, spec.knockbackScale ?? 1)` y, solo si devuelve `true`, reproduce el sonido de impacto (manteniendo `playDamage()` provisional hasta US4) y devuelve `true`; `resolveAttack` delega en `applyEnemyHit` (el `hitAny` ahora solo cuenta impactos **aplicados**, no geométricos — invulnerabilidad verificable) y deja de llamar `playDamage` directamente; `updateSustained` construye specs con `knockdown: true` para `jumpKick`/`dashShove` y delega igualmente; la rama `special()` deja de duplicar `playDamage` — `data-model.md` §4, `contracts/knockdown-lifecycle.md` §1/§4, research R4
- [x] T012 [US2] Detectar la caída en `src/GameEngine.ts`: en el bucle de enemigos, comparar el estado anterior de cada enemigo con el actual; al transicionar `air → lying` llamar `sound.playLand()` (sonido de caída, FR-014 — el resto de categorías llega en US4) — `data-model.md` §5, research R4
- [x] T013 [US2] Ejecutar `npm test` y `npm run typecheck`: `enemy-knockdown.test.ts` en verde y sin regresiones en la suite existente

**Checkpoint**: US1 y US2 funcionan de forma independiente

---

## Phase 5: User Story 3 - HUD de vida con resistencia variable (Priority: P2)

**Goal**: Barra del último enemigo golpeado en el HUD superior + variante tanque
(~1/3, vida ×2, tinte oscuro, misma escala/velocidad/daño) (FR-012, FR-013).

**Independent Test**: `npm test` con el caso tanque verde; en el navegador,
quickstart V4 (barra en frame, 0 tras muerte, 3-7 tanques de 15).

**Contrato**: `contracts/combat-feedback.md` §1-§2.

### Tests for User Story 3 (TDD ⚠️)

- [x] T014 [P] [US3] Añadir a `tests/unit/enemy-knockdown.test.ts` los casos de variante: constructor con `tank = true` → `maxHealth === tuning.maxHealth * 2` y `tank === true`; `tank = false` → `maxHealth` estándar — `contracts/combat-feedback.md` §2 (TDD: falla si el parámetro aún no existe)

### Implementation for User Story 3

- [x] T015 [US3] Ampliar el constructor de `src/Enemy.ts`: parámetro `tank: boolean = Math.random() < 1/3`, campo `readonly tank`, `maxHealth = tuning.maxHealth * (tank ? 2 : 1)`; `createDummy` sin cambios explícitos (usa el default) — `data-model.md` §2, research R6
- [x] T016 [P] [US3] Añadir el bloque `#enemy-hud` en `index.html` dentro de `#hud` (gemelo de VIDA: `.health health--enemy is-hidden`, label ENEMIGO, `role="progressbar"`, `#enemy-health-fill`) y las reglas en `src/styles.css`: color propio de relleno + `.health--enemy.is-hidden { display: none }` — `data-model.md` §8, `contracts/combat-feedback.md` §1
- [x] T017 [US3] Integrar la barra en `src/GameEngine.ts`: campo `hudEnemy: Enemy | null`; en `applyEnemyHit` (impacto aplicado) asignar `hudEnemy = enemy`; en `updateHud()` recalcular `width%` = `max(0, health/maxHealth)`, `aria-valuenow` y retirar `is-hidden` la primera vez (barra en 0 tras la muerte hasta el siguiente impacto); limpiar en `resetGame()` — `data-model.md` §4, `contracts/combat-feedback.md` §1
- [x] T018 [US3] Tinte de tanque en `GameEngine.drawEnemy`: si `enemy.tank` → `ctx.filter = "brightness(0.72)"` solo durante el `drawImage` (restaurar `"none"` después); en la rama procedural, oscurecer los colores RGB (×0.72) cuando `tank` — `contracts/enemy-sprites.md` §4, research R6
- [x] T019 [US3] Ejecutar `npm test` y `npm run typecheck`: suite completa en verde

**Checkpoint**: US1-US3 funcionan de forma independiente

---

## Phase 6: User Story 4 - Audio retro procedural y game feel (Priority: P3)

**Goal**: 10 efectos sintetizados distinguibles + mute M con indicador; chispas
amarillas/blancas y azules; hit-stop ~45 ms + screen shake solo en derribos
(FR-014..FR-017).

**Independent Test**: `npm test` sin regresiones; en el navegador, quickstart V5
(audio + M), V6 (chispas/hit-stop/shake) y contraste V6.4 (golpes normales sin
game feel).

**Contrato**: `contracts/combat-feedback.md` §3-§5.

### Tests for User Story 4

> Sin tests unitarios nuevos: audio (AudioContext), DOM y render (precedente:
> sin mocks de DOM/canvas). Verificación: typecheck + quickstart V5/V6.

### Implementation for User Story 4

- [x] T020 [P] [US4] Ampliar `src/SoundSynth.ts`: campo `muted` (inicio `false`) + `toggleMute(): boolean`; guard `if (this.muted) return` al inicio de `tone()`; helper privado `noise(duration, volume, filterHz)` (`AudioBuffer` de ruido blanco + `BiquadFilter` lowpass); métodos `playHitLight`, `playHitMedium`, `playHitHeavy`, `playKnockdown`, `playLand`, `playJumpKick`, `playShove`, `playBlock`, `playEnemyDefeat` con los parámetros de `contracts/combat-feedback.md` §3 — `data-model.md` §5, research R8
- [x] T021 [P] [US4] Añadir la tecla M en `src/InputHandler.ts`: `KeyM` en `MAPPED_CODES`, flag edge `mutePressed` (patrón de `pausePressed`) y `consumeMute(): boolean` — `data-model.md` §6, research R9
- [x] T022 [US4] Cablear el mute en `src/GameEngine.ts` + `index.html`: consumir `input.consumeMute()` en el bucle junto a `consumePause` → `sound.toggleMute()`; badge `#mute-indicator` en `#hud` visible ⇔ `sound.muted` (actualizado en `updateHud` y al consumir en pausa); grupo `data-keys="KeyM"` (M) en el panel de controles — `contracts/combat-feedback.md` §1, research R9
- [x] T023 [US4] Re-mapear los sonidos en `src/GameEngine.ts`: `applyEnemyHit` reproduce la categoría según origen (punch: pasos 1-3 → `playHitLight`, 4-6 → `playHitMedium`, 7 → `playHitHeavy`; especial radial → `playKnockdown`; jumpKick → `playJumpKick`; dashShove → `playShove`) en lugar del `playDamage` provisional; muerte (`health <= 0`) → `playEnemyDefeat`; `Player.receiveEnemyHit` pasa a devolver `boolean` y en `updateEnemies`: bloqueado → `playBlock()`, daño → `playPlayerHurt()` (actual `playDamage` re-mapeado solo a daño propio) — `data-model.md` §5/§7, `contracts/combat-feedback.md` §3, research R4/R8
- [x] T024 [US4] Sistema de chispas en `src/GameEngine.ts`: campo `sparks: Spark[]`; spawn en `applyEnemyHit` (mezcla amarilla/blanca, 6-10, punto entre hitbox y enemigo) y en `updateEnemies` al bloquear (azules, posición del jugador); integración/gravedad/decaimiento en `update()` con filtrado; dibujo con `fillRect` de 2-4 px en `render()` (partículas, NO hitboxes) — `data-model.md` §1/§4, `contracts/combat-feedback.md` §4, research R7
- [x] T025 [US4] Hit-stop y screen shake en `src/GameEngine.ts`: campos `hitStopTimer`/`shakeTimer`; en el bucle `if (hitStopTimer > 0) hitStopTimer -= dt; else this.update(dt)` (render siempre corre); activar ~0.045 s y ~0.18 s **solo** cuando `spec.knockdown && daño aplicado` en `applyEnemyHit`; decrementar `shakeTimer` en `update()`; en `render()`, `ctx.save/translate` de amplitud decreciente alrededor del mundo (fundo + actores) y `ctx.restore` (HUD DOM intacto); limpiar timers en `resetGame` — `contracts/combat-feedback.md` §5, `knockdown-lifecycle.md` §4, research R7
- [x] T026 [US4] Ejecutar `npm test` y `npm run typecheck`: suite completa en verde

**Checkpoint**: Las cuatro historias funcionan de forma independiente

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Batería completa, validación manual y revisión constitucional

- [x] T027 Ejecutar la batería completa en la raíz: `npm run typecheck`, `npm test`, `npm run build` — los tres verdes (`quickstart.md` §1)
- [ ] T028 Ejecutar la validación manual `quickstart.md` V1-V8 y anotar resultados: V1 caminata 2 cuadros @140 ms + flipX; V2 ataque [3] + 6 golpes sin retroceso con hurt1/hurt2; V3 ciclo derribo completo + invulnerabilidad + muerte sin gettingUp; V4 barra HUD + 3-7 tanques de 15; V5 10 efectos distintos + M con indicador; V6 chispas (amarillas/blancas, azules) + hit-stop/shake solo en derribos; V7 degradación con ambas hojas renombradas y restauración; V8 regresión specs 001-004 (controles WASD/O/J/K/C/P/M, hit-confirm, cero hitboxes)
- [x] T029 Revisión final constitucional v4.0.0: sin etiquetas `<img>`/`<audio>`/`<video>` ni llamadas de red; audio 100 % sintetizado (Web Audio); lógica confinada a `GameEngine`, `Player`, `Enemy`, `InputHandler`, `SoundSynth`, `SpriteSheetLoader`, `types`, `main.ts` (sin clases nuevas, solo interfaces); fallback procedural con ambas hojas ausentes (V7); cero hitboxes de ataque dibujadas (V8.3)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Sin dependencias — arranca de inmediato
- **Foundational (Phase 2)**: Depende de Setup — **bloquea US1 y US2** (tipos)
- **User Story 1 (Phase 3)**: Depende de Foundational
- **User Story 2 (Phase 4)**: Depende de Foundational; comparte `src/Enemy.ts` y
  `src/GameEngine.ts` con US1 → se ejecuta **después** de US1
- **User Story 3 (Phase 5)**: Comparte `src/Enemy.ts`, `src/GameEngine.ts`,
  `index.html` y `styles.css` → se ejecuta **después** de US2 (su `applyEnemyHit`
  ya existe)
- **User Story 4 (Phase 6)**: Comparte `src/GameEngine.ts`, `SoundSynth.ts`,
  `InputHandler.ts` → se ejecuta **después** de US3 (reemplaza el sonido
  provisional de US2 y añade chispas/hit-stop sobre `applyEnemyHit`)
- **Polish (Phase 7)**: Depende de todas las historias deseadas

### User Story Dependencies

- **User Story 1 (P1)**: Tras Foundational — sin dependencias de otras historias
- **User Story 2 (P1)**: Tras Foundational; recomendado después de US1 (archivos compartidos); testeable en solitario
- **User Story 3 (P2)**: Tras US2 (usa `applyEnemyHit`); testeable en solitario
- **User Story 4 (P3)**: Tras US3 (usa `applyEnemyHit` + HUD); testeable en solitario

### Within Each User Story

- Tests TDD primero (deben FALLAR) → implementación → ejecutar la suite
- En US1: loader (`T003`) antes que `main.ts` (`T004`); campos de `Enemy` (`T005`)
  ∥ loader; `drawEnemy` (`T006`) requiere `T002 + T003 + T005`
- En US2: test (`T008`) ∥ máquina de `Enemy` (`T009`) ∥ flags de `Player` (`T010`);
  `applyEnemyHit` (`T011`) requiere `T009 + T010`; `playLand` (`T012`) requiere `T011`
- En US3: test (`T014`) ∥ `Enemy.tank` (`T015`) ∥ HTML/CSS (`T016`); `T017`
  requiere `T015 + T016`; tinte (`T018`) requiere `T015`
- En US4: `SoundSynth` (`T020`) ∥ `InputHandler` (`T021`); mute (`T022`) requiere
  `T021`; sonidos (`T023`) requiere `T020`; chispas (`T024`) y game feel (`T025`)
  requieren `T011` (estructura de `applyEnemyHit`)
- Historia completa antes de pasar a la siguiente prioridad

### Parallel Opportunities

- **US1**: `T003` (loader) ∥ `T004` no (requiere T003) — `T003` ∥ `T005` (archivos distintos) → `T004` ∥ `T006` (T006 requiere T003+T005) → `T007`
- **US2**: `T008` (test, archivo propio) ∥ `T009` (Enemy) ∥ `T010` (Player) — tres archivos distintos; luego `T011` → `T012` → `T013`
- **US3**: `T014` (test) ∥ `T015` (Enemy) ∥ `T016` (HTML/CSS) → `T017` ∥ `T018` → `T019`
- **US4**: `T020` (SoundSynth) ∥ `T021` (InputHandler) → `T022`/`T023` → `T024` ∥ `T025` → `T026`
- **Setup/Foundational**: `T001` solo; `T002` solo
- Historias distintas: paralelismo lógico posible, pero **no** en paralelo en el
  mismo repo (mismos archivos fuente: `GameEngine.ts` es compartido por las 4)

---

## Parallel Example: User Story 2

```text
# Lanzar juntas al empezar US2 (archivos distintos, sin dependencias):
Task: "T008 Crear tests/unit/enemy-knockdown.test.ts (TDD)"
Task: "T009 Reescribir máquina de estados en src/Enemy.ts"
Task: "T010 Marcar AttackSpec.knockdown en src/Player.ts"

# Después, en cadena:
Task: "T011 applyEnemyHit + resolveAttack/updateSustained delegando"   # requiere T009 + T010
Task: "T012 playLand en transición air→lying"                          # requiere T011
Task: "T013 npm test + typecheck"                                      # requiere todo US2
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Completar Phase 1: Setup (T001)
2. Completar Phase 2: Foundational (T002) — CRÍTICO
3. Completar Phase 3: User Story 1 (T003-T007)
4. **PARAR Y VALIDAR**: quickstart V1 + ataque de V2 + degradación de V7 + `npm test` en verde
5. Demo listo: enemigos con sprites animados (valor visible inmediato)

### Incremental Delivery

1. Setup + Foundational → base lista
2. **US1** → sin regresiones → demo de sprites de enemigos
3. **US2** → `enemy-knockdown` verde → demo de derribo e invulnerabilidad
4. **US3** → caso tanque verde → demo de HUD con tanques
5. **US4** → greps/suite limpios → demo de audio + game feel
6. Polish (T027-T029) → batería completa + quickstart + revisión constitucional

### Sequential Delivery (recomendado en este repo)

Como las 4 historias comparten `src/GameEngine.ts` (y US1-US3/US1-US2 comparten
`Enemy.ts`), la entrega por prioridad P1 → P1 → P2 → P3 evita conflictos y mantiene
cada checkpoint verde con `npm test`.

---

## Notes

- [P] = archivos distintos, sin dependencias de tareas incompletas
- [Story] solo en fases de historia (US1-US4); Setup/Foundational/Polish sin label
- Cada tarea incluye la ruta exacta del archivo
- Citar `data-model.md` = fuente canónica de restricciones de campos (§1 tipos, §2 Enemy)
- Ejecutar `npm test` tras cada historia; `npm run typecheck`/`npm run build` en T007/T013/T019/T026/T027
- El sonido de impacto de US2 (`playDamage` provisional) es **reemplazado** por las
  categorías de US2 en T023 — no es deuda, es encadenamiento documentado
- Detenerse en cada checkpoint para validar la historia de forma independiente
