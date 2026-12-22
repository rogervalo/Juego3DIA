# Feature Specification: Animación de caminata/carrera y combo con hit-confirm

**Feature Branch**: `004-walk-run-hitconfirm-combo`

**Created**: 2026-12-21

**Status**: Draft

**Input**: User description: "Actualizar las animaciones y el combate del protagonista Mario integrando el nuevo sprite sheet `public/sprites/mario_walk_run.png` (1 fila x 6 columnas):
1. Animación de caminata: reproducir en bucle continuo los cuadros [0, 1, 2, 3] del nuevo sheet a 110 ms por cuadro para lograr una caminata natural alternando paso abierto y paso cerrado.
2. Animación de correr: alternar en bucle los cuadros [4, 5] de `mario_walk_run.png` junto con el cuadro [0] de `mario_combat2.png` cada 90 ms, respetando el recorte por transparencia y anclaje por centro de los pies (sin saltos visuales al cambiar de cuadro).
3. Combo con hit-confirm: el combo terrestre solo debe avanzar al siguiente paso de golpe si el golpe anterior impactó al menos un enemigo; si el golpe falla sin impactar a nadie, el combo debe reiniciarse y el siguiente golpe debe ser el paso inicial (jab). Esto permite que un jugador experimentado cambie de objetivo a mitad de cadena (golpe a un enemigo, luego a otro enemigo distinto) y mantenga el avance del combo dentro de la ventana de combo existente.
4. Limpieza visual: ocultar el rectángulo amarillo de debug de la hitbox de ataque durante el renderizado normal."

## User Scenarios & Testing

### User Story 1 - Animación fluida de caminata y carrera (Priority: P1)

Como jugador, quiero que Mario camine con un ciclo de 4 cuadros y corra con un ciclo de 3 cuadros a cadencias fijas, para que el movimiento se sienta natural y fluido en lugar de una pose estática.

**Why this priority**: Es el cambio visual principal solicitado por el usuario y es prerequisito para que el resto de cambios de movimiento se perciban completos; es además el único objetivo que depende del nuevo asset `mario_walk_run.png`.

**Independent Test**: Mover a Mario por el suelo y grabar pantalla → se observa un ciclo de 4 cuadros alternando paso abierto/cerrado; forzar el estado de carrera y verificar un ciclo de 3 cuadros (la activación real llegará con la spec 002); medir cadencia con cronómetro de cuadros y verificar que los pies no se desplazan al cambiar de cuadro.

**Acceptance Scenarios**:

1. **Given** Mario en el suelo y quieto, **When** el jugador mantiene pulsada una dirección de movimiento, **Then** se reproducen en bucle los cuadros [0, 1, 2, 3] de `mario_walk_run.png` a 110 ms por cuadro, mostrando paso abierto alternado con paso cerrado.
2. **Given** Mario corriendo, **When** se mantiene la dirección, **Then** se reproducen en bucle los cuadros [4, 5] de `mario_walk_run.png` junto con el cuadro [0] de `mario_combat2.png` a 90 ms por cuadro.
3. **Given** una animación de caminata o carrera activa, **When** cambia el cuadro o cambia la pose, **Then** los pies del sprite permanecen anclados (desplazamiento ≤ 1 px) y el tamaño visual del personaje no cambia de forma perceptible respecto al resto de poses.
4. **Given** que la animación cambia de estado (caminar ↔ correr ↔ atacar), **When** se produce el cambio, **Then** el nuevo ciclo comienza en su primer cuadro sin mostrar cuadros de otra pose intercalados.
5. **Given** que el asset nuevo no está disponible o no carga, **When** el juego arranca o se mueve Mario, **Then** el juego mantiene el comportamiento de animación actual (paso estático) sin bloquear el resto de sprites ni producir errores.

### User Story 2 - Combo terrestre con hit-confirm (Priority: P2)

Como jugador, quiero que el combo de 7 golpes solo avance cuando mi golpe anterior impactó de verdad a un enemigo, para que la cadena refleje aciertos reales y pueda cambiar de objetivo a mitad de combo sin perder el avance.

**Why this priority**: Es el cambio de regla de combate central de la feature; depende solo de reglas existentes de la spec 003 (ventana de combo, 7 pasos) y es independiente de la animación nueva.

**Independent Test**: Presionar el golpe 3 veces seguidas sin enemigos cerca (fallas) y verificar que cada golpe posterior es el jab; impactar a un enemigo y luego presionar rápidamente para verificar que el siguiente golpe es el paso 2; repetir contra un segundo enemigo distinto dentro de la ventana y verificar que la cadena continúa.

**Acceptance Scenarios**:

1. **Given** el contador de confirmaciones en 0, **When** el jugador presiona golpe y el golpe no impacta a ningún enemigo, **Then** el contador permanece/reinicia en 0 y el siguiente golpe presionado ejecuta el paso 1 (jab).
2. **Given** un golpe confirmado (impactó ≥ 1 enemigo), **When** el jugador presiona golpe dentro de la ventana de combo, **Then** se ejecuta el siguiente paso de la cadena (paso n+1).
3. **Given** el paso 2 confirmado contra el enemigo A, **When** el jugador golpea a un enemigo distinto B dentro de la ventana de combo, **Then** el avance se mantiene (siguiente golpe = paso 3) sin reiniciar la cadena.
4. **Given** una cadena en curso, **When** un golpe del combo no impacta a nadie (falla), **Then** el contador vuelve a 0 y el golpe posterior vuelve a ser el paso 1 (jab), aunque el golpe fallido hubiera mostrado un paso intermedio.
5. **Given** 6 golpes confirmados consecutivos, **When** se presiona el séptimo golpe dentro de la ventana, **Then** se ejecuta el finisher (paso 7) y la cadena se cierra (el golpe posterior vuelve a ser el jab).
6. **Given** una cadena en curso, **When** el jugador recibe daño, **Then** la cadena se cancela (regla vigente de la spec 003).

### User Story 3 - Limpieza visual de hitboxes de ataque (Priority: P3)

Como jugador, quiero que durante el juego normal no se dibujen rectángulos de debug de hitboxes de ataque, para que la pantalla muestre solo arte del juego.

**Why this priority**: Es un cambio cosmético de bajo riesgo y esfuerzo mínimo; no bloquea a ningún otro objetivo.

**Independent Test**: Jugar 60 segundos realizando ataques del jugador y ataques enemigos y observar la pantalla → no aparece ningún rectángulo de hitbox.

**Acceptance Scenarios**:

1. **Given** el juego en renderizado normal, **When** el jugador ejecuta golpe, patada aérea, placaje o especial, **Then** no se dibuja ningún rectángulo de hitbox de ataque en pantalla.
2. **Given** el juego en renderizado normal, **When** un enemigo ejecuta su ataque, **Then** no se dibuja ningún rectángulo de hitbox de ataque en pantalla.
3. **Given** la ocultación activa, **When** se compara con el comportamiento anterior, **Then** el resto de la interfaz (panel, sombras, poses, tinte de especial) se dibuja igual que antes.

### Edge Cases

- Un solo golpe del combo impacta a 2 o más enemigos simultáneamente → avanza un solo paso (una confirmación por golpe).
- El enemigo impactado muere o cae en estado "down" por ese golpe → el golpe confirma igual (sí impactó).
- El finisher (paso 7) falla sin impactar → contador a 0; el siguiente golpe es el jab.
- La ventana de combo expira sin nuevo impacto → contador a 0 (regla vigente de la spec 003).
- El jugador cambia de dirección a mitad de ciclo de animación → el ciclo continúa sin saltos de cuadro ni parpadeos de pose.
- Patada aérea (jumpKick) y placaje (dashShove) → sin cambios; el hit-confirm solo aplica al combo terrestre.
- Ataques especiales (C) y bloqueo → sin cambios respecto a la spec 003.
- Recibir daño durante la caminata/carrera → la pose de daño/retroceso tiene prioridad (regla vigente).
- El asset nuevo falla o está corrupto → degradación al comportamiento actual sin pérdida de funciones.
- La carrera no es activable en el juego actual (el estado `running` no tiene activador hasta la spec 002): el cableado de la animación queda probable en pruebas forzando el estado; ver FR-002.

## Requirements

### Functional Requirements

- **FR-001**: Al moverse por el suelo, el protagonista DEBE reproducir en bucle continuo los cuadros [0, 1, 2, 3] de `public/sprites/mario_walk_run.png` (1 fila × 6 columnas) a 110 ms por cuadro, alternando paso abierto y paso cerrado.
- **FR-002**: Al correr, el protagonista DEBE reproducir en bucle los cuadros [4, 5] de `mario_walk_run.png` junto con el cuadro [0] de `mario_combat2.png` a 90 ms por cuadro. Alcance decidido (Q1=A): esta feature solo cablea la animación al estado de carrera existente (`running`); la activación de la carrera (doble toque) queda fuera de alcance y depende de la spec 002.
- **FR-003**: Todos los cuadros nuevos DEBEN recortarse por transparencia y anclarse por centro de pies, manteniendo el tamaño visual del personaje sin cambios perceptibles entre cuadros ni al alternar poses (desplazamiento de pies ≤ 1 px).
- **FR-004**: El combo terrestre de 7 golpes SOLO DEBE avanzar al siguiente paso si el golpe anterior impactó a al menos un enemigo (hit-confirm).
- **FR-005**: Si un golpe del combo no impacta a ningún enemigo, el contador de confirmaciones DEBE reiniciarse a 0 y el golpe posterior DEBE ejecutar el paso 1 (jab).
- **FR-006**: Un impacto dentro de la ventana de combo contra un enemigo distinto al golpeado anteriormente DEBE continuar la cadena sin reiniciarla.
- **FR-007**: El finisher (paso 7) SOLO DEBE ejecutarse tras 6 golpes confirmados consecutivos; al cerrar la cadena, el golpe posterior vuelve a ser el jab. Daños, ventana de 0,7 s y retrocesos del combo siguen los valores de la spec 003.
- **FR-008**: Durante el renderizado normal NO DEBEN dibujarse rectángulos de hitbox de ataque, ni los del jugador ni los del enemigo (decisión Q2=A: se oculta toda la capa de hitboxes de ataque).
- **FR-009**: Este requisito ANULA la regla de hitboxes visibles de la spec 001 y el invariante del contrato de la spec 003 §3, mediante la enmienda ratificada de la Constitución (v3.0.0, 2026-12-21, decisión Q3=A), cuyo Principio III ahora prohíbe dibujar hitboxes de ataque en el renderizado normal.
- **FR-010**: Si `mario_walk_run.png` no carga, el juego DEBE mantener el comportamiento de animación actual (paso estático de caminata y frame estático de carrera) sin degradar el resto de sprites ni bloquear el arranque.
- **FR-011**: Se DEBEN conservar sin cambios el resto de comportamientos de la spec 003: flipX horizontal, sombra, tinte del especial, prioridades de pose, fallback rectangular de sprites y panel de depuración.

### Key Entities

- **Cuadro de animación (caminata/carrera)**: origen (hoja e índice de cuadro) y duración visible; secuencia de caminata = 4 cuadros del sheet nuevo, secuencia de carrera = 3 cuadros (2 del sheet nuevo + 1 de `mario_combat2.png`).
- **Confirmación de combo**: número de golpes confirmados consecutivos (0-6) que determina el paso de golpe a ejecutar; se incrementa al impactar al menos un enemigo y vuelve a 0 al fallar, expirar la ventana o recibir daño.
- **Hoja de animación nueva**: `mario_walk_run.png`, 1 fila × 6 columnas (cuadros 0-5), con transparencia recortable.

## Success Criteria

### Measurable Outcomes

- **SC-001**: En caminata, se observan exactamente 4 cuadros en bucle a 110 ms ± 10 ms por cuadro durante 30 s de movimiento continuo, con los pies anclados (≤ 1 px de desplazamiento).
- **SC-002**: En carrera, se observan exactamente 3 cuadros en bucle a 90 ms ± 10 ms por cuadro mientras el estado de carrera está activo.
- **SC-003**: Con el contador en 0, dos presiones de golpe sin impacto seguidas producen jab en ambas; con 1 confirmación, la segunda presión produce el paso 2 (verificable por pose mostrada).
- **SC-004**: Tras impactar al enemigo A, impactar al enemigo B distinto dentro de la ventana de combo mantiene la cadena (siguiente golpe = paso n+1, sin reinicio a jab).
- **SC-005**: Durante 60 s de juego normal con ataques del jugador y enemigos, no aparece ningún rectángulo de hitbox en pantalla.
- **SC-006**: 7 golpes confirmados con menos de 0,7 s entre pulsaciones alcanzan el finisher con daño 20 (regresión de la spec 003 intacta); `npm run typecheck` y `npm run build` pasan y la suite de tests existente permanece verde.

## Assumptions

- La secuencia de carrera se interpreta como ciclo [cuadro 4 → cuadro 5 → `mario_combat2.png` [0]] en bucle a 90 ms; si el usuario deseaba otra intercalación, se ajusta en clarify.
- La ventana de combo (0,7 s) se renueva por cada pulsación de golpe, igual que en la spec 003; su expiración reinicia el contador de confirmaciones.
- Cualquier impacto confirma el paso (enemigo mismo o distinto); el caso "otro enemigo distinto" queda garantizado explícitamente por FR-006, sin excluir al mismo enemigo.
- Ocultación = todas las hitboxes de ataque (jugador y enemigo) en renderizado normal, sin crear un nuevo modo de depuración (decisión Q2=A).
- El asset nuevo es opcional: su fallo degrada al comportamiento actual de animación en lugar de anular el conjunto de sprites (diferente del todo-o-nada de la spec 003, aplicado aquí por primera vez).
- Daños por paso, knockback y tiempos del combo no cambian respecto a la spec 003.
- El hit-confirm aplica solo al combo terrestre; jumpKick, dashShove, especiales y bloqueo quedan fuera de alcance.
- El recorte por transparencia y el anclaje usan la misma técnica ya aprobada en la spec 003 (escaneo alfa y escala calculada una sola vez).
