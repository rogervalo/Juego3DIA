# Research — 004-walk-run-hitconfirm-combo

**Date**: 2026-12-21
**Source**: plan.md (Phase 0), spec.md FR-001..FR-011, código actual de `src/`

Todos los unknowns del Technical Context están resueltos (0 NEEDS CLARIFICATION en
el spec). Este documento registra las decisiones de diseño con sus alternativas.

---

## R1 — Arquitectura del ciclo multi-frame (caminata/carrera)

**Decision**: ampliar `SpriteSet` con un campo opcional
`animations?: Partial<Record<"walk" | "run", AnimationClip>>`, donde
`AnimationClip = { frameMs: number; scale: number; frames: { image, rect }[] }`.
Las poses estáticas siguen usando `rects[pose]` + `imageForPose` exactamente como hoy.

**Rationale**:
- Es una extensión de tipos existentes, no una máquina de estados ni un sistema de
  animación genérico (YAGNI): solo dos poses necesitan multi-frame.
- `frames[]` lleva imagen propia por cuadro porque el clip de carrera mezcla dos hojas
  (sheet3 cuadros 4-5 + sheet2 cuadro 0) — un solo `image` por clip no serviría.
- La validación de poses estáticas de `createSpriteSet` (loop `ALL_POSES`) no cambia:
  el sheet3 es aditivo y opcional.
- Fallback: si `animations` no existe, `drawPlayer` toma la rama estática actual
  (FR-010 sin código extra).

**Alternatives considered**:
- *Pseudo-poses (`walk0..walk3`, `run0..run2`)*: rechazada — multiplicaría
  `PlayerPose`, ensuciaría `COMBO_POSES`/`imageForPose` y rompería la validación
  `ALL_POSES` (cada pose exige rect en las hojas 1-2).
- *Clips como clase `AnimationPlayer` nueva*: rechazada — nueva clase violaría el
  esfuerzo mínimo (R de constitución IV: nada que desacoplar todavía) y el spec pide
  cablear, no abstraer.
- *Reloj de animación dentro de `SpriteSheetLoader`*: rechazada — el loader es estado
  de carga, no estado de juego.

---

## R2 — Escala de renderizado de los cuadros nuevos (FR-003)

**Decision**: escala única **por hoja3** calculada en `createSpriteSet` como
`scale3 = TARGET_HEIGHT / frames[0].sh` (cuadro 0 de caminata como referencia),
aplicada a **todos** los cuadros de ambos clips (incluido el cuadro `run` de
`mario_combat2.png` dentro del clip de carrera). Anclaje: pie del bbox abajo en
`bottomY` (misma fórmula que hoy: `y = bottomY - height`).

**Rationale**:
- `TARGET_HEIGHT / frames[0].sh` hace que el cuadro de referencia renderice a 74 px,
  igual que `idle` (que renderiza a `idle.sh * (74/idle.sh) = 74`) → tamaño
  consistente respecto al resto de poses (FR-003).
- Una sola escala por hoja preserva las proporciones del arte (sin estirar cuadros).
- Aplicar `scale3` al cuadro `run` de combat2 dentro del clip garantiza que el ciclo
  de carrera no salte de tamaño al alternar hojas (FR-003).
- El pie anclado por `bottomY` cumple el ≤1 px de desplazamiento: todos los cuadros
  comparten la misma línea de suelo.

**Rationale del riesgo**: si el cuadro `run` de combat2 tiene un bbox
notablemente más alto/bajo que los cuadros de sheet3, su tamaño dentro del ciclo
variará. Verificación obligatoria en quickstart V3; mitigación documentada (si salta,
normalizar ese cuadro por frame — ver alternativa 3).

**Alternatives considered**:
- *Escala global única (`74 / idle.sh`) para todo*: rechazada — las hojas tienen
  alturas de celda distintas (1512 vs 1280 px); si el arte de sheet3 está dibujado a
  otra escala, los cuadros nuevos renderizarían mucho más grandes/menores que idle.
- *Normalización por cuadro (`74 / sh` en cada frame)*: rechazada como opción
  primaria — un cuadro con bbox más bajo (zancada encorvada) parecería crecer;
  queda como mitigación documentada si V3 detecta salto de tamaño.
- *Dos escalas (una por clip)*: rechazada — walk y run deben mantener tamaño al
  transicionar; una escala por hoja es el dominio correcto.

---

## R3 — Ubicación del reloj de animación y del cálculo de cuadro

**Decision**:
- `Player` posee el **estado** `animTime: number` (segundos/segundos acumulados) y
  `animPose: PlayerPose` (inicio `"idle"`). En `update()`, tras actualizar todo el
  estado: si `this.pose !== animPose` → `animPose = pose; animTime = 0`; si no →
  `animTime += dt`. El reloj corre para cualquier pose (inocuo en estáticas).
- `SpriteSheetLoader` exporta `frameIndexAt(timeMs, frameMs, frameCount)`:
  `Math.floor(timeMs / frameMs) % frameCount` (función pura, testeable sin DOM).
- `GameEngine.drawPlayer` combina ambas: `index = frameIndexAt(animTime * 1000,
  clip.frameMs, clip.frames.length)`.

**Rationale**:
- El estado de tiempo pertenece a `Player` (como `attackTimer`) → testeable con el
  harness actual de vitest (sin canvas, sin DOM).
- `frameMs` vive en el clip (dato del asset) → **una sola fuente de verdad**; `Player`
  no duplica constantes 110/90 y no conoce `SpriteSet`.
- El cálculo de índice es matemática pura → test unitario trivial.
- `GameEngine` solo coordina dibujo (constitución IV), igual que hoy con
  `sustainedVisual`.

**Alternatives considered**:
- *Reloj completo en `GameEngine` (render-side)*: rechazada — deja el estado de
  animación fuera del alcance de los tests unitarios (hoy solo se testea `Player`).
- *`frameMs` como constante en `Player` (110/90)*: rechazada — duplica el contrato
  del asset; si cambia el clip, el reloj miente.
- *Índice derivado solo de `animTime` fijo*: imposible — `frameMs` difiere entre
  walk (110) y run (90).

---

## R4 — Carga del 3.er sheet y degradación (FR-010)

**Decision**: `SpriteSheetLoader.loadSheet3()` carga `/sprites/mario_walk_run.png`
y escanea las 6 celdas (1 fila × 6 columnas) con la misma técnica de alfa que
`scanPoses` (partición con `Math.round(i * W / cols)`). `createSpriteSet(first,
second, third?)` acepta el tercer resultado como **opcional**:
- `third` fulfilled y no-null → construye `animations` (walk: frames 0-3 @110;
  run: frames 4-5 + `rects.run` de sheet2 @90, ambos con `scale3`).
- `third` rejected/null → `spriteSet` se construye **igual que hoy** (validación de
  las 15 poses estáticas intacta) y `animations` queda `undefined` → caminata y
  carrera usan el paso estático actual.
- Un sheet3 corrupto/celda vacía → mismo tratamiento que faltante (null → sin clips).
- **Se abandona el todo-o-nada de la spec 003 para este sheet**: allí el fallo de
  hoja anulaba todo el conjunto porque ambos sheets eran obligatorios; aquí el sheet3
  es un enhancer opcional y anularlo degradaría funciones que ya funcionan (FR-010).

**Rationale**: el spec exige "mantener el comportamiento actual sin degradar el
resto de sprites"; `Promise.allSettled` en `main.ts` ya trae el patrón de
resultados independientes; la validación `ALL_POSES` no se toca.

**Alternatives considered**:
- *Todo-o-nada con 3 sheets*: rechazada — viola FR-010 (un PNG ausente mataría los
  sprites existentes).
- *Sheet3 obligatorio con throw en boot*: rechazada — bloquearía el arranque.
- *Retry/log de error*: rechazado — sin logging especulativo (YAGNI); el fallback
  silencioso es el contrato.

---

## R5 — Mecánica de la bandera `hitConfirmed` (FR-004..FR-007)

**Decision** (protocolo completo, ver `contracts/combo-hit-confirm.md`):

1. `Player.hitConfirmed: boolean` (público, inicio `false`).
2. **Lectura y reset en `Player.punch()`** (solo tras los guards de aire/dash/especial):
   ```
   const avanza = this.comboTimer > 0 && this.hitConfirmed;
   this.comboStep = avanza ? (this.comboStep % 7) + 1 : 1;
   this.comboTimer = COMBO_WINDOW;
   this.hitConfirmed = false;   // este golpe queda a la espera de confirmación
   ```
3. **Escritura en `GameEngine`**: `resolveAttack()` pasa a devolver `boolean`
   (`hitAny`); en la rama de `punch()` de `handleActions`,
   `if (hit) this.player.hitConfirmed = true`. La rama de `special()` ignora el
   retorno (el radial no participa). Los golpes sostenidos (jumpKick/dash) no tocan
   la bandera.
4. **Resets a `false`**: en `punch()` al lanzar (paso 2), en `receiveDamage()`, en
   `receiveEnemyHit()` (sin bloquear) y en la expiración de ventana
   (`comboTimer === 0` → `comboStep = 0; hitConfirmed = false`).
5. El paso en vuelo (`comboStep`) **no** se pone a 0 al fallar: la pose del ataque
   en curso lo necesita (`attackTimer > 0 && comboStep >= 1`); el "contador a 0" del
   FR-005 lo materializa `hitConfirmed = false` + el paso 1 en la siguiente pulsación.

**Rationale**:
- Los golpes del jugador resuelven **en el mismo frame** de la pulsación
  (`handleActions` → `punch()` → `resolveAttack()`), por lo que al llegar la siguiente
  pulsación el resultado de la anterior ya es conocido: la bandera es suficiente, no
  hace falta cola ni retardo de confirmación.
- `avanza = comboTimer > 0 && hitConfirmed` reproduce exactamente las reglas del
  spec: whiff → `false` → paso 1; impacto → `true` → paso n+1; ventana expirada →
  `comboTimer = 0` → paso 1; daño → reset.
- **Multi-enemigo**: `resolveAttack` itera todos los enemigos y devuelve `hitAny`;
  un solo golpe que impacta a 2+ enemigos confirma **una vez** → avanza un solo paso
  (edge case del spec).
- **Cambio de objetivo**: la bandera no almacena *qué* enemigo fue impactado, solo
  *si* impactó → impactar a A y luego a B dentro de la ventana continúa la cadena
  (FR-006) sin código extra.
- **Finisher**: con `comboStep = 7`, la siguiente pulsación con bandera en `true`
  calcula `(7 % 7) + 1 = 1` → jab; con bandera en `false` (whiff del finisher)
  también → 1. Ambos casos cumplen FR-007.
- La bandera pública es testeable sin canvas: los tests simulan al motor con
  `player.hitConfirmed = true` entre pulsaciones (harness existente).

**Alternatives considered**:
- *Contador numérico `confirmedCount` separado de `comboStep`*: rechazada —
  redundante (el paso ya es el contador) y añade estado que habría que sincronizar
  en 4 puntos de reset.
- *Señal por evento/observer del motor al player*: rechazada — el motor ya escribe
  estado del player (`receiveEnemyHit`); una llamada `confirmar()` explícita sería
  idéntica en complejidad a escribir la bandera, y el usuario pidió literalmente
  "una bandera hitConfirmed".
- *Confirmar en `Enemy.receiveHit`*: rechazada — acoplaría Enemy al combo del
  jugador y dispararía con golpes sostenidos/radiales que no participan.
- *Aplazar el avance a la próxima pulsación con `pendingStep`*: rechazada — la
  resolución síncrona lo hace innecesario.

---

## R6 — Desactivación del dibujo de debug de hitboxes (FR-008)

**Decision**: eliminar el dibujo y **toda la maquinaria visual huérfana**, no solo
apagarlo:

| Elemento (`GameEngine.ts`) | Acción |
|---|---|
| `drawAttacks()` + su llamada en el render | eliminar |
| `attacks: ActiveAttack[]` + `push` en punch/special | eliminar |
| `updateAttacks(dt)` + su llamada | eliminar |
| `spawnEnemyAttackHitbox()` + llamada al transicionar a `attack` | eliminar |
| `sustainedVisual` (+ asignación en `updateSustained`) | eliminar |
| `interface ActiveAttack` | eliminar |
| `SUSTAINED_VISUAL_DURATION`, `ENEMY_ATTACK_DURATION` | eliminar |
| `AttackSpec.duration` (`types.ts` + asignaciones en `Player`/`GameEngine`) | eliminar (solo existía para el countdown visual) |
| `sustainedHits`, `sustainedKind` | **conservar** (deduplicación de daño de golpes sostenidos) |
| `resolveAttack`/`meleeHits`/`radialHits`/daño de `updateSustained` | **conservar** intactos |

**Rationale**:
- El daño no vive en `attacks`: los golpes del jugador resuelven al presionar
  (`resolveAttack`), los sostenidos por frame con dedup (`sustainedHits`) y los
  enemigos devuelven `damage` desde `enemy.update` — verificado: `spawnEnemyAttackHitbox`
  empujaba `damage: 0` (puro telegraph visual).
- Dejar arrays y timers muertos violaría el espíritu de YAGNI y confundiría la
  compuerta de calidad "las hitboxes NO se dibujen" (quedaría código que *podría*
  dibujarlas).
- La compuerta de calidad de la constitución v3.0.0 verifica ausencia de
  `fillRect`/`strokeRect` de ataque → eliminación total = verificación trivial.

**Alternatives considered**:
- *`drawAttacks()` con cuerpo vacío / flag `showHitboxes`*: rechazada — código muerto
  con apariencia viva; el spec descarta explícitamente crear un modo de depuración
  (supuesto Q2=A).
- *Mantener `attacks` por si se reintegra debug en el futuro*: rechazada — especulativo
  (YAGNI); git conserva el historial.
- *Conservar solo el telegraph enemigo*: rechazada — Q2=A ocultó **ambos**.

---

## R7 — Selección de cuadro y dibujo en `drawPlayer`

**Decision**: resolver primero el trío `{image, rect, scale}` y ejecutar **un único**
bloque de dibujo (flipX + `drawImage` + tinte de especial):

```
clip = spriteSet.animations?.[pose]            // "walk" | "run" | undefined
si clip:
  frame = clip.frames[frameIndexAt(animTime*1000, clip.frameMs, clip.frames.length)]
  {image, rect, scale} = {frame.image, frame.rect, clip.scale}
si no:
  {image, rect, scale} = {imageForPose(set, pose), set.rects[pose], set.scale}
// bloque único existente (translate/scale(-1,1) si facing left, drawImage, tinte)
```

**Rationale**: evita duplicar la lógica de flipX/tinte (hoy hay dos bloques de
`drawImage` por rama izquierda/derecha — duplicarlos ×2 sería 4 caminos); el
fallback rectangular (`!set`) queda como tercera rama, intacta.

**Alternatives considered**:
- *Dos métodos paralelos `drawPlayerAnimated`/`drawPlayerStatic`*: rechazados —
  duplican flipX/tinte y facilitan divergencia (FR-011 exige conservar flipX/tinte).

---

## R8 — Composición del clip de carrera (supuesto del spec)

**Decision**: ciclo `[wr4, wr5, combat2.run]` en bucle a 90 ms, en ese orden.

**Rationale**: es la interpretación literal de "alternar en bucle los cuadros [4, 5]
de mario_walk_run.png junto con el cuadro [0] de mario_combat2.png"; documentada
como supuesto en el spec (ajustable en clarify).

**Alternatives considered**:
- *Intercalado `[wr4, combat2.run, wr5, combat2.run]`*: rechazada — "junto con" no
  implica duplicar el frame puente en cada vuelta; además duplicaría la mitad del
  ciclo en un solo frame de otra hoja (más riesgo de salto de tamaño, R2).

---

## R9 — Estrategia de testing

**Decision**:
- **Actualizar** `tests/unit/player-combo.test.ts`: inyectar
  `player.hitConfirmed = true` después de cada `punch()` en los tests que encadenan
  (simulan al motor); los tests de expiración y daño por pasos 1-6 pasan sin cambios.
- **Nuevo** `tests/unit/player-hitconfirm.test.ts`: whiff → siguiente paso 1;
  confirmado → paso n+1; `receiveDamage`/`receiveEnemyHit`/expiración → reset;
  finisher confirmado → siguiente paso 1; bandera en `false` tras cada `punch()`;
  daño 10/20 según paso con confirmaciones intermedias.
- **Nuevo** `tests/unit/player-anim.test.ts`: `animTime` acumula en pose estable,
  resetea al cambiar de pose (walk→idle→walk), `frameIndexAt` (bucle, frameMs 0
  edge, count 1).
- Loader/clips/dibujo: **sin tests de DOM** (sin jsdom/canvas en el proyecto —
  precedente 003) → verificación en quickstart (V1-V3, V6).

**Rationale**: todo el cambio de regla es lógica pura de `Player`; el motor tiene
solo 3 líneas de cableado (`resolveAttack → boolean`, `if (hit) hitConfirmed`,
clip en `drawPlayer`) cubiertas por typecheck + quickstart.

**Alternatives considered**:
- *Tests de `GameEngine` con mocks de canvas*: rechazados — infraestructura nueva
  (jsdom/canvas mock) sin precedente en el proyecto (contradice esfuerzo mínimo).
- *No tocar tests existentes*: imposible — `player-combo.test.ts` codifica la
  semántica vieja (avance al presionar) y fallaría.

---

## R10 — Rendimiento

**Decision**: sin cambios de arquitectura de render; el escaneo alfa del sheet3 se
ejecuta una vez en boot.

**Rationale**: `mario_walk_run.png` = 2986×1280 ≈ 3,82 M px (menos que la suma de
las hojas 1-2 ya escaneadas, ~8 M); `getImageData` una vez por hoja + recorrido
lineal; el bucle de animación solo cambia los argumentos de `drawImage` (mismo coste
que la pose estática). 60 fps sin cambios.

**Alternatives considered**: ninguna relevante (no hay opción con riesgo que
justifique estudio adicional).

---

## R11 — Contratos y relaciones con artefactos previos

**Decision**: tres contratos en `contracts/`:
1. `sprite-animations.md` — sheet3 + clips (delta **aditivo** sobre
   `specs/003/contracts/sprite-sheets.md`, que sigue válido para las hojas 1-2).
2. `combo-hit-confirm.md` — protocolo `hitConfirmed` (extiende las reglas de combo
   de la spec 003; reemplaza la semántica "avanza al presionar").
3. `hitbox-visibility.md` — cero hitboxes de ataque dibujadas; **supera** el
   invariante de `specs/003/contracts/ui-input.md` §3 y la regla de la spec 001,
   en virtud de la enmienda constitucional 3.0.0.

**Rationale**: son las interfaces observables del juego (asset → clip, reglas de
combate, regla de render); el resto es interno y vive en `data-model.md`.

**Alternatives considered**:
- *Contrato de UI/entrada*: innecesario — 0 teclas nuevas, `index.html` intacto.
- *Actualizar in-place los contratos de 003*: rechazado — los contratos de 003 son
  el registro de esa feature; se documenta la superación en el contrato nuevo
  (mismo patrón que 003 usó para superar la spec 001).
