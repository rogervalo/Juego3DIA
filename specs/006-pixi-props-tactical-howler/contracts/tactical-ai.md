# Contract: Derribo pegajoso e IA táctica (slots y flanqueo)

**Feature**: 006-pixi-props-tactical-howler
**Fecha**: 2026-12-22
**Relación**: delta sobre la máquina de estados de `Enemy` de
`specs/005/contracts/knockdown-lifecycle.md` (que sigue rigiendo para
stagger/air/lying/gettingUp/invulnerabilidad/muerte). Solo cambian la
**magnitud** del vuelo y **quién** puede entrar en `attack`.

---

## 1. Derribo pegajoso (FR-006)

| Constante | Valor | Efecto |
|---|---|---|
| `KNOCKBACK_MAX_SPEED` | 200 px/s | `hSpeed = clamp(±knockbackScale·base, ±200)` |
| `KNOCKBACK_MAX_TRAVEL` | 140 px | Acumulado en `air`; al llegar, `hSpeed = 0` |

**Invariantes conservados de 005**:
- Misma parábola (`LAUNCH_VELOCITY`, `AIR_GRAVITY`), mismos frames de vuelo.
- `lying` 1.5 s → `gettingUp` 0.4 s → chase; muerte sin `gettingUp`.
- Invulnerabilidad en `air|lying|gettingUp` intacta.
- El aterrizaje debe quedar **visible** en el viewport (objetivo ≤ 140 px del
  punto de impacto); el clamp de bounds de zona sigue como red de seguridad.

**Transiciones** (solo cambia magnitud, no estados):
```
knockdown=true → state="air", vy=LAUNCH_VELOCITY,
                 hSpeed=clamp(dir·knockbackSpeed·knockbackScale, ±200),
                 knockbackTravel=0
en update(air): knockbackTravel += |hSpeed|·dt; si ≥140 → hSpeed=0
```

## 2. Slots de ataque frontal (FR-007)

| Constante | Valor |
|---|---|
| `MAX_FRONT_ATTACKERS` | **2** |

**Regla dura**: en ningún frame hay más de 2 enemigos con
`state === "attack" && frontAttacker === true` (dummy excluido).

### Ciclo de slot
```
asignación (GameEngine, antes de la IA individual):
  vivos = enemigos con state ∉ {stagger, air, lying, gettingUp} y no muertos
  atacantes = vivos con state==="attack" y frontAttacker
  huecos = 2 − atacantes.length
  candidatos = vivos en chase con wantsAttack, ordenados por |dx| a Mario
  tomar huecos → frontAttacker=true

liberación (en transiciones de Enemy o al verificar estado):
  entrar stagger|air|lying|gettingUp o health≤0 → frontAttacker=false
  (y si estaba en attack, sale de attack por la transición existente)

en chase:
  si frontAttacker (o le quedó hueco) y en rango → transición "attack" actual
  si no → flanqueo (§3); wantsAttack=false no impide flanquear
```

El dummy (`createDummy`) **nunca** tiene `wantsAttack` ni `frontAttacker`.

## 3. Flanqueo sin amontonamiento (FR-008)

Enemigos sin slot, en `chase`:

| Regla | Detalle |
|---|---|
| Objetivo | punto de apoyo a lado del jugador: `(player.x + flankSide·FLANK_OFFSET_X, groundY≈ player.groundY ± 30)` |
| `FLANK_OFFSET_X` | 80 px |
| `flankSide` | preferente alternado o el lado con menos enemigos; se puede recalcular al cambiar de objetivo |
| Movimiento | velocidad de chase actual hacia el objetivo (steering simple, sin pathfinding) |
| Separación | seguir aplicando `separateEnemies` / `ENEMY_SEPARATION = 42` (005) — sin solapes |
| Amontonamiento | prohibido apilar en la misma x: la separación + offsets de lado lo evitan |

**No** se crea módulo `TacticalAI`: política en `Enemy`, coordinación de
slots en `GameEngine` (constitución IV / YAGNI).

## 4. Lo que NO cambia

- Ventana de golpe, hit-confirm, combos, daños, bloqueo.
- Tanques, HUD de enemigo, hit-stop/shake, chispas.
- Ciclo de derribo completo 005 (solo `KNOCKBACK_*`).
- IA de persecución base (`chase` → rango → `attack`).

## 5. Verificación

- Quickstart V5 (≤2 atacantes con 4+ enemigos), V6 (derribo cae en pantalla),
  V8 (regresión 005).
- Tests: `tactical-ai.test.ts`
  - 4 enemigos `wantsAttack` → 2 en `attack` en frames sucesivos.
  - Matar/aturdir a un atacante → en el siguiente frame hay hueco ocupado.
  - En espera: `x` se acerca a `player.x ± 80`, no a la misma x que otro.
  - Derribo: `|Δx| ≤ 140` desde el impacto al salir de `air`.
  - Dummy nunca en `attack`.
