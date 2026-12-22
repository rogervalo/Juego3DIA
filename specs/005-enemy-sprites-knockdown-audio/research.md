# Research — 005-enemy-sprites-knockdown-audio

**Date**: 2026-12-21
**Source**: plan.md (Phase 0), spec.md FR-001..FR-017, código actual de `src/`

Todos los unknowns del Technical Context están resueltos (0 NEEDS CLARIFICATION en
el spec). Este documento registra las decisiones de diseño con sus alternativas.

---

## R1 — Carga de las hojas enemigas y degradación (FR-001, FR-002, FR-007)

**Decision**: `SpriteSheetLoader` gana tres funciones nuevas siguiendo el patrón del
sheet3 de la spec 004:

- `loadEnemyMain()` → `Image()` de `/sprites/enemy1.png`, escaneo con `scanCells(image, 5)`
  (partición `Math.round(i * W / 5)` + bounding box por celda, misma técnica aprobada).
- `loadEnemyKnockdown()` → idem para `/sprites/enemy1_knockdown.png` (5 celdas).
- `createEnemySprites(first: SheetScan | null, second?: SheetScan | null): EnemySprites | null`
  donde `SheetScan = { image, rects }` (tipo interno ya usado por `createSpriteSet`):
  - `first` con 5 rect válidos → construye `{ main: {image, rects}, knockdown?, refHeight }`
    (`refHeight = rects[0].sh`, R2).
  - `second` presente pero corrupto/celda vacía → `knockdown: undefined` (degradación
    parcial: hurt2→hurt1, air/lying/gettingUp→cuadro más cercano de `main`).
  - `first` null/corrupto → devuelve `null` (degradación total: render procedural).

`main.ts` añade las 2 promises a `Promise.allSettled` (hoy 3 → 5) y pasa el resultado
de `createEnemySprites` como 5.º argumento de `new GameEngine(...)`.

**Rationale**:
- `scanCells` ya existe desde la spec 004 y abarca 1×N sin tocar `scanPoses` (que
  valida las 15 poses estáticas del protagonista — intacta).
- La degradación en dos niveles replica exactamente la matriz del FR-007 sin lógica
  condicional nueva en el motor: `enemySprites === null` → rama procedural actual;
  `knockdown === undefined` → mapeo a cuadros de `main` (R3).
- `refHeight` viaja en el propio objeto para que el motor no recalcule nada del asset.

**Alternatives considered**:
- *Un solo loader genérico `loadSheet(path, cols)` reutilizado por todo*: rechazada —
  `createSpriteSet` ya es ese punto de ensamblaje para el protagonista; separar
  `createEnemySprites` evita un parámetro opcional más en su firma.
- *Validación estricta de ambas hojas (todo-o-nada)*: rechazada — viola FR-007
  (un PNG ausente mataría el render de enemigos que sí carga).
- *Carga secuencial de knockdown tras main*: rechazada — `allSettled` paralelo ya es
  el patrón del arranque; el coste de la 2.ª hoja (8,1 M px) no debe serializar el boot.

---

## R2 — Escala, anclaje en pies y flipX de los sprites enemigos (FR-001..FR-006)

**Decision**:
- **Escala por tipo**, calculada en el dibujo: `scale = enemy.bodyHeight / refHeight`
  donde `refHeight` es la altura del bbox de `main.rects[0]` (idle). El cuadro idle
  renderiza exactamente a `bodyHeight` (68 px basic / 60 px fast), preservando la
  diferencia de tamaño actual entre tipos; el resto de cuadros mantienen sus
  proporciones naturales (`rect.sh * scale`).
- **Anclaje en los pies**: `y = bottomY - rect.sh * scale`, con
  `bottomY = groundY - elevation` (misma fórmula que `drawPlayer`; el vuelo del
  derribo usa `elevation` del propio enemigo).
- **flipX**: convención idéntica al protagonista — `facing === "left"` →
  `translate + scale(-1,1)` antes del `drawImage`. Supuesto de arte: las hojas
  miran a la derecha (misma convención que los sheets de Mario); si V1 del
  quickstart muestra a los enemigos del revés, se invierte la condición (un solo
  sitio: `drawEnemy`).
- **`Enemy.facing` se recalcula hacia el objetivo en TODOS los estados** (arriba del
  `update()`, antes del switch), no solo en `chase` como hoy → FR-006.

**Rationale**:
- Una escala por tipo (derivada de `bodyHeight`) es la única forma de conservar
  "misma escala" para el tanque (FR-012: idéntico tamaño) y a la vez la distinción
  visual basic(68)/fast(60) existente.
- `refHeight` evita recorrer el bbox en cada frame (se cachea en el objeto de sprites).
- El pie anclado por `bottomY` da ≤1 px de desplazamiento entre cuadros (SC-001),
  igual que en el protagonista (quickstart 004 V3 ya validó la técnica).

**Alternatives considered**:
- *Escala única global (68 / refHeight) para todos los tipos*: rechazada — los fast
  crecerían de 60 a 68 px y romperían la silueta actual.
- *Normalizar cada cuadro a `bodyHeight` (`bodyHeight / rect.sh`)*: rechazada — un
  cuadro encorvado parecería crecer y saltaría el tamaño entre frames (mismo fallo
  descartado en 004 R2).
- *Recalcular `facing` solo al recibir daño*: rechazada — FR-006 exige "todos los
  estados" (durante el vuelo el sprite debe seguir mirando a Mario).

---

## R3 — Máquina de estados del enemigo y reloj de animación (FR-003..FR-005, FR-008..FR-011)

**Decision**: `EnemyState` pasa de 4 a 6 valores y **elimina `knockback`**:

```ts
type EnemyState = "chase" | "attack" | "stagger" | "air" | "lying" | "gettingUp";
```

Transiciones (constantes nuevas, valores del spec):

| Origen | Evento | Destino | Timer/ física |
|---|---|---|---|
| cualquier | `receiveHit` golpe 1-6, vida > 0 | `stagger` | `STAGGER_DURATION = 0.25` (reinicia en cada impacto) |
| `chase`/`attack`/`stagger` | `receiveHit` derribo, vida > 0 | `air` | `vy = LAUNCH_VELOCITY`, `hSpeed = knockbackSpeed × knockbackScale`, gravedad propia |
| `air` | `elevation <= 0` (aterriza) | `lying` | `LYING_DURATION = 1.5` |
| `lying` | timer expira, vida > 0 | `gettingUp` | `GETTING_UP_DURATION = 0.4` |
| `gettingUp` | timer expira | `chase` | — |
| cualquier | `receiveHit`, vida ≤ 0 | `lying` | `DEATH_LYING_DURATION = 1.0` (sin `gettingUp`; `isRemovable` = `health<=0 && state==="lying" && stateTimer<=0`) |
| `stagger` | timer expira | `chase` | IA reanudada |
| `attack` | recibe golpe | lo decide `receiveHit` | ataque cancelado (mismo patrón que hoy con `knockback`) |

- **Invulnerabilidad** (FR-010): al inicio de `receiveHit`,
  `if (state === "air" || state === "lying" || state === "gettingUp") return false;`
  → sin daño, sin tocar timers ni trayectoria, y el `boolean` comunicado al motor.
- **`receiveHit` devuelve `boolean`** (`true` = daño aplicado): la invulnerabilidad es
  así verificable por test y el motor solo dispara sonido/chispas/HUD/hit-confirm en
  impactos reales (R4).
- **`stagger` no invulnerable**: los golpes 1-6 siguen confirmando hit-confirm y
  reinician el timer a 0.25 s (edge case del spec); un derribo lo interrumpe → `air`.
- **Reloj de animación** (patrón 004): `animTime: number` + `animKey: string` privado
  (`"walk" | "idle" | "attack" | "stagger" | "air" | "lying" | "gettingUp"`); en
  `update()`: si el `animKey` derivado cambia → `animTime = 0`, si no → `animTime += dt`.
  El motor convierte a índice con `frameIndexAt(animTime * 1000, 140, 2)` para los
  ciclos de 2 cuadros (walk, stagger, air) y usa el cuadro fijo para estáticas.
- **`moving: boolean`** (público): `true` mientras `chase` ejecuta `moveToward` con
  desplazamiento real → el motor distingue walk ([0]/[1]) de idle ([0]).
- **Física del vuelo**: campos nuevos `elevation` y `vy` (ya existen en
  `ActorPosition` — el jugador los usa para saltar); `update()` en `air` aplica
  `vy -= AIR_GRAVITY * dt; elevation += vy * dt; x += hSpeed * dt` y al aterrizar
  fija `elevation = 0`. El clamp de límites de escenario actual se mantiene.

**Rationale**:
- El switch por estado ya existe y es testeable sin canvas; ampliarlo es el camino de
  menor superficie (constitución IV/V).
- `stagger` en el sitio (sin desplazamiento) es literalmente FR-008: el retroceso
  clásico desaparece porque ya no hay estado que lo aplique (`hSpeed` solo corre en
  `air`).
- Devolver `boolean` en vez de eventos/colas: resolución síncrona por frame (mismo
  argumento que hitConfirmed en 004 R5).
- Reutilizar `elevation`/`vy` de `ActorPosition` evita duplicar el modelo de física
  aérea que ya probó el salto del jugador.

**Alternatives considered**:
- *Mantener `knockback` y apagarlo con flag*: rechazada — código muerto con apariencia
  viva (mismo criterio que 004 R6).
- *Separar `receiveHit` en `receiveNormalHit`/`receiveKnockdownHit`*: rechazada — dos
  puntos de entrada duplicarían invulnerabilidad, dummy y daño; un parámetro booleano
  (`knockdown`) + retorno `boolean` basta.
- *Los timers de derribo viven en `GameEngine`*: rechazada — la máquina pertenece a
  `Enemy` (encapsulamiento de estado propio, constitución IV).
- *Reloj de animación compartido en el motor (un `animTime` global)*: rechazada —
  cada enemigo cambia de estado en momentos distintos (reset individual obligatorio).

---

## R4 — Cableado del flag `knockdown` y efectos por impacto (FR-008, FR-009, FR-014, FR-016, FR-017)

**Decision**:

1. **`AttackSpec.knockdown?: boolean`** (`types.ts`) — quién derriba:
   - `Player.punch()` → `knockdown: this.comboStep === 7` (solo el finisher; los
     pasos 1-6 son `false`/ausente).
   - `Player.special()` → `knockdown: true`.
   - `updateSustained()` construye el spec con `knockdown: true` para
     `jumpKick` y `dashShove` (ambos derriban, FR-009).
2. **`GameEngine.resolveAttack`** pasa `spec.knockdown ?? false` a
   `enemy.receiveHit(...)` y acumula `hitAny` solo con los `true` devueltos.
3. **Nuevo método privado `GameEngine.applyEnemyHit(enemy, spec)`** centraliza lo
   que hoy está duplicado entre `resolveAttack` y `updateSustained`:
   `receiveHit` → si `true`: chispas amarillas/blancas (R7), `hudEnemy = enemy`
   (R5), sonido por categoría (R8: paso 1-3 ligero / 4-6 medio / 7 remate / radial
   especial→derribo / jumpKick / dash), `playEnemyDefeat` si `health <= 0`, y si
   `spec.knockdown` → hit-stop + shake (R7). Si el golpe derriba y mata
   (vida ≤ 0), `receiveHit` ya entró por la rama de muerte (sin lanzamiento,
   FR-011) y el motor no aplica hit-stop de "derribo exitoso"... 

   **Ajuste fino**: el spec asocia hit-stop/shake al "golpe de derribo resuelto"
   (SC-006). Decisión: aplicar hit-stop+shake cuando `spec.knockdown && daño
   aplicado` **incluyendo la muerte por derribo** (el impacto es idéntico para el
   jugador); el enemigo muerto simplemente no ejecuta el ciclo de vuelo. Los golpes
   1-6 jamás lo activan.
4. **`receiveEnemyHit` del jugador pasa a devolver `boolean`** (`true` = bloqueado):
   en `GameEngine.updateEnemies`, bloqueado → chispas azules + `playBlock()`;
   sin bloquear → `playPlayerHurt()` (hoy `playDamage()` genérico).
5. **Traslado de sonido fuera de `resolveAttack`**: hoy `resolveAttack` llama
   `playDamage()` y la rama especial repite la llamada (doble sonido); al centralizar
   en `applyEnemyHit` cada evento suena exactamente una vez con su categoría.

**Rationale**:
- El jugador es quien sabe si su golpe es remate/especial (tiene `comboStep` y la
  naturaleza del ataque); `Enemy` solo ejecuta la consecuencia → flujo unidireccional
  Player/Spec → Engine → Enemy (mismo modelo que hitConfirmed).
- Un único `applyEnemyHit` elimina la triplicación de "daño + efectos" (melee,
  radial, sostenidos) y garantiza FR-013/FR-016/FR-017 sin tres puntos de parche.
- El `boolean` de `receiveHit` es el contrato mínimo para que "daño aplicado" (no
  "geometría solapada") dispare efectos — imprescindible con invulnerabilidad (R3).

**Alternatives considered**:
- *`Enemy` decide por sí mismo si es derribo según el tipo de spec*: rechazada —
  `Enemy` no debe conocer el combo ni los kinds de ataque (acoplamiento).
- *Lista de `sustainedHits`/eventos diferidos para sonidos*: rechazada — resolución
  síncrona por frame (argumento 004 R5); sin cola.
- *Que `resolveAttack` siga reproduciendo `playDamage`*: rechazada — imposible
  distinguir las 10 categorías y duplica sonido con la rama especial.

---

## R5 — HUD de vida del último enemigo golpeado (FR-013)

**Decision**: barra **DOM** en `index.html` dentro de `#hud`, gemela de la barra del
jugador (mismo markup `.health`, id `enemy-hud`):

```html
<div class="health health--enemy is-hidden" id="enemy-hud">
  <span class="health__label">ENEMIGO</span>
  <div class="health__bar" role="progressbar" aria-valuemin="0" aria-valuemax="100"
       aria-valuenow="100" aria-label="Vida del enemigo">
    <div id="enemy-health-fill" class="health__fill"></div>
  </div>
</div>
```

- `GameEngine.hudEnemy: Enemy | null` se asigna en `applyEnemyHit` (R4) y se limpia
  en `resetGame`.
- `updateHud()` (ya existe, se llama en cada `update`) recalcula
  `width% = max(0, health/maxHealth)` + `aria-valuenow` y retira la clase
  `is-hidden` la primera vez. Tras la muerte la barra queda en 0 (el objeto muerto
  sigue referenciado hasta el siguiente impacto — FR-013).
- `styles.css`: regla mínima `.health--enemy .health__fill { background: <naranja-rojo> }`
  para distinguirla de la verde del jugador + `.health--enemy.is-hidden { display:none }`.

**Rationale**:
- Replicar el componente `.health` existente = cero CSS nuevo salvo el color, cero
  JS de layout, y consistencia visual con VIDA (el spec dice "junto a la barra del
  jugador", supuesto registrado).
- El estado "último golpeado" vive en el motor (único punto que resuelve impactos),
  no en `Enemy` (cada enemigo ignoraría a los demás).
- DOM en vez de canvas: la barra del jugador ya es DOM; duplicarla en canvas
  crearía dos sistemas de HUD para el mismo concepto.

**Alternatives considered**:
- *Dibujar la barra en canvas*: rechazada — rompe la coherencia con la barra
  existente y añade geometría de UI al render cuando el HUD ya está fuera del canvas.
- *Una barra por enemigo en pantalla*: rechazada — FR-013/SC-004 exigen UNA sola
  (la del último golpeado); N barras serían ruido visual y más estado.
- *Que `Enemy` publique su propia barra (listener)*: rechazada — acoplamiento
  inverso Enemy→UI; el motor ya itera enemigos.

---

## R6 — Variante tanque y tinte oscuro (FR-012)

**Decision**:
- **En el constructor de `Enemy`**: `tank: boolean = Math.random() < 1/3` (parámetro
  con default aleatorio → producción rueda por instancia, tests pasan `true`/`false`
  explícitos). `maxHealth = tuning.maxHealth * (tank ? 2 : 1)`; `readonly tank`.
  `createDummy` usa el default (el dummy también obedece FR-012; su vida mínima 1
  actual no cambia).
- **Tinte en el dibujo** (solo sprites): antes del `drawImage`, si `enemy.tank` →
  `ctx.filter = "brightness(0.72)"`; tras el bloque, `ctx.filter = "none"`.
  En el fallback procedural: oscurecer los colores RGB de la paleta (×0.72).
- Velocidad, escala, daño: sin cambios (misma `TUNING`).

**Rationale**:
- `ctx.filter` aplica exclusivamente a la llamada de dibujo (no contamina el canvas)
  y está soportado en los 3 navegadores objetivo modernos; es una línea y se resetea
  siempre → sin estado residual.
- El default-param evita `Math.random()` repartido por `GameEngine` (el tipo pertenece
  a la instancia) y mantiene los tests deterministas sin mock de RNG.
- `source-atop` para teñir solo los píxeles del sprite se descartó: oscurecería
  también el fondo ya dibujado bajo el rectángulo (el canvas de destino contiene el
  escenario).

**Alternatives considered**:
- *Tinte con segundo `drawImage` + `globalCompositeOperation`*: rechazado —
  `source-atop` pinta sobre TODO destino opaco (fondo incluido); `multiply` exigiría
  offscreen extra.
- *Variante como subclase `TankEnemy`*: rechazada — nueva clase (constitución IV) y
  el spec solo pide 2 campos distintos.
- *Tinte en `main.ts` preprocesando la imagen*: rechazada — duplicaría hojas en
  memoria y `SpriteSheetLoader` es el único punto de carga.

---

## R7 — Chispas, hit-stop y screen shake (FR-016, FR-017)

**Decision** (todo en `GameEngine`, sin clases nuevas):

- **`interface Spark { x, y, vx, vy, life, maxLife, color, size }`** en `types.ts`;
  `sparks: Spark[]` en el motor.
  - Spawn en `applyEnemyHit`: impacto → mezcla amarilla/blanca aleatoria en el punto
    medio entre hitbox del ataque y centro del enemigo; bloqueo (R4) → azules en la
    posición del jugador. 6-10 chispas, `life < 0.3 s`, velocidad aleatoria corta +
    gravedad leve.
  - `update()`: integrar posición, decaer vida, filtrar agotadas.
  - `render()`: `fillRect` de 2-4 px por chispa (figura geométrica → Principio III;
    son partículas de impacto, NO hitboxes).
- **Hit-stop**: `hitStopTimer: number`. En el bucle:
  `if (hitStopTimer > 0) hitStopTimer -= dt; else this.update(dt);` — el render corre
  siempre (frame congelado). ~0.045 s, activado solo por derribo en `applyEnemyHit`
  (R4). El input sigue bufferizándose en `InputHandler` (edge stores) sin perderse.
- **Screen shake**: `shakeTimer` (0.18 s) + amplitud decae linealmente (~6 px); en
  `render()`, si `shakeTimer > 0`: `ctx.save(); ctx.translate(ox, oy);` alrededor del
  dibujo del mundo (fondo + actores) y `ctx.restore()` al final. El HUD es DOM → no
  se sacude (deseado). Decremento en `update()` (post hit-stop, secuencia natural).

**Rationale**:
- Array plano + `fillRect` = el sistema de partículas más barato posible (YAGNI); ≤40
  elementos no justifican pool ni clase.
- Congelar `update()` entero cumple el supuesto del spec ("nada se mueve ni consume
  timers durante los 45 ms") con una línea, sin tocar cada sistema.
- Shake por `translate` en el canvas es el mecanismo clásico y no altera
  coordenadas de lógica/colisión (solo pintura), tal como exige el supuesto del spec.

**Alternatives considered**:
- *Hit-stop solo congelando enemigos*: rechazada — el spec dice "toda la acción"
  (jugador incluido; SC-006).
- *Shake desplazando `camera.x/y` compartida con la lógica*: rechazada — movería
  hitboxes y rompería la cláusula "no afecta la lógica de colisión".
- *Sistema `ParticleSystem` con clase*: rechazada — nueva clase (constitución IV) sin
  necesidad de abstraer.

---

## R8 — Catálogo de audio sintetizado (FR-014)

**Decision**: ampliar `SoundSynth` con un helper privado adicional y 10 métodos
públicos, todos construidos sobre `tone()` existente + un nuevo `noise()`:

```ts
private noise(duration, volume, filterHz)  // AudioBuffer de ruido blanco + BiquadFilter lowpass
playHitLight()      // square 420→180 Hz, 0.07 s            (golpes 1-3)
playHitMedium()     // square 260→90 Hz + ruido corto, 0.12 s (golpes 4-6)
playHitHeavy()      // sawtooth 160→40 Hz + ruido, 0.22 s      (remate hit 7)
playKnockdown()     // sweep 300→60 Hz + ruido filtrado, 0.3 s (derribo)
playLand()          // sine 120→50 Hz, 0.15 s                  (caída al suelo)
playJumpKick()      // triangle 500→950 Hz, 0.12 s             (patada aérea)
playShove()         // square 140→70 Hz, 0.14 s                (empuje en carrera)
playBlock()         // square 1200+1600 Hz (2 osciladores), 0.08 s (bloqueo metálico)
playEnemyDefeat()   // sawtooth 220→40 Hz + ruido, 0.4 s       (derrota)
// ya existentes: playJump(), playDamage() (ahora SOLO daño del jugador), playPunch() (swing)
```

- `muted: boolean` + `toggleMute(): boolean` (devuelve el nuevo estado); cada
  reproducción hace `if (this.muted) return;` al inicio de `tone()`/`noise()`.
- **Re-mapeo de llamadas existentes** (R4): `playDamage` deja de sonar en impactos
  del jugador→enemigo; pasa solo al recibir daño el jugador. La rama especial deja
  de duplicarlo.

**Rationale**:
- 10 categorías exigidas por FR-014; separación percibida por familia de parámetros
  (frecuencia final + duración + timbre) — verificable en SC-005 (quickstart V6).
- `noise()` es el mínimo para que remate/derribo/derrota se distingan de un simple
  sweep (crunch arcade); un solo helper reutilizado 3 veces.
- El mute por flag (no `GainNode` master) es instantáneo, cero estado de audio
  pendiente y el indicador HUD se actualiza del mismo modo.

**Alternatives considered**:
- *`GainNode` master con gain 0/1*: rechazada — requiere mantener referencia del nodo
  y sincronizar con el desbloqueo del `AudioContext`; el flag `return` es idéntico en
  efecto con menos estado.
- *10 builders de parámetros en tabla*: rechazada — over-engineering para 10
  métodos de 3-4 líneas cada uno.
- *Mantener `playDamage()` como efecto único de impacto*: rechazada — FR-014 exige
  efectos distintos por categoría.

---

## R9 — Tecla M y sus indicadores (FR-015)

**Decision**:
- `InputHandler`: `KeyM` en `MAPPED_CODES`, flag edge `mutePressed` (patrón de
  `pausePressed`), `consumeMute(): boolean`. Se consume en el **bucle** junto a
  `consumePause()` (funciona también en pausa, como P).
- `GameEngine`: `if (input.consumeMute()) sound.toggleMute();` y en `updateHud()`
  el badge `#mute-indicator` (`is-hidden` ↔ sonido activo) refleja `sound.muted`
  (se actualiza aunque el mute ocurra en pausa porque `updateHud` corre en cada
  update; para el frame en pausa se fuerza el toggle del badge en el propio bucle
  junto al consume).
- `index.html`: badge compacto en `#hud` (`MUTE`, junto a VIDA/ENEMIGO) + grupo
  `<span data-keys="KeyM">M</span>` en el panel de controles (el panel lista todas
  las teclas de juego; omitir M lo dejaría indescubrible).

**Rationale**:
- El patrón edge+consume ya existe para pausa → cero riesgo de doble toggle por
  frame (autorepeat del SO).
- El badge en DOM coherente con el resto del HUD (mismo criterio que R5).
- Spec exige "indicador visible en el HUD"; el grupo del panel es coherencia del
  panel existente (coste: 1 línea HTML + 1 grupo de `data-keys`).

**Alternatives considered**:
- *Mute como parte de `update()` con keydown directo*: rechazada — el autorepeat
  alternaría silencio en cada repeat; el borde es el patrón del proyecto.
- *Indicador dibujado en canvas*: rechazada — el HUD vive en DOM (R5).

---

## R10 — Estrategia de testing

**Decision**:
- **Nuevo** `tests/unit/enemy-knockdown.test.ts` (harness `Enemy` puro, sin canvas):
  1. golpe 1-6 → `state === "stagger"`, `stateTimer ≈ 0.25`, posición sin desplazar
     (Δ ≤ 1 px tras varios updates), re-stun reinicia timer, `receiveHit → true`;
  2. derribo con vida > 0 → `air`, `vy > 0`, `elevation` sube/baja con dt simulados →
     aterriza en `lying` (1.5 s) → `gettingUp` (0.4 s) → `chase`;
  3. invulnerabilidad: `receiveHit` en `air`/`lying`/`gettingUp` → `false`, vida y
     timers intactos;
  4. muerte: vida ≤ 0 por golpe normal o derribo → `lying` sin pasar por `air`/
     `gettingUp`, `isRemovable` true tras expirar el timer de muerte;
  5. tanque: constructor con `tank=true` → `maxHealth` doble; `false` → estándar;
  6. ataque en curso cancelado al recibir stagger (transición `attack → stagger`).
- **Sin cambios** en los 5 tests existentes (32): tocan `Player`, no `Enemy`; el
  retorno `boolean` de `Player.receiveEnemyHit` es compatible con los llamadores
  actuales (ignoran el valor).
- Loader/dibujo/HUD/audio/chispas: **sin tests de DOM** (sin precedente en el
  proyecto) → verificación en quickstart (V1-V8).

**Rationale**: toda la máquina de estados es lógica pura testeable con el harness
actual; el cableado del motor (applyEnemyHit, drawEnemy, updateHud, sparks) son
integraciones de ≤10 líneas cubiertas por typecheck + quickstart.

**Alternatives considered**:
- *Tests de `GameEngine` con canvas mock*: rechazados — infraestructura nueva sin
  precedente (mismo criterio que 004 R9).
- *Testear `SoundSynth` con AudioContext mock*: rechazados — solo validaría
  "no lanza excepción", no la categoría percibida (la valida el oído en V6).

---

## R11 — Rendimiento y contratos

**Rendimiento — Decision**:
- Boot: 2 promises más en `Promise.allSettled` (paralelas); escaneo alfa total de
  enemigos ≈ 2 × 2688×1512 ≈ 16,1 M px una vez (lineal, <200 ms en el peor caso —
  aceptable en arranque, ya validado con 8 M en specs 003/004).
- Frame: resolución de cuadro = 1 división + lookup; tinte `ctx.filter` solo cuando
  `tank` (~1/3 de enemigos); hit-stop = saltar `update` (coste negativo); chispas ≤40
  `fillRect`. Sin cambios estructurales de render → 60 fps.

**Contratos — Decision**: tres contratos en `contracts/`:
1. `enemy-sprites.md` — carga/degradación + mapeo estado→cuadro + escala/pies/flipX
   (delta **aditivo** sobre `specs/003/contracts/sprite-sheets.md`, que sigue
   valiendo para el protagonista; amparado por la enmienda constitucional 4.0.0).
2. `knockdown-lifecycle.md` — máquina stagger/air/lying/gettingUp, invulnerabilidad,
   muerte, flag `AttackSpec.knockdown`, retorno `boolean` de `receiveHit` (reemplaza
   el ciclo `knockback/down` documentado implícitamente en specs 001/003).
3. `combat-feedback.md` — barra HUD enemiga + tanque + catálogo de 10 efectos + mute
   M + chispas/hit-stop/shake (extiende `ui-input.md` §teclas con KeyM y añade la
   dimensión audio/game-feel que ningún contrato previo cubre).

**Rationale**: son las interfaces observables nuevas (asset→frame, reglas de
combate, feedback sensorial); lo interno (campos/timers) vive en `data-model.md`.

**Alternatives considered**:
- *Actualizar in-place contratos de 003*: rechazado — siguen siendo el registro de
  esas features; la superación se documenta en el contrato nuevo (patrón 003→004).
- *Contrato separado de HUD*: fusionado en `combat-feedback.md` (misma feature
  observable: feedback del impacto).
