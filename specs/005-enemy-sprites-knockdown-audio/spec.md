# Feature Specification: Sprites de enemigos, derribo, HUD de vida y audio retro

**Feature Branch**: `005-enemy-sprites-knockdown-audio`

**Created**: 2026-12-21

**Status**: Draft

**Input**: User description: "Reestructurar por completo los controles del jugador... [controles ya entregados en la sesión previa] — Nueva petición: Integrar los sprites completos de los enemigos (incluyendo estados de derribo y levantarse), agregar barras de salud con resistencia variable, física de impacto sin retroceso prematuro y audio retro procedural con efectos de impacto:

1. Sprites completos de enemigos (enemy1.png y enemy1_knockdown.png): cargar /sprites/enemy1.png (1x5: [0] idle, [1] walk1, [2] walk2, [3] punch, [4] hurt1) y /sprites/enemy1_knockdown.png (1x5: [0] hurt2, [1] airKnockback1, [2] airKnockback2, [3] lyingDown, [4] gettingUp) usando recorte inteligente por transparencia y anclaje en los pies. Al caminar, alternar los frames [0] y [1] de enemy1.png cada 140 ms; al atacar, usar [3]; al recibir golpes normales (hits 1-6), alternar entre hurt1 (enemy1.png) y hurt2 (enemy1_knockdown.png); y voltear horizontalmente (flipX) para mirar siempre hacia Mario.

2. Mecánica de Derribo (Knockdown) y Levantarse: durante los golpes normales del combo terrestre (hits 1-6), el enemigo NO debe ser empujado hacia atrás: debe quedarse aturdido en su sitio para permitir encadenar los 7 hits. Al recibir el 7mo golpe de remate (finisher), patada aérea, empuje en carrera o ataque especial: si el enemigo aún tiene vida, debe salir lanzado por los aires (parábola vertical usando airKnockback1 y airKnockback2 con retroceso horizontal), caer al suelo en estado tirado (lyingDown) durante 1.5 segundos, luego ejecutar la animación de levantarse (gettingUp) durante ~0.4 segundos antes de volver a combate. Mientras el enemigo esté volando por el derribo, tirado en el suelo o levantándose, debe ser invulnerable a nuevos ataques para evitar combos infinitos en el piso.

3. Barras de salud individuales y resistencia variable: asignar salud máxima variable al generar cada enemigo (algunos con salud estándar y otros más resistentes/tanques con mayor vida máxima y ligero tinte o escala distinta). Dibujar indicador de vida actual vs. vida máxima.

4. Sistema de audio retro con Web Audio API (sin archivos externos) y Game Feel: sintetizar en TypeScript efectos arcade 16-bit para: golpes ligeros (hits 1-3), patadas/golpes medios (hits 4-6), remate final pesado (hit 7), golpe de derribo/caída al suelo, patada aérea, empuje en carrera, bloqueo metálico con K, salto con J, daño recibido y derrota de enemigos. Agregar tecla M para silenciar/activar audio con indicador en el HUD. Dibujar chispas amarillas/blancas al golpear y azules al bloquear, aplicando hit-stop (~45 ms) y ligera vibración de cámara (screen shake) en golpes de derribo."

## User Scenarios & Testing

### User Story 1 - Sprites completos de enemigos con animación por estados (Priority: P1)

Como jugador, quiero ver a los enemigos renderizados con sus hojas de sprites completas (idle, caminar, atacar, recibir daño) y orientados hacia Mario, para que cada estado del enemigo se distinga visualmente en lugar de los rectángulos procedurales actuales.

**Why this priority**: Es la base visual de toda la feature y prerequisito de la historia de derribo (comparten carga de hojas y recorte); además es independiente de las reglas de combate.

**Independent Test**: Jugar una oleada observando a los enemigos → caminata alterna [0]/[1] a 140 ms, ataque con [3], golpes del jugador alternando hurt1/hurt2, enemigos siempre volteados hacia Mario; renombrar una hoja para verificar degradación sin errores.

**Acceptance Scenarios**:

1. **Given** un enemigo persiguiendo a Mario, **When** se desplaza por el suelo, **Then** alterna los cuadros [0] (idle/paso) y [1] (walk1) de `enemy1.png` cada 140 ms ±10 ms, con los pies anclados (desplazamiento ≤ 1 px entre cuadros).
2. **Given** un enemigo en estado de ataque, **When** ejecuta su golpe, **Then** muestra el cuadro [3] (punch) de `enemy1.png` durante toda la ventana de ataque.
3. **Given** un enemigo que recibe un golpe normal (hits 1-6), **When** dura el aturdimiento, **Then** alterna hurt1 (`enemy1.png` [4]) y hurt2 (`enemy1_knockdown.png` [0]) cada 140 ms ±10 ms.
4. **Given** cualquier estado del enemigo, **When** se calcula su orientación, **Then** el sprite se voltea horizontalmente (flipX) para mirar siempre hacia Mario.
5. **Given** las hojas cargadas, **When** se recortan las celdas 1×5, **Then** cada cuadro usa su bounding box real no transparente anclado a los pies, con tamaño visual coherente y estable entre cuadros.
6. **Given** que `enemy1_knockdown.png` no carga o está corrupta, **When** el juego arranca o un enemigo recibe daño, **Then** se degrada al usar solo `enemy1.png` (hurt2 → hurt1, airKnockback/lyingDown/gettingUp → cuadro disponible más cercante) sin errores ni bloqueo; si tampoco carga `enemy1.png`, se mantiene el render procedural actual.

---

### User Story 2 - Física de impacto: aturdimiento sin retroceso y derribo con levantamiento (Priority: P1)

Como jugador, quiero que los golpes normales (hits 1-6) dejen al enemigo aturdido en el sitio (sin retroceso) para poder encadenar los 7 golpes, y que el remate, la patada aérea, el empuje o el especial derriben al enemigo con un lanzamiento por los aires, una caída y un levantamiento, invulnerable en el suelo para evitar combos infinitos.

**Why this priority**: Es la regla central de combate solicitada («sin retroceso prematuro») y define el nuevo ciclo de vida del enemigo; es independiente del HUD y del audio.

**Independent Test**: Encadenar 7 golpes confirmados contra un enemigo → los 6 primeros no lo desplazan (Δx ≤ 1 px) y el 7.º lo lanza en parábola; durante el vuelo/llanada/levantamiento bajar su vida con más golpes → no baja; esperar ~1.9 s+ vuelo → vuelve a combate.

**Acceptance Scenarios**:

1. **Given** un enemigo en combate, **When** recibe los golpes 1-6 del combo terrestre, **Then** no se desplaza horizontal ni verticalmente (Δ ≤ 1 px), su IA queda pausada durante 0.25 s ±50 ms por golpe (reiniciándose con cada impacto), su propio ataque se cancela y alterna hurt1/hurt2; al expirar reanuda la persecución.
2. **Given** un enemigo con vida > 0, **When** recibe el finisher (paso 7), una patada aérea, un empuje en carrera o el ataque especial, **Then** sale lanzado por los aires en parábola (airKnockback1/airKnockback2 alternando con retroceso horizontal), cae al suelo en estado tirado (lyingDown) durante 1.5 s ±0.1 s, ejecuta gettingUp durante 0.4 s ±0.1 s y vuelve a combate.
3. **Given** un enemigo volando, tirado o levantándose, **When** recibe nuevos ataques, **Then** es invulnerable: no pierde vida, los timers de derribo no se reinician ni se altera su trayectoria.
4. **Given** un enemigo con vida ≤ 0 por cualquier golpe (incluido un derribo), **When** muere, **Then** cae y se desvanece sin ejecutar gettingUp (conservando la remoción de enemigos muertos actual).
5. **Given** un enemigo aturdido o derribado, **When** el jugador confirma golpes contra él dentro de la ventana de combo, **Then** el hit-confirm de la spec 004 sigue funcionando (la cadena avanza con cada impacto).
6. **Given** un derribo recibido, **When** se procesa el impacto, **Then** se aplica hit-stop ~45 ms y un screen shake breve; los golpes normales (hits 1-6) no producen ni hit-stop ni shake.

---

### User Story 3 - HUD de vida con resistencia variable (Priority: P2)

Como jugador, quiero un indicador en el HUD superior que muestre la vida actual frente a la vida máxima del último enemigo golpeado, y que algunos enemigos nazcan más resistentes (vida doble y tinte oscuro), para planificar mi estrategia y notar a los tanques de un vistazo.

**Why this priority**: Aporta información táctica y variedad, pero no bloquea ni los sprites ni las reglas de derribo; puede probarse con los enemigos ya renderizados.

**Independent Test**: Golpear a un enemigo → el HUD superior muestra su barra bajando; generar varias oleadas (~15 enemigos) → ~1/3 aparecen con tinte más oscuro y aguantan el doble de golpes.

**Acceptance Scenarios**:

1. **Given** el HUD superior junto a la barra del jugador, **When** el jugador golpea por primera vez a un enemigo, **Then** aparece/actualiza una barra compacta con la vida actual vs. vida máxima de ese enemigo.
2. **Given** el indicador mostrando a un enemigo, **When** el enemigo recibe más daño o se cura (no aplica), **Then** la barra se actualiza en el mismo frame del impacto; si el enemigo muere, la barra queda en 0 hasta el siguiente impacto.
3. **Given** la generación de enemigos, **When** se crea cada enemigo, **Then** ~1/3 de probabilidad (por enemigo, sin importar su tipo) de ser tanque con vida máxima doble y tinte ligeramente más oscuro; el resto conserva la vida estándar actual.
4. **Given** un enemigo tanque, **When** se compara con uno estándar, **Then** solo difieren en vida máxima y tinte (mismo tamaño, velocidad y daño).

---

### User Story 4 - Audio retro procedural y game feel (Priority: P3)

Como jugador, quiero efectos de sonido arcade sintetizados (sin archivos) distintos para cada tipo de impacto y acción, la posibilidad de silenciar con M, chispas de impacto y un golpe de cámara en los derribos, para que el combate se sienta retro y contundente.

**Why this priority**: Es pulido (game feel); no altera reglas ni visuals base, y puede validarse sobre cualquier historia anterior.

**Independent Test**: Jugar con sonido → cada categoría suena distinto; pulsar M → silencia e indicador en HUD; golpear → chispas amarillas/blancas, bloquear → azules; derribar → pantalla se sacude ~45 ms con hit-stop.

**Acceptance Scenarios**:

1. **Given** el juego con audio desbloqueado, **When** ocurre cada evento (golpe ligero 1-3, golpe medio 4-6, remate 7, derribo/caída, patada aérea, empuje, bloqueo con K, salto, daño recibido del jugador, derrota de un enemigo), **Then** se reproduce un efecto sintetizado distinto y reconocible para cada uno, generado por Web Audio API sin archivos externos.
2. **Given** el juego, **When** se pulsa la tecla M, **Then** el audio se silencia/reactiva al instante y un indicador visible en el HUD refleja el estado.
3. **Given** un impacto del jugador al enemigo, **When** se resuelve el golpe, **Then** aparecen chispas amarillas/blancas en el punto de impacto; si el golpe fue bloqueado frontalmente por el jugador, **Then** chispas azules.
4. **Given** un golpe de derribo resuelto, **When** se aplica el game feel, **Then** toda la acción se congela ~45 ms (hit-stop) y la cámara vibra brevemente (screen shake); los golpes normales no lo hacen.

---

### Edge Cases

- `enemy1_knockdown.png` falta o está corrupta → degradación a solo `enemy1.png` (FR-007); ambas hojas ausentes → render procedural actual, sin errores.
- El enemigo muere con el mismo golpe que lo derribaría (finisher/patada/especial lo deja en 0 de vida) → cae y se desvanece sin gettingUp (FR-011).
- Un golpe de derribo alcanza a un enemigo ya volando/tirado/levantándose → se ignora por completo (invulnerable, sin daño ni reinicio de timers).
- Los golpes 1-6 llegan mientras el enemigo ya está aturdido → el aturdimiento se reinicia a 0.25 s con cada impacto.
- Un golpe de derribo alcanza a un enemigo aturdido → el aturdimiento se cancela y comienza el lanzamiento de inmediato.
- El enemigo derribado sale de los límites del escenario → se mantiene dentro de los límites (mismo clamp actual).
- El dummy de práctica (congelado, vida mínima 1) → aplica el mismo ciclo de aturdimiento/derribo/invulnerabilidad; su vida nunca baja de 1.
- El enemigo está en pleno ataque cuando recibe un golpe 1-6 → su ataque se cancela y entra en aturdimiento.
- La IA del enemigo durante el aturdimiento → pausada (no persigue ni ataca); al expirar reanuda chase.
- Bloqueo frontal con K → chispas azules + sonido metálico; el daño reducido y la regla de cancelar la cadena del jugador siguen vigentes (specs 003/004).
- Tecla M pulsada antes del primer desbloqueo de AudioContext → el indicador se actualiza igualmente; el sonido efectivo arranca al primer gesto del usuario (comportamiento actual de desbloqueo).
- Hit-stop → durante los ~45 ms nada se mueve ni consume timers (jugador, enemigos, partículas); el input se bufferiza por el bucle actual sin perder pulsaciones.
- Enemigo muerto y ya removido → el HUD conserva la última barra en 0 hasta el siguiente impacto.
- Oleadas con varios tanques → la barra del HUD siempre muestra al último golpeado (una sola a la vez, sin duplicados).
- Recibir daño el jugador, onda, separación de enemigos y panel de controles → sin cambios respecto a las specs 001-004.

## Requirements

### Functional Requirements

- **FR-001**: El juego DEBE cargar `/sprites/enemy1.png` (1 fila × 5 columnas: [0] idle, [1] walk1, [2] walk2, [3] punch, [4] hurt1) con recorte por bounding box de transparencia y anclaje en los pies.
- **FR-002**: El juego DEBE cargar `/sprites/enemy1_knockdown.png` (1 fila × 5 columnas: [0] hurt2, [1] airKnockback1, [2] airKnockback2, [3] lyingDown, [4] gettingUp) con la misma técnica de recorte y anclaje.
- **FR-003**: Al caminar, un enemigo DEBE alternar los cuadros [0] y [1] de `enemy1.png` cada 140 ms.
- **FR-004**: Al atacar, un enemigo DEBE mostrar el cuadro [3] (punch) de `enemy1.png` durante su ventana de ataque.
- **FR-005**: Durante el aturdimiento por golpes 1-6, un enemigo DEBE alternar hurt1 (`enemy1.png` [4]) y hurt2 (`enemy1_knockdown.png` [0]) cada 140 ms.
- **FR-006**: En todos los estados, el sprite del enemigo DEBE voltearse horizontalmente (flipX) para mirar hacia Mario.
- **FR-007**: Las hojas de enemigo DEBEN ser opcionales: si `enemy1_knockdown.png` falla se degrada a `enemy1.png` (hurt2→hurt1, airKnockback/lyingDown/gettingUp→cuadro disponible más cercante); si falla `enemy1.png` también, se mantiene el render procedural actual sin errores.
- **FR-008**: Los golpes 1-6 del combo terrestre NO DEBEN desplazar al enemigo (sin retroceso): lo aturden en el sitio durante 0.25 s ±50 ms por golpe (reiniciándose con cada impacto), pausan su IA, cancelan su ataque en curso y no producen hit-stop ni screen shake.
- **FR-009**: El finisher (paso 7), la patada aérea, el empuje en carrera y el ataque especial DEBEN derribar al enemigo con vida > 0: lanzamiento en parábola vertical con retroceso horizontal usando airKnockback1/airKnockback2 alternando, caída a estado tirado (lyingDown) durante 1.5 s, levantamiento (gettingUp) durante ~0.4 s y retorno al combate.
- **FR-010**: Mientras un enemigo esté volando, tirado o levantándose, DEBE ser invulnerable: ignora por completo los nuevos ataques (sin daño, sin reiniciar timers ni alterar la trayectoria).
- **FR-011**: Si la vida del enemigo llega a 0 (incluido el golpe que lo derribaría), DEBE caer y desvanecerse sin ejecutar gettingUp, conservando la remoción de enemigos muertos actual.
- **FR-012**: Al generar cada enemigo, DEBE asignarse salud máxima variable con ~1/3 de probabilidad de ser tanque (vida máxima doble y tinte ligeramente más oscuro, misma escala/velocidad/daño); el resto conserva la vida estándar actual.
- **FR-013**: El HUD superior DEBE mostrar una barra compacta de vida actual vs. vida máxima del último enemigo golpeado (una sola a la vez), actualizada en cada impacto y quedando en 0 tras la muerte hasta el siguiente impacto.
- **FR-014**: El sistema DEBE sintetizar con Web Audio API (sin archivos externos) efectos distintos para: golpes ligeros (hits 1-3), golpes medios (hits 4-6), remate (hit 7), derribo y caída al suelo, patada aérea, empuje en carrera, bloqueo metálico (K), salto (J), daño recibido por el jugador y derrota de un enemigo.
- **FR-015**: La tecla M DEBE alternar silencio/activación del audio al instante, con un indicador visible en el HUD que refleje el estado.
- **FR-016**: Al impactar al enemigo DEBEN dibujarse chispas amarillas/blancas en el punto de impacto; al bloquear frontalmente, chispas azules.
- **FR-017**: Solo los golpes de derribo (FR-009) DEBEN aplicar hit-stop de ~45 ms y un screen shake breve; los golpes normales no producen ninguno de los dos.

### Key Entities

- **Hoja de enemigo** (`enemy1.png`, 1×5): cuadros de combate básicos (idle, caminata, ataque, hurt1) recortados por transparencia y anclados a los pies.
- **Hoja de derribo** (`enemy1_knockdown.png`, 1×5): cuadros de hurt2, lanzamiento aéreo, tirado en el suelo y levantamiento, misma técnica de recorte.
- **Estados del enemigo**: persecución, ataque, aturdimiento (0.25 s por golpe), lanzamiento aéreo, tirado (1.5 s), levantándose (~0.4 s) y muerte.
- **Enemigo con resistencia**: variante estándar vs. tanque (vida doble + tinte oscuro) asignada al generar cada instancia.
- **Indicador de vida (HUD)**: barra actual/máxima del último enemigo golpeado.
- **Efecto de audio sintetizado**: categoría de evento (golpe ligero/medio/remate, derribo, aéreo, empuje, bloqueo, salto, daño propio, derrota) generada por osciladores Web Audio.
- **Efectos de impacto**: chispas (amarillas/blancas/azules), hit-stop (~45 ms) y screen shake (solo derribos).

## Success Criteria

### Measurable Outcomes

- **SC-001**: La caminata enemiga muestra exactamente 2 cuadros alternando a 140 ms ±10 ms durante 30 s, el ataque muestra [3], el aturdimiento alterna hurt1/hurt2 a 140 ms, y el enemigo nunca aparece del revés respecto a Mario (verificación visual en cualquier estado).
- **SC-002**: 6 golpes del combo contra un enemigo producen Δx ≤ 1 px y Δy ≤ 1 px (sin retroceso), con reanudación de la IA a los 0.25 s ±50 ms tras el último impacto; el 7.º golpe (o un especial/aéreo/empuje) inicia el lanzamiento.
- **SC-003**: Con un derribo activo, la vida del enemigo no baja con golpes recibidos durante todo el vuelo + 1.5 s tirado + 0.4 s levantándose (invulnerabilidad verificable); al terminar vuelve a perseguir en ≤ ~0.1 s adicional.
- **SC-004**: De 15 enemigos generados, 3-7 (≈1/3) son tanques con vida doble y tinte oscuro discernible; la barra del HUD refleja cada impacto en el mismo frame.
- **SC-005**: Las 10 categorías de efectos de audio suenan distintas entre sí al reproducirlas en una sesión; M silencia/reactiva sin recargar y el indicador HUD cambia en el mismo frame.
- **SC-006**: Cada derribo muestra hit-stop perceptible (~45 ms) + sacudida de cámara; 6 golpes normales seguidos no producen ni hit-stop ni sacudida; las chispas tienen el color indicado (amarillo/blanco en impacto, azul en bloqueo).
- **SC-007**: `npm run typecheck`, `npm test` y `npm run build` pasan; la suite existente (32 tests) permanece verde y los nuevos comportamientos quedan cubiertos por tests unitarios.

## Assumptions

- La frase truncada «al atacar, usar;» se interpreta como el cuadro [3] (punch) de `enemy1.png`, coherente con el mapeo 1×5 declarado.
- Ambas hojas miden 2688×1512 px (5 celdas de ancho no entero: 537.6 px) → el recorte usa divisiones redondeadas por celda con escaneo alfa, misma técnica aprobada en specs 003/004.
- La escala de los sprites enemigos se calcula para que la altura del recorte coincida con el cuerpo actual del enemigo (68 px basic / 60 px fast), anclando los pies en la línea de suelo; el tinte de tanque es una oscurecimiento perceptible pero ligero (mismo tamaño).
- El enemigo pierde el retroceso horizontal clásico en golpes normales (estado «knockback» actual reemplazado por aturdimiento); el retroceso horizontal solo persiste dentro del lanzamiento de derribo.
- La cadencia de airKnockback1/airKnockback2 durante el vuelo es de 140 ms (misma cadencia que caminata/aturdimiento).
- gettingUp es un cuadro único mostrado estático durante ~0.4 s; lyingDown también es estático durante 1.5 s.
- El dummy congelado aplica el mismo ciclo de estados; su vida se mantiene en mínimo 1 (regla actual) y nunca se remueve de la escena; las oleadas conservan su lógica de generación actual con la variante tanque aleatoria por instancia.
- El hit-stop congela el bucle completo (dt efectivo 0 durante ~45 ms) sin descartar input; el screen shake es un desplazamiento breve del canvas que no afecta la lógica de colisión.
- Chispas = partículas breves (vida < 0.3 s) en el punto de impacto del golpe; el punto de impacto usa la hitbox de colisión existente (no se vuelve a dibujar como rectángulo — Principio III constitucional vigente).
- El indicador de mute M vive en el HUD (junto a VIDA y al indicador de enemigo) y no añade teclas de juego nuevas más allá de M.
- Reglas de combate vigentes sin cambios: hit-confirm (spec 004), ventana de combo 0,7 s, daños por paso (10/20), bloqueo frontal al 30 %, ondas de enemigos, separación y límites de escenario.
- La Constitución v4.0.0 aplica (enmienda CAMBIO MAYOR ratificada durante `/speckit.plan`, decisión Q1=A: sprites PNG de enemigos permitidos con fallback geométrico): sin hitboxes dibujadas (las chispas son partículas de impacto, no hitboxes), lógica confinada a los módulos existentes (`Enemy`, `GameEngine`, `SoundSynth`, `SpriteSheetLoader`, `InputHandler`, `types`), sin etiquetas `<img>/<audio>/<video>` ni red.
