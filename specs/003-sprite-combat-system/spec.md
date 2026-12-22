# Feature Specification: Sprites del protagonista y sistema de combate estilo Final Fight

**Feature Branch**: `003-sprite-combat-system`

**Created**: 2026-12-17

**Status**: Draft

**Input**: User description: "Integrar los sprite sheets transparentes del protagonista Mario (public/sprites/mario_combat1.png y public/sprites/mario_combat2.png) e implementar el sistema de combate completo estilo Final Fight:

1. Carga y recorte inteligente de sprites:
   - Cargar /sprites/mario_combat1.png (2 filas x 5 columnas: [0] idle, [1] walk, [2] block, [3] punch1, [4] punch2, [5] uppercut, [6] knee, [7] midKick, [8] highKick, [9] finisher) y /sprites/mario_combat2.png (1 fila x 5 columnas: [0] run, [1] dashShove, [2] jump, [3] jumpKick, [4] hurt).
   - Detectar automáticamente los límites visibles (bounding box no transparente) de cada sprite en la cuadrícula y anclar siempre el centro inferior (los pies) a la posición del suelo del jugador para evitar desplazamientos o saltos visuales entre frames.
   - Voltear el sprite horizontalmente (flipX) cuando el jugador mire a la izquierda, mantener una sombra ovalada semitransparente en el suelo durante los saltos y usar el rectángulo anterior solo como fallback si las imágenes fallan al cargar.

2. Nuevas mecánicas de combate y movimiento:
   - Combo terrestre de 7 hits: al pulsar ataque repetidamente dentro de una ventana de tiempo, encadenar en orden: 1) punch1, 2) punch2, 3) uppercut, 4) knee, 5) midKick, 6) highKick, 7) finisher. El 7mo golpe debe hacer mayor daño y aplicar un fuerte retroceso (knockback) al enemigo.
   - Patada aérea (Jump Kick): al pulsar ataque mientras está en el aire, cambiar al sprite jumpKick con una hitbox activa hacia adelante hasta aterrizar.
   - Empuje en carrera (Dash Shove): al pulsar ataque mientras corre, ejecutar un placaje hacia adelante usando el sprite dashShove que golpea y empuja enemigos en su trayectoria.
   - Bloqueo (Guard): asignar una tecla de bloqueo (por ejemplo Shift o K) que active la postura block, reduciendo el daño frontal recibido e impidiendo el retroceso por golpes enemigos."

**Depende de**: [spec 001 — Prototipo Beat 'em Up 2.5D](../001-beat-em-up-prototype/spec.md) y [spec 002 — Mecánicas de combate y movimiento](../002-combat-movement-mechanics/spec.md). Esta funcionalidad reemplaza el combo de 3 golpes de la tecla Z del prototipo base y requiere el estado de correr (doble toque) de la spec 002 para el placaje en carrera; su integración deberá reconciliar los requisitos de ambas especificaciones.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Combo terrestre de 7 golpes con finisher (Priority: P1)

En el suelo, al pulsar la tecla de golpe repetidamente dentro de una ventana de
tiempo, el personaje encadena en orden punch1 → punch2 → uppercut → knee →
midKick → highKick → finisher. El séptimo golpe (finisher) causa bastante más
daño que los anteriores y empuja fuertemente al enemigo golpeado. Si deja de
pulsar hasta que la ventana expira, la siguiente pulsación vuelve a empezar por
punch1.

**Why this priority**: Es el núcleo del combate: reemplaza el combo de 3 golpes
del prototipo base y define el ritmo de todas las demás mecánicas nuevas. Sin
una cadena de golpes clara y con un final satisfactorio, ni el placaje ni la
patada aérea tienen un estándar de referencia; además es jugable y verificable
por sí sola, incluso sin sprites (con el dibujo de respaldo).

**Independent Test**: Con un enemigo a distancia de golpe en el suelo, pulsar
golpe 7 veces dentro de la ventana y comprobar el orden de las 7 poses, que el
finisher quita al menos el doble de vida que el primer golpe y que el enemigo
retrocede claramente más que con un golpe normal; dejar pasar la ventana y
comprobar que la siguiente pulsación empieza de nuevo por punch1.

**Acceptance Scenarios**:

1. **Given** el jugador en el suelo sin combo activo, **When** pulsa la tecla de
   golpe, **Then** ejecuta punch1 y se abre la ventana del combo.
2. **Given** punch1 ejecutado y la ventana aún abierta, **When** pulsa la tecla
   de golpe otra vez, **Then** ejecuta punch2; repitiendo, la cadena avanza en
   el orden uppercut → knee → midKick → highKick → finisher hasta completar los
   7 golpes.
3. **Given** una cadena en curso, **When** transcurre la ventana de tiempo sin
   pulsar golpe, **Then** el combo se cancela y la siguiente pulsación ejecuta
   punch1 (inicio de una nueva cadena).
4. **Given** el finisher conectando con un enemigo, **Then** causa al menos el
   doble del daño de un golpe normal y aplica un retroceso fuerte, claramente
   mayor que el de los golpes anteriores de la cadena.
5. **Given** el finisher ejecutado, **When** vuelve a pulsar golpe, **Then**
   comienza una nueva cadena por punch1 (el finisher cierra la cadena y no se
   repite encadenado).
6. **Given** una cadena en curso, **When** el jugador recibe un golpe de un
   enemigo, **Then** la cadena se cancela, se muestra la pose hurt y una nueva
   pulsación empezaría por punch1.
7. **Given** el jugador en el aire o corriendo, **When** pulsa la tecla de
   golpe, **Then** no se ejecuta la cadena terrestre (se resuelve como patada
   aérea o placaje, ver US3).

---

### User Story 2 - Renderizado del protagonista con sprites anclados (Priority: P2)

El protagonista se dibuja con las poses de los dos sprite sheets: idle, walk,
block, punch1, punch2, uppercut, knee, midKick, highKick y finisher del primer
archivo; run, dashShove, jump, jumpKick y hurt del segundo. Cada pose recorta
sus límites visibles dentro de la celda de la cuadrícula y ancla siempre los
pies a la posición del suelo, de modo que no hay desplazamientos ni "saltos"
visuales entre frames. El sprite queda volteado cuando el jugador mira a la
izquierda, la sombra ovalada se mantiene en el suelo durante los saltos y, si
una imagen no llega a cargar, el personaje se dibuja con el rectángulo
geométrico anterior sin que el juego se rompa.

**Why this priority**: Es la base visual de todas las mecánicas nuevas (cada
golpe, el bloqueo o la carrera tienen su pose), pero no bloquea la lógica de
combate: el combo y el resto de mecánicas son jugables con el dibujo de
respaldo, por lo que puede desarrollarse y probarse como un incremento
independiente.

**Independent Test**: Iniciar partida con los dos PNG disponibles y comprobar
que cada estado muestra su pose; recorrer varias secuencias (caminar, combo,
saltar) verificando que los pies no se desplazan entre frames; mirar a la
izquierda y comprobar el volteo; bloquear temporalmente el acceso a un PNG y
comprobar que el juego sigue jugable con rectángulos.

**Acceptance Scenarios**:

1. **Given** los dos sprite sheets accesibles, **When** inicia la partida,
   **Then** el jugador se dibuja con la pose correspondiente a su estado actual
   (idle, walk, run, jump, hurt, etc.).
2. **Given** cualquier secuencia de al menos 15 frames (caminar, cadena de
   golpes, salto con subida y bajada), **When** se observan frames
   consecutivos, **Then** los pies del sprite permanecen anclados a la posición
   del suelo sin desplazamientos ni saltos visuales entre frames.
3. **Given** el jugador mirando a la derecha, **When** cambia de dirección y
   mira a la izquierda, **Then** el sprite aparece volteado horizontalmente
   mientras dure esa orientación.
4. **Given** el jugador en el aire (salto o patada aérea), **Then** la sombra
   ovalada semitransparente permanece visible en el suelo durante todo el
   vuelo.
5. **Given** cualquiera de los dos PNG inaccesible o corrupto, **When** se
   inicia la partida o se cambia de estado, **Then** el jugador se dibuja con
   el rectángulo geométrico anterior como fallback y el juego sigue siendo
   jugable.
6. **Given** el jugador corriendo o recibiendo daño, **Then** se muestran las
   poses run y hurt del segundo sprite sheet.
7. **Given** el jugador bloqueando, **Then** se muestra la pose block del
   primer sprite sheet.

---

### User Story 3 - Patada aérea y placaje en carrera (Priority: P3)

Al pulsar golpe en el aire el personaje cambia a la pose jumpKick con una
hitbox activa hacia adelante que daña a los enemigos que toca hasta que aterriza.
Al pulsar golpe mientras corre, ejecuta un placaje hacia adelante con la pose
dashShove que golpea y empuja a todos los enemigos de su trayectoria.

**Why this priority**: Añade profundidad al movimiento ya existente (el salto de
la spec 001 y la carrera de la spec 002) y es independiente del combo terrestre:
cada mecánica se puede probar por separado con su tecla y su sprite. Requiere el
estado de correr de la spec 002, de la que depende este feature.

**Independent Test**: Saltar y pulsar golpe en el aire, comprobar la pose
jumpKick, que un enemigo bajo el jugador recibe daño y que al aterrizar la
hitbox desaparece; activar la carrera con doble toque, pulsar golpe y comprobar
el placaje con daño y empuje en la trayectoria.

**Acceptance Scenarios**:

1. **Given** el jugador en el aire, **When** pulsa la tecla de golpe, **Then**
   cambia al sprite jumpKick y activa una hitbox hacia adelante.
2. **Given** el jumpKick activo, **When** la hitbox alcanza a un enemigo,
   **Then** ese enemigo recibe daño (una sola vez durante el salto).
3. **Given** el jumpKick activo, **When** el jugador aterriza, **Then** la
   hitbox se desactiva en el aterrizaje y el jugador vuelve al estado
   terrestre normal.
4. **Given** el jugador corriendo, **When** pulsa la tecla de golpe, **Then**
   ejecuta el placaje hacia adelante con el sprite dashShove.
5. **Given** un placaje en curso con uno o varios enemigos en la trayectoria,
   **Then** cada enemigo alcanzado recibe daño y es empujado hacia adelante.
6. **Given** un placaje en curso, **When** termina su duración o el jugador
   deja de correr, **Then** el jugador vuelve al estado normal sin hitbox
   activa.
7. **Given** el jugador sin estado de carrera (caminando o quieto), **When**
   pulsa golpe en el suelo, **Then** no se ejecuta placaje (se resuelve como
   combo terrestre, ver US1).

---

### User Story 4 - Bloqueo frontal con la tecla K (Priority: P4)

Al mantener pulsada la tecla K en el suelo el personaje adopta la postura block:
los golpes que llegan por el frente causan solo un 30% de su daño normal y no
empujan al jugador; los golpes por la espalda siguen siendo completos. En el
aire la tecla no tiene efecto, y pulsar golpe mientras se bloquea cancela la
guarda y ejecuta punch1.

**Why this priority**: Añade defensa táctica al combate, pero no es necesaria
para disfrutar del combo, los sprites o los golpes aéreos: puede implementarse y
validarse por separado sobre el combate ya funcional.

**Independent Test**: Con un enemigo frente al jugador, bloquear con K mientras
el enemigo ataca y comprobar que el daño recibido es como máximo el 30% del
normal y que el jugador no retrocede; repetir con el enemigo a la espalda y
comprobar daño completo con retroceso; pulsar K en el aire y comprobar que no
hay bloqueo.

**Acceptance Scenarios**:

1. **Given** el jugador en el suelo, **When** mantiene pulsada la tecla K,
   **Then** adopta la postura block y muestra la pose block.
2. **Given** el jugador bloqueando y un enemigo atacándole de frente, **When**
   conecta el golpe enemigo, **Then** el jugador recibe como máximo el 30% del
   daño base y no sufre retroceso.
3. **Given** el jugador bloqueando y un enemigo atacándole por la espalda,
   **When** conecta el golpe enemigo, **Then** recibe el 100% del daño con el
   retroceso normal.
4. **Given** el jugador bloqueando, **When** pulsa la tecla de golpe (Z),
   **Then** se cancela la guarda y se ejecuta punch1.
5. **Given** el jugador en el aire, **When** pulsa K, **Then** no se activa
   ningún bloqueo ni cambio de postura.
6. **Given** el jugador bloqueando, **When** pulsa la tecla de especial (C),
   **Then** se cancela la guarda y el especial se ejecuta según las reglas de
   la spec 001.
7. **Given** el jugador bloqueando, **When** suelta K, **Then** sale de la
   postura block y vuelve al estado normal.

---

### Edge Cases

- Fallo de carga de uno o ambos PNG (404, red o formato inválido): fallback
  inmediato al rectángulo geométrico, sin pantalla en blanco ni estados
  bloqueados; la partida sigue siendo jugable.
- Celdas de ancho no entero en la cuadrícula (2688/5 = 537,6 px): el recorte
  debe redondear los límites de celda sin cortar poses vecinas ni mezclar
  píxeles de celdas contiguas.
- Pose cuyo bounding box toca el borde de su celda: se respeta el contenido
  visible completo de esa celda sin invadir la siguiente.
- Pulsaciones de golpe más rápidas que la duración de cada pose: la cadena
  avanza según la ventana de tiempo, sin saltar pasos ni atascarse en una pose.
- Expiración de la ventana a mitad de cadena: la siguiente pulsación empieza
  por punch1.
- Recibir daño durante la cadena: la cadena se cancela y se muestra hurt.
- Enemigo derrotado por el finisher: el knockback no debe producir errores si
  el enemigo ya no es golpeable.
- Knockback del finisher con el enemigo contra el borde del escenario: el
  enemigo se detiene en el límite sin salir del área jugable.
- jumpKick que termina justo al aterrizar: la hitbox se desactiva en el mismo
  frame del aterrizaje (nunca daña estando en el suelo).
- Varios enemigos en la trayectoria del placaje: todos reciben daño y
  retroceso en la misma ejecución.
- Placaje contra el borde del escenario: el jugador se detiene en el límite
  sin salir del área jugable.
- Bloqueo con un enemigo al frente y otro a la espalda atacando a la vez: solo
  se reduce el daño frontal; el golpe por la espalda aplica completo.
- Golpe enemigo durante el jumpKick: no hay bloqueo en el aire, el jugador
  recibe daño completo y muestra hurt.
- K mantenido al perder el foco de la ventana: la guarda se libera (regla de
  perdida de foco de la spec 001).
- K mantenido durante la animación del especial o de un golpe: el estado de
  ataque tiene prioridad; la guarda solo se evalúa cuando no hay un ataque en
  curso y se resuelve al soltar o pulsar Z/C (ver US4).
- Reinicio de partida: el combo, la guarda y los estados vuelven a su valor
  inicial; los sprites ya cargados se reutilizan.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El juego DEBE cargar el sprite sheet `public/sprites/mario_combat1.png`
  (cuadrícula de 2 filas × 5 columnas con las poses [0] idle, [1] walk,
  [2] block, [3] punch1, [4] punch2, [5] uppercut, [6] knee, [7] midKick,
  [8] highKick, [9] finisher) y `public/sprites/mario_combat2.png` (1 fila ×
  5 columnas: [0] run, [1] dashShove, [2] jump, [3] jumpKick, [4] hurt).
- **FR-002**: Para cada celda de la cuadrícula, el juego DEBE detectar
  automáticamente los límites visibles (bounding box de píxeles no
  transparentes) y anclar el centro inferior (los pies) de la pose a la
  posición del suelo del jugador, evitando desplazamientos o saltos visuales
  entre frames.
- **FR-003**: El juego DEBE voltear el sprite horizontalmente (flipX) cuando el
  jugador mire a la izquierda y restaurarlo al volver a mirar a la derecha.
- **FR-004**: Durante los saltos DEBE mantenerse visible una sombra ovalada
  semitransparente en la posición del suelo del jugador.
- **FR-005**: Si las imágenes fallan al cargar, el juego DEBE dibujar al
  protagonista con el rectángulo geométrico anterior como fallback, sin impedir
  el resto del juego.
- **FR-006**: Al pulsar la tecla de golpe repetidamente en el suelo dentro de
  una ventana de tiempo, el juego DEBE encadenar en orden punch1 → punch2 →
  uppercut → knee → midKick → highKick → finisher (7 golpes).
- **FR-007**: Al expirar la ventana de tiempo sin pulsar golpe, la cadena DEBE
  cancelarse y una nueva pulsación DEBE empezar por punch1; el finisher CIERRA
  la cadena y la siguiente pulsación inicia una nueva.
- **FR-008**: El séptimo golpe (finisher) DEBE causar al menos el doble del
  daño de un golpe normal y aplicar un fuerte retroceso (knockback) al enemigo
  golpeado, claramente mayor que el retroceso de los golpes anteriores.
- **FR-009**: Al pulsar la tecla de golpe mientras el jugador está en el aire,
  el juego DEBE cambiar al sprite jumpKick con una hitbox activa hacia adelante
  hasta aterrizar; al aterrizar la hitbox DEBE desactivarse. Cada enemigo DEBE
  poder ser golpeado como máximo una vez por salto.
- **FR-010**: Al pulsar la tecla de golpe mientras el jugador corre, el juego
  DEBE ejecutar un placaje hacia adelante con el sprite dashShove que golpea y
  empuja a los enemigos situados en su trayectoria durante la ejecución.
- **FR-011**: La tecla K DEBE activar la postura block mientras se mantenga
  pulsada y el jugador esté en el suelo, reduciendo el daño frontal recibido
  en un 70% e impidiendo el retroceso por golpes enemigos frontales.
- **FR-012**: Los golpes enemigos que lleguen por la espalda de un jugador
  bloqueando DEBEN aplicar el 100% del daño con el retroceso normal.
- **FR-013**: El juego DEBE usar las poses run y hurt de `mario_combat2.png`
  al correr y al recibir daño sin bloquear, respectivamente.
- **FR-014**: Pulsar la tecla de golpe (Z) mientras se bloquea DEBE cancelar
  la guarda y ejecutar punch1; en el aire la tecla K NO DEBE activar bloqueo.
- **FR-015**: El panel de controles DEBE incluir la tecla de bloqueo (K) junto
  a los grupos Mover, Golpe, Salto y Especial, iluminándose mientras se
  mantenga pulsada como el resto de teclas.

### Key Entities

- **Pose/estado del protagonista**: uno de los 15 estados (idle, walk, block,
  punch1, punch2, uppercut, knee, midKick, highKick, finisher, run, dashShove,
  jump, jumpKick, hurt); cada uno con su celda asignada en una de las dos
  hojas de sprites, su bounding box visible y su anclaje de pies al suelo.
- **Combo terrestre**: cadena de 7 pasos perteneciente al jugador; avanza un
  paso por cada pulsación de golpe dentro de la ventana de tiempo, se cancela
  al expirar la ventana o recibir daño, y el paso 7 (finisher) aplica daño y
  retroceso elevados.
- **Guardia (block)**: postura defensiva del jugador activada con K en el
  suelo; reduce un 70% el daño frontal, anula el retroceso frontal y no tiene
  efecto en el aire ni por la espalda.
- **Hoja de sprites (asset)**: archivo PNG con cuadrícula de celdas, mapeo
  estado → celda y límites visibles por celda; sirve como fuente del dibujo
  del protagonista con el rectángulo geométrico como respaldo.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: En el 100% de las pruebas con pulsaciones dentro de la ventana,
  los 7 golpes se ejecutan en el orden especificado (punch1 → … → finisher) y,
  tras expirar la ventana, la siguiente pulsación ejecuta punch1.
- **SC-002**: El finisher causa al menos el doble de daño que un golpe normal
  y desplaza al enemigo al menos el doble que un golpe normal, medible en una
  prueba con un enemigo a vida completa.
- **SC-003**: Durante cualquier secuencia de al menos 15 frames (caminar, cadena
  de golpes, salto completo), los pies del sprite permanecen anclados al suelo
  con una desviación máxima de 1 píxel entre frames consecutivos: sin
  desplazamientos ni "saltos" visuales.
- **SC-004**: Con cualquiera de los dos PNG inaccesibles, el 100% de las
  partidas siguen siendo jugables con el dibujo geométrico de respaldo, sin
  pantalla en blanco ni estados bloqueados.
- **SC-005**: El 100% de los frames en los que el jugador mira a la izquierda
  muestran el sprite volteado, y durante el 100% de los saltos la sombra
  ovalada permanece visible en el suelo.
- **SC-006**: En el 100% de los saltos con ataque, la hitbox del jumpKick
  permanece activa durante todo el vuelo y se desactiva en el frame del
  aterrizaje; ningún enemigo recibe más de un golpe por salto.
- **SC-007**: El placaje en carrera daña y empuja al 100% de los enemigos
  situados en su trayectoria durante la ejecución.
- **SC-008**: Con la guarda frontal activa, el daño recibido por un golpe
  frontal es como máximo el 30% del daño base y el retroceso del jugador es
  0; un golpe por la espalda aplica el 100% del daño con retroceso normal.
- **SC-009**: Durante las pruebas de esta funcionalidad, todas las mecánicas
  de las specs 001 y 002 (movimiento en 8 direcciones, salto, especial C,
  carrera por doble toque, barras de vida y energía, panel de controles)
  conservan su comportamiento observable anterior.

## Assumptions

- La ventana del combo es de aproximadamente 0,7 segundos entre pulsaciones
  (valor por defecto ajustable en implementación sin cambiar los requisitos).
- Daño por defecto: golpe normal 10 (valor actual del prototipo) y finisher
  ≥ 20; el knockback del finisher es al menos el doble que el retroceso
  normal de los enemigos.
- La guarda reduce exactamente un 70% el daño frontal, solo funciona en el
  suelo y se mantiene mientras K esté pulsada; pulsar Z o C cancela la guarda.
- La patada aérea golpea una sola vez a cada enemigo por salto y su hitbox
  cubre un alcance frontal corto hasta tocar el suelo.
- El placaje dura el tiempo de una pose larga, avanza a la velocidad de la
  carrera, daña con el valor de un golpe normal y empuja con retroceso fuerte;
  solo es posible con el estado de correr de la spec 002 implementado.
- Cada estado del jugador corresponde a una única pose de los sheets (no hay
  secuencias multi-frame por estado); la transición entre estados es un cambio
  directo de pose.
- Los sprites están orientados a mirar a la derecha; el volteado se aplica
  cuando el jugador mira a la izquierda.
- La tecla de golpe sigue siendo Z, la de salto X y la especial C sin cambios
  funcionales; el especial C mantiene todas sus reglas de la spec 001.
- El estado de carrera proviene del doble toque de la spec 002; esta
  especificación no redefine esa mecánica.
- El panel de controles añade un grupo «Bloqueo (K)» a los grupos existentes
  de la spec 001, con el mismo comportamiento de iluminación.
- Al recibir daño sin bloquear se muestra la pose hurt; al bloquear daño
  frontal se mantiene la pose block.
- Esta especificación modifica el FR-005 de la spec 001 (combo de 3 golpes →
  combo de 7 golpes) y su reconciliación se aplicará en la fase de
  planificación; el resto del prototipo se mantiene.
