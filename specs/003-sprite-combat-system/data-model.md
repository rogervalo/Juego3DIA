# Data Model: Sprites del protagonista y sistema de combate estilo Final Fight

**Feature**: 003-sprite-combat-system | **Date**: 2026-12-17
**Input**: [spec.md](./spec.md), [research.md](./research.md)

Entidades, reglas de validación y transiciones de estado derivados del spec.
Sin persistencia: todas las entidades viven en memoria durante la partida.

---

## 1. PlayerPose

Unión de los 15 estados visuales del protagonista (espejo exacto del mapeo
de celdas del contrato [contracts/sprite-sheets.md](./contracts/sprite-sheets.md)):

| Pose | Origen | Condición de aparición |
|---|---|---|
| `idle` | hoja 1, celda 0 | reposo en el suelo |
| `walk` | hoja 1, celda 1 | moviéndose en el suelo sin correr |
| `block` | hoja 1, celda 2 | `isHeld("block")` y guarda activa (R6) |
| `punch1`…`finisher` | hoja 1, celdas 3-9 | `attackTimer > 0` → paso `comboStep` 1-7 |
| `run` | hoja 2, celda 0 | `running === true` (seam spec 002) |
| `dashShove` | hoja 2, celda 1 | `dashTimer > 0` |
| `jump` | hoja 2, celda 2 | `airborne` sin patada activa |
| `jumpKick` | hoja 2, celda 3 | `airborne` con `jumpKickActive` |
| `hurt` | hoja 2, celda 4 | `hurtTimer > 0` |

**Regla de resolución** (prioridad de mayor a menor, FR de pose única):
`hurt > dashShove > jumpKick > jump > block > combo(punch*) > run > walk > idle`.

**Validación**: en cualquier frame exactamente una pose está activa; el
`specialTimer > 0` (especial C) conserva el trazado actual sin pose propia
(fuera de alcance del spec) y tiene prioridad solo sobre `block`/`combo` en la
guarda (edge case: C cancela la guarda).

## 2. SpriteSheet / PoseRect (assets)

```
PoseRect   = { sx: number, sy: number, sw: number, sh: number }   // píxeles de origen
SpriteSet  = { sheet1: HTMLImageElement, sheet2: HTMLImageElement,
               rects: Record<PlayerPose, PoseRect>,
               scale: number }                                     // escala global (R3)
```

- `rects` se construye una vez en la carga con el escaneo alfa (R2);
  partición de celdas por redondeo (R1).
- `scale = 74 / altoBBox(idle)` (BODY_HEIGHT actual).
- **Validación**: si algún PNG falla → el `SpriteSet` completo es `null` y el
  dibujo usa el rectángulo geométrico (FR-005). Nunca existe un `SpriteSet`
  a medio construir.

## 3. Estado del jugador (campos nuevos/ampliados de `Player`)

| Campo | Tipo | Regla |
|---|---|---|
| `comboStep` | `1..7 \| 0` | ampliado: cicla `(comboStep % 7) + 1` con ventana; 0 = sin combo |
| `comboTimer` | s | **0,7 s** (ventana, R7); al llegar a 0 → `comboStep = 0` |
| `attackTimer` | s | 0,18 s por paso; > 0 ⇒ pose de golpe |
| `hurtTimer` | s | 0,3 s al recibir daño sin bloqueo frontal; > 0 ⇒ pose `hurt` y cancela combo |
| `blocking` | bool | derivado en cada `update()`: K sostenido ∧ suelo ∧ sin ataque/especial/hurt (R6) |
| `jumpKickActive` | bool | Z en `airborne`; se limpia al aterrizar (FR-009) |
| `dashTimer` | s | 0,35 s al activar placaje con `running` (R8) |
| `running` | bool | seam de la spec 002, default `false` (R11) |
| `knockbackTimer` / `knockbackVx` | s / dir | 0,18 s a 150 px/s propio del jugador (R10) |
| `sustained` | `{kind, rect} \| null` | rect frontal `MELEE_WIDTH × MELEE_HEIGHT` (64×56) recalculado por frame (R8) |

**Constantes de daño/knockback** (del spec, Assumptions):

| Concepto | Valor |
|---|---|
| Golpe normal (pasos 1-6) | daño 10, `knockbackScale` 1 |
| Finisher (paso 7) | daño 20 (≥ 2×, SC-002), `knockbackScale` 2 (FR-008) |
| Patada aérea / placaje | daño 10, `knockbackScale` 1 (placaje: empuje visible por el retroceso estándar ampliado a 1,5 en el placaje) |
| Guarda frontal | `floor(daño × 0,3)` ≤ 30 % del base, ≥ 70 % de reducción (FR-011/SC-008), sin retroceso |
| Daño dorsal con guarda / sin guarda | 100 % + retroceso (FR-012) |

## 4. Transiciones de estado del combate

```
                 ┌────────────── punch (Z) en suelo ──────────────┐
                 ▼                                                │
   idle/walk/run ──▶ combo punch1 → … → punch6 → finisher(7) ─────┘ (ventana 0,7 s;
        │            (cierra la cadena; siguiente pulsación = punch1)  expira → idle)
        │
        ├─ Z en airborne ──▶ jumpKick [sustained] ── aterrizar ──▶ grounded
        │                     (1 golpe/enemigo, hitbox hasta tocar suelo)
        │
        ├─ Z con running ──▶ dashShove [sustained, 0,35 s] ──▶ idle/walk/run
        │
        ├─ K sostenido (suelo, sin ataque) ──▶ block ── soltar K ──▶ idle
        │        (Z o C durante block → cancela guarda, ejecuta el ataque)
        │
        ├─ X ──▶ jump [airborne] (sin cambios de la spec 001)
        │
        └─ daño enemigo ──▶ hurt (0,3 s, cancela combo) ──▶ idle
                 │
                 └─ si bloqueo frontal en el momento del impacto:
                    mantiene pose block, daño ×0,3, sin retroceso
```

Reglas de prioridad (edge cases del spec): `hurt` cancela el combo; el aire
manda sobre el suelo; el ataque (`attackTimer`/`specialTimer`) manda sobre la
guarda; la guarda solo existe en el suelo.

## 5. AttackSpec (ampliación de `types.ts`)

```ts
interface AttackSpec {
  // …campos actuales sin cambios…
  knockbackScale?: number;   // default 1; finisher = 2 (FR-008)
}
```

- Todo golpe nuevo sigue siendo `shape: "melee"` con `depthTolerance` (colisión
  2.5D en `groundY` conservada, R13).
- `Enemy.receiveHit(damage, sourceX, sourceY, knockdown, knockbackScale = 1)`.

## 6. SustainedAttack (ciclo de vida en `GameEngine`)

| Evento | Acción |
|---|---|
| Z en aire / Z con carrera | `Player.sustained = {kind, rect}`; se crea `ActiveAttack` visual con `remaining` refrescado por frame; `sustainedHits.clear()` |
| Frame con enemigo en el rect y `!sustainedHits.has(enemy)` | `receiveHit` + `add` (1 golpe/enemigo/activación, FR-009) |
| Aterrizar / `dashTimer` llega a 0 | `Player.sustained = null`; se elimina la `ActiveAttack`; `sustainedHits.clear()` |
| Cambio de `kind` | lo mismo que terminar (aisla activaciones) |

**Validación**: nunca dos activaciones solapadas del mismo `kind`; la hitbox
visual siempre coincide con el rect resuelto (contrato de hitboxes
semitransparentes de la spec 001).

## 7. Guarda frontal (derivada, sin estado propio persistente)

```
frontal   = (enemy.position.x - player.position.x) × (player.facing === "right" ? +1 : -1) ≥ 0
            // solape exacto en X (sign 0) cuenta como frontal; dorsal = sign contrario
bloqueando = player.blocking (R6)
si bloqueando ∧ frontal  → daño = floor(base × 0,3), retroceso jugador = 0
si bloqueando ∧ !frontal → daño = base, retroceso jugador = normal
si !bloqueando           → daño = base, retroceso jugador = normal
```

- Retroceso del jugador: 0,18 s × 150 px/s en dirección opuesta al origen del
  golpe, limitado a `BOUNDS` (R10; hace medible SC-008).
- K en el aire → `blocking` falso por la regla de suelo (US4-5).

## 8. Relaciones

```
SpriteSet ──pose──▶ GameEngine.drawPlayer ──▶ PlayerPose
Player ──comboStep/attackTimer──▶ AttackSpec (melee) ──▶ meleeHits ──▶ Enemy
Player ──sustained──▶ rect per-frame ──▶ meleeHits ──▶ Enemy (dedup Set)
Enemy.update ──daño──▶ Player.receiveEnemyHit (guarda frontal) ──▶ health/knockback
InputHandler ("block"=KeyK) ──isHeld──▶ Player.blocking
Player.running ◀── seam futuro de spec 002 (doble toque)
```

**Invariantes**: `health ∈ [0, maxHealth]`; `comboStep ∈ {0..7}`;
`pose` nunca `undefined` si hay `SpriteSet`; ninguna entidad fuera de
`BOUNDS` tras `update`; con `SpriteSet = null` toda la partida es jugable.
