# Research: Sprites del protagonista y sistema de combate estilo Final Fight

**Feature**: 003-sprite-combat-system | **Date**: 2026-12-17
**Input**: [spec.md](./spec.md), [plan.md](./plan.md), código fuente actual (`src/`)

Todos los unknowns del Technical Context quedan resueltos en este documento.
**NEEDS CLARIFICATION restantes: 0.**

---

## R1. Partición de celdas con ancho no entero (2688/5 = 537,6 px)

- **Decision**: los límites de columna se calculan con
  `x_i = Math.round(i * anchoHoja / columnas)` para `i = 0..columnas`
  (partición por redondeo: sin huecos, sin solapes, enteros siempre).
  Filas: 1512/2 = 756 exacto. Verificado con `sips`: ambas hojas 2688×1512 RGBA.
- **Rationale**: `Math.floor` acumulativo deja huecos de 1 px y
  `i * 537,6` produce coordenadas fraccionarias que `drawImage`/`getImageData`
  redondean de forma inconsistente. El redondeo de los bordes garantiza una
  partición exacta del rango [0, 2688].
- **Alternatives considered**: celdas de ancho fijo 537 + resto en la última
  (rompe la simetría de las poses centrales); coordenadas precalculadas a mano
  (frágil ante cualquier regeneración del sheet).

## R2. Extracción de bounding box por escaneo de alfa en la carga

- **Decision**: una vez cargada cada hoja, dibujarla en un canvas offscreen y
  recorrer `getImageData(x0, y0, w, h)` por celda guardando min/max de
  `data[i+3] > 0` → `{sx, sy, sw, sh}` por pose (15 rects). Escaneo único de
  arranque (~8 M de píxeles totales, <50 ms).
- **Rationale**: es la única forma de cumplir FR-002 («detectar automáticamente
  los límites visibles») sin metadatos externos; se hace una sola vez y el
  resultado es solo lectura durante el juego.
- **Alternatives considered**: metadatos JSON precalculados (duplica fuente de
  verdad y rompe «automático»); escaneo por frame (coste innecesario);
  parseo manual de PNG (reimplementar decodificador, viola YAGNI); margen
  fijo por celda (no es bounding box real y el espacio transparente vertical
  de `mario_combat2.png` lo desmonta).

## R3. Escala global y anclaje de los pies (center-bottom)

- **Decision**: una única factor de escala para las 15 poses:
  `escala = ALTURA_OBJETIVO / altoBBox(pose idle)` donde `ALTURA_OBJETIVO =
  BODY_HEIGHT (74 px)` — el personaje renderizado mide lo mismo que el
  rectángulo actual. Dibujo: `drawImage(hoja, sx, sy, sw, sh, x, y, sw*escala,
  sh*escala)` con `y + sh*escala = groundY - elevation` (bbox bottom = línea de
  pies) y `x + sw*escala/2 = position.x` (centro horizontal en `position.x`).
- **Rationale**: escala única preserva las proporciones relativas entre poses
  (block se ve más bajo, highKick más alto); anclar el bbox bottom por frame
  elimina desplazamientos entre poses (FR-002 / SC-003); medir contra la idle
  fija un tamaño estable sin sorpresas de gameplay (hitboxes intactas).
- **Alternatives considered**: escala fija por pose a altura constante
  (estiraría las poses encorvadas, destruyendo la silueta); anclar por centro
  del bbox (los pies «bailarían» entre frames); anclar a `BODY_HEIGHT` fijo
  sin escalar (los sheets de 756 px se dibujarían a tamaño real).

## R4. Volteado horizontal (flipX)

- **Decision**: en `GameEngine.drawPlayer`, si `facing === "left"`:
  `ctx.save(); ctx.translate(cx, 0); ctx.scale(-1, 1); ctx.translate(-cx, 0)`
  con `cx = position.x`, dibujar y `ctx.restore()`. El ojo/ dirección de la
  mirada de los sheets apunta a la derecha (verificado visualmente).
- **Rationale**: primitiva estándar de Canvas 2D, sin coste y sin duplicar
  imágenes (no se generan espejos en memoria).
- **Alternatives considered**: segundo juego de imágenes espejadas (memoria y
  carga dobles); dibujar volteando coordenada a coordenada (imposible con
  `drawImage`).

## R5. Carga asíncrona y fallback rectangular

- **Decision**: `main.ts` ejecuta `Promise.allSettled` sobre las dos cargas de
  `SpriteSheetLoader` antes de `engine.start()`; cada hoja resuelve a su mapa
  de poses o a `null` (404, error de decodificación, canvas no disponible).
  `GameEngine` recibe `SpriteSet | null`; si alguna pose falta, `drawPlayer`
  usa el trazado rectangular actual (`fillRect` azul + capa + ojo) sin cambios.
  Mientras la carga no termine (o si falla) el juego es jugable.
- **Rationale**: cumple FR-005 y SC-004 con el camino de respaldo ya existente;
  `allSettled` evita que un solo PNG roto impida arrancar; mismo origen
  (`public/` servido por Vite) ⇒ canvas no contaminado ⇒ `getImageData` legal.
- **Alternatives considered**: fallback con `onerror` por imagen empezando el
  juego antes de cargar (frames con parpadeo rect→sprite); lanzar excepción y
  bloquear (viola SC-004); precargar con `fetch`+`createImageBitmap`
  (equivale, `Image()` es más simple y suficiente).

## R6. Resolución de pose (máquina de estados del jugador)

- **Decision**: `PlayerPose` (tipo de 15 valores) resuelto por `Player.pose`
  con prioridad fija:

  `hurt (hurtTimer>0) > dashShove (dashTimer>0) > jumpKick (aéreo+patada) >
  jump (aéreo) > block (bloqueo activo) > combo (attackTimer>0 → punch1..finisher)
  > run (running) > walk (moviendo) > idle`

  El bloqueo solo se considera activo si `isHeld("block") && grounded &&
  attackTimer === 0 && specialTimer === 0 && hurtTimer === 0` (prioridad del
  ataque sobre la guarda, US4-4/6 y edge cases del spec).
- **Rationale**: cadena de guards determinista, testeable frame a frame, sin
  librería de estados ni grafos (YAGNI); coincide con el orden de los edge
  cases del spec (ataque > guarda, hurt manda, aire manda).
- **Alternatives considered**: enum + tabla de transiciones explícita con
  eventos (más ceremonia de la que necesita un juego de este tamaño);
  máquina de estados de librería externa (violaba la constitución).

## R7. Combo terrestre de 7 pasos

- **Decision**: extensión literal del mecanismo actual: `comboStep` cicla
  `(comboStep % 7) + 1` mientras `comboTimer > 0`, `COMBO_WINDOW` pasa de
  0,5 s a **0,7 s** (assumption del spec), `punch()` devuelve el
  `AttackSpec` del paso actual. Daños: pasos 1-6 = 10, paso 7 (finisher) = 20
  (≥ 2×, SC-002) con `knockbackScale: 2`. `attackTimer` por paso = 0,18 s
  (ATTACK_DURATION actual). El finisher cierra la cadena: tras él,
  `comboStep` vuelve a 0 al agotarse la ventana o inmediatamente, de modo que
  la siguiente pulsación empieza en punch1 (FR-007).
- **Rationale**: reutiliza `comboStep`/`comboTimer`/`COMBO_WINDOW` ya
  probados; cero estados nuevos para el combo; el knockback reforzado se
  resuelve en R9.
- **Alternatives considered**: cadena con lista de animaciones multi-frame
  (los sheets tienen 1 pose por estado); ventana variable por paso (no
  especificada; complejidad injustificada).

## R8. Golpes sostenidos: patada aérea y placaje en carrera

- **Decision**: mecanismo único «sustained hit» en `GameEngine`:
  - `Player` expone `sustained: { kind: "jumpKick" | "dashShove"; rect: Rect } | null`
    recalculado cada frame (rect melee delante del jugador con
    `depthTolerance = MELEE_DEPTH_TOLERANCE`, conservando la colisión 2.5D en
    `groundY` vía `meleeHits` existente).
  - `jumpKick`: se activa al pulsar Z en `airborne` (`jumpKickActive`), dura
    hasta que `elevation` vuelve a 0; al aterrizar se desactiva (FR-009).
  - `dashShove`: se activa al pulsar Z con `running === true` en el suelo
    (`dashTimer = 0,35 s`), el jugador avanza a velocidad de carrera durante
    la ejecución (`knockbackScale` 1,5 — data-model §3).
  - `GameEngine` mantiene `sustainedHits: Set<Enemy>`: cada frame, para
    enemigos del rectángulo aún no incluidos → `receiveHit` + add al Set; el
    Set se limpia al cambiar de kind o terminar el golpe sostenido (1 golpe
    por enemigo por activación: FR-009/SC-006, SC-007).
  - Visual: se mantiene una `ActiveAttack` con `remaining` refrescado cada
    frame mientras dure (hitbox semitransparente del contrato de la spec 001);
    se elimina al terminar.
- **Rationale**: un solo camino de código para las dos mecánicas; resuelve
  «hitbox activa hasta aterrizar» y «enemigos en la trayectoria durante la
  ejecución» que un golpe instantáneo no puede cumplir (SC-006/SC-007);
  reutiliza `meleeHits` sin tocar el eje Y.
- **Alternatives considered**: `AttackSpec` con `duration` estimada hasta
  aterrizar (frágil: la duración del salto depende de la velocidad de entrada);
  resolver solo al inicio del placaje (falla SC-007 si un enemigo entra en la
  trayectoria después); hitbox por frame sin deduplicación (múltiples golpes
  por enemigo, viola FR-009).

## R9. Knockback reforzado del finisher

- **Decision**: `AttackSpec` gana `knockbackScale?: number` (default 1);
  `Enemy.receiveHit(damage, sourceX, sourceY, knockdown, knockbackScale = 1)`
  lo usa para ampliar la velocidad de retroceso efectiva
  (`knockbackSpeed * knockbackScale`). Finisher: `knockbackScale: 2`.
- **Rationale**: cumple FR-008 («fuerte retroceso… claramente mayor que los
  golpes anteriores») con un parámetro explícito y medible; el knockback
  actual (`EnemyState.knockback`) ya existe y se reutiliza.
- **Alternatives considered**: usar `knockdown` (derribo) — el spec pide
  retroceso, no derribo, y cambiaría el estado del enemigo; subir
  `knockbackSpeed` por tipo (afectaría a todos los golpes, no solo al
  finisher); empuje instantáneo desplazando `position.x` (salta encima de la
  lógica de estados del enemigo).

## R10. Retroceso propio del jugador y reducción frontal de la guarda

- **Decision**: hoy el jugador **no** tiene retroceso (solo resta vida), por
  lo que FR-011/SC-008 no serían verificables. Se añade:
  - `Player.knockbackTimer` + `knockbackVx` (0,18 s, 150 px/s) aplicados en
    `update()` dentro de `BOUNDS`, como el enemigo.
  - `Player.receiveEnemyHit(amount, sourceX)`: calcula frontal
    (`(sourceX - x) × facingSign ≥ 0`, solape en X ⇒ frontal); si bloquea y es frontal →
    `daño = floor(amount * 0,3)` (≤ 30 % del base, FR-011/SC-008) y **sin**
    retroceso; si bloquea y es dorsal → daño completo + retroceso (FR-012);
    si no bloquea → daño completo + retroceso.
  - `GameEngine.updateEnemies` enruta el daño enemigo por este método.
- **Rationale**: hace testeables SC-008 y FR-011/012 con el mínimo cambio;
  el retroceso del jugador es el análogo del ya existente en `Enemy`.
- **Alternatives considered**: no añadir retroceso y dejar FR-011 a medias
  (el spec/SC-008 exigen medir «retroceso = 0» frente a «retroceso normal»);
  retroceso por separación de colisión (confundiría empuje con retroceso de
  golpe).

## R11. Seam de carrera para el placaje (dependencia spec 002)

- **Decision**: `Player.running: boolean` (default `false`) + pose `run`.
  El placaje solo se activa con `running === true`. La spec 002 (doble toque ×1,8)
  **no está implementada** en el código actual (verificado: sin
  double-tap/energía/barras); 003 no la reimplementa (YAGNI): mientras
  002 no aterrice, `running` queda en `false` y el placaje es inalcanzable,
  sin código muerto visible más allá del seam. El resto de 003 es independiente.
- **Rationale**: Q3:A del spec (dependencia de 002) + principio de una sola
  fuente de verdad para la mecánica de correr (no duplicar el doble toque).
- **Alternatives considered**: implementar el doble toque dentro de 003
  (duplica alcance de 002 y viola su spec); activar el placaje con «movimiento
  horizontal sostenido» (cambia el significado de «correr» y haría imposible
  discriminar al testear).

## R12. Tecla de bloqueo K e interfaz

- **Decision**: `InputHandler` añade la acción `block: ["KeyK"]` a
  `ACTION_KEYS` y `"KeyK"` a `MAPPED_CODES` (preventDefault + repetición del
  SO filtrada igual que el resto); estado sostenido vía `isHeld("block")`.
  `index.html` añade el grupo «Bloqueo» con `<kbd data-keys="KeyK">K</kbd>`
  (el panel ya se ilumina por `data-keys`/`isCodeHeld`, sin JS nuevo);
  `styles.css` solo ajusta el flex-wrap del panel si hace falta.
- **Rationale**: Q2:B (solo K, sin Shift); reutiliza el 100 % del mecanismo
  de teclas sostenidas y de iluminación existentes (FR-015).
- **Alternatives considered**: Shift (descartado por Q2), ambas (Q2),
  tecla mantenida con lógica de toggleo (el spec pide postura mientras se
  mantiene).

## R13. Colisiones 2.5D en el eje Y

- **Decision**: sin cambios en el sistema: todo golpe nuevo (combo, patada
  aérea, placaje) es un `AttackSpec.shape = "melee"` resuelto por
  `meleeHits` (solape horizontal en X + `|ΔgroundY| ≤ depthTolerance`). El
  daño enemigo al jugador sigue saliendo de `Enemy.update` y pasa por
  `receiveEnemyHit` (R10). El orden de dibujo por `groundY` se conserva.
- **Rationale**: requisito explícito del argumento («manteniendo la detección
  de colisiones 2.5D en el eje Y») y SC-009 (regresión).
- **Alternatives considered**: hitboxes puramente en pantalla (rompería la
  profundidad); colisión por círculos (cambio de paradigma innecesario).

## R14. Rendimiento y seguridad del canvas

- **Decision**: escaneo único en arranque (R2); en juego solo `drawImage`
  escalado (acelerado por GPU) + transformaciones guardadas/restauradas; sin
  `getImageData` en el bucle. Assets same-origin bajo `public/` → sin taint.
  Apertura vía `file://` (sin servidor) → `getImageData` lanza → loader
  resuelve `null` → fallback rectangular (SC-004).
- **Rationale**: mantiene 60 fps y cumple la compuerta de calidad de
  arranque determinista.
- **Alternatives considered**: worker para el escaneo (complejidad extra por
  <50 ms de trabajo único); escalar hojas a resolución menor en carga (bitmap
  extra, sin necesidad).

## Resumen de unknowns

| Unknown del Technical Context | Estado |
|---|---|
| Language/Version | Resuelto: TS 5.6 strict (verificado `package.json`/`tsconfig.json`) |
| Primary Dependencies | Resuelto: Vite 5.4, cero runtime deps (verificado) |
| Storage | N/A (sin persistencia) |
| Testing | Resuelto: vitest (devDependency, tests en `tests/unit/`) + typecheck + build + quickstart manual |
| Target Platform | Resuelto: navegador desktop estático |
| Project Type | Resuelto: web game frontend único |
| Performance Goals | Resuelto: 60 fps; escaneo único <50 ms |
| Constraints | Resuelto: constitución v2.1.0 (R1-R14 la cumplen) |
| Scale/Scope | Resuelto: 15 poses, 7 pasos, 1 tecla nueva, 1 módulo nuevo |

**NEEDS CLARIFICATION: 0.**
