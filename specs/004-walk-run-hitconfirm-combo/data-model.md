# Data Model — 004-walk-run-hitconfirm-combo

**Date**: 2026-12-21
**Source**: spec.md (Key Entities, FR-001..FR-011), research.md (R1-R11)

Entidades, campos, reglas de validación y transiciones de estado. Sin
implementación: describe el "qué", no el "cómo" de los datos.

---

## 1. Tipos nuevos (`src/types.ts`)

### SpriteFrame
| Campo | Tipo | Descripción |
|---|---|---|
| `image` | `HTMLImageElement` | Hoja de origen del cuadro (hoja3 o hoja2) |
| `rect` | `PoseRect` | Bounding box recortado por alfa `{sx, sy, sw, sh}` |

### AnimationClip
| Campo | Tipo | Descripción |
|---|---|---|
| `frameMs` | `number` | Duración de cada cuadro en ms (walk: 110, run: 90) |
| `scale` | `number` | Escala única del clip (deriva de la hoja3, R2) |
| `frames` | `readonly SpriteFrame[]` | Cuadros en orden de reproducción |

**Reglas**:
- `frameMs > 0` y `frames.length >= 1` (validación al construir el clip).
- `scale > 0` y finito.
- El clip es inmutable tras el arranque (no hay clips en runtime).

### SpriteSet (modificado)
| Campo | Tipo | Descripción |
|---|---|---|
| `sheet1`, `sheet2` | `HTMLImageElement` | Sin cambios |
| `rects` | `Record<PlayerPose, PoseRect>` | Sin cambios (15 poses estáticas) |
| `scale` | `number` | Sin cambios (escala global de poses estáticas) |
| `animations` | `Partial<Record<"walk" \| "run", AnimationClip>>` \| `undefined` | **Nuevo, opcional** — presente solo si el sheet3 cargó |

### AttackSpec (modificado)
- **Eliminado** `duration: number` — solo servía para el countdown visual de
  `attacks`/`sustainedVisual` (R6); ninguna lógica de daño lo lee.

---

## 2. Player (`src/Player.ts`)

### Campos nuevos
| Campo | Tipo | Inicio | Descripción |
|---|---|---|---|
| `hitConfirmed` | `boolean` | `false` | Bandera de hit-confirm: el golpe anterior impactó ≥1 enemigo |
| `animTime` | `number` | `0` | Reloj de animación (segundos) para la pose actual |
| `animPose` (privado) | `PlayerPose` | `"idle"` | Última pose observada; detecta cambios para resetear `animTime` |

### Reglas de `hitConfirmed` (FR-004..FR-007, R5)
| Evento | Efecto |
|---|---|
| `punch()` (paso de combo) | **lee** `hitConfirmed` para elegir el paso y luego lo pone en `false` |
| `GameEngine.resolveAttack` con impacto en melee del combo | pone `hitConfirmed = true` |
| `receiveDamage()` | `hitConfirmed = false` (+ `comboStep = 0`, `comboTimer = 0`) |
| `receiveEnemyHit()` sin bloquear | `hitConfirmed = false` (+ `comboStep = 0`, `comboTimer = 0`) |
| Expiración de ventana (`comboTimer` llega a 0 en `update`) | `hitConfirmed = false` (+ `comboStep = 0`) |

### Reglas de `animTime` (FR-001..FR-003, R3)
| Evento | Efecto |
|---|---|
| `update()` y `this.pose !== animPose` | `animPose = pose; animTime = 0` (nuevo ciclo en cuadro 0) |
| `update()` y `this.pose === animPose` | `animTime += dt` |
| `punch()`/`special()`/daño (cambian la pose vía timers) | el reset ocurre en el siguiente `update` vía la comparación de pose |

### Selección de paso en `punch()` (reemplaza la línea actual)
```
avanza    := comboTimer > 0 && hitConfirmed
comboStep := avanza ? (comboStep % 7) + 1 : 1
comboTimer, attackTimer := COMBO_WINDOW, ATTACK_DURATION   (sin cambios)
hitConfirmed := false
finisher := (comboStep === 7)                                (sin cambios)
```
- La resolución de golpes es **síncrona** en el frame de la pulsación → la bandera
  siempre refleja el golpe anterior en la siguiente pulsación (R5).
- `hitConfirmed` **no** se lee ni escribe en `punch()` cuando el ataque es aéreo,
  dash o especial (guards previos, sin cambios).

---

## 3. SpriteSheetLoader (`src/SpriteSheetLoader.ts`)

### Funciones nuevas/modificadas
| Función | Cambio |
|---|---|
| `loadSheet3(): Promise<LoadedAnimationSheet \| null>` | **Nueva** — `/sprites/mario_walk_run.png`, 6 celdas (1 fila × 6 col) → `{ image, frames: PoseRect[6] }` |
| `scanCells(image, columns, rows, count): PoseRect[] \| null` | **Nueva (extracción)** — partición con `Math.round(i * W / cols)` + `scanAlphaBox` por celda; `scanPoses` pasa a usarla |
| `createSpriteSet(first, second, third?)` | **Modificada** — `third` opcional (R4) |
| `frameIndexAt(timeMs, frameMs, frameCount): number` | **Nueva, exportada, pura** — `Math.floor(timeMs / frameMs) % frameCount` |

### Construcción de `animations` (solo si `third` fulfilled y válido)
| Clip | frames | `frameMs` | `scale` |
|---|---|---|---|
| `walk` | sheet3 frames `[0, 1, 2, 3]` | 110 | `TARGET_HEIGHT / sheet3.frames[0].sh` |
| `run` | sheet3 `[4, 5]` + sheet2 `rects.run` (imagen `sheet2`) | 90 | misma `scale3` |

**Validación al construir** (si falla → `animations = undefined`, no el set completo):
- `frames.length` exactos y `sw/sh > 0` en todos los cuadros;
- `rects.run` existe en sheet2 (ya garantizado por `ALL_POSES`);
- `scale3` finito y > 0.

**Degradación (FR-010)**: `third` rejected/null/corrupto → se ignora; el resto del
`SpriteSet` se valida y devuelve como en la spec 003.

---

## 4. GameEngine (`src/GameEngine.ts`)

### Estados eliminados (R6)
`attacks`, `updateAttacks()`, `drawAttacks()`, `spawnEnemyAttackHitbox()`,
`sustainedVisual`, `ActiveAttack`, `SUSTAINED_VISUAL_DURATION`,
`ENEMY_ATTACK_DURATION` — y sus `push`/llamadas/reset.

**Se conservan** (lógica de daño): `sustainedHits: Set<Enemy>`,
`sustainedKind`, `resolveAttack`, `meleeHits`, `radialHits`, el bucle de daño de
`updateSustained`.

### `resolveAttack` → devuelve `boolean`
- Recorre `[dummy, ...enemies]`, aplica daño por hit (igual que hoy) y devuelve
  `hitAny` (true si impactó ≥1 enemigo).

### `handleActions` — rama de `punch()`
```
attack := player.punch()
si attack:
  hit := resolveAttack(attack)
  si hit: player.hitConfirmed = true     // solo esta rama; special() ignora el retorno
  sound.playPunch()
```
- La rama `special()` llama `resolveAttack` sin leer el retorno (radial fuera de
  combo, FR supuesto "hit-confirm solo combo terrestre").
- Los golpes sostenidos (`updateSustained`) no tocan `hitConfirmed`.

### `drawPlayer` — resolución de trío (R7)
```
clip = set.animations?.[pose]
si clip:
  i    = frameIndexAt(player.animTime * 1000, clip.frameMs, clip.frames.length)
  frame= clip.frames[i]
  image/rect/scale = frame.image / frame.rect / clip.scale
si no (set sin clip):
  image/rect/scale = imageForPose(set, pose) / set.rects[pose] / set.scale
→ bloque único de dibujo actual (flipX + drawImage + tinte especial)
→ sin set: fallback rectangular intacto (FR-011)
```

---

## 5. main.ts
```ts
const [firstSheet, secondSheet, thirdSheet] = await Promise.allSettled([
  SpriteSheetLoader.loadSheet1(),
  SpriteSheetLoader.loadSheet2(),
  SpriteSheetLoader.loadSheet3(),
]);
const spriteSet = SpriteSheetLoader.createSpriteSet(firstSheet, secondSheet, thirdSheet);
```
Sin lógica adicional (constitución IV).

---

## 6. Transiciones de estado del combo terrestre

Estados: `inactivo` (comboStep=0), `paso n` (1..7) con `hitConfirmed ∈ {true,false}`.

| Estado | Evento | Siguiente | Detalle |
|---|---|---|---|
| inactivo | `punch()` | paso 1, `hitConfirmed=false`, ventana 0,7 s | jab |
| paso n, `hitConfirmed=true`, ventana > 0 | `punch()` | paso `(n % 7) + 1`, `hitConfirmed=false`, ventana renovada | avanza (FR-004) |
| paso n, `hitConfirmed=false`, ventana > 0 | `punch()` | paso 1, `hitConfirmed=false`, ventana renovada | whiff → jab (FR-005) |
| paso n (cualquiera) | `resolveAttack` impacta ≥1 enemigo | `hitConfirmed=true`, paso intacto | confirmación (una sola por golpe aunque impacte a varios) |
| paso n (cualquiera) | `resolveAttack` sin impacto | sin cambio (`hitConfirmed` ya es `false` desde `punch()`) | whiff |
| paso n | impacto a enemigo **distinto** del anterior | mismo flujo que cualquier impacto | la bandera no identifica enemigos → cadena continúa (FR-006) |
| paso 7 (finisher) | siguiente `punch()` | paso 1 | `(7 % 7) + 1 = 1`, con o sin confirmación (FR-007) |
| cualquier paso | `comboTimer` expira | `comboStep=0`, `hitConfirmed=false` | inactivo |
| cualquier paso | `receiveDamage()` / `receiveEnemyHit()` sin bloquear | `comboStep=0`, `hitConfirmed=false`, `comboTimer=0` | daño cancela (spec 003) |
| paso n durante `attackTimer>0` | `punch()` whiffea | `comboStep` **se conserva** | la pose del ataque en curso lo requiere; el reset lógico lo porta `hitConfirmed` |

Fuera de alcance (sin transiciones nuevas): jumpKick, dashShove, especial radial,
bloqueo, retroceso.

---

## 7. Transiciones del reloj de animación

| Estado | Evento | Siguiente |
|---|---|---|
| `animPose = P` | `update()` con `pose === P` | `animTime += dt` |
| `animPose = P` | `update()` con `pose ≠ Q` | `animPose = Q`, `animTime = 0` (Q arranca en cuadro 0) |
| cualquier | `drawPlayer` sin `animations[pose]` | `animTime` se ignora (pose estática) |
| `animTime = T`, clip con `frameMs=F`, `n` cuadros | dibujo | índice = `floor(T*1000 / F) % n` (bucle) |

---

## 8. Trazabilidad FR → entidad

| FR | Entidad(-es) |
|---|---|
| FR-001, FR-002 | `AnimationClip` (walk/run), `frameIndexAt`, `Player.animTime`, `GameEngine.drawPlayer` |
| FR-003 | `AnimationClip.scale` (R2), anclaje `bottomY`, `SpriteSheetLoader.scanCells` |
| FR-004 | `Player.punch()` (lee `hitConfirmed`), `resolveAttack` → `boolean` |
| FR-005 | `Player.punch()` (`hitConfirmed=false` → paso 1) |
| FR-006 | `resolveAttack` (`hitAny` sin identidad de enemigo) |
| FR-007 | `punch()` módulo 7 + resets (ventana/daño) |
| FR-008, FR-009 | eliminación de `drawAttacks` + maquinaria visual (R6) |
| FR-010 | `createSpriteSet(third?)` opcional (R4) |
| FR-011 | ramas de dibujo/fallback sin cambios; flipX/tinte conservados (R7) |
