# Feature Specification: Prototipo Beat 'em Up 2.5D

**Feature Branch**: `001-beat-em-up-prototype`

**Created**: 2026-11-19

**Status**: Draft

**Input**: User description: "Quiero un prototipo jugable estilo Final Fight (beat 'em up de scroll lateral 2.5D). Requisitos funcionales: 1) Movimiento en 8 direcciones (Flechas o WASD): izquierda y derecha avanzan en la calle; arriba y abajo cambian la profundidad en el eje Z (el personaje que esté más abajo en la pantalla debe dibujarse por delante del otro). 2) Combate: Tecla Z para golpear (combo de 3 golpes rápidos si se presiona seguido), Tecla X para saltar (con gravedad y sombra fija en el suelo) y Tecla C para ataque especial giratorio (quita un poco de vida al jugador pero derriba enemigos cercanos). 3) Enemigos: Generar oleadas de 2 tipos de enemigos (uno básico lento y uno rápido) que persigan al jugador, ataquen cuando estén a distancia y retrocedan al recibir daño. 4) Interfaz y guía de controles: Barra de vida estilo arcade arriba a la izquierda en HTML y CSS. En la parte inferior de la pantalla, un panel visual con los botones del teclado que se iluminen cuando el jugador los presione, indicando claramente qué hace cada tecla (Mover, Golpe, Salto, Especial). 5) Audio: Efectos de sonido retro sintetizados por código puro usando la Web Audio API (sin archivos mp3 externos) para golpes, saltos y daño."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Movimiento en ocho direcciones con profundidad (Priority: P1)

El jugador controla a su personaje con Flechas o WASD: izquierda/derecha recorren la
calle y arriba/abajo cambian la profundidad. Al coincidir dos personajes en la misma
zona, el que aparece más abajo en pantalla se muestra por delante, de modo que el
espacio se percibe con profundidad.

**Why this priority**: Sin desplazamiento y ordenación por profundidad no existe el
espacio jugable 2.5D del que dependen todas las demás mecánicas.

**Independent Test**: Mover al personaje en las ocho direcciones y colocar otro
personaje a la misma altura; verificar el desplazamiento en dos ejes y que el
personaje inferior tape al superior.

**Acceptance Scenarios**:

1. **Given** el juego iniciado, **When** el jugador mantiene pulsada la flecha
   derecha o D, **Then** el personaje avanza hacia la derecha de la calle.
2. **Given** el juego iniciado, **When** el jugador pulsa flecha arriba o W,
   **Then** el personaje se aleja del observador (sube en pantalla) y pulsar flecha
   abajo o S lo acerca (baja en pantalla).
3. **Given** dos personajes a la misma posición horizontal, **When** el de abajo
   se sitúa a menor altura en pantalla, **Then** ese personaje se dibuja por delante
   y tapa parcialmente al otro.
4. **Given** el personaje en el borde de la calle o en el extremo de profundidad,
   **When** intenta seguir avanzando en ese eje, **Then** no sale del área jugable.

---

### User Story 2 - Combate: combo, salto y especial (Priority: P1)

El jugador golpea con Z (tres golpes rápidos consecutivos si repite la tecla), salta
con X siguiendo una trayectoria con gravedad mientras su sombra permanece en el suelo,
y ejecuta con C un ataque giratorio que derriba enemigos cercanos a costa de un poco
de su propia vida.

**Why this priority**: Es el núcleo de la experiencia de juego y la forma en que el
jugador interactúa con los enemigos.

**Independent Test**: Enfrentar a un enemigo y ejecutar por separado cada una de las
tres acciones, comprobando el combo encadenado, la trayectoria de salto con sombra
fija y el derribo con coste de vida del especial.

**Acceptance Scenarios**:

1. **Given** un enemigo al alcance, **When** el jugador pulsa Z una vez, **Then** el
   enemigo recibe daño y retrocede.
2. **Given** el primer golpe de la cadena, **When** el jugador vuelve a pulsar Z dos
   veces en rápida sucesión, **Then** se encadenan un segundo y un tercer golpe, y
   una cuarta pulsación reinicia la cadena en lugar de añadir un cuarto golpe.
3. **Given** una pulsación de X, **When** transcurre el salto, **Then** el personaje
   asciende y desciende por gravedad hasta volver al suelo, mientras su sombra
   sigue dibujada en la posición del suelo.
4. **Given** enemigos cerca del jugador y vida suficiente, **When** pulsa C,
   **Then** los enemigos cercanos son derribados y el jugador pierde una pequeña
   cantidad de vida.
5. **Given** el jugador con la vida mínima necesaria para el especial, **When** pulsa
   C, **Then** el coste no reduce su vida por debajo de cero ni impide el ataque.

---

### User Story 3 - Oleadas de enemigos con comportamiento propio (Priority: P2)

El juego genera oleadas formadas por un enemigo básico lento y otro rápido. Ambos
persiguen al jugador, lo atacan cuando llegan a distancia de golpe y retroceden al
ser golpeados, de modo que cada oleada supone un reto activo.

**Why this priority**: Proporciona la oposición y el ritmo arcade; depende del
movimiento y del combate, por lo que se implementa después de estos.

**Independent Test**: Iniciar una oleada y observar que aparecen los dos tipos, que
se acercan al jugador, que lo atacan a distancia corta y que se desplazan hacia atrás
al recibir un golpe.

**Acceptance Scenarios**:

1. **Given** el inicio del juego, **When** comienza la primera oleada, **Then**
   aparecen exactamente dos enemigos: uno de tipo básico lento y otro de tipo rápido.
2. **Given** un enemigo lejos del jugador, **When** no hay obstáculos, **Then** el
   enemigo se desplaza hacia la posición del jugador, y el tipo rápido llega antes
   que el básico.
3. **Given** un enemigo a distancia de ataque del jugador, **When** permanece ahí,
   **Then** ejecuta un ataque que reduce la vida del jugador.
4. **Given** un enemigo que acaba de recibir un golpe, **When** se evalúa su estado,
   **Then** retrocede respecto al jugador antes de reanudar la persecución.
5. **Given** una oleada derrotada, **When** no quedan enemigos, **Then** se inicia
   la oleada siguiente con al menos los dos tipos anteriores.

---

### User Story 4 - Interfaz arcade y guía visual de controles (Priority: P2)

La pantalla muestra una barra de vida de estilo arcade en la esquina superior
izquierda y, en la parte inferior, un panel con las teclas de control y su función
(Mover, Golpe, Salto, Especial). Las teclas del panel se iluminan mientras el jugador
las pulsa, para que cualquier persona sepa qué hacer sin leer instrucciones.

**Why this priority**: Hace el prototipo comprensible y jugable desde el primer momento
y permite comprobar visualmente el estado del personaje.

**Independent Test**: Abrir el juego sin ayuda externa, identificar la barra de vida y
las cuatro funciones en el panel, y verificar que cada tecla se ilumina al pulsarla.

**Acceptance Scenarios**:

1. **Given** el juego cargado, **When** el jugador mira la esquina superior
   izquierda, **Then** ve una barra de vida arcade que representa su vida actual.
2. **Given** el jugador recibe daño, **When** se actualiza la interfaz, **Then** la
   barra de vida se reduce en proporción a la vida perdida.
3. **Given** el panel inferior visible, **When** el jugador pulsa una tecla de
   movimiento, Z, X o C, **Then** la tecla correspondiente del panel se ilumina y
   muestra su función (Mover, Golpe, Salto, Especial).
4. **Given** el jugador suelta la tecla, **When** se actualiza la interfaz, **Then**
   la tecla del panel deja de estar iluminada.

---

### User Story 5 - Audio retro generado en el juego (Priority: P3)

Los golpes, los saltos y el daño producen efectos sonoros retro generados por el
propio juego, sin depender de archivos de audio externos.

**Why this priority**: Refuerza la sensación arcade y concluye la experiencia; no
bloquea la jugabilidad básica, por lo que se prioriza al final.

**Independent Test**: Desactivar cualquier fuente de audio externa, ejecutar las tres
acciones y comprobar que se oyen tres efectos distintos y no hay errores de carga.

**Acceptance Scenarios**:

1. **Given** el audio habilitado por el navegador, **When** el jugador golpea,
   **Then** se oye un efecto de golpe.
2. **Given** el audio habilitado por el navegador, **When** el jugador salta,
   **Then** se oye un efecto de salto distinto al de golpe.
3. **Given** el audio habilitado por el navegador, **When** el jugador o un enemigo
   recibe daño, **Then** se oye un efecto de daño distinto a los anteriores.
4. **Given** una partida sin archivos de audio externos, **When** se ejecuta una
   acción sonora, **Then** el efecto se reproduce igualmente.

---

### Edge Cases

- Cuarta pulsación consecutiva de Z durante la cadena: se ignora como golpe extra y
  la cadena vuelve a empezar.
- Pulsar Z/X/C mientras el personaje está en el aire: el salto no se repite; los
  ataques siguen las reglas definidas para el estado aéreo descritas en Assumptions.
- Vida insuficiente para pagar el coste del especial: la vida no baja de cero y el
  ataque se ejecuta igual.
- Dos enemigos en la misma posición y profundidad: no se fusionan y ambos pueden
  ser golpeados.
- La ventana pierde el foco mientras una tecla está pulsada: la tecla se considera
  soltada y su indicador del panel se apaga.
- El navegador bloquea el audio hasta la primera interacción: el juego sigue siendo
  jugable y los efectos comienzan a oírse tras esa interacción.
- Todos los enemigos de una oleada derrotados: la siguiente oleada aparece sin
  interrumpir la partida.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El juego DEBE permitir mover al personaje en ocho direcciones mediante
  las Flechas o WASD.
- **FR-002**: El movimiento horizontal DEBE desplazar al personaje a lo largo de la
  calle y el vertical DEBE cambiar su profundidad.
- **FR-003**: El juego DEBE limitar al personaje al área jugable en ambos ejes.
- **FR-004**: Los personajes DEBEN ordenarse visualmente por su posición vertical en
  pantalla, dibujándose por delante el que esté más abajo.
- **FR-005**: La tecla Z DEBE ejecutar un golpe cuerpo a cuerpo que cause daño al
  enemigo alcanzado.
- **FR-006**: Tres pulsaciones consecutivas y rápidas de Z DEBEN encadenar un combo
  de tres golpes; pulsaciones adicionales NO DEBEN añadir más golpes a la cadena.
- **FR-007**: La tecla X DEBE iniciar un salto con subida y bajada por gravedad hasta
  volver al suelo, sin repetirse mientras el personaje esté en el aire.
- **FR-008**: La sombra del personaje DEBE permanecer en el suelo durante todo el
  salto, marcando su posición horizontal y de profundidad.
- **FR-009**: La tecla C DEBE ejecutar un ataque giratorio que derriba a los enemigos
  dentro de un radio cercano al jugador.
- **FR-010**: El ataque especial DEBE reducir la vida del jugador en una pequeña
  cantidad, sin permitir que baje de cero.
- **FR-011**: El juego DEBE generar oleadas compuestas por un enemigo básico lento y
  un enemigo rápido.
- **FR-012**: Ambos tipos de enemigo DEBEN perseguir al jugador, con el tipo rápido
  moviéndose a mayor velocidad que el básico.
- **FR-013**: Los enemigos DEBEN atacar al jugador cuando se encuentren a distancia
  de ataque, reduciendo su vida.
- **FR-014**: Los enemigos DEBEN retroceder al recibir daño antes de reanudar la
  persecución.
- **FR-015**: Al derrotar a todos los enemigos de una oleada, el juego DEBE iniciar
  la oleada siguiente automáticamente.
- **FR-016**: La interfaz DEBE mostrar una barra de vida de estilo arcade en la
  esquina superior izquierda, que refleje la vida actual del jugador.
- **FR-017**: La interfaz DEBE mostrar en la parte inferior un panel con los controles
  Mover, Golpe, Salto y Especial y las teclas asociadas.
- **FR-018**: Cada tecla del panel DEBE iluminarse mientras la tecla real esté
  pulsada y apagarse al soltarla o al perder el foco la ventana.
- **FR-019**: El juego DEBE producir efectos sonoros retro distintos para golpes,
  saltos y daño.
- **FR-020**: Los efectos sonoros DEBEN generarse dentro del propio juego, sin
  requerir archivos de audio externos.

### Key Entities *(include if feature involves data)*

- **Jugador**: Personaje controlado por el usuario; se caracteriza por su vida
  actual, su posición en la calle y la profundidad, su estado (en suelo, en salto,
  golpeando, special) y los golpes de su combo.
- **Enemigo**: Personaje adverso con tipo (básico lento o rápido), vida, posición,
  velocidad de persecución y estado (persiguiendo, atacando, retrocediendo, derribado).
- **Oleada**: Grupo de enemigos que aparece junto a otros; contiene al menos un
  enemigo de cada tipo y se considera superada cuando no quedan enemigos activos.
- **Ataque**: Acción con una zona de impacto (cuerpo a cuerpo o radial para el
  especial), una cantidad de daño y un efecto audible asociado.
- **Sombra**: Representación en el suelo de la posición de un personaje, usada para
  indicar profundidad y permanecer fija durante el salto.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Una persona sin instrucciones previas identifica las cuatro funciones
  del panel de controles en menos de 10 segundos de ver la pantalla.
- **SC-002**: Una persona sin instrucciones previas ejecuta correctamente mover,
  golpear, saltar y el especial en menos de 60 segundos.
- **SC-003**: En una sesión de prueba de 10 minutos, al menos 9 de cada 10
  participantes derrotan una oleada completa sin ayuda.
- **SC-004**: El jugador puede encadenar los tres golpes del combo en menos de
  2 segundos de pulsaciones consecutivas.
- **SC-005**: El orden de dibujo por profundidad es correcto en el 100% de los
  cruces de personajes comprobados en una prueba de 20 posiciones.
- **SC-006**: Cero archivos de audio externos son necesarios para oír los tres
  efectos durante una partida completa.
- **SC-007**: El 100% de las pulsaciones de las teclas de control producen su
  respuesta visible en pantalla (movimiento, ataque, salto o iluminación del panel)
  en la misma sesión de juego.

## Assumptions

- La partida es continua por oleadas hasta que la vida del jugador se agota; no se
  define un número máximo de oleadas para el prototipo.
- El coste del ataque especial es el 5% de la vida máxima, redondeado hacia arriba,
  y se considera "un poco de vida".
- El ataque giratorio afecta a los enemigos dentro de un radio corto alrededor del
  jugador, aproximadamente el doble de la anchura de un personaje.
- Los ataques pueden ejecutarse en el aire con el mismo efecto que en el suelo; el
  salto no se repite hasta aterrizar.
- La cadena de golpes requiere pulsar Z antes de que termine la animación del golpe
  anterior; de lo contrario la cadena comienza de nuevo.
- Al agotarse la vida del jugador se muestra un estado final de partida con opción
  de reiniciar; el detalle de esa pantalla queda fuera del alcance del prototipo.
- Se asume un jugador con teclado físico y un navegador con soporte de sonido; en
  móviles o pantallas táctiles no se garantiza la jugabilidad.
- La escala visual, la paleta de colores y la velocidad exacta de las animaciones se
  ajustan durante la implementación, siempre que no contradigan los requisitos.
