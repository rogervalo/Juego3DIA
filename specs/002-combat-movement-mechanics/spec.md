# Feature Specification: Mecánicas de combate y movimiento (barras de enemigo, energía especial y carrera)

**Feature Branch**: `002-combat-movement-mechanics`

**Created**: 2026-11-22

**Status**: Draft

**Input**: User description: "Quiero agregar 3 mecánicas nuevas al combate y movimiento del juego:
1. Barra de vida dinámica de enemigos en la interfaz (UI): mostrar el nombre y la barra del último enemigo golpeado por el jugador (ocultarla tras 3 segundos sin daño), soportando múltiples barras apiladas por colores según su vida máxima (100 HP = 1 barra amarilla; 200 HP = barra verde encima de amarilla; 300 HP = barra azul encima de verde y amarilla).
2. Golpe especial recargable (Tecla C): una barra de energía especial de 0 a 100 (inicia en 100). Presionar C ejecuta el ataque especial solo al 100% y la vacía a 0. Cada golpe normal conectado a un enemigo recarga +15 de energía.
3. Correr con doble toque (Double Tap): pulsar dos veces rápido (<250ms) A / Flecha Izquierda o D / Flecha Derecha activa el estado de correr multiplicando la velocidad horizontal por 1.8x mientras se mantenga presionada la tecla."

**Depende de**: [spec 001 — Prototipo Beat 'em Up 2.5D](../001-beat-em-up-prototype/spec.md). Esta funcionalidad extiende el prototipo base (jugador, enemigos, tecla C, HUD) y su integración deberá reconciliar los requisitos del prototipo que esta especificación modifique.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Energía especial recargable con barra (Tecla C) (Priority: P1)

El jugador ve una barra de energía de 0 a 100 que empieza llena. Cada golpe normal
que conecta con un enemigo la recarga 15 puntos; la tecla C solo dispara el ataque
especial cuando la energía está al 100%, y al usarla la energía queda a 0. Así el
especial se convierte en una recompensa que se gana combatiendo en lugar de estar
disponible sin coste ni condición.

**Why this priority**: Reescribe el comportamiento de una acción de combate ya
existente (C); si no se resuelve primero, el especial queda inutilizable o
desbalanceado y arrastra al resto de mecánicas de combate nuevas.

**Independent Test**: Con la energía a 0, conectar golpes normales hasta llegar a
100, pulsar C y comprobar que el especial se ejecuta y la energía queda a 0;
pulsar C con energía a 50 y comprobar que no ocurre nada.

**Acceptance Scenarios**:

1. **Given** la partida iniciada con la barra de energía al 100, **When** el
   jugador pulsa C, **Then** el ataque especial se ejecuta y la energía baja a 0.
2. **Given** la energía en 99 o menos, **When** el jugador pulsa C, **Then** no
   ocurre ningún ataque ni efecto y la energía no cambia.
3. **Given** la energía en 0, **When** un golpe normal conecta con un enemigo,
   **Then** la energía sube 15 (de 0 a 15).
4. **Given** la energía en 85, **When** conectan los tres golpes de un combo,
   **Then** la energía llega a 100 y no la supera (85 + 45 → 100).
5. **Given** la energía en 50, **When** el jugador pulsa un golpe que no alcanza
   a ningún enemigo, **Then** la energía permanece en 50.
6. **Given** la energía en 0 tras usar el especial, **When** conectan golpes
   normales, **Then** la energía se recarga y vuelve a permitir usar C.

---

### User Story 2 - Barras de vida dinámicas de enemigos en la interfaz (Priority: P2)

Al golpear a un enemigo aparecen su nombre y sus barras de vida en la interfaz.
Las barras se apilan por tramos de 100 de vida máxima (amarilla, luego verde,
luego azul) y muestran la vida actual del enemigo. Tras 3 segundos sin causar
daño se ocultan, y si el jugador golpea a otro enemigo la visualización cambia a
ese nuevo enemigo.

**Why this priority**: Añade información de combate valiosa (feedback del daño
infligido), pero no bloquea ni altera las mecánicas: puede implementarse y
probarse por separado sobre el combate ya existente.

**Independent Test**: Golpear a un enemigo y verificar que aparecen nombre y
barras, dejar de golpear 3 segundos y verificar que desaparecen; golpear a un
segundo enemigo y verificar que la visualización cambia a él.

**Acceptance Scenarios**:

1. **Given** sin daño causado recientemente, **When** el jugador conecta un golpe
   contra un enemigo, **Then** aparecen de inmediato su nombre y sus barras de
   vida en la interfaz.
2. **Given** mostrando las barras de un enemigo, **When** el jugador deja de
   causar daño durante 3 segundos, **Then** las barras se ocultan.
3. **Given** mostrando las barras del enemigo A, **When** el jugador conecta un
   golpe contra el enemigo B, **Then** la visualización cambia a B y el
   temporizador de 3 segundos se reinicia.
4. **Given** mostrando las barras de un enemigo, **When** ese enemigo es
   derrotado, **Then** las barras se ocultan de inmediato.
5. **Given** un enemigo con vida máxima 100, **When** se muestra, **Then** aparece
   exactamente una barra amarilla.
6. **Given** un enemigo con vida máxima 200 y 150 de vida actual, **When** se
   muestra, **Then** aparece una barra verde a la mitad encima de una barra
   amarilla llena.
7. **Given** un enemigo con vida máxima 300, **When** se muestra, **Then** aparece
   una barra azul encima de una verde y una amarilla.
8. **Given** un enemigo con vida máxima 150, **When** se muestra con 60 de vida
   actual, **Then** la barra amarilla está completa y la verde al 40%.

---

### User Story 3 - Carrera con doble toque de dirección (Priority: P3)

Si el jugador pulsa dos veces en menos de 250 ms la misma tecla de dirección
izquierda (A o Flecha Izquierda) o derecha (D o Flecha Derecha) y la mantiene,
su personaje corre: la velocidad horizontal se multiplica por 1.8 mientras esa
tecla permanezca pulsada. Al soltarla vuelve a caminar normal.

**Why this priority**: Es una mejora opcional de movilidad sobre un movimiento
que ya funciona; no afecta al combate ni a la interfaz y puede validarse sin las
otras dos mecánicas.

**Independent Test**: Doble toque rápido de D manteniendo la tecla y comprobar
que el personaje recorre una distancia fija claramente más rápido que caminando;
soltar la tecla y comprobar que vuelve a la velocidad normal.

**Acceptance Scenarios**:

1. **Given** movimiento normal, **When** el jugador pulsa dos veces la misma
   tecla de dirección en menos de 250 ms y la mantiene pulsada, **Then** el
   personaje se desplaza a 1.8 veces la velocidad horizontal mientras la
   mantenga.
2. **Given** corriendo, **When** el jugador suelta la tecla, **Then** el
   personaje vuelve al estado normal y una nueva pulsación única camina.
3. **Given** una única pulsación de dirección, **When** se mantiene, **Then** el
   personaje se mueve a la velocidad normal de siempre.
4. **Given** un doble toque cuyo segundo toque es de otra tecla (p. ej. A y luego
   D), **When** se completan ambos toques, **Then** no se activa la carrera.
5. **Given** corriendo, **When** el jugador además pulsa arriba o abajo, **Then**
   la velocidad de profundidad sigue siendo la normal (solo se multiplica la
   horizontal).
6. **Given** un doble toque válido, **When** el jugador suelta la tecla
   inmediatamente, **Then** la carrera no persiste: solo dura mientras la tecla
   permanezca pulsada.

---

### Edge Cases

- C pulsado con energía 99 o menos: ningún efecto (sin ataque, sin animación,
  sin gasto y sin cambio de energía).
- Golpe normal que no conecta con ningún enemigo: no recarga energía.
- Un mismo golpe que alcanza a varios enemigos de una vez: recarga 15 una sola
  vez.
- Recarga que superaría 100: la energía queda en 100.
- El enemigo mostrado muere por el propio golpe que lo golpeó: las barras se
  ocultan de inmediato.
- El jugador recibe daño mientras se muestran barras: el temporizador de 3
  segundos no se reinicia (cuenta desde el último daño causado, no el recibido).
- Reinicio de partida: la energía vuelve a 100 y las barras de enemigo quedan
  ocultas.
- Repeticiones de tecla generadas por el sistema operativo al mantener pulsada
  una tecla: no cuentan como segundo toque ni activan la carrera.
- Doble toque que mezcla dos teclas distintas (A y D): no activa la carrera.
- Dirección opuesta pulsada durante la carrera: la dirección resultante sigue
  las reglas normales de entrada; la multiplicación se aplica mientras la tecla
  del doble toque siga pulsada.
- Doble toque en el aire o a cualquier profundidad: funciona igual que en el
  suelo (sin restricciones añadidas).
- Animación del especial en curso: los golpes normales siguen bloqueados como en
  el prototipo base, por lo que no pueden recargar energía durante ella.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El juego DEBE mostrar en la interfaz el nombre y las barras de
  vida del último enemigo golpeado por el jugador, ocultándolas tras 3 segundos
  sin que el jugador cause daño.
- **FR-002**: Las barras del enemigo mostrado DEBEN apilarse según su vida
  máxima: hasta 100 de vida máxima → una barra amarilla; hasta 200 → una barra
  verde encima de la amarilla; hasta 300 → una barra azul encima de la verde y la
  amarilla; cada barra refleja la vida actual dentro de su tramo de 100.
- **FR-003**: Al conectar un golpe contra un enemigo distinto, el juego DEBE
  cambiar la visualización a ese nuevo enemigo y reiniciar el temporizador de 3
  segundos; al derrotar al enemigo mostrado DEBE ocultarse de inmediato.
- **FR-004**: El juego DEBE mostrar una barra de energía especial con valores de
  0 a 100 que inicia en 100.
- **FR-005**: La tecla C DEBE ejecutar el ataque especial únicamente cuando la
  energía esté en 100; al ejecutarlo la energía DEBE quedar en 0. Con energía
  inferior a 100, C no producirá ningún efecto.
- **FR-006**: Cada golpe normal conectado con un enemigo DEBE recargar 15 puntos
  de energía sin superar 100; los ataques especiales no recargan energía.
- **FR-007**: El ataque especial debe [NEEDS CLARIFICATION: ¿mantiene además el
  coste de vida del 5% de la vida máxima del prototipo base (spec 001, FR-010) o
  la energía lo reemplaza completamente?]
- **FR-008**: Pulsar dos veces en menos de 250 ms la misma tecla de dirección
  izquierda (A o Flecha Izquierda) o derecha (D o Flecha Derecha) y mantenerla
  DEBE activar la carrera, multiplicando la velocidad horizontal por 1.8 mientras
  esa tecla permanezca pulsada.
- **FR-009**: Las repeticiones de tecla del sistema operativo y los dobles
  toques que mezclan teclas de dirección distintas NO DEBEN activar la carrera;
  la carrera DEBE terminarse al soltar la tecla.
- **FR-010**: La carrera NO DEBE alterar la velocidad de profundidad (arriba/
  abajo) ni el comportamiento del movimiento en ocho direcciones ya existente.
- **FR-011**: Las tierzas de colores de las barras deben ser observables en una
  partida real: [NEEDS CLARIFICATION: ¿este cambio ajusta la vida máxima de los
  enemigos (por tipo u oleada) para que se vean las tierzas de 100/200/300 en
  juego, o solo implementa la visualización genérica sin modificar la vida
  actual de los enemigos?]

### Key Entities

- **Energía especial**: valor entero de 0 a 100; inicia en 100, gana 15 por cada
  golpe normal conectado (tope 100) y se vacía a 0 al ejecutar el especial.
- **Estado de carrera**: pertenece al jugador; tiene dirección (izquierda o
  derecha), se activa con un doble toque de la tecla de esa dirección, se
  mantiene mientras esa tecla esté pulsada y aplica un multiplicador 1.8 sobre
  la velocidad horizontal.
- **Barras de enemigo (elemento de interfaz)**: referencia al enemigo mostrado
  (el golpeado más recientemente), el instante del último daño causado por el
  jugador y los tramos de vida derivados de su vida máxima (un tramo de 100 por
  cada 100 de vida máxima, con los colores amarillo, verde y azul de abajo hacia
  arriba).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Con la energía por debajo de 100, el 100% de las pulsaciones de C
  no producen ataque ni cambian la energía; con la energía en 100, el 100% de las
  pulsaciones producen el especial y dejan la energía en 0.
- **SC-002**: Tres golpes normales conectados recargan 45 de energía en total
  (verificable en cualquier prueba: de 0 a 45, de 55 a 100 con tope).
- **SC-003**: Tras un golpe conectado, las barras del enemigo aparecen en el
  mismo instante y desaparecen a los 3 segundos (margen ±0.1 s) sin nuevo daño
  causado; cambiar de objetivo actualiza la visualización en el mismo instante.
- **SC-004**: Enemigos con vida máxima 100, 200 y 300 muestran exactamente 1, 2
  y 3 barras respectivamente, con la barra superior amarilla, verde y azul en el
  100% de las comprobaciones visuales.
- **SC-005**: Con un doble toque válido y la tecla mantenida, el personaje
  recorre una distancia fija en aproximadamente el 56% del tiempo que tarda
  caminando (velocidad 1.8×); ninguna repetición de tecla del sistema activa la
  carrera por sí sola.
- **SC-006**: Todas las mecánicas base del prototipo (movimiento en ocho
  direcciones, combo, salto, oleadas, barra de vida y panel de controles)
  conservan su comportamiento observable anterior durante las pruebas de esta
  funcionalidad.

## Assumptions

- Los tramos de las barras representan rangos de 100 de vida máxima: el tramo
  superior se vacía primero (un enemigo de 200 con 150 de vida muestra la barra
  verde a la mitad y la amarilla llena) y la vida actual se reparte
  proporcionalmente cuando no es múltiplo de 100.
- El nombre mostrado es el tipo del enemigo del prototipo base (p. ej.
  «Básico» y «Rápido»).
- Ubicación por defecto: las barras del enemigo en la esquina superior derecha
  del escenario y la barra de energía junto a la barra de vida del jugador
  (superior izquierda), sin solaparse con el panel de controles inferior.
- El temporizador de 3 segundos cuenta desde el último golpe normal conectado
  del jugador con cualquier enemigo; el enemigo mostrado es siempre el golpeado
  más recientemente.
- Un mismo golpe que alcanza a varios enemigos recarga 15 una sola vez; el
  dummy de profundidad del prototipo base cuenta como objetivo válido de golpes.
- El especial conserva duración, radio, animación y reglas de combo del
  prototipo base; los golpes normales siguen bloqueados durante su animación.
- La carrera funciona en el suelo y en el aire y con cualquier combinación de
  teclas de dirección; no añade un indicador propio al panel de controles.
- Al reiniciar la partida la energía vuelve a 100 y las barras de enemigo
  quedan ocultas.
- Esta funcionalidad no añade enemigos ni oleadas nuevas; el ajuste posible de
  la vida de los enemigos queda pendiente de la aclaración FR-011.
- La reconciliación con los requisitos del prototipo base que esta
  especificación modifica (p. ej. el coste de vida del especial, FR-010 de la
  spec 001) se resolverá en la fase de planificación según la respuesta a
  FR-007.
