# Research — 006-pixi-props-tactical-howler

**Date**: 2026-12-22
**Source**: plan.md (Phase 0), spec.md FR-001..FR-016, código actual de `src/`, constitución **v5.0.0** (ratificada en `/speckit.plan`)

Todos los unknowns del Technical Context están resueltos (0 NEEDS CLARIFICATION en
el spec). Este documento registra las decisiones de diseño con sus alternativas.
Decisiones de ratificación del usuario (2026-12-22) citadas donde aplica.

---

## R1 — Integración de PixiJS y fallback a Canvas 2D (FR-001, FR-005)

**Decision**: dependencia `pixi.js@^8.24` (línea 8.x estable). Módulo nuevo
`src/Renderer.ts` como **único punto** que importa `pixi.js` (constitución IV).

- **Init**: `new Application({ width: 960, height: 540, backgroundAlpha: 0,
  antialias: true })` dentro de try/catch + comprobación de `app.renderer.type`
  / creación de contexto WebGL. Éxito → `mode = "pixi"`; fallo o excepción →
  `mode = "canvas"` reutilizando el `#game-canvas` 2D actual (el canvas HTML
  sigue en el DOM; en modo Pixi se monta el view de Pixi en el mismo host o se
  superpone — decisión: **reemplazar el elemento canvas por el view de Pixi**
  manteniendo `width/height` 960×540, y si hay fallback usar el canvas original).
- **API para GameEngine**: el motor deja de llamar `this.ctx.*` en `render()`
  y pasa a construir una lista de drawables (o llamar métodos de alto nivel:
  `drawBackground(camera)`, `beginFrame()`, `drawSprite(...)`, `drawGraphics(...)`,
  `drawSparks(...)`, `endFrame()`). El **orden por Z** (`groundY` creciente) lo
  aplica `Renderer` al final del frame (FR-001).
- **Dibujo actual**: se migran `drawBackground`, `drawShadow`, `drawPlayer`,
  `drawEnemy`, `drawSparks` a comandos de `Renderer` (Pixi: `Sprite` con textura
  compartida + `Graphics` para rects; Canvas: `drawImage`/`fillRect` actuales
  movidos al mismo módulo para no duplicar lógica de negocio en `GameEngine`).
- **Quién resuelve cuadros**: `GameEngine` sigue resolviendo pose/estado/flipX
  (lógica de juego) y entrega al renderer un descriptor `{ kind, image, rect,
  x, y, w, h, flipX, tint?, groundY }`. El renderer solo pinta.

**Alternatives considered**:
- *Pixi completo con scene graph persistente por actor* — rechazada: reescribiría
  `Player`/`Enemy` con sprites reutilizados; mayor diff y riesgo de regresión en
  44 tests de lógica; el descriptor por frame es más simple (YAGNI) y el
  Z-sorting es un `sort` de ≤ ~40 elementos.
- *Mantener Canvas 2D y usar Pixi solo para props/partículas* — rechazada: el
  FR-001 pide migrar el dibujo y ordenar **todos** los actores; dos pipelines
  en paralelo duplican cámara y transformaciones.
- *Pixi v7 LTS* — rechazada: 8.x es la línea “latest” mantenida (8.24.0,
  dic-2026); API `Application`/`Sprite`/`Graphics` suficiente para 2D.

---

## R2 — Cámara, scroll por zonas y `bg_street.png` (FR-002, FR-003)

**Decision**: mundo ancho con **3 zonas** secuenciales; viewport fijo 960×540.

- **Zonas**: `ZONE_WIDTH = 1920` (2 viewports). Zona 0: x∈[0,1920), zona 1:
  [1920,3840), zona 2: [3840,5760). Constantes en `GameEngine`/`types`
  (`ZONES = 3`, `ZONE_WIDTH`).
- **Cámara**: `camera.x = clamp(player.x - VIEW_W/2, zone.minX, zone.maxX - VIEW_W)`
  (eje Y fijo, como hoy: el juego es scroll lateral). Aplicada en `Renderer`
  como offset de dibujo (Pixi: `stage.position.x = -camera.x`; Canvas:
  `ctx.translate(-camera.x, 0)`).
- **Fondo**: `bg_street.png` 2688×1512 → escala a alto de viewport
  (`scale = 540/1512 ≈ 0.357`) → ancho pintado **960 px exactos** (16:9).
  Para cubrir zonas de 1920 se **replica horizontalmente** (2 tiles por zona;
  en Pixi: `TilingSprite` o dos `Sprite`; en Canvas: `drawImage` en
  `x` y `x+960`). El tile sigue a la cámara (`tileX = floor(camera.x/960)*960`).
- **Límites de actores**: `PlayfieldBounds` deja de ser global fijo → bounds
  **por zona** (`minX = zone.minX + margen`, `maxX = zone.maxX - margen`,
  mismos `minGroundY`/`maxGroundY` actuales 300/505). El jugador no puede
  avanzar al borde derecho de una zona **no limpia**; tras el GO puede cruzar
  (empuje suave o tope liberado).
- **Señal GO**: DOM (`#go-signal` en `index.html`, como el HUD) — funciona en
  ambos modos de render sin duplicar texto en Pixi/Canvas. Se muestra al
  derrotar la oleada de la zona (enemigos vivos de esa zona = 0), parpadeo CSS,
  se oculta al cambiar de zona. Coordenada de posición: relativa al viewport
  (derecha de la pantalla), no al mundo.

**Alternatives considered**:
- *Cámara libre por todo el mapa sin zonas* — rechazada: el spec habla de
  “por zonas” y de señal GO entre sectores; oleadas por zona dan estructura.
- *Fondo escalado a ancho de zona (una sola imagen de 1920)* — imposible: el
  asset mide 960 px lógicos a escala 1; replicar es la forma natural de cubrir
  1920 sin estirar (spec/assumption: réplica horizontal).
- *Señal GO dibujada en Pixi Text* — rechazada: obligaría a duplicar en el
  fallback Canvas y el HUD ya es DOM; FR-003 no exige canvas para la señal.

---

## R3 — Z-sorting por profundidad (FR-001)

**Decision**: cada frame, `Renderer` ordena el array de drawables por
`groundY` ascendente (actores atrasados → adelantados) y pinta en ese orden.

- `Drawable` incluye: props (groundY = su suelo), sombras (mismo groundY que su
  actor), jugador, enemigos, pollos, chispas (z = groundY del impacto o del
  suelo del frame). Se evita que una sombra quede encima del actor pintando
  sombra+actor juntos o con `groundY` de actor − 0.5.
- Pixi: equivalente a ordenar `container.children` por `zIndex = groundY` y
  `sortableChildren = true` **o** reordenar un array propio — se elige
  **array propio de drawables** para que el fallback Canvas use la misma lista
  (un solo ordenador, dos backends).
- `elevation` (vuelo/salto) **no** altera `groundY` de orden: un enemigo en el
  aire sigue ordenándose por su punto de suelo (mismo criterio que colisión
  actual `depthTolerance`).

**Alternatives consider**:
- *Z-index fijo por tipo (fondo < props < enemigos < jugador)* — rechazada:
  no respeta profundidad entre actores en el eje Y (el spec pide Z-sorting
  explícito por `groundY`).
- *Tres capas Pixi fijas* — insuficiente solo por capas; se combina: capa de
  fondo siempre detrás, luego una capa “mundo” con sort por `groundY`, luego fx.

---

## R4 — Farolas, luz cálida y partículas (FR-004)

**Decision**:
- **Farolas**: posiciones de lámpara fijas por zona (constantes, p. ej. 2–3
  por zona alineadas con el carril). Luz = círculo/radial gradient cálido
  (`#ffb347` alpha bajo) dibujado **detrás** de los actores (capa fondo/luces).
  Pixi: `Graphics` con gradiente o textura generada una vez; Canvas:
  `createRadialGradient` (patrón ya compatible). Parpadeo leve opcional por
  sinusoide (no bloquea).
- **Partículas**: reutilizar el sistema `Spark` actual (array plano en
  `GameEngine`), pintado vía `Renderer` en la capa fx (siempre delante de
  actores). Sin sistema de partículas nuevo (YAGNI). Colores y física
  (`SPARK_GRAVITY`) intactos de la spec 005.

**Alternatives considered**:
- *Bloom post-proceso real* — rechazada: coste y complejidad Pixi extras;
  “iluminación cálida ambiental” se resuelve con gradientes estáticos.
- *Shader custom de farolas* — rechazada por YAGNI.

---

## R5 — Props: `props.png`, distribución y pollo (FR-009..FR-012)

**Decision**: módulo nuevo `src/Props.ts` + tipos en `types.ts`.

- **Carga**: `SpriteSheetLoader.loadPropsSheet()` → `scanCells(image, 4)`
  (misma partición redondeada + bounding box alfa que las hojas existentes).
  Celdas lógicas: `[0]` bote, `[1]` bote roto, `[2]` caja, `[3]` pollo.
  Escala: anclar al suelo como enemigos; alto objetivo ~48–56 px para bote/caja
  y ~36–40 px para pollo (`scale = targetH / rect.sh` por celda), para no
  heredar el 1512 px del canvas fuente.
- **Distribución**: posiciones fijas por zona (constantes en `Props.ts` o
  `GameEngine`), p. ej. 2–3 props por zona en `groundY` dentro de
  [300,505] y x en la zona. Se instancian al entrar/cargar la zona.
- **Máquina**: bote `intact → broken(inerte)`; caja `intact → destroyed`
  (eliminada + partículas). Gatillo: cualquier `AttackSpec` del jugador que
  impacte (misma resolución `meleeHits`/`radialHits` con rect del prop).
- **Ruptura**: `playBreak()` + partículas + cambio de frame/eliminación +
  spawn de `Chicken` en la posición del prop (offset −8 px de suelo).
- **Pollo**: al soltarlo queda estático; `update` solo para temporizador
  opcional de desvanecimiento (no requerido: puede quedarse hasta recogerlo).
  Colisión con jugador: distancia en x/groundY → `player.heal(30)` clamp
  `maxHealth`, luego se retira. Si vida llena: se retira igual (edge case).
- **Fallback**: sin sheet → props dibujados como rectángulos (caja marrón,
  bote azul/gris, pollo blanco) con la misma máquina de estados (FR-012).

**Alternatives considered**:
- *Props como decoración de fondo en Pixi sin lógica* — rechazada: FR-010
  exige romperlos con ataques.
- *Física de rotura con ángulos/fragmentos* — rechazada: basta frame roto o
  eliminación + chispas (precedente Spark).
- *Pollo como pickup magnetizado* — rechazada: spec = tocar para curar.

---

## R6 — Derribo pegajoso: tope de retroceso (FR-006)

**Decision**: cap de velocidad horizontal **y** de desplazamiento total del
vuelo, para que el aterrizaje quede en pantalla.

- Hoy: `hSpeed = knockbackSpeed * knockbackScale` en `air` con clamping de
  posición a `PlayfieldBounds`. Con scroll, “en pantalla” = dentro de la
  **cámara actual** no solo del bounds de zona.
- Cambios en `Enemy`:
  - `KNOCKBACK_MAX_SPEED = 200` px/s → `hSpeed = clamp(hSpeed,
    -KNOCKBACK_MAX_SPEED, KNOCKBACK_MAX_SPEED)` (reduce ~50 % del retroceso
    típico con `knockbackScale` alto del empuje ×1.5).
  - `KNOCKBACK_MAX_TRAVEL = 140` px acumulados desde el golpe → al alcanzar,
    `hSpeed = 0` (cae en el sitio). Contador `knockbackTravel` al entrar en
    `air`.
- Combinación: casi todos los derribos caen a ≤140 px del punto de impacto,
  garantizando visibilidad con viewport 960 y enemigos típicamente en rango.
- Ciclo `air/lying/gettingUp` y muerte **intactos** (solo cambia la magnitud
  del vuelo).

**Alternatives considered**:
- *Solo factor 0.5 en `knockbackSpeed`* — insuficiente solo con escalas altas
  (empuje ×1.5) y en bordes de cámara; se combina con travel cap.
- *Sin vuelo horizontal (solo vertical)* — rechazada: rompe el “look” del
  derribo de la spec 005.
- *Teletransportar al bounds al salir de cámara* — rechazada: discontinuidad
  visual; el cap es más natural.

---

## R7 — IA táctica: slots frontales y flanqueo (FR-007, FR-008)

**Decision**: **2 slots** de ataque frontal + política de espera/flanqueo.

- Constante `MAX_FRONT_ATTACKERS = 2`.
- **Coordinación**: en `GameEngine.updateEnemies` (o método
  `updateTacticalSlots`) antes de la IA individual:
  1. Contar enemigos vivos con `state === "attack"` y `frontAttacker === true`
     (excluir stagger/air/lying/gettingUp/muerte y el dummy congelado).
  2. Si cuenta < 2, promover enemigos en espera por prioridad (distancia a
     Mario) a `wantsAttack = true`.
  3. Si ≥ 2, ningún otro entra en `attack` por IA normal.
- **Enemigo**: booleano/estado interno `wantsAttack`. En `chase`, si
  `wantsAttack` y en rango de persecución → transición `attack` actual. Si no
  tiene slot → **flanqueo**: calcular punto de apoyo en el lado de Mario más
  libre (`player.x ± FLANK_OFFSET_X` con `FLANK_OFFSET_X ≈ 70–90`), objetivo
  `groundY` cercano al del jugador (± 30), moverse hacia ahí respetando
  `separateEnemies` / `ENEMY_SEPARATION` (42 px) existente — no se crea
  sistema de navmesh: steering simple.
- **Liberación**: al entrar a `stagger`/`air`/`lying`/`gettingUp` o morir →
  `frontAttacker = false` (slot libre en ese frame). El dummy **nunca**
  ocupa slot (no ataca / `frozen`).
- El estado `attack` actual (ventana de golpe) no cambia; solo quién puede
  entrar en él.

**Alternatives considered**:
- *Grafo de roles (tirador, tanque, flanqueador)* — rechazada: overkill para
  2 slots y 2 kinds de enemigo.
- *IA con utilidad ponderada* — rechazada: YAGNI; distancia + contador basta.
- *Módulo `TacticalAI.ts` aparte* — rechazado por ahora: la política vive en
  `Enemy` y la coordinación en `GameEngine` (dos lugares ya existentes);
  un tercer módulo solo aportaría un wrapper (constitución IV: módulos nuevos
  solo si aportan responsabilidad real).

---

## R8 — Howler.js preparado + synth mejorado por defecto (FR-013..FR-016)

**Decision** (ratificación usuario 2026-12-22): `howler@^2.2.4` instalado y
cableado, **sin exigir** archivos en `public/audio/`; camino por defecto =
**sintetizador Web Audio mejorado** en `SoundSynth`.

- **Fachada**: `SoundSynth` sigue siendo el único punto de audio
  (constitución IV). Internamente:
  - `private clips: Partial<Record<AudioSourceKey, Howl>>` — se intenta crear
    `new Howl({ src: ["/audio/bgm_street.mp3"], ... })` **solo si** un
    `fetch` HEAD/GET o `Howl` `onloaderror` confirma que existe; estrategia
    simple: crear `Howl` con `preload: true` y en `onloaderror` marcar
    `available = false` (sin reintentos). Sin archivos → ningún `Howl`
    activo → todo va al synth.
  - `playBreak`, `playHitLight`, `playHitHeavy`, `playBgm`: si
    `clips[key]?.state() === "loaded"` → `play()`; si no → synth.
  - `playBgm`: solo si el clip existe; si no, **no hay música** (preparado
    para futuro; no se inventa un loop synth de música — fuera de scope
    YAGNI). SFX sí cubiertos por synth mejorado.
- **Synth mejorado** (sin romper API existente): refinar `tone()`/`noise()`
  con capa doble (osc principal + sub por 40–80 ms), envelopes menos
  “plásticos” (attack corto + decay con curve), y presets ligeramente más
  ricos para golpes ligeros/pesados y `playBreak` (nuevo: ruido filtrado +
  tono de caída — se usa siempre que no haya MP3).
- **Mute**: `toggleMute` → `this.muted = !...` + `Howler.mute(this.muted)`
  (import estático de `howler`). M antes del primer unlock mantiene
  comportamiento actual (badge DOM en `GameEngine.syncMuteBadge`).
- **Autoplay**: BGM (cuando exista archivo) arranca en el mismo unlock
  `keydown`/`pointerdown` actual (`Howl.play()` tras `unlock()`).
- **Volumen**: BGM `volume: 0.4`, SFX `0.6` (assumption del spec).

**Alternatives considered**:
- *Requerir 4 MP3 para completar la feature* — rechazado explícitamente por el
  usuario (sin `public/audio/` por ahora).
- *Clase `AudioManager` nueva* — rechazada: duplicaría la fachada que la
  constitución manda en `SoundSynth`.
- *Synth loop musical de BGM* — rechazada: calidad dudosa, scope creep;
  “preparado para MP3 futuros” cubre FR-013.
- *Cargar MP3 con `new Audio()`* — rechazado:Howler es la capa ratificada y
  evita manejo manual de `ended`/`loop`.

---

## R9 — Estrategia de testing

**Decision**: vitest sobre lógica pura; sin tests de WebGL/DOM (precedente
specs 003–005).

| Test | Cubre |
|---|---|
| `tactical-ai.test.ts` | ≤2 `attack` simultáneos con 4+ enemigos; liberación al stagger/muerte; en espera tiende a flanquear (Δx hacia costado, no a la misma x); `hSpeed`/travel cap del derribo (land ≤140 px) |
| `props-lifecycle.test.ts` | bote intacto→roto→inerte; caja→destruida+pollo; golpe suelta 1 pollo; heal +30 clamp; pollo con vida llena se retira; sin sheet → flag de fallback |
| `audio-fallback.test.ts` | con mock de Howl ausente → rutas synth; con mock cargado → Howl.play; `toggleMute` llama a `Howler.mute`; `playBreak` existe |
| Cámara/zonas (en tactical o archivo propio) | `clamp` de cámara a bounds de zona; bounds por zona; GO al vaciar zona |

`Enemy`/`Player`/`GameEngine` se prueban por lógica (como 005), no por
render. La validación visual de Pixi/Z-sort/scroll queda en quickstart manual.

---

## R10 — Rendimiento

- Pixi: texturas de `bg_street`, props y hojas existentes **una sola vez**;
  por frame solo `position`/`scale`/`tint`/visibilidad (sin `Texture.from`
  en hot path).
- Sort de drawables: array de ≤ ~50, `sort` O(n log n) despreciable a 60 fps.
- Fallback Canvas: mismo coste actual (ya mantiene 60 fps).
- Howler: 0–4 `Howl` lazy; sin archivos, coste ~0 (solo import del módulo).
- `Promise.allSettled` añade 2 promises (7 total) — no bloquea arranque.
- Hit-stop/shake: sin cambios (siguen saltando `update` / offset de cámara
  en `Renderer`).

---

## R11 — Límites de módulos y contratos (constitución v5.0.0)

**Decision**:
- `pixi.js` solo en `Renderer.ts`; `howler` solo en `SoundSynth.ts`.
- `GameEngine` orquesta: zonas, slots, props→ataques, GO, cámara (estado),
  drawables → renderer. No importa APIs de Pixi.
- `Props.ts`: entidades y máquina de estados + interacción con ataques/heal
  vía métodos que `GameEngine` invoca (`props.hit(...)` → resultado).
- `Enemy`: política de flanqueo + cap de knockdown; no conoce slots máximos
  (recibe `wantsAttack` desde el motor).
- Contratos en `contracts/` fijan degradación, matrices de fallback y
  constantes (1920, 2 slots, 140 px, +30 HP).
- `main.ts`: `Promise.allSettled` + `createRenderer` + `createProps` +
  `new GameEngine(...)` — sin ramas de negocio.

**Alternatives considered**: ver R1 y R7 (scene graph persistente; módulo
TacticalAI).
