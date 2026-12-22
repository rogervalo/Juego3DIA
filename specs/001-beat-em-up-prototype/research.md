# Research: Prototipo Beat 'em Up 2.5D

**Feature**: [spec.md](./spec.md) | **Date**: 2026-11-19

## Bucle de juego y tiempo

- **Decision**: Usar `requestAnimationFrame` con `dt = min((timestamp - last) / 1000, 0.05)`,
  ejecutar `update(dt)` y después `render()`; pausar al ocultar la pestaña y reiniciar
  `last` al volver.
- **Rationale**: El delta-time mantiene la velocidad independiente de la tasa de
  refresco; el límite de 50 ms evita teletransportes tras pausas del navegador; separar
  actualización y dibujo simplifica depuración y ajustes.
- **Alternatives considered**: Update por frame (velocidad variable), `dt` sin límite
  (saltos bruscos), accumulator de timestep fijo (más determinista pero innecesario aquí).

## Modelo de coordenadas y profundidad

- **Decision**: Representar cada actor con `x` (posición en la calle), `groundY`
  (profundidad en píxeles de pantalla), `elevation` (altura de salto) y `vy`; ordenar
  los dibujos por `groundY` ascendente (de atrás hacia delante) y dibujar primero la
  sombra en `(x, groundY)`.
- **Rationale**: `groundY` es la posición real en el suelo, así que el orden por
  profundidad no cambia cuando un personaje salta; la sombra fija comunica dónde está
  el personaje en el plano y refuerza el efecto 2.5D.
- **Alternatives considered**: Capas fijas por z (rígido), ordenar por Y visual
  incluyendo el salto (causa solapes erróneos en el aire), pasada de sombras separada
  (se desincroniza del orden de personajes).

## Salto, gravedad y sombra

- **Decision**: Integrar `vy -= gravedad * dt`, `elevation += vy * dt`, fijar
  `elevation = 0` y `vy = 0` al aterrizar; dibujar el rectángulo del personaje en
  `(x, groundY - elevation)` y el óvalo de sombra siempre en `(x, groundY)`.
- **Rationale**: Mantiene separadas profundidad y altura, permite ajustar la curva
  de salto con dos constantes y cumple el requisito de sombra fija en el suelo.
- **Alternatives considered**: Curva de salto precalculada (menos flexible),
  un único Y para profundidad y salto (mezcla conceptos y rompe colisiones),
  motores de física 2.5D (fuera de alcance).

## Combate y combo de tres golpes

- **Decision**: Cadena temporal de tres pasos con un temporizador de ventana (~500 ms):
  cada pulsación de Z dentro de la ventana avanza de paso; expirar la ventana o un
  cuarto golpe reinicia la cadena. Cada golpe genera un rectángulo de impacto temporal
  relativo a la dirección de mirada; el impacto requiere solape en X y
  `|groundY jugador - groundY enemigo| <= tolerancia`.
- **Rationale**: Un contador con temporizador es predecible y fácil de probar; los
  rectángulos semitransparentes cumplen la regla de arte de la constitución y hacer
  visible la hitbox ayuda a depurar; la tolerancia de profundidad evita golpes entre
  carriles visualmente separados.
- **Alternatives considered**: Cola de buffer de entrada (excesivo para tres golpes),
  detección solo por eventos de animación (más estructura), solape 2D sin profundidad
  (golpes incorrectos entre carriles).

## Enemigos y IA

- **Decision**: Máquina de estados mínima por enemigo (`chase`, `attack`, `knockback`,
  `down`) con datos por tipo (velocidad, rango, cooldown, duración de retroceso y
  derribo); tras mover, separar suavemente a los enemigos demasiado cercanos.
- **Rationale**: Estados explícitos con temporizadores hacen el comportamiento
  predecible y ajustable; la separación evita que dos enemigos se dibujen encimados;
  el tipo rápido solo cambia la velocidad, no requiere otra lógica.
- **Alternatives considered**: Behavior trees o librerías de steering (pesados),
  bloqueo duro de movimiento (genera enganches), sin separación (solapes visibles).

## Audio retro sin assets

- **Decision**: Crear y reanudar un único `AudioContext` en la primera interacción;
  sintetizar golpe, salto y daño con oscilador + envolvente de ganancia y detener
  los nodos tras cada efecto; si la API no existe o está bloqueada, no hacer nada.
- **Rationale**: La política de autoplay exige un gesto del usuario; un contexto
  compartido evita costes repetidos; envolventes distintas dan personalidad retro sin
  archivos y el degradado silencioso mantiene el juego jugable.
- **Alternatives considered**: Archivos de audio (prohibidos), crear contexto al
  cargar el módulo (bloqueado por el navegador), AudioWorklet o buffers de ruido
  (complejidad innecesaria).

## Entrada centralizada y HUD

- **Decision**: Mantener un `Set` de `event.code` pulsados en `InputHandler`, ignorar
  repeticiones para acciones únicas (Z/X/C), aplicar `preventDefault()` solo a teclas
  mapeadas y limpiar el conjunto en `blur`/`visibilitychange`; reflejar el estado en
  el panel CSS alternando una clase solo cuando cambia.
- **Rationale**: Los códigos físicos son independientes del layout del teclado;
  sondear el conjunto desde el bucle desacopla entrada y framerate; limpiar al perder
  foco evita teclas "pegadas"; escribir el DOM solo en cambios evita thrashing.
- **Alternatives considered**: `keypress` (obsoleto), lanzar acciones directamente en
  el manejador (pierde estado sostenido), `event.key` (dependiente del layout),
  `:active` de CSS (no refleja estado real), frameworks reactivos (dependencia extra).

## Configuración y compuertas de calidad

- **Decision**: Un `tsconfig.json` con `strict: true`, `noUncheckedIndexedAccess`,
  `noUnusedLocals`, `noUnusedParameters`, `moduleResolution: "bundler"`, `noEmit` y
  `lib` ES2022 + DOM; scripts npm: `dev`, `build`, `preview`, `typecheck`.
- **Rationale**: TypeScript actúa solo como verificador y Vite transforma los módulos;
  la resolución `bundler` admite importes sin extensión y las opciones estrictas
  detectan errores reales del bucle sin coste en runtime.
- **Alternatives considered**: `tsc` emitiendo JS (duplica a Vite), resolución
  `node16`/`nodenext` (obliga a extensiones `.js`), relajar `noUnused*` (oculta código muerto).

## Validación sin framework de pruebas

- **Decision**: Verificar `npm run typecheck && npm run build` y ejecutar la lista
  manual de navegador de [quickstart.md](./quickstart.md) en Chromium y otro motor.
- **Rationale**: Los riesgos de esta fase son comportamientos del navegador (autoplay,
  foco, scroll con flechas), que se comprueban mejor a mano; añadir Vitest/Playwright
  introduciría dependencias sin beneficio para un prototipo de una escena.
- **Alternatives considered**: Framework de tests (dependencia extra), pruebas
  unitarias de helpers antes de estabilizar la lógica (prematuro).

## Resolución de clarificaciones

No existen marcadores `NEEDS CLARIFICATION`: el stack está fijado por la constitución
y las ambigüedades funcionales se resolvieron como supuestos documentados en
[spec.md](./spec.md) (sección *Assumptions*).
