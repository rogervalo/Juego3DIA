# Contract: Ciclo de vida del derribo (stagger, vuelo, tirado, levantamiento)

**Feature**: 005-enemy-sprites-knockdown-audio
**Fecha**: 2026-12-21
**Relación**: **reemplaza** el ciclo `knockback`/`down` de specs 001/003 por
`stagger`/`air`/`lying`/`gettingUp`. Conserva sin cambios el hit-confirm de la
spec 004 y la remoción de enemigos muertos.

---

## 1. Participantes

| Rol | Quién | Responsabilidad |
|---|---|---|
| Dueño de la máquina | `Enemy.state` + timers | Transiciones y física del vuelo |
| Decisor del tipo de golpe | `AttackSpec.knockdown` (escrito por `Player.punch/special` y `updateSustained`) | `true` = derribo, ausente/`false` = normal |
| Aplicador | `Enemy.receiveHit(...) → boolean` | Daño + transición; `false` = invulnerable |
| Coordinador de efectos | `GameEngine.applyEnemyHit` | Sonido, chispas, HUD, hit-stop/shake según resultado |

## 2. Fuentes de derribo (FR-009)

| Origen | Cómo llega |
|---|---|
| Finisher (paso 7 del combo terrestre) | `punch()` pone `knockdown: comboStep === 7` |
| Especial radial (C) | `special()` pone `knockdown: true` |
| Patada aérea (J+O) | `updateSustained` (kind `jumpKick`) → `knockdown: true` |
| Empuje en carrera (Correr+O) | `updateSustained` (kind `dashShove`) → `knockdown: true` |

Golpes 1-6 → `knockdown` ausente → stagger.

## 3. Máquina de estados (reglas observables)

```
chase ⇄ attack ─┬─ golpe 1-6 (vida>0) ─→ stagger (0.25 s) ─timer─→ chase
                ├─ derribo (vida>0)   ─→ air (parábola + retroceso horizontal)
                │                          │aterriza
                │                          ▼
                │                       lying (1.5 s) ─timer─→ gettingUp (0.4 s) ─timer─→ chase
                └─ vida ≤ 0 (cualquier golpe) ─→ lying (muerte, 1.0 s) ─timer─→ removible
```

### Reglas

1. **Stagger sin retroceso (FR-008)**: Δx = Δy = 0 (≤1 px); `stateTimer = 0.25 s`
   **reiniciado por cada impacto**; IA pausada (sin perseguir ni atacar); ataque en
   curso cancelado; **sin** hit-stop ni shake.
2. **Derribo con vida (FR-009)**: `vy = LAUNCH_VELOCITY` hacia arriba + `hSpeed`
   retroceso horizontal; al aterrizar → `lying` 1.5 s (cuadro estático) →
   `gettingUp` ~0.4 s → `chase`. Reanudación ≤ ~0.1 s adicional (SC-003).
3. **Invulnerabilidad (FR-010)**: en `air`, `lying` y `gettingUp`,
   `receiveHit` devuelve `false` **al inicio**: sin daño, sin reiniciar timers, sin
   alterar trayectoria. Cubre los edge cases "combo infinito en el piso" y
   "derribo sobre derribo".
4. **Muerte (FR-011)**: `health ≤ 0` en cualquier golpe (incluido el que
   derribaría) → `lying` de muerte **sin** pasar por `air` ni `gettingUp`;
   `isRemovable = health<=0 && state==="lying" && stateTimer<=0` (misma semántica
   que el `down` actual).
5. **Stagger no es invulnerable**: los golpes 1-6 siguen aplicando daño y
   confirmando hit-confirm (SC-002/US2); reinician el timer; un derribo
   interrumpe el stagger → `air` de inmediato.
6. **Dummy congelado**: mismo ciclo; vida mínima 1 intacta; `stateTimer` expira en
   cualquier estado distinto de `chase` (regla actual conservada).
7. **Límites de escenario**: el clamp actual se mantiene durante el vuelo.

## 4. Game feel exclusivo del derribo (FR-016, FR-017)

| Evento | Hit-stop ~45 ms | Screen shake | Chispas |
|---|---|---|---|
| Golpe 1-6 (stagger) | No | No | Amarillas/blancas |
| Derribo aplicado (vivo o muerto) | **Sí** | **Sí** | Amarillas/blancas |
| Bloqueo frontal del jugador | No | No | **Azules** |

- Hit-stop = congelar el bucle completo (jugador, enemigos, partículas, timers)
  ~0.045 s; el input se bufferiza sin perderse.
- Hit-stop/shake solo se activan cuando `spec.knockdown && daño aplicado`.

## 5. Compatibilidad declarada

- Hit-confirm spec 004: intacto (cualquier `true` de `receiveHit` confirma).
- Daños por paso, ventana 0,7 s, bloqueo al 30 %, ondas, separación: sin cambios.
- Contrato `combo-hit-confirm.md` de 004: sin superaciones.
