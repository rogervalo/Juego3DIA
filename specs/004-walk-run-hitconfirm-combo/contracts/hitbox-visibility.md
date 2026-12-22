# Contract: Visibilidad de hitboxes de ataque

**Feature**: 004-walk-run-hitconfirm-combo
**Fecha**: 2026-12-21
**Base normativa**: Constitución **v3.0.0** (enmienda CAMBIO MAYOR ratificada el
2026-12-21, decisión Q3=A): el Principio III ahora prohíbe dibujar hitboxes de
ataque en el renderizado normal.

---

## 1. Regla

Durante el **renderizado normal** del juego NO se dibuja **ningún** rectángulo de
hitbox de ataque, ni los del jugador ni los del enemigo (FR-008):

| Tipo | Antes (spec 003) | Ahora |
|---|---|---|
| Golpe del jugador (melee) | fill `rgba(255,90,90,α)` + stroke `rgba(255,140,140,.75)` | **no se dibuja** |
| Especial radial del jugador | ídem | **no se dibuja** |
| Golpe sostenido (jumpKick/dash) | ídem | **no se dibuja** |
| Ataque enemigo (telegraph) | fill `rgba(255,180,70,α)` + stroke `rgba(255,200,120,.75)` | **no se dibuja** |

El resto de la interfaz se dibuja igual: panel HTML, sombras, poses/sprites,
tinte `#a5b4fc` del especial, fondo y enemigos geométricos (FR-011, escenario 3
de US3).

## 2. Alcance de la eliminación (código que NO debe existir)

Para que la regla sea verificable y no solo "apagada" (R6):

- `GameEngine.drawAttacks()` y su invocación en el bucle de render.
- Array `attacks`, `updateAttacks()`, `interface ActiveAttack`.
- `spawnEnemyAttackHitbox()` y su invocación al transicionar enemigo a `attack`.
- `sustainedVisual` y `SUSTAINED_VISUAL_DURATION`.
- `ENEMY_ATTACK_DURATION`.
- `AttackSpec.duration` (y sus asignaciones en `Player`/`GameEngine`).

**Se conservan** (son lógica de daño, no dibujo): `resolveAttack`,
`meleeHits`, `radialHits`, `sustainedHits`, `sustainedKind`, el bucle de daño de
`updateSustained` y los `damage` devueltos por `enemy.update`.

## 3. Verificación (compuerta de calidad v3.0.0)

- Búsqueda en `src/`: cero `fillRect`/`strokeRect` cuyo rect provenga de un
  `AttackSpec` (sin referencias a `spec.rect` fuera de la resolución de colisión).
- Manual quickstart V5: 60 s de juego con ataques del jugador y enemigos →
  cero rectángulos de ataque en pantalla.
- `npm run typecheck` + `npm run build` + `npm test` verdes.

## 4. Sustituciones

- **Supera** el invariante "hitboxes visibles con rectángulos semitransparentes"
  de `specs/003-sprite-combat-system/contracts/ui-input.md` §3.
- **Supera** la regla equivalente de la spec 001.
- Sin modo de depuración nuevo (supuesto Q2=A del spec: no se crea toggle).

## 5. Fuera de alcance

- Las colisiones no cambian: solo desaparece su representación visual.
- El panel de depuración HTML (hud) continúa visible.
