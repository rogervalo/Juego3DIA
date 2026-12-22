# Contract: Feedback de combate (HUD enemigo, tanques, audio, chispas, game feel)

**Feature**: 005-enemy-sprites-knockdown-audio
**Fecha**: 2026-12-21
**Relación**: extiende `specs/003/contracts/ui-input.md` (añade tecla **M** al
mapa) y añade las dimensiones de audio y game-feel que ningún contrato previo
cubre. Reglas de daño/bloqueo de 003/004 sin cambios.

---

## 1. HUD — barra de vida del último enemigo (FR-013)

1. Ubicación: HUD superior, **junto a la barra del jugador** (markup `.health`
   gemelo, id `enemy-hud`), inicialmente oculta (`is-hidden`).
2. Se muestra/actualiza en el **mismo frame** del primer impacto del jugador
   (`applyEnemyHit` → `hudEnemy = enemy`).
3. Contenido: `vida actual / vida máxima` del **último enemigo golpeado** — UNA
   sola barra a la vez (sin duplicados aunque haya varios enemigos dañados).
4. Tras la muerte del enemigo referenciado: la barra queda en **0** hasta el
   siguiente impacto (cualquier enemigo).
5. `resetGame` la oculta y limpia la referencia.
6. El HUD es DOM: **no** participa del screen shake.

### Indicador de mute (FR-015)

- Badge `#mute-indicator` en el HUD: visible ⇔ `sound.muted === true`.
- Se actualiza en el mismo frame del toggle (incluye el frame en pausa).
- El panel de controles añade el grupo `data-keys="KeyM"` (lista completa de teclas).

## 2. Variante tanque (FR-012)

| Propiedad | Estándar | Tanque |
|---|---|---|
| Probabilidad al generar | 2/3 | **~1/3** (por instancia, cualquier tipo) |
| `maxHealth` | `TUNING.maxHealth` | **×2** |
| Tinte | — | oscurecido (`brightness(0.72)` / colores ×0.72) |
| Escala, velocidad, daño | — | **idénticos** al estándar |

- El dummy de práctica también obedece el sorteo (su vida mínima 1 no cambia).

## 3. Catálogo de audio (FR-014) — 10 categorías distinguibles

| # | Evento | Método | Parámetros (timbre) |
|---|---|---|---|
| 1 | Golpes 1-3 (ligero) | `playHitLight` | square 420→180 Hz, 0.07 s |
| 2 | Golpes 4-6 (medio) | `playHitMedium` | square 260→90 Hz + ruido, 0.12 s |
| 3 | Remate hit 7 | `playHitHeavy` | sawtooth 160→40 Hz + ruido, 0.22 s |
| 4 | Derribo aplicado | `playKnockdown` | sweep 300→60 Hz + ruido filtrado, 0.3 s |
| 5 | Caída al suelo | `playLand` | sine 120→50 Hz, 0.15 s |
| 6 | Patada aérea | `playJumpKick` | triangle 500→950 Hz, 0.12 s |
| 7 | Empuje en carrera | `playShove` | square 140→70 Hz, 0.14 s |
| 8 | Bloqueo con K | `playBlock` | square 1200+1600 Hz (2 osc.), 0.08 s |
| 9 | Salto con J | `playJump` | (existente, sin cambios) |
| 10 | Daño recibido por el jugador | `playPlayerHurt` | (actual `playDamage`, re-mapeado) |
| + | Derrota de enemigo | `playEnemyDefeat` | sawtooth 220→40 Hz + ruido, 0.4 s |

- 100 % sintetizado (osciladores + un helper `noise()` con `AudioBuffer`); cero
  archivos externos (Principio I).
- `playPunch()` (swing) sigue sonando al presionar; los efectos de impacto
  sustituyen al `playDamage()` genérico en los impactos jugador→enemigo (cada
  evento suena **una** vez con su categoría).

### Mute (FR-015)

- Tecla **M** (borde edge, patrón de P): alterna `sound.muted` al instante.
- `muted` corta cualquier reproducción (`return` en `tone()`/`noise()`); el
  AudioContext se desbloquea con el primer gesto (comportamiento actual intacto).
- Funciona también con el juego en pausa.

## 4. Chispas (FR-016)

| Contexto | Color | Cantidad | Vida |
|---|---|---|---|
| Impacto del jugador al enemigo | mezcla amarilla `#ffd23f` / blanca `#ffffff` | 6-10 | < 0.3 s |
| Bloqueo frontal del jugador | azul `#4aa8ff` | 6-10 | < 0.3 s |

- Punto de impacto: centro entre la hitbox del ataque y el cuerpo del enemigo
  (o la posición del jugador al bloquear).
- Dibujo: `fillRect` de 2-4 px (figura geométrica — **NO son hitboxes**;
  Principio III: las hitboxes de ataque siguen sin dibujarse).

## 5. Hit-stop y screen shake (FR-017)

- **Solo** en golpes de derribo aplicados (contrato `knockdown-lifecycle.md` §4).
- Hit-stop ~45 ms: el bucle de update no corre (nada se mueve ni consume timers);
  render continúa (frame congelado); input bufferizado.
- Shake ~0.18 s: desplazamiento breve del canvas alrededor del mundo
  (fondo + actores); no altera lógica ni colisiones; el HUD DOM no se sacude.
- Los golpes 1-6: **cero** hit-stop, **cero** shake.

## 6. Verificación

- Quickstart V4 (HUD+tanques), V5 (audio+M), V6 (chispas/hit-stop/shake).
- SC-004/005/006 miden el conteo de tanques, la distinción de las 10 categorías
  y la exclusividad del game feel a derribos.
