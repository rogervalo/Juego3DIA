<!--
  Sync Impact Report
  - Version change: 1.0.0 → 2.0.0 (CAMBIO MAYOR: Principio III admite sprites PNG
    del protagonista con fallback rectangular) → 2.1.0 (MENOR: SpriteSheetLoader
    anadido a la enumeracion de clases del Principio IV) → 3.0.0 (CAMBIO MAYOR:
    Principio III ya no exige visibilidad de hitboxes de ataque en renderizado
    normal; se autoriza ocultarlas) → 4.0.0 (CAMBIO MAYOR: Principio III admite
    sprites PNG de los enemigos con fallback geometrico)
  - Modified principles: III. Arte Geometrico en Canvas con Sprites del Protagonista
    → III. Arte Geometrico en Canvas con Sprites del Proyecto (protagonista y
    enemigos con PNG propios y fallback rectangular; fondo/sombras/HUD siguen
    geometricos; clausula de hitboxes de la 3.0.0 intacta: NO se dibujan);
    restriccion "Unico asset binario permitido" ampliada a sprites PNG del proyecto
    (protagonista y enemigos); compuerta de calidad de fallback ampliada a
    protagonista y enemigos
  - Added sections: Ninguna
  - Removed sections: Ninguna
  - Follow-up TODOs: Ninguno
  - Ratified: 2026-12-21 (aprobacion del usuario, decision Q1=A del plan de la spec 005)
-->

# Juego3DIA Constitution

## Core Principles

### I. Frontend Estricto en TypeScript, Canvas y CSS

Todo el codigo fuente DEBE escribirse en TypeScript con modo estricto habilitado
(`strict: true`), sin tipos `any` implicitos ni relajaciones de `strictNullChecks`.
El renderizado DEBE realizarse exclusivamente mediante la API de Canvas 2D de HTML5.
El diseno y el maquetado DEBEN usar CSS puro, sin frameworks ni preprocesadores de CSS.
El proyecto DEBE empaquetarse con Vite y no DEBE introducir dependencias de runtime
externas a este stack.

**Racional**: Garantiza un unico stack predecible, compilacion segura y cero peso extra
en el navegador; cualquier desviacion rompe la portabilidad del juego.

### II. Runtime sin Backend ni Motores

El juego NO DEBE incluir backend, servidor, base de datos ni persistencia de red.
NO DEBEN utilizarse motores de juegos externos ni librerias de renderizado de terceros.
El sonido DEBE generarse dentro del navegador mediante sintesis (Web Audio API) en la
clase `SoundSynth`, sin archivos de audio externos.

**Racional**: El proyecto es una aplicacion 100% estatica; backend y motores anadirián
complejidad, dependencias y puntos de fallo innecesarios.

### III. Arte Geometrico en Canvas con Sprites del Proyecto

Todo el arte DEBE dibujarse con figuras geometricas basicas directamente en el Canvas.
El protagonista y los enemigos DEBEN representarse con sprites PNG transparentes
propios del proyecto (`public/sprites/`), anclando los pies de cada pose a la
posicion del suelo; si las imagenes fallan al cargar, DEBE usarse el rectangulo
geometrico actual como fallback sin bloquear el juego. El fondo, las sombras, el HUD
y los demas elementos DEBEN seguir representandose con rectangulos, ovalos y figuras
geometricas. Las hitboxes de ataque NO DEBEN dibujarse durante el renderizado normal
del juego (enmienda v3.0.0: se permite ocultarlas por completo; la depuracion de
colisiones queda relegada a la depuracion geometrica de respaldo). NO DEBEN usarse
texturas ni assets graficos externos distintos de los sprites PNG del proyecto
(protagonista y enemigos).

**Racional**: Los sprites PNG del proyecto aportan el estilo visual de combate pedido
para el protagonista y sus enemigos sin romper el caracter autocontenido del proyecto;
el fallback geometrico preserva la depuracion visual de colisiones y la portabilidad
ante la ausencia de los assets; ocultar las hitboxes en el juego normal elimina arte
de depuracion de la pantalla manteniendo la portabilidad del stack.

### IV. Desacoplamiento en Clases Limpias

El codigo DEBE estar desacoplado en las siguientes clases: `GameEngine`, `Player`, `Enemy`,
`InputHandler`, `SoundSynth` y `SpriteSheetLoader`. `GameEngine` DEBE poseer el bucle
principal y la coordinacion; `Player` y `Enemy` DEBEN encapsular su propio estado y
comportamiento; `InputHandler` DEBE ser el unico punto de lectura de eventos de entrada;
`SoundSynth` DEBE ser el unico punto de generacion de audio; `SpriteSheetLoader` DEBE ser
el unico punto de carga y recorte de sprites. El archivo de entrada NO DEBE contener
logica de juego.

**Racional**: La separacion de responsabilidades permite probar, extender y mantener cada
subsistema de forma independiente sin acoplamientos ocultos.

### V. Simplicidad y YAGNI

Se DEBE favorecer la implementacion mas simple que resuelva el requisito. NO DEBEN anadirse
abstracciones, capas ni funcionalidades especulativas que no esten en la especificacion
activa. Cada nueva complejidad DEBE justificarse explicitamente durante la revision.

**Racional**: Evita sobreingenieria y mantiene el ritmo de entrega incrementos pequenos y
verificables.

## Restricciones Tecnologicas y de Recursos

- Stack unico: TypeScript estricto + HTML5 Canvas 2D + CSS puro + Vite.
- Sin backend, sin motores de juegos, sin librerias de renderizado y sin frameworks CSS.
- Assets binarios permitidos: los sprites PNG del proyecto (protagonista y enemigos)
  en `public/sprites/`; el sonido DEBE seguir generandose por sintesis (Web Audio API)
  y el resto del arte DEBE generarse en codigo.
- El arte visual de protagonista y enemigos son sus sprites PNG (con fallback
  geometrico); el resto se limita a rectangulos, ovalos y figuras geometricas en Canvas.
- Los archivos de configuracion de Vite y TypeScript DEBEN hacer cumplir el modo estricto.

## Flujo de Desarrollo y Compuertas de Calidad

- Toda funcionalidad DEBE pasar la verificacion de tipos (`tsc --noEmit`) con `strict: true`
  antes de considerarse completa.
- El build de produccion DEBE generarse con Vite sin errores ni advertencias criticas.
- En revision se DEBE verificar que no existan llamadas a redes, motores externos ni
  etiquetas `<img>` / `<audio>` / `<video>` en el codigo.
- En revision se DEBE verificar que protagonista y enemigos se dibujen con los sprites
  del proyecto y caigan al rectangulo geometrico de respaldo si no cargan.
- En revision se DEBE verificar que la logica este confinada a `GameEngine`, `Player`,
  `Enemy`, `InputHandler`, `SoundSynth` y `SpriteSheetLoader`, y que las hitboxes de
  ataque NO se dibujen en el renderizado normal.
- Los cambios que violen estos principios DEBEN rechazarse o acompanarse de una enmienda
  ratificada a esta constitucion.
- Esta constitucion es la autoridad maxima del proyecto y prevalece sobre cualquier otra
  practica o convencion. Las enmiendas DEBEN documentarse con el cambio propuesto, su
  racional, el impacto en el codigo existente y la aprobacion del equipo antes de aplicarse.

## Governance

Esta constitucion es la autoridad maxima del proyecto y prevalece sobre cualquier otra
practica o convencion. Las enmiendas DEBEN documentarse con el cambio propuesto, su
racional, el impacto en el codigo existente y la aprobacion del equipo antes de aplicarse.
El versionado sigue Semantic Versioning: CAMBIO MAYOR para eliminar o redefinir principios,
MENOR para anadir principios/secciones o ampliar guias de forma material, y PARCHE para
aclaraciones y correcciones no semanticas. Toda revision de codigo DEBE verificar el
cumplimiento de estos principios.

**Version**: 3.0.0 | **Ratified**: 2026-11-19 | **Last Amended**: 2026-12-21
