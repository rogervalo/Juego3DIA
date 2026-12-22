# Data Model — 005-enemy-sprites-knockdown-audio

**Date**: 2026-12-21
**Source**: spec.md (Key Entities, FR-001..FR-017), research.md (R1-R11)

Entidades, campos, reglas de validación y transiciones de estado. Sin
implementación: describe el "qué", no el "cómo" de los datos.

---

## 1. Tipos nuevos/modificados (`src/types.ts`)

### EnemyState (modificado)
| Antes | Ahora |
|---|---|
| `"chase" \| "attack" \| "knockback" \| "down"` | `"chase" \| "attack" \| "stagger" \| "air" \| "lying" \| "gettingUp"` |

**Eliminados**: `knockback` (retroceso clásico → sustituido por `stagger` sin
desplazamiento, R3) y `down` (→ renombrado `lying`, ahora con doble uso: derribo
vivo y muerte).

### AttackSpec (modificado)
| Campo | Tipo | Descripción |
|---|---|---|
| `knockdown` | `boolean \| undefined` | **Nuevo, opcional** — el ataque derriba (finisher paso 7, patada aérea, empuje, especial). Ausente/`false` = golpe normal (stagger) |

### EnemySpriteSheet (nuevo)
| Campo | Tipo | Descripción |
|---|---|---|
| `image` | `HTMLImageElement` | Hoja enemiga cargada (1×5) |
| `rects` | `PoseRect[5]` | Bounding boxes por alfa, 5 celdas |

### EnemySprites (nuevo)
| Campo | Tipo | Descripción |
|---|---|---|
| `main` | `EnemySpriteSheet` | `enemy1.png` (obligatorio para el objeto) |
| `knockdown` | `EnemySpriteSheet \| undefined` | `enemy1_knockdown.png` (opcional, R1) |
| `refHeight` | `number` | `main.rects[0].sh` — divisor de escala por tipo (R2) |

**Reglas**: `refHeight > 0`; el objeto es inmutable tras arranque; `null` completo
(fallback procedural) vive **fuera** del tipo (campo del motor, no `undefined` interno).

### Spark (nuevo)
| Campo | Tipo | Descripción |
|---|---|---|
| `x`, `y` | `number` | Posición en coordenadas de mundo |
| `vx`, `vy` | `number` | Velocidad (px/s), `vy` con gravedad leve |
| `life`, `maxLife` | `number` | Restante y total (< 0.3 s) |
| `color` | `string` | `"#ffd23f" \| "#ffffff" \| "#4aa8ff"` (impacto/mezcla, bloqueo azul) |
| `size` | `number` | Lado del `fillRect` (2-4 px) |

**Reglas**: solo en `GameEngine` (array plano); al agotarse se filtra; nunca se
dibuja como hitbox (Principio III — son partículas).

---

## 2. Enemy (`src/Enemy.ts`)

### Campos nuevos
| Campo | Tipo | Inicio | Descripción |
|---|---|---|---|
| `tank` | `readonly boolean` | `Math.random() < 1/3` (param.) | Variante resistente (FR-012) |
| `maxHealth` | `number` | `tuning.maxHealth * (tank ? 2 : 1)` | Vida máxima variable |
| `bodyHeight` | (ya existe) | 68 basic / 60 fast | Base de escala de sprite (R2) |
| `elevation`, `vy` | (ya existen en posición) | `0` | Física del vuelo del derribo (R3) |
| `moving` | `boolean` | `false` | `chase` con desplazamiento real → walk vs idle |
| `animTime` | `number` | `0` | Reloj de animación (patrón 004) |
| `animKey` (privado) | `string` | `"idle"` | Última clave observada; reset de `animTime` al cambiar |
| `hSpeed` (privado) | `number` | `0` | Retroceso horizontal, solo en `air` |

### Constantes nuevas
| Constante | Valor | Uso |
|---|---|---|
| `STAGGER_DURATION` | `0.25` s (±50 ms) | Aturdimiento por golpe 1-6 |
| `LYING_DURATION` | `1.5` s (±0.1) | Tirado tras aterrizar |
| `GETTING_UP_DURATION` | `0.4` s (±0.1) | Levantamiento |
| `DEATH_LYING_DURATION` | `1.0` s | Muerte antes de `isRemovable` (conserva remoción actual) |
| `LAUNCH_VELOCITY` | ~`480` px/s | Velocidad inicial vertical del derribo |
| `AIR_GRAVITY` | ~`1700` px/s² | Gravedad del vuelo (misma escala que el salto del jugador) |
| `STAGGER/WALK/air` cadencia | `0.14` s | Alternancia de 2 cuadros (dato en motor, no en `Enemy`) |

### `receiveHit(damage, fromX, fromGroundY, knockdown = false, knockbackScale = 1): boolean`
```
si state ∈ {air, lying, gettingUp}:      return false        // invulnerable (FR-010)
health = max(minHealth, health - damage)  // dummy min 1 intacto
si health <= 0:
    state = "lying"; stateTimer = DEATH_LYING_DURATION      // muerte sin gettingUp (FR-011)
    elevation = 0; vy = 0
    return true
si knockdown:
    state = "air"; vy = LAUNCH_VELOCITY
    hSpeed = knockbackSpeed * knockbackScale (dirección desde fromX)
    return true
state = "stagger"; stateTimer = STAGGER_DURATION           // sin desplazamiento (FR-008)
return true
```

### Transiciones de `update()` (dt en segundos)

| Estado | Comportamiento | Transición |
|---|---|---|
| `chase` | `moveToward` (si se desplaza → `moving = true`), atacar si en rango | → `attack` (sin cambios) |
| `attack` | windup/impacto actuales | recibe golpe → lo decide `receiveHit`; si no, → `chase` |
| `stagger` | IA pausada (sin movimiento ni ataque), `stateTimer -= dt` | timer ≤ 0 → `chase` |
| `air` | `vy -= AIR_GRAVITY*dt; elevation += vy*dt; x += hSpeed*dt` (clamp límites) | `elevation <= 0` → `elevation = 0`, `state = "lying"`, `stateTimer = LYING_DURATION` |
| `lying` | estático, `stateTimer -= dt` | timer ≤ 0 y vida > 0 → `gettingUp` (0.4) |
| `gettingUp` | estático, `stateTimer -= dt` | timer ≤ 0 → `chase` |
| muerte (`lying` con vida 0) | `stateTimer -= dt` | `isRemovable = health<=0 && state==="lying" && stateTimer<=0` (como hoy con `down`) |

- `facing` se recalcula hacia el objetivo **antes del switch** en todos los estados.
- `animKey` derivado: `chase→moving?"walk":"idle"`, `attack→"attack"`, resto → el
  propio estado; si difiere de `animKey` → `animTime = 0`, si no → `animTime += dt`.
- Dummy congelado: conserva la rama actual (`stateTimer` corre solo si `state !==
  "chase"`), por lo que stagger/lying/gettingUp también expiran en el dummy.

---

## 3. SpriteSheetLoader (`src/SpriteSheetLoader.ts`)

| Función | Cambio |
|---|---|
| `loadEnemyMain(): Promise<SheetScan \| null>` | **Nueva** — `/sprites/enemy1.png`, `scanCells(image, 5)` |
| `loadEnemyKnockdown(): Promise<SheetScan \| null>` | **Nueva** — `/sprites/enemy1_knockdown.png`, `scanCells(image, 5)` |
| `createEnemySprites(first, second?): EnemySprites \| null` | **Nueva** — matrix de degradación (R1) |
| `scanCells`, `frameIndexAt` | sin cambios (reutilizados) |

**Matriz de degradación (FR-007)**:
| `main` | `knockdown` | Resultado |
|---|---|---|
| válido | válido | `{ main, knockdown, refHeight }` |
| válido | ausente/corrupto | `{ main, knockdown: undefined, refHeight }` |
| ausente/corrupto | cualquiera | `null` → render procedural actual |

---

## 4. GameEngine (`src/GameEngine.ts`)

### Campos nuevos
| Campo | Tipo | Inicio | Descripción |
|---|---|---|---|
| `enemySprites` | `EnemySprites \| null` | de `main.ts` | 5.º parámetro del constructor |
| `hudEnemy` | `Enemy \| null` | `null` | Último enemigo golpeado (FR-013) |
| `sparks` | `Spark[]` | `[]` | Partículas de impacto |
| `hitStopTimer` | `number` | `0` | Congela `update` (FR-017, ~0.045 s) |
| `shakeTimer` | `number` | `0` | Screen shake (FR-017, ~0.18 s) |

### Métodos nuevos/modificados
| Método | Cambio |
|---|---|
| `applyEnemyHit(enemy, spec)` | **Nuevo, privado** — `receiveHit` → si `true`: chispas, `hudEnemy`, sonido por categoría, derrota, hit-stop+shake si `knockdown` (R4) |
| `resolveAttack` | pasa `spec.knockdown` + delega efectos en `applyEnemyHit`; ya no llama `playDamage` |
| `updateSustained` | mismo delegado; spec con `knockdown: true` en jumpKick/dash |
| `updateEnemies` | lee el `boolean` de `player.receiveEnemyHit` → bloqueo: chispas azules + `playBlock`; daño: `playPlayerHurt` |
| `updateHud` | añade barra `#enemy-hud` (width%/`aria-valuenow`/`is-hidden`) + badge `#mute-indicator` |
| `drawEnemy` | resuelve `{image, rect, scale}` por estado (tabla §5) + flipX + tinte `ctx.filter` si `tank`; sin `enemySprites` → rama procedural intacta (oscurecida si `tank`) |
| `update(dt)` | integra/filtra `sparks`, decrementa `shakeTimer` |
| bucle `loop` | `if (hitStopTimer > 0) hitStopTimer -= dt; else update(dt)`; `consumeMute()` |
| `render()` | `translate` de shake alrededor del mundo; `fillRect` de chispas |
| transición `air→lying` detectada | `sound.playLand()` (caída, FR-014) |
| `resetGame` | limpia `hudEnemy`, `sparks`, timers |

### Tabla estado → cuadro de sprite (drawEnemy, R2/R3)

| Estado / subestado | Hoja | Cuadros | Cadencia |
|---|---|---|---|
| `chase` moviendo | main | `[0] [1]` | 140 ms (FR-003) |
| `chase` quieto | main | `[0]` | estático |
| `attack` | main | `[3]` | estático (FR-004) |
| `stagger` | main + knockdown | `[4]` ↔ `[0]` | 140 ms (FR-005) |
| `air` | knockdown | `[1]` ↔ `[2]` | 140 ms (supuesto) |
| `lying` (vivo o muerto) | knockdown | `[3]` | estático 1.5 s / muerte |
| `gettingUp` | knockdown | `[4]` | estático 0.4 s |
| sin `knockdown` sheet | main | hurt/air/lying/getting → `[4]` | degradación (FR-007) |
| sin `enemySprites` | procedural | rectángulo actual (+ tinte si `tank`) | FR-007 |

Escala: `scale = enemy.bodyHeight / enemySprites.refHeight`; `y = bottomY - rect.sh*scale`
con `bottomY = groundY - elevation`; flipX cuando `facing === "left"`.

---

## 5. SoundSynth (`src/SoundSynth.ts`)

### Campos nuevos
| Campo | Tipo | Inicio | Descripción |
|---|---|---|---|
| `muted` | `boolean` | `false` | Flag de silencio (R8/R9) |

### Métodos nuevos
`toggleMute(): boolean`, `playHitLight()`, `playHitMedium()`, `playHitHeavy()`,
`playKnockdown()`, `playLand()`, `playJumpKick()`, `playShove()`, `playBlock()`,
`playEnemyDefeat()`, `private noise(duration, volume, filterHz)`.

### Re-mapeo de llamadas (R4)
| Antes | Ahora |
|---|---|
| `resolveAttack`/especial/sostenidos → `playDamage()` | `applyEnemyHit` → `playHitLight/Medium/Heavy/Knockdown/JumpKick/Shove` según origen |
| enemigo golpea al jugador → `playDamage()` | bloqueado → `playBlock()`; daño → `playPlayerHurt()` (alias del actual `playDamage`) |
| (nuevo) | muerte de enemigo → `playEnemyDefeat()`; aterrizar → `playLand()` |
| (nuevo) | `muted` → `return` al inicio de `tone()`/`noise()` |

---

## 6. InputHandler (`src/InputHandler.ts`)

| Miembro | Cambio |
|---|---|
| `MAPPED_CODES` | + `KeyM` |
| `mutePressed` (privado) | edge de KeyM (patrón `pausePressed`) |
| `consumeMute(): boolean` | **Nuevo** — consume el borde; llamado en el bucle junto a `consumePause` |

Resto de teclas (WASD/O/J/K/C/P/arrows eliminadas, `runSide`, `double-tap`) sin cambios.

---

## 7. Player (`src/Player.ts`)

| Método | Cambio |
|---|---|
| `punch()` | `AttackSpec.knockdown = (comboStep === 7)` (tras el cálculo de paso) |
| `special()` | `knockdown: true` en el spec radial |
| `receiveEnemyHit()` | **devuelve `boolean`** (`true` = bloqueado frontalmente) para que el motor elija sonido/chispas |

`updateSustained` vive en el motor: allí el spec de jumpKick/dash lleva
`knockdown: true` (R4).

---

## 8. HTML/CSS

| Archivo | Cambio |
|---|---|
| `index.html` | bloque `#enemy-hud` gemelo de VIDA (`.health--enemy`, `is-hidden`); badge `#mute-indicator`; grupo `data-keys="KeyM"` en panel de controles |
| `styles.css` | `.health--enemy .health__fill` (color propio), `.health--enemy.is-hidden { display:none }`, `.mute-indicator` |

---

## 9. main.ts

```ts
const [first, second, third, enemyMain, enemyKnockdown] = await Promise.allSettled([
  loadSheet1(), loadSheet2(), loadSheet3(),
  loadEnemyMain(), loadEnemyKnockdown(),
]);
const spriteSet    = createSpriteSet(first, second, third);
const enemySprites = createEnemySprites(enemyMain, enemyKnockdown);
new GameEngine(canvas, input, sound, spriteSet, enemySprites);
```
Sin lógica adicional (constitución IV).

---

## 10. Trazabilidad FR → entidad

| FR | Entidad(-es) |
|---|---|
| FR-001, FR-002 | `loadEnemyMain/Knockdown`, `createEnemySprites`, `EnemySprites` |
| FR-003, FR-004, FR-005 | tabla §4 (estado→cuadro), `Enemy.animTime/animKey`, `frameIndexAt` |
| FR-006 | `Enemy.facing` (recalculo global, R2), flipX en `drawEnemy` |
| FR-007 | matriz §3, rama procedural de `drawEnemy` |
| FR-008 | `STAGGER_DURATION`, `receiveHit` sin desplazamiento, IA pausada en `stagger` |
| FR-009 | `AttackSpec.knockdown`, rama `air` de `receiveHit/update`, `LYING/GETTING_UP` |
| FR-010 | guard de invulnerabilidad al inicio de `receiveHit` (→ `false`) |
| FR-011 | rama `health <= 0` de `receiveHit`, `isRemovable` sobre `lying` |
| FR-012 | `Enemy.tank`, `maxHealth ×2`, `ctx.filter` en `drawEnemy` |
| FR-013 | `hudEnemy`, `#enemy-hud` en `updateHud` |
| FR-014 | catálogo §5 + `noise()` + re-mapeo de llamadas |
| FR-015 | `KeyM`/`consumeMute`/`toggleMute` + `#mute-indicator` |
| FR-016 | `Spark` + spawns en `applyEnemyHit`/`updateEnemies` |
| FR-017 | `hitStopTimer`/`shakeTimer` en bucle/render, activación solo con `knockdown` |
