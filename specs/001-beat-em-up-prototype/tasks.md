# Tasks: Prototipo Beat 'em Up 2.5D

**Input**: Design documents from `/specs/001-beat-em-up-prototype/`

**Prerequisites**: [plan.md](./plan.md) (required), [spec.md](./spec.md) (required),
[research.md](./research.md), [data-model.md](./data-model.md),
[contracts/ui-input.md](./contracts/ui-input.md), [quickstart.md](./quickstart.md)

**Tests**: No se solicitan pruebas automatizadas en la especificación. Las compuertas
son `npm run typecheck`, `npm run build` y la validación manual de `quickstart.md`;
por eso no se incluyen tareas de test.

**Organization**: Tareas agrupadas por historia de usuario para permitir implementar
y validar cada incremento de forma independiente.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Puede ejecutarse en paralelo (archivos distintos, sin dependencias)
- **[Story]**: Historia de usuario asociada (US1–US5)
- Todas las tareas incluyen la ruta exacta del archivo

## Path Conventions

Proyecto único en la raíz del repositorio: `index.html`, `package.json`,
`tsconfig.json`, `src/` y `src/styles.css`.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Inicialización del proyecto y estructura base

- [X] T001 Crear `package.json` con scripts `dev`, `build`, `preview` y `typecheck`
  (`tsc --noEmit`) y dependencias de desarrollo `vite` y `typescript` en `package.json`
- [X] T002 [P] Crear `tsconfig.json` con `strict: true`, `noImplicitAny`,
  `strictNullChecks`, `noUnusedLocals`, `noUnusedParameters`,
  `noUncheckedIndexedAccess`, `moduleResolution: "bundler"`, `noEmit` y `lib`
  ES2022 + DOM en `tsconfig.json`
- [X] T003 [P] Crear `index.html` con el elemento `<canvas>`, los contenedores del HUD
  (barra de vida y panel de controles) y el script de módulo `src/main.ts` en `index.html`
- [X] T004 [P] Crear `src/styles.css` con el diseño arcade del HUD superior izquierdo,
  el panel inferior de teclas y el canvas, sin frameworks ni preprocesadores en
  `src/styles.css`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Infraestructura compartida que bloquea todas las historias

**⚠️ CRITICAL**: Ninguna historia puede comenzar hasta completar esta fase

- [X] T005 [P] Definir los tipos compartidos del modelo de coordenadas y las entidades
  según `data-model.md` (`Player.health`, `Player.maxHealth`, `Player.position`,
  `Player.facing`, `Player.jumpState`, `Player.comboStep`, `Player.comboTimer`,
  `Player.attackTimer`, `Player.specialTimer`, `Enemy.kind`, `Enemy.health`,
  `Enemy.speed`, `Enemy.position`, `Enemy.state`, `Enemy.stateTimer`,
  `Enemy.attackCooldown`, `Wave.number`, `Wave.enemies`, `Wave.spawnDelay`,
  `Attack.source`, `Attack.shape`, `Attack.rect`, `Attack.damage`, `Attack.duration`,
  `Attack.depthTolerance`) en `src/types.ts`
- [X] T006 Implementar `InputHandler` con un `Set` de `event.code` sostenidos, acciones
  únicas para Z/X/C, `preventDefault()` solo en teclas mapeadas y limpieza al perder
  foco según `contracts/ui-input.md` §1 en `src/InputHandler.ts`
- [X] T007 Crear el punto de entrada `src/main.ts` que solo instancie y arranque
  `GameEngine`, sin lógica de juego (principio IV) en `src/main.ts`
- [X] T008 Implementar el esqueleto de `GameEngine` con el `canvas`, el bucle
  `requestAnimationFrame`, `dt` limitado a 50 ms, `update`/`render` separados y pausa
  al ocultar la pestaña según `research.md` en `src/GameEngine.ts`

**Checkpoint**: Base lista; las historias pueden comenzar.

---

## Phase 3: User Story 1 - Movimiento en ocho direcciones con profundidad (Priority: P1) 🎯 MVP

**Goal**: Mover al personaje en calle y profundidad, limitarlo al área jugable y
dibujar por delante al actor con mayor `groundY`.

**Independent Test**: Mover al personaje en las ocho direcciones, comprobar los
límites y colocar el dummy junto al jugador para verificar que el actor de abajo se
dibuja por delante.

### Implementation for User Story 1

- [X] T009 [US1] Implementar el movimiento en ocho direcciones de `Player` con
  `Player.position` y `Player.facing` de `data-model.md`, incluyendo el límite del
  área jugable en `src/Player.ts`
- [X] T010 [US1] Dibujar el rectángulo del jugador y su sombra ovalada en
  `(x, groundY)` desde `GameEngine.render` según `contracts/ui-input.md` §3 en
  `src/GameEngine.ts`
- [X] T011 [US1] Implementar el orden de dibujo por `groundY` ascendente para todos
  los actores en `src/GameEngine.ts`
- [X] T012 [US1] Conectar las direcciones de `InputHandler` con la actualización de
  `Player` en el bucle de `GameEngine` en `src/GameEngine.ts`
- [X] T013 [US1] Crear un dummy de profundidad estático: posición fija dentro del
  área jugable, fuera de `Wave.enemies` (no participa en oleadas ni persigue ni
  ataca), reutilizable por US2 como objetivo de golpes, con `Enemy.position` y
  sombra, en `src/Enemy.ts`

**Checkpoint**: US1 funcional y validable de forma independiente.

---

## Phase 4: User Story 2 - Combate: combo, salto y especial (Priority: P1)

**Goal**: Golpe de tres pasos con hitboxes visibles, salto con gravedad y sombra fija,
y especial giratorio con coste de vida.

**Independent Test**: Con el dummy de US1, ejecutar Z tres veces, saltar con X y pulsar
C; comprobar combo, trayectoria con sombra fija, derribo y vida nunca negativa.

### Implementation for User Story 2

- [X] T014 [US2] Implementar la física de salto de `Player` con `Player.elevation`,
  `Player.vy` y `Player.jumpState` de `data-model.md`, manteniendo la sombra en
  `(x, groundY)` en `src/Player.ts`
- [X] T015 [US2] Implementar la cadena de tres golpes con `Player.comboStep`,
  `Player.comboTimer` y `Player.attackTimer` de `data-model.md` en `src/Player.ts`
- [X] T016 [US2] Generar y dibujar la hitbox cuerpo a cuerpo como rectángulo
  semitransparente usando `Attack.shape`, `Attack.rect`, `Attack.duration` y
  `Attack.depthTolerance` de `data-model.md` en `src/GameEngine.ts`
- [X] T017 [US2] Implementar `Enemy.receiveHit` con retroceso y derribo usando
  `Enemy.health`, `Enemy.state` y `Enemy.stateTimer` de `data-model.md` en
  `src/Enemy.ts`
- [X] T018 [US2] Implementar el especial giratorio radial con `Player.specialTimer`
  y `Attack.shape = 'radial'` de `data-model.md`, descontando el 5% de
  `Player.maxHealth` sin bajar `Player.health` de cero en `src/GameEngine.ts`
- [X] T019 [US2] Resolver impactos por solape de rectángulos en X y
  `|groundY atacante - groundY objetivo| <= Attack.depthTolerance` de
  `data-model.md` en `src/GameEngine.ts`
- [X] T020 [US2] Conectar las acciones únicas Z/X/C de `InputHandler` con combo,
  salto y especial en el bucle de `GameEngine` en `src/GameEngine.ts`

**Checkpoint**: US2 funcional sobre el dummy; US1 sigue funcionando.

---

## Phase 5: User Story 3 - Oleadas de enemigos con comportamiento propio (Priority: P2)

**Goal**: Dos tipos de enemigo con persecución, ataque a distancia corta, retroceso y
oleadas continuas.

**Independent Test**: Ver aparecer un básico y un rápido, comprobar persecución con
velocidades distintas, ataque al jugador, retroceso al ser golpeados y siguiente
oleada tras eliminarlos.

### Implementation for User Story 3

- [X] T021 [US3] Implementar la máquina de estados `chase`/`attack`/`knockback`/`down`
  con `Enemy.state`, `Enemy.stateTimer` y `Enemy.kind` de `data-model.md` en
  `src/Enemy.ts`
- [X] T022 [US3] Implementar la persecución hacia `Player.position` con
  `Enemy.speed` distinta por `Enemy.kind` de `data-model.md` en `src/Enemy.ts`
- [X] T023 [US3] Implementar el ataque enemigo a distancia corta con
  `Enemy.attackCooldown` de `data-model.md`, reduciendo `Player.health` en
  `src/Enemy.ts`
- [X] T024 [US3] Aplicar separación posicional suave para evitar solapes entre
  `Enemy.position` de `data-model.md` en `src/Enemy.ts`
- [X] T025 [US3] Implementar el gestor de oleadas con `Wave.number`, `Wave.enemies` y
  `Wave.spawnDelay` de `data-model.md`, generando en la oleada 1 exactamente un
  enemigo básico y uno rápido y en las siguientes al menos uno de cada tipo, en
  `src/GameEngine.ts`
- [X] T026 [US3] Integrar el ciclo de vida de enemigos (daño, derribo, eliminación y
  siguiente oleada) en `GameEngine` en `src/GameEngine.ts`

**Checkpoint**: US3 jugable con oleadas; US1 y US2 intactas.

---

## Phase 6: User Story 4 - Interfaz arcade y guía visual de controles (Priority: P2)

**Goal**: Barra de vida arcade y panel inferior de teclas que se iluminan al pulsar.

**Independent Test**: Ver la barra reducirse con el daño y comprobar que cada tecla
ilumina su indicador mientras se mantiene pulsada y lo apaga al soltar o al hacer
alt-tab.

### Implementation for User Story 4

- [X] T027 [US4] Actualizar la barra de vida del HUD proporcionalmente a
  `Player.health / Player.maxHealth` de `data-model.md` en `src/GameEngine.ts` y
  `src/styles.css`
- [X] T028 [US4] Crear el panel inferior con los grupos Mover, Golpe, Salto y Especial
  y sus teclas según `contracts/ui-input.md` §2 en `index.html` y `src/styles.css`
- [X] T029 [US4] Iluminar las teclas del panel desde el estado sostenido de
  `InputHandler`, escribiendo el DOM solo cuando cambie el estado, en
  `src/GameEngine.ts` y `src/InputHandler.ts`
- [X] T030 [US4] Añadir el estado final de partida y el reinicio al agotarse
  `Player.health` en `src/GameEngine.ts`, `index.html` y `src/styles.css`

**Checkpoint**: US4 funcional y coherente con el estado real de las teclas.

---

## Phase 7: User Story 5 - Audio retro generado en el juego (Priority: P3)

**Goal**: Tres efectos retro sintetizados, sin archivos externos.

**Independent Test**: Tras la primera interacción, golpe, salto y daño suenan
distintos; desactivar audio deja el juego jugable sin errores.

### Implementation for User Story 5

- [X] T031 [US5] Implementar `SoundSynth` con un único `AudioContext` creado o
  reanudado en la primera interacción y tres efectos distintos (golpe, salto, daño)
  con oscilador y envolvente según `research.md` y `contracts/ui-input.md` §4 en
  `src/SoundSynth.ts`
- [X] T032 [US5] Disparar los efectos de golpe, salto y daño desde `GameEngine` en
  los eventos correspondientes, con degradado silencioso si el audio no está
  disponible, en `src/GameEngine.ts`

**Checkpoint**: Las cinco historias funcionan de forma independiente.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Limpieza y validación global

- [X] T033 [P] Eliminar el andamiaje Maven obsoleto `pom.xml` y el directorio `src/`
  vacío heredado, dejando solo el proyecto Vite en la raíz del repositorio
- [X] T034 Verificar que no existan `<img>`, `<audio>`, `<video>`, llamadas de red ni
  dependencias de runtime externas en `index.html` y `src/`, que la lógica esté
  confinada a `GameEngine`, `Player`, `Enemy`, `InputHandler` y `SoundSynth` y que
  las hitboxes se dibujen semitransparentes según `.specify/memory/constitution.md`
- [X] T035 Ejecutar los scripts `typecheck` y `build` de `package.json`,
  corrigiendo cualquier error de tipos o de empaquetado en `src/` y `tsconfig.json`
- [ ] T036 Ejecutar los diez escenarios de validación de `quickstart.md` en Chromium y
  en un segundo motor, comprobando el contrato `contracts/ui-input.md`
- [X] T037 [P] Ajustar constantes de velocidad, ventana de combo, tolerancia de
  profundidad y duración de efectos para que coincidan con los criterios de
  `spec.md`, sin cambiar el modelo de `data-model.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Sin dependencias; puede comenzar de inmediato
- **Foundational (Phase 2)**: Depende de Setup y BLOQUEA todas las historias
- **User Stories (Phase 3–7)**: Dependen de Foundational
- **Polish (Phase 8)**: Depende de las historias deseadas completadas

### User Story Dependencies

- **US1 (P1)**: Solo requiere Foundational; no depende de otras historias
- **US2 (P1)**: Requiere Foundational; usa el dummy de US1 para validarse, pero sus
  mecánicas son independientes
- **US3 (P2)**: Requiere Foundational y reutiliza `Enemy` de US1/US2; sus oleadas son
  validables por separado
- **US4 (P2)**: Requiere Foundational y lee el estado de US1–US3; su panel es
  validable con cualquier acción existente
- **US5 (P3)**: Requiere Foundational; se valida con cualquier acción de US2/US3

### Within Each User Story

- Tipos/entidades antes de la lógica que los usa
- Lógica de la entidad antes de la integración en el motor
- Integración antes de la validación del checkpoint

### Parallel Opportunities

- T002, T003 y T004 son paralelas entre sí tras T001
- T005 es paralela con T006 y T007 (archivos distintos)
- En US1, T009 puede avanzar en paralelo con T013 (Player vs Enemy)
- En US5, T031 puede implementarse en paralelo con cualquier historia (archivo propio)
- T033 y T037 son paralelas en Polish (archivos distintos)

---

## Parallel Example: Setup y Fundación

```bash
# Tras T001, en paralelo:
Task: "Crear tsconfig.json estricto en tsconfig.json"
Task: "Crear index.html con canvas y contenedores del HUD en index.html"
Task: "Crear src/styles.css arcade en src/styles.css"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Completar Fase 1: Setup
2. Completar Fase 2: Foundational
3. Completar US1 (movimiento + profundidad + dummy)
4. **PARAR y VALIDAR** con los escenarios 1–3 de `quickstart.md`
5. Continuar con US2 en adelante

### Incremental Delivery

1. Setup + Foundational → base lista
2. US1 → movimiento y profundidad (MVP)
3. US2 → combate completo sobre el dummy
4. US3 → oleadas e IA
5. US4 → HUD y guía de controles
6. US5 → audio retro
7. Polish → typecheck, build y validación final

### Parallel Team Strategy

1. El equipo completa Setup + Foundational
2. Después: un desarrollador en US1/US2 (Player + combate) y otro en US3 (Enemy/IA);
   US5 (SoundSynth) puede avanzar en paralelo por ser un archivo aislado
3. US4 y Polish se integran al final sobre el estado ya combinado

---

## Notes

- [P] indica archivos distintos y sin dependencias pendientes
- Cada historia termina en un checkpoint validable con `quickstart.md`
- No se añaden frameworks de test: las compuertas son tipos, build y navegador
- Evitar tareas vagas y conflictos de edición simultánea sobre `GameEngine.ts`
