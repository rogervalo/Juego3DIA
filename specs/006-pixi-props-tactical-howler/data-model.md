# Data Model — 006-pixi-props-tactical-howler

**Date**: 2026-12-22
**Source**: spec.md (Key Entities, FR-001..FR-016), research.md (R1-R11), plan.md

Entidades, campos, reglas de validación y transiciones de estado. Sin
implementación: describe el "qué", no el "cómo" de los datos.

---

## 1. Tipos nuevos/modificados (`src/types.ts`)

### RenderMode (nuevo)
| Valor | Descripción |
|---|---|
| `"pixi"` | WebGL vía PixiJS activo |
| `"canvas"` | Fallback Canvas 2D (WebGL ausente/fallido) |

### Drawable (nuevo)
| Campo | Tipo | Descripción |
|---|---|---|
| `kind` | `"sprite" \| "rect" \| "shadow"` | Tipo primitivo de dibujo |
| `groundY` | `number` | Clave de Z-sorting (ascendente) |
| `x`, `y` | `number` | Posición (mundo); `y` = top del dibujo o suelo según kind |
| `w`, `h` | `number` | Tamaño en px de pantalla (ya escalado) |
| `image` | `HTMLImageElement \| null` | Textura origen si hay sprite del proyecto |
| `rect` | `PoseRect \| null` | Sub-rectángulo en la hoja (sx,sy,sw,sh) |
| `flipX` | `boolean` | Volteo horizontal |
| `fill` | `string \| null` | Color de relleno para `rect`/`shadow` |
| `alpha` | `number` | Opacidad (chispas/luz) |
| `zBias` | `number` | Ajuste fino de orden (sombra = −0.5; fx = +1) |

**Reglas**: `groundY` nunca es `undefined`; el orden final es
`(groundY + zBias)` ascendente. Las hitboxes NO generan drawables (III).

### Zone (nuevo)
| Campo | Tipo | Descripción |
|---|---|---|
| `index` | `number` | 0..ZONES−1 |
| `minX`, `maxX` | `number` | Límites horizontales del mundo de la zona (`ZONE_WIDTH` c/u) |
| `bounds` | `PlayfieldBounds` | Derivados: minX+margin, maxGroundY, etc. |
| `props` | `Prop[]` | Props instanciados en la zona |
| `cleared` | `boolean` | Oleada derrotada (señal GO visible) |
| `waveActive` | `boolean` | Enemigos de zona vivos presentes |

**Constantes**: `ZONES = 3`, `ZONE_WIDTH = 1920`, `VIEW_W = 960`,
`VIEW_H = 540`, `ZONE_MARGIN = 50` (hereda el 50 actual de minX).

### Camera (nuevo)
| Campo | Tipo | Descripción |
|---|---|---|
| `x` | `number` | Offset horizontal (mundo → pantalla) |
| `shakeOffsetX/Y` | `number` | Derivado del screen shake actual (005) |

**Reglas**: `camera.x = clamp(player.x − VIEW_W/2, zone.minX, zone.maxX − VIEW_W)`.

### PropKind / PropState / Prop / Chicken (nuevos)
| Tipo | Valores |
|---|---|
| `PropKind` | `"bottle" \| "crate"` |
| `PropState` | `"intact" \| "broken"` (bote) \| `"destroyed"` (caja, inerte/ausente) |

| Prop | Campo | Tipo | Notas |
|---|---|---|---|
| | `id` | `number` | Único por sesión |
| | `kind` | `PropKind` | |
| | `state` | `PropState` | `intact` → al golpear: bote `broken` / caja `destroyed` |
| | `x`, `groundY` | `number` | Anclado al suelo |
| | `frameIndex` | `number` | `[0]` bote / `[1]` bote roto / `[2]` caja |
| | `width`, `height` | `number` | Tamaño lógico escalado (≈48–56 px alto) |

| Chicken | Campo | Tipo | Notas |
|---|---|---|---|
| | `x`, `groundY` | `number` | Posición de soltado (offset del prop) |
| | `collected` | `boolean` | Se retira al tocar o… siempre al tocar |
| | `frameIndex` | `3` | Celda `[3]` de `props.png` |

**Reglas de máquina**:
```
bottle:  intact --golpe jugador--> broken (inerte; sin sonido ni pollo extra)
crate:   intact --golpe jugador--> destroyed (desaparece + partículas) + suelta Chicken
soltar:  solo una vez por prop destruido
pollo:   tocarlo → player.heal(30) clamp [0, maxHealth]; collected = true (siempre)
```

### AudioSourceKey (nuevo)
| Valor | Clip Howler opcional | Fallback synth |
|---|---|---|
| `"bgm"` | `/audio/bgm_street.mp3` | *(sin música)* |
| `"punchLight"` | `/audio/punch_light.mp3` | `playHitLight` mejorado |
| `"punchHeavy"` | `/audio/punch_heavy.mp3` | `playHitHeavy` mejorado |
| `"breakCrate"` | `/audio/break_crate.mp3` | `playBreak` mejorado (nuevo) |

### EnemyState (sin cambio de valores)
Se mantiene `"chase" | "attack" | "stagger" | "air" | "lying" | "gettingUp"`.

### Enemy — campos nuevos
| Campo | Tipo | Inicio | Descripción |
|---|---|---|---|
| `wantsAttack` | `boolean` | `false` | Asignado por slots tácticos (FR-007) |
| `frontAttacker` | `boolean` | `false` | Ocupa uno de los 2 slots al estar en `attack` |
| `knockbackTravel` | `number` | `0` | px acumulados en `air` (cap 140, FR-006) |
| `flankSide` | `1 \| -1` | `1` | Costado preferido de flanqueo |

**Constantes nuevas**: `KNOCKBACK_MAX_SPEED = 200`,
`KNOCKBACK_MAX_TRAVEL = 140`, `MAX_FRONT_ATTACKERS = 2`,
`FLANK_OFFSET_X = 80`.

**Reglas**: al entrar `stagger|air|lying|gettingUp` o morir →
`frontAttacker = false`. Dummy: nunca `wantsAttack`.

### Player — método nuevo
| Método | Efecto |
|---|---|
| `heal(amount: number): void` | `health = min(maxHealth, health + amount)` (FR-011) |

---

## 2. Renderer (`src/Renderer.ts`) — nuevo

### Campos
| Campo | Tipo | Descripción |
|---|---|---|
| `mode` | `RenderMode` | `"pixi"` o `"canvas"` |
| `camera` | `Camera` | Estado de cámara (puede vivir en GameEngine y pasarse) |
| `streetTexture` | `HTMLImageElement \| null` | `bg_street.png` cargado |
| `propsSheet` | `PropsSheet \| null` | `props.png` + `rects[4]` |

### API (descriptor de frame, R1)
```
beginFrame(camera): void
push(drawable: Drawable): void          // o draw* helper methods
endFrame(): void                        // sort por groundY+zBias y pintar
drawBackground(camera): void            // tiles de bg_street o rect geométrico
drawLights(camera, lamps): void         // farolas / radial gradient
dispose(): void
```

**Reglas**: solo `Renderer` importa `pixi.js`. Si init falla → `mode = "canvas"`
y el mismo API pinta con `CanvasRenderingContext2D`. Degradación de asset:
`streetTexture === null` → fondo geométrico actual (cielo/edificios/suelo
con `HORIZON_Y` y `BUILDINGS` existentes, trasladados o duplicados mínimamente
en el renderer).

---

## 3. Props (`src/Props.ts`) — nuevo

### API
```
constructor(sheet: PropsSheet | null)
readonly fallback: boolean
spawnForZone(zoneIndex): Prop[]
updateChickens(dt): void               // opcional si sin timers
hit(prop, spec): "none" | "broke" | "destroyed"   // decide sfx+pollo
collectChicken(chicken, player): boolean // heal + retire
```

**Reglas**: `hit` solo actúa en `state === "intact"`. Una destrucción suelta
**exactamente 1** pollo. Sin sheet → `fallback = true`, drawables `kind: "rect"`
con colores de respaldo.

---

## 4. GameEngine — cambios de estado

### Campos nuevos
| Campo | Tipo | Descripción |
|---|---|---|
| `renderer` | `Renderer` | Inyectado; reemplaza uso directo de `ctx` en `render()` |
| `zones` | `Zone[]` | 3 zonas preconstruidas |
| `zoneIndex` | `number` | Zona actual (0..2) |
| `props` | `Prop[]` | Props vivos de la zona activa (o aplanados) |
| `chickens` | `Chicken[]` | Pollos en el suelo |
| `lamps` | `{x,y}[]` | Farolas de la zona (constantes) |

### Métodos nuevos/modificados
| Método | Rol |
|---|---|
| `updateCamera(dt)` | Clamp por zona + shake (FR-002) |
| `updateTacticalSlots()` | Asigna `wantsAttack`/`frontAttacker` ≤2 (FR-007/008) |
| `updateZoneProgress()` | Detecta zona limpia → `cleared` + GO; cruce a siguiente (FR-003) |
| `resolvePropHits(spec)` | Aplica `AttackSpec` a props intactos (FR-010) |
| `updateChickens()` | Colisión pollo ↔ jugador (FR-011) |
| `render()` | Construye drawables → `renderer` (Z-sort) (FR-001/004) |
| `updateEnemies` | Pasa bounds de zona activa; libera slots en transiciones |

### Transiciones de zona
```
zona N: wave spawn → cleared=false
  enemigos vivos == 0 → cleared=true, señal GO visible
  jugador cruza maxX (con cleared) → zoneIndex=N+1, ocultar GO, spawn props+wave
zona 2 cleared → sin GO final (o GO de fin — plan: ocultar, mantener en zona)
```

---

## 5. SoundSynth — cambios

### Campos nuevos
| Campo | Tipo | Descripción |
|---|---|---|
| `clips` | `Map<AudioSourceKey, Howl>` | Solo si el archivo cargó |
| `howlerReady` | `boolean` | `Howler` muteado sincronizado |

### Métodos nuevos/modificados
| Método | Comportamiento |
|---|---|
| `playHitLight/Heavy` | Si clip `punchLight/Heavy` loaded → Howl; si no synth **mejorado** |
| `playBreak()` | Nuevo: clip `breakCrate` o synth de ruptura |
| `playBgm()` | Si clip `bgm` loaded → loop; si no no-op |
| `toggleMute()` | `muted` + `Howler.mute(muted)` |
| `unlock()` | Además reanuda/arranca BGM si existe y muted=false |

**Reglas**: API pública de métodos `play*` **sin cambios de firma** para
`GameEngine` (salvo `playBreak` nuevo). Fallback automático por clip ausente.

---

## 6. InputHandler / HTML / main.ts

- `InputHandler`: sin cambios (M ya existe).
- `index.html`: nodo `<div id="go-signal" class="go-signal is-hidden" aria-live="polite">GO →</div>`
  dentro de `#stage`; **no** `<img>`/`<audio>`/`<video>`.
- `styles.css`: `.go-signal` posicionado a la derecha del viewport, animación
  de parpadeo (`@keyframes` opacity), `.is-hidden`.
- `main.ts`: + `loadStreetBg`, `loadPropsSheet` en `allSettled` (7 promises);
  `createRenderer(canvas, street, propsSheet)`; `createProps(sheet)`; pasar a
  `GameEngine`.

---

## 7. Trazabilidad FR → entidad

| FR | Entidad principal |
|---|---|
| FR-001 | `Renderer`, `Drawable`, `GameEngine.render` |
| FR-002 | `Zone`, `Camera`, `streetTexture` |
| FR-003 | `Zone.cleared`, `#go-signal`, `updateZoneProgress` |
| FR-004 | `drawLights`, `Spark` (existente), capa fx |
| FR-005 | `RenderMode`, degradaciones `streetTexture`/sheet |
| FR-006 | `Enemy.knockbackTravel`, `KNOCKBACK_*` |
| FR-007 | `MAX_FRONT_ATTACKERS`, `frontAttacker`, `updateTacticalSlots` |
| FR-008 | `wantsAttack`, `flankSide`, `FLANK_OFFSET_X` |
| FR-009 | `PropsSheet`, `spawnForZone` |
| FR-010 | `Prop.hit` → `playBreak` + Chicken |
| FR-011 | `Chicken`, `Player.heal` |
| FR-012 | `Props.fallback`, `kind: "rect"` |
| FR-013 | `playBgm`, `Howl` bgm (opcional) |
| FR-014 | `punchLight`, `punchHeavy`, `breakCrate` keys |
| FR-015 | Matriz clips → synth fallback (R8) |
| FR-016 | `toggleMute` → Howler + synth |
