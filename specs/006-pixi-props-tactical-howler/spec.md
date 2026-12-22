# Feature Specification: Render PixiJS con scroll, objetos rompibles, IA táctica y audio Howler

**Feature Branch**: `006-pixi-props-tactical-howler`

**Created**: 2026-12-22

**Status**: Draft

**Input**: User description: "Transformar la presentación visual y sonora del juego integrando PixiJS, escenario con scroll lateral, objetos rompibles, IA táctica y audio real con Howler.js:

1. Renderizado visual con PixiJS (pixi.js):
   - Migrar el dibujado a PixiJS (WebGL) ordenado por profundidad en eje Y (Z-sorting), manteniendo todos los sprites y animaciones actuales de Mario y los enemigos.
   - Cargar el fondo urbano (/sprites/bg_street.png) con desplazamiento lateral por zonas y mostrar una señal parpadeante de "GO ->" cuando se derrote a los enemigos de la zona actual.
   - Agregar iluminación cálida ambiental en las farolas y partículas dinámicas de impacto.

2. Objetos rompibles y curación (/sprites/props.png):
   - Cargar /sprites/props.png (1x4: [0] bote sano, [1] bote roto, [2] caja de madera, [3] pollo de curación) y distribuir botes y cajas por el escenario.
   - Al golpear un bote o caja con cualquier ataque de Mario, reproducir sonido de impacto, mostrar el sprite roto/partículas y soltar el pollo de curación que restaura salud al tocarlo.

3. Combate pegajoso e IA Táctica:
   - Reducir el desplazamiento horizontal de los enemigos al recibir los golpes de derribo (hit 7, patada aérea, empuje) para que caigan dentro de la pantalla sin salir volando lejos.
   - Mejorar la IA enemiga: máximo 2 enemigos atacan de frente a la vez; los demás rodean a Mario o buscan flanquearlo sin amontonarse.

4. Música y Sonido real con Howler.js (howler):
   - Instalar y usar Howler.js para reproducir música de fondo en bucle (/audio/bgm_street.mp3) desde la primera interacción del jugador y efectos reales de golpe ligero (/audio/punch_light.mp3), golpe pesado (/audio/punch_heavy.mp3) y rotura de objetos (/audio/break_crate.mp3), manteniendo la tecla M para silenciar y un fallback de audio si algún archivo aún no está en public/audio/."

## User Scenarios & Testing

### User Story 1 - Render PixiJS, fondo con scroll y señal GO (Priority: P1)

Como jugador, quiero que el juego se renderice con PixiJS (WebGL) sobre el fondo urbano `bg_street.png` con desplazamiento lateral por zonas y una señal "GO ->" parpadeante al limpiar la zona, manteniendo intactas todas las animaciones actuales de Mario y los enemigos.

**Why this priority**: Es la base visual de toda la feature (props, iluminación y partículas se dibujan en el mismo renderizador) y prerequisito de las demás historias a nivel de render; además aporta el valor visible inmediato (escena con scroll).

**Independent Test**: Jugar una oleada observando → actores ordenados por profundidad Y (Z-sorting), fondo desplazándose con la cámara, señal GO parpadeando al derrotar la zona; con WebGL no disponible, el juego sigue jugable con el render actual.

**Acceptance Scenarios**:

1. **Given** el juego arrancado con WebGL disponible, **When** se renderiza cualquier frame, **Then** Mario, enemigos y props se ordenan por su `groundY` (Z-sorting en eje Y) y todos los sprites/animaciones actuales se mantienen: caminata 2 cuadros @140 ms, ataque [3], hurt1/hurt2, flipX hacia Mario, tinte de tanque, hit-stop, screen shake y chispas.
2. **Given** una zona con enemigos vivos, **When** Mario se mueve lateralmente, **Then** la cámara hace scroll siguiéndolo dentro de los límites de la zona actual y `bg_street.png` se desplaza con ella.
3. **Given** todos los enemigos de la zona actual derrotados, **When** se procesa la limpieza de la oleada, **Then** aparece una señal parpadeante "GO ->" indicando el camino al siguiente sector; al cruzar a la siguiente zona la señal desaparece.
4. **Given** farolas presentes en el fondo, **When** se renderiza la escena, **Then** se muestra una iluminación cálida ambiental (resplandor) en las farolas, y cada impacto del jugador genera partículas dinámicas en el render.
5. **Given** PixiJS/WebGL no está disponible o falla al inicializar, **When** el juego arranca, **Then** degrada al renderizador Canvas 2D actual sin bloquear el juego (mismo criterio de degradación que los sprites).
6. **Given** `bg_street.png` ausente o corrupta, **When** se carga el fondo, **Then** se usa el fondo geométrico actual sin errores.

---

### User Story 2 - Combate pegajoso e IA táctica (Priority: P1)

Como jugador, quiero que los derribos no lancen a los enemigos fuera de la pantalla y que como máximo 2 enemigos ataquen de frente a la vez mientras el resto rodea o flanquea a Mario sin amontonarse, para que el combate sea legible y táctico.

**Why this priority**: Son reglas puras de gameplay de alto valor, testeables con unit tests sin necesidad del render nuevo, y corrigen problemas de legibilidad del combate actual (enemigos que salen volando, amontonamiento).

**Independent Test**: Tests unitarios (≤2 atacantes simultáneos, flanqueo con separación mínima, tope de distancia de derribo) + sesión de juego en la que ningún enemigo derribado sale de los límites visibles.

**Acceptance Scenarios**:

1. **Given** un enemigo con vida > 0 recibe un derribo (finisher, patada aérea, empuje o especial), **When** vuela, **Then** su retroceso horizontal está reducido/acotado y aterriza dentro de los límites visibles del escenario, sin salir volando lejos.
2. **Given** 3 o más enemigos vivos en alcance de Mario, **When** se actualiza su IA, **Then** como máximo 2 están en estado de ataque frontal simultáneamente.
3. **Given** enemigos sin slot de ataque, **When** se reposicionan, **Then** rodean a Mario buscando flanquearlo por los costados (izquierda/derecha) respetando la separación mínima entre enemigos, sin amontonarse.
4. **Given** un enemigo atacante sale de combate (aturdido, derribado o muerto), **When** queda un hueco en los slots, **Then** otro enemigo en espera puede ocuparlo.
5. **Given** el derribo ya existente (parábola, lying 1.5 s, gettingUp 0.4 s, invulnerabilidad), **When** se compara con la spec 005, **Then** el ciclo de vida completo se conserva sin cambios; solo se reduce el desplazamiento horizontal.

---

### User Story 3 - Objetos rompibles y pollo de curación (Priority: P2)

Como jugador, quiero encontrar botes y cajas por el escenario que pueda romper con cualquier ataque para que suelten pollos de curación que me devuelvan salud al tocarlos.

**Why this priority**: Contenido nuevo que añade recompensa y exploración; depende del render de US1 para los sprites pero es independiente del audio real (US4) y de la IA (US2).

**Independent Test**: Golpear un bote → suena la ruptura, muestra el sprite roto y suelta un pollo; tocar el pollo → la vida sube; golpear una caja → partículas + pollo; con `props.png` ausente → degradación geométrica sin errores.

**Acceptance Scenarios**:

1. **Given** botes y cajas distribuidos por las zonas del escenario, **When** se renderizan, **Then** usan los cuadros de `props.png` (1×4: [0] bote sano, [2] caja) recortados por transparencia y anclados al suelo.
2. **Given** un bote o una caja, **When** recibe cualquier ataque de Mario, **Then** suena el sonido de ruptura, se muestran partículas de impacto, el bote pasa a su cuadro roto [1] (o la caja, sin cuadro roto, se elimina con partículas) y se suelta un pollo de curación [3].
3. **Given** un pollo en el suelo, **When** Mario lo toca, **Then** recupera salud (sin exceder su vida máxima) y el pollo desaparece.
4. **Given** un bote ya roto, **When** recibe nuevos golpes, **Then** no tiene efecto (inerte, sin sonido ni pollo).
5. **Given** `props.png` ausente o corrupta, **When** se carga, **Then** los props usan representación geométrica de respaldo (rectángulos) sin bloquear el juego.

---

### User Story 4 - Música y sonido real con Howler.js (Priority: P3)

Como jugador, quiero música de fondo en bucle y efectos reales de golpe ligero, golpe pesado y rotura de objetos reproducidos con Howler.js desde la primera interacción, manteniendo la tecla M para silenciar y un fallback al audio sintetizado si falta algún archivo.

**Why this priority**: Pulido sonoro que no altera reglas de juego; puede validarse sobre cualquier historia anterior y requiere decisión de enmienda constitucional (se resuelve en plan).

**Independent Test**: Primera interacción → BGM en bucle; provocar golpe ligero/pesado/rotura → suenan los mp3 si existen en `public/audio/` o caen al synth si faltan; pulsar M → silencia Howler y el synth al instante con el indicador del HUD.

**Acceptance Scenarios**:

1. **Given** el juego en marcha, **When** ocurre la primera interacción del jugador (tecla o clic), **Then** `/audio/bgm_street.mp3` inicia reproducida en bucle con Howler.
2. **Given** los archivos presentes en `public/audio/`, **When** ocurre un golpe ligero, un golpe pesado (remate) o la rotura de un objeto, **Then** Howler reproduce `punch_light.mp3`, `punch_heavy.mp3` y `break_crate.mp3` respectivamente.
3. **Given** un archivo ausente, corrupto o con error de carga, **When** intenta reproducirse, **Then** se usa el efecto sintetizado equivalente de `SoundSynth` como fallback, sin errores en consola ni eventos quedándose en silencio.
4. **Given** el juego con audio activo, **When** se pulsa la tecla M, **Then** se silencian a la vez Howler y la síntesis al instante (también en pausa) y el indicador del HUD refleja el estado en el mismo frame.
5. **Given** los efectos no cubiertos por archivos reales (medios, derribo, bloqueo, salto, daño propio, derrota), **When** ocurren, **Then** siguen generándose por síntesis Web Audio como hasta ahora.

---

### Edge Cases

- WebGL no disponible, bloqueado o contexto perdido → el juego degrada al renderizador Canvas 2D actual y sigue siendo jugable; recuperación no requerida (recargar basta).
- `bg_street.png` no carga → fondo geométrico actual (cielo/edificios/suelo) sin errores; la cámara y las zonas siguen funcionando.
- `props.png` no carga → props geométricos (rectángulos) con la misma lógica de ruptura; el pollo también degrada a un rectángulo de respaldo.
- Un archivo de audio de `public/audio/` no existe aún (directorio recién creado o incompleto) → fallback al sintetizado correspondiente, sin reintentos bloqueantes.
- El navegador bloquea el autoplay → el BGM arranca únicamente con la primera interacción del jugador (mismo desbloqueo actual de AudioContext).
- M pulsado antes de la primera reproducción → el estado queda silenciado y el BGM/efectos no suenan al desbloquear; el indicador se actualiza igualmente.
- El jugador toca un pollo con la vida ya llena → el pollo se consume igualmente (sin efecto visible) para no dejar entidades huérfanas.
- La caja no tiene cuadro roto en `props.png` → se elimina con partículas en lugar de mostrar un estado roto.
- Un bote roto recibe golpes posteriores → sin efecto (inerte).
- Más de 2 enemigos quieren atacar a la vez → solo 2 slots frontales; el resto espera o flanquea; si un atacante entra en stagger/air/lying/muerte, libera su slot en ese frame.
- El dummy de práctica (congelado) no compite por slots de ataque (no ataca); su vida mínima 1 y su ciclo de estados se conservan.
- Un enemigo derribado aterriza cerca del borde de la zona → el tope de retroceso garantiza aterrizaje dentro de los límites visibles; el clamp actual de escenario se mantiene.
- Señal GO visible cuando aún quedan enemigos no removidos en la zona (muertos pendientes de remoción) → la señal se calcula sobre la oleada de la zona ya derrotada (sin enemigos vivos), no sobre el array crudo.
- BGM y efectos Howler durante hit-stop → el audio no se congela (el hit-stop solo detiene la lógica de actualización).
- Reglas existentes sin cambios: hit-confirm, ventana de combo, daños por paso, bloqueo frontal al 30 %, tanques, HUD de enemigo, hit-stop/shake en derribos, separación de enemigos, ondas y límites de escenario.

## Requirements

### Functional Requirements

**Render PixiJS, fondo y scroll (US1)**

- **FR-001**: El renderizado del juego DEBE realizarse con PixiJS (WebGL) ordenando todos los actores (Mario, enemigos, props) por profundidad en el eje Y (`groundY` creciente, Z-sorting), conservando íntegramente los sprites y animaciones actuales: hojas y recortes existentes, cadencias (caminata 140 ms, hurt1/hurt2, ataque [3]), flipX hacia Mario, tinte de tanque, hit-stop, screen shake y chispas de impacto.
- **FR-002**: El fondo urbano `/sprites/bg_street.png` DEBE cargarse y desplazarse lateralmente con la cámara, la cual DEBE seguir a Mario dentro de los límites de la zona actual (scroll por zonas).
- **FR-003**: Cuando se derrote a todos los enemigos de la zona actual, DEBE mostrarse una señal parpadeante "GO ->" indicando el avance; la señal DEBE desaparecer al cruzar a la siguiente zona.
- **FR-004**: La escena DEBE incluir iluminación cálida ambiental en las farolas del fondo y partículas dinámicas de impacto en el render (las chispas existentes integradas al pipeline Pixi).
- **FR-005**: Si PixiJS/WebGL no está disponible o falla al inicializar, el juego DEBE degradar al renderizador Canvas 2D actual sin bloquear; si `bg_street.png` falla, DEBE usarse el fondo geométrico actual.

**Combate pegajoso e IA táctica (US2)**

- **FR-006**: El desplazamiento horizontal de los enemigos durante el vuelo del derribo (finisher, patada aérea, empuje, especial) DEBE reducirse/acotarse para que el aterrizaje ocurra dentro de los límites visibles del escenario, sin salir volando lejos; el resto del ciclo de derribo (parábola, lying, gettingUp, invulnerabilidad) se conserva.
- **FR-007**: Como máximo 2 enemigos DEBEN estar en estado de ataque frontal contra Mario simultáneamente.
- **FR-008**: Los enemigos sin slot de ataque DEBEN rodear a Mario buscando flanquearlo por los costados, respetando la separación mínima entre enemigos (sin amontonarse); cuando un atacante salga de combate (aturdido, derribado o muerto), DEBE liberarse su slot para que otro enemigo pueda ocuparlo.

**Objetos rompibles y curación (US3)**

- **FR-009**: DEBE cargarse `/sprites/props.png` (1 fila × 4 columnas: [0] bote sano, [1] bote roto, [2] caja de madera, [3] pollo de curación) con recorte por bounding box de transparencia, y distribuir botes y cajas por las zonas del escenario.
- **FR-010**: Al golpear un bote o una caja con cualquier ataque de Mario, DEBE reproducirse el sonido de ruptura, DEBEN mostrarse partículas, el bote DEBE pasar a su cuadro roto [1] (la caja, sin cuadro roto, DEBE eliminarse con partículas) y DEBE soltarse un pollo de curación [3].
- **FR-011**: El pollo de curación, al ser tocado por Mario, DEBE restaurar salud (sin exceder la vida máxima) y desaparecer; un bote ya roto DEBE quedar inerte ante nuevos golpes.
- **FR-012**: Si `props.png` ausente o corrupta, los props DEBEN degradar a representación geométrica de respaldo sin bloquear el juego.

**Música y sonido real con Howler.js (US4)**

- **FR-013**: DEBE instalarse Howler.js (`howler`) para reproducir música de fondo `/audio/bgm_street.mp3` en bucle desde la primera interacción del jugador.
- **FR-014**: Howler DEBE reproducir efectos reales: `/audio/punch_light.mp3` (golpe ligero), `/audio/punch_heavy.mp3` (golpe pesado/remate) y `/audio/break_crate.mp3` (rotura de objetos).
- **FR-015**: Si algún archivo de audio está ausente o falla al cargar, DEBE usarse como fallback el efecto sintetizado equivalente de `SoundSynth` (sin errores en consola); los efectos no cubiertos por archivos reales siguen 100 % sintetizados.
- **FR-016**: La tecla M DEBE silenciar/reactivar a la vez Howler y la síntesis de `SoundSynth` al instante (también con el juego en pausa), manteniendo el indicador del HUD.

### Key Entities

- **Zona de escenario**: sector del escenario con sus propios límites de cámara, fondo desplazable y oleada de enemigos; avanza mediante la señal GO.
- **Señal GO**: indicador parpadeante mostrado al derrotar la oleada de la zona actual; desaparece al cruzar de zona.
- **Prop**: objeto interactuable del escenario con estados `sano` (bote [0] / caja [2]), `roto` (bote [1]) y `destruido` (caja eliminada); distribuido por zonas.
- **Pollo de curación**: entidad soltada por un prop destruido al recibir un ataque; al ser tocada restaura salud y se elimina.
- **Slots de ataque enemigos**: cupo frontal limitado (2) de la IA táctica; los enemigos sin cupo ejecutan flanqueo manteniendo separación mínima.
- **Clip de audio (Howler)**: archivo MP3 opcional (`bgm_street`, `punch_light`, `punch_heavy`, `break_crate`) con emparejamiento a un efecto sintetizado de respaldo.
- **Renderizador**: backend de dibujo PixiJS/WebGL con Z-sorting por `groundY`; degrada al Canvas 2D actual si WebGL no está disponible.

## Success Criteria

### Measurable Outcomes

- **SC-001**: `npm run typecheck`, `npm test` y `npm run build` pasan; la suite existente (44 tests) permanece verde y los nuevos comportamientos lógicos (slots de IA, tope de derribo, estados de props, fallback de audio) quedan cubiertos por tests unitarios.
- **SC-002**: En cualquier frame con WebGL activo, el orden de dibujo respeta `groundY` creciente y todas las animaciones actuales se ven idénticas (caminata 2 cuadros @140 ms ±10, ataque [3], hurt1/hurt2, flipX, tinte tanque); el juego sostiene ~60 fps durante 60 s de juego.
- **SC-003**: En una sesión con 15 enemigos, 0 derribos aterrizan fuera de los límites visibles del escenario; la señal "GO ->" aparece en el frame siguiente a la derrota del último enemigo vivo de la zona, parpadea y desaparece al cruzar de zona.
- **SC-004**: Con 4+ enemigos vivos, en ningún frame hay más de 2 enemigos en estado de ataque frontal (verificable instrumentando la lógica de IA en tests); los enemigos sin cupo se reposicionan a los costados manteniendo la separación mínima (≥ 42 px) sin solaparse.
- **SC-005**: Destruir 10 props suelta 10 pollos; tocar cada pollo incrementa la vida en la cantidad de curación hasta el tope (nunca lo excede); 0 errores de carga de `props.png`.
- **SC-006**: El BGM entra en bucle con la primera interacción; con los 3 MP3 presentes, golpe ligero/pesado/rotura suenan con sus archivos (distinguibles de los sintetizados); al retirar un archivo, ese evento cae al sintetizado sin errores; M silencia Howler y synth en el mismo frame.
- **SC-007**: 60 s de juego sin errores en consola con WebGL activo; con WebGL desactivado, el juego arranca y sigue jugable con el renderizador Canvas 2D de respaldo.

## Assumptions

- **Enmienda constitucional requerida (CAMBIO MAYOR)**: la feature entra en conflicto con la Constitución v4.0.0 vigente — Principio I (render exclusivo Canvas 2D → PixiJS/WebGL), Principio II (sonido solo sintetizado en `SoundSynth` sin archivos → Howler + MP3), Principio III (fondo geométrico y solo sprites PNG de protagonista/enemigos → `bg_street.png` como fondo y `props.png` como nuevo asset) y Principio IV (enumeración de clases; podrían requerirse módulos nuevos de render/props/audio). La enmienda (v5.0.0) DEBE detallarse y ratificarse durante `/speckit.plan`, siguiendo el precedente de la v4.0.0 ratificada en la spec 005.
- El escenario se divide en ~3 zonas secuenciales con scroll lateral; cada zona tiene una oleada de enemigos y la cámara se limita a los bordes de la zona actual (plan fija el número exacto).
- La reducción del retroceso de derribo se logra con un factor (~50 %) y/o un tope de distancia de vuelo que garantice aterrizaje dentro de los límites visibles; el valor exacto lo fija el plan (FR-006).
- Slots de IA = 2 constantes; enemigos en stagger/air/lying/gettingUp o muertos no ocupan cupo; el flanqueo elige costado izquierdo/derecho respecto a Mario con separación ≥ `ENEMY_SEPARATION` actual (42 px).
- Curación del pollo: +30 HP por pollo (tope `maxHealth`); se consume al tocarlo aunque la vida esté llena.
- El bote roto [1] permanece como resto inerte en el suelo; la caja no tiene cuadro roto en la hoja → se elimina con partículas.
- `props.png` (2688×1512, 1×4 → celdas de 672×1512) y `bg_street.png` (2688×1512) usan la misma técnica de recorte/muestreo por transparencia que las hojas existentes; el fondo se replica horizontalmente para cubrir el ancho de cada zona.
- BGM en bucle con volumen moderado (~0.4) y SFX con volumen ~0.6; el arranque del BGM usa el mismo desbloqueo de primera interacción (keydown/pointerdown) que hoy tiene `SoundSynth`.
- `punch_light.mp3` cubre los golpes ligeros (hits 1-3) y `punch_heavy.mp3` el remate (hit 7); los golpes medios (4-6), derribo, patada aérea, empuje, bloqueo, salto, daño propio y derrota siguen sintetizados (solo se especificaron 3 archivos SFX reales).
- El directorio `public/audio/` aún no existe: los FR-013..FR-015 deben funcionar desde el primer momento con fallback al sintetizado hasta que se añadan los MP3.
- Las chispas, hit-stop y screen shake de la spec 005 se conservan tal cual, solo migran de dibujo al pipeline Pixi; las hitboxes de ataque siguen sin dibujarse (cláusula vigente de la Constitución).
- Tests: lógica pura (slots de IA, tope de derribo, máquina de estados de props, emparejamiento de fallback de audio) con vitest; sin tests de WebGL/DOM (precedente de specs 003-005).
- El orden de implementación recomendado es US1 → US2 → US3 → US4 (US2 es lógica pura independiente del render; US3 depende del render de US1; US4 es pulido sonoro con enmienda).
