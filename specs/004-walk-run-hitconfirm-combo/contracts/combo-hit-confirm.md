# Contract: Combo terrestre con hit-confirm (`hitConfirmed`)

**Feature**: 004-walk-run-hitconfirm-combo
**Fecha**: 2026-12-21
**Relación**: extiende las reglas de combo de la spec 003 (7 pasos, ventana 0,7 s,
finisher 20/×2). **Reemplaza** la semántica "el combo avanza al presionar" por
"el combo avanza solo si el golpe anterior impactó".

---

## 1. Participantes

| Rol | Quién | Responsabilidad |
|---|---|---|
| Dueño de la bandera | `Player.hitConfirmed: boolean` | Estado del golpe anterior |
| Lector + reset al lanzar | `Player.punch()` | Elige el paso y pone la bandera en `false` |
| Escritor de confirmación | `GameEngine.handleActions` (rama de punch) | `if (hit) player.hitConfirmed = true` tras `resolveAttack` |
| Resets por eventos externos | `Player.receiveDamage` / `receiveEnemyHit` / expiración de ventana | bandera → `false` (junto con `comboStep=0`) |

## 2. Reglas observables

1. **Selección de paso** (en cada pulsación de golpe terrestre):
   `paso = (comboTimer > 0 && hitConfirmed) ? (comboStep % 7) + 1 : 1`.
2. **Whiff** (golpe sin impactar a ningún enemigo): la bandera queda `false` →
   la siguiente pulsación ejecuta el **jab (paso 1)** (FR-005).
3. **Confirmación**: impactar ≥1 enemigo con el golpe del combo pone la bandera en
   `true` → la siguiente pulsación dentro de la ventana ejecuta el paso n+1 (FR-004).
4. **Multi-enemigo**: un golpe que impacta a 2+ enemigos confirma **una sola vez**
   (avanza un paso) — `resolveAttack` devuelve `hitAny`, no un conteo.
5. **Cambio de objetivo**: impactar a un enemigo distinto dentro de la ventana
   continúa la cadena (la bandera no almacena identidad de enemigo) (FR-006).
6. **Finisher**: paso 7 solo tras 6 confirmaciones; tras él, la siguiente pulsación
   es jab (`(7 % 7) + 1 = 1`) con o sin confirmación (FR-007).
7. **Ventana**: 0,7 s, renovada por cada pulsación (igual que spec 003); al expirar
   → `comboStep = 0`, `hitConfirmed = false`.
8. **Daño recibido**: cancela cadena (`comboStep = 0`, `hitConfirmed = false`,
   `comboTimer = 0`), salvo bloqueo frontal (spec 003).
9. **Resolución síncrona**: los golpes del jugador impactan en el mismo frame de la
   pulsación; la bandera siempre describe al golpe anterior en la siguiente
   pulsación. No hay retardo ni cola de confirmación.

## 3. Ataques participantes / excluidos

| Ataque | Participa del hit-confirm |
|---|---|
| Combo terrestre (punch1…finisher, melee) | **Sí** |
| Especial radial (C) | No — no toca la bandera ni el paso |
| Patada aérea (jumpKick, sostenida) | No |
| Placaje (dashShove, sostenido) | No |
| Golpes enemigos | No (solo resetean la cadena vía `receiveEnemyHit`) |

## 4. Cambios de tipos asociados

- `AttackSpec.duration` **eliminado** (solo existía para el countdown visual
  eliminado en la spec 004; ninguna regla de daño lo usa).
- `resolveAttack` ahora devuelve `boolean` (`hitAny`).

## 5. Sustituciones

- Supera la semántica de avance de la spec 003 (documentada en su spec, no en
  contrato). El contrato `hitbox-visibility.md` de esta feature es independiente.
