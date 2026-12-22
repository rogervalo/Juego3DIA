# Contract: Teclado y panel de controles (delta spec 001 → spec 003)

**Feature**: 003-sprite-combat-system | **Date**: 2026-12-17
**Consumidor**: jugador (teclado físico) + panel inferior de teclas
**Spec**: [spec.md](../spec.md) US1, US3, US4, FR-006…FR-015
**Base**: contrato de la spec 001 ([../001-beat-em-up-prototype/contracts/ui-input.md](../../001-beat-em-up-prototype/contracts/ui-input.md)) — todo lo no listado aquí se mantiene igual.

## 1. Teclas (código físico, `event.code`)

| Acción | Códigos | Estado | Comportamiento nuevo |
|---|---|---|---|
| Golpe (Z) en suelo | `KeyZ` | mantenido + pulsaciones | Combo de **7** pasos en ventana de 0,7 s: punch1 → punch2 → uppercut → knee → midKick → highKick → finisher. Con K sostenido, Z **cancela la guarda** y ejecuta punch1 (US4-4). |
| Golpe (Z) en el aire | `KeyZ` | pulsación única | Activa `jumpKick`: pose + hitbox frontal hasta aterrizar, 1 golpe por enemigo por salto (US3). |
| Golpe (Z) corriendo | `KeyZ` | pulsación | Activa `dashShove`: placaje 0,35 s que golpea y empuja enemigos en la trayectoria (US3). Requiere `running` (spec 002). |
| Bloqueo | **`KeyK`** (nuevo) | **mantenido** | Postura `block` solo en el suelo: −70 % daño frontal, sin retroceso frontal; daño dorsal completo; en el aire sin efecto; C lo cancela (US4). |
| Salto (X) | `KeyX` | sin cambios | — |
| Especial (C) | `KeyC` | sin cambios | Cancela la guarda activa si la hay. |
| Reiniciar (Enter) | `Enter` | sin cambios | — |
| Movimiento | flechas/WASD | sin cambios | — |

- `KeyK` entra en `MAPPED_CODES`: `preventDefault()` y filtrado de
  `event.repeat` igual que el resto (repeticiones del SO no cuentan).
- Al perder foco / `visibilitychange`: todas las teclas se consideran
  soltadas ⇒ la guarda se libera (regla base spec 001).

## 2. Panel de controles inferior (grupo nuevo)

```html
<div class="control-group">
  <span class="control-group__name">Bloqueo</span>
  <div class="control-group__keys">
    <kbd class="key" data-keys="KeyK">K</kbd>
  </div>
</div>
```

- 5 grupos: Mover · Golpe · Salto · Especial · **Bloqueo** (FR-015).
- Iluminación: sin JS nuevo — el mecanismo existente
  (`data-keys` + `isCodeHeld` + clase `is-held`) ya cubre `KeyK`.
- `styles.css`: solo ajuste de layout si el quinto grupo excede una línea
  (p. ej. `flex-wrap`); sin frameworks.

## 3. Hitboxes visibles (invariante base)

- Todo golpe (combo, patada aérea, placaje, especial) muestra su rectángulo
  semitransparente mientras dure — incluida la hitbox sostenida del jumpKick
  y del placaje, refrescada por frame y eliminada al terminar.
- La guarda no genera hitbox propia (es defensa, no ataque).

## 4. Comportamientos observables esperados

1. 7 pulsaciones de Z dentro de ventana → 7 poses en orden; finisher con
   mayor daño y retroceso (SC-001, SC-002).
2. Tras expirar la ventana, la siguiente pulsación empieza en punch1.
3. K mantenido → pose `block`; golpe frontal → daño ≤ 30 % base y
   retroceso del jugador = 0; golpe dorsal → 100 % con retroceso (SC-008).
4. Z en el aire → `jumpKick` con hitbox hasta aterrizar (SC-006).
5. Z con carrera → `dashShove` dañando/empujando a todo enemigo de la
   trayectoria (SC-007); inalcanzable hasta implementar la spec 002.
6. Con los PNG inaccesibles → rectángulo de respaldo, todo lo anterior sigue
   funcionando (SC-004).
