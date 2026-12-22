<!--
  Sync Impact Report
  - Version change: 1.0.0 → 2.0.0 (CAMBIO MAYOR: Principio III admite sprites PNG
    del protagonista con fallback rectangular) → 2.1.0 (MENOR: SpriteSheetLoader
    anadido a la enumeracion de clases del Principio IV) → 3.0.0 (CAMBIO MAYOR:
    Principio III ya no exige visibilidad de hitboxes de ataque en renderizado
    normal; se autoriza ocultarlas) → 4.0.0 (CAMBIO MAYOR: Principio III admite
    sprites PNG de los enemigos con fallback geometrico) → 5.0.0 (CAMBIO MAYOR:
    Principio I admite PixiJS/WebGL con fallback Canvas 2D; Principio II admite
    Howler.js preparado para MP3 futuros operando por defecto con sintetizador
    Web Audio mejorado; Principio III admite bg_street.png y props.png con
    fallback geometrico; Principio IV admite modulos nuevos de una responsabilidad)
  - Modified principles:
    I. Frontend Estricto en TypeScript, Canvas y CSS → I. Frontend Estricto en
       TypeScript, Vite y CSS (render PixiJS/WebGL con fallback a Canvas 2D;
       dependencias de runtime permitidas: pixi.js; TS estricto, CSS puro y
       Vite se mantienen)
    II. Runtime sin Backend ni Motores → II. Runtime sin Backend ni Motores de
       Juegos (se retira la prohibicion absoluta de librerias de renderizado de
       terceros; se autoriza Howler.js: preparado para MP3 futuros en
       public/audio/ pero operando por defecto con el sintetizador Web Audio
       mejorado en SoundSynth, sin requerir archivos MP3; sin backend sigue
       vigente)
    III. Arte Geometrico en Canvas con Sprites del Proyecto → III. Arte con
       Sprites y Assets del Proyecto (ademas de protagonista y enemigos, se
       permiten bg_street.png como fondo y props.png como objetos, ambos con
       fallback geometrico; HUD/sombras/hitboxes: clausulas vigentes intactas)
    IV. Desacoplamiento en Clases Limpias → IV. Desacoplamiento en Modulos de
       Una Responsabilidad (enumeracion original ampliada con modulos nuevos
       ratificados por feature: p. ej. Renderer y Props; main.ts solo ensambla)
  - Added sections: Ninguna
  - Removed sections: Ninguna
  - Follow-up TODOs: Ninguno
  - Ratified: 2026-12-22 (aprobacion del usuario en /speckit.plan de la spec
    006-pixi-props-tactical-howler: PixiJS con fallback, Howler preparado para
    MP3 futuros con synth Web Audio mejorado por defecto sin requerir
    public/audio/, assets bg_street.png y props.png, y creacion de modulos
    nuevos necesarios; Vite + TypeScript, pruebas y build en verde)
-->

# Juego3DIA Constitution

## Core Principles

### I. Frontend Estricto en TypeScript, Vite y CSS

Todo el codigo fuente DEBE escribirse en TypeScript con modo estricto habilitado
(`strict: true`), sin tipos `any` implicitos ni relajaciones de `strictNullChecks`.
El renderizado DEBE realizarse con PixiJS (WebGL) como backend principal; si WebGL
no esta disponible o falla al inicializar, DEBE degradarse al backend Canvas 2D
sin bloquear el juego. El diseno y el maquetado DEBEN usar CSS puro, sin frameworks
ni preprocesadores de CSS. El proyecto DEBE empaquetarse con Vite. Las unicas
dependencias de runtime permitidas para el stack de presentacion/sonido son
`pixi.js` (render) y `howler` (audio); no DEBEN introducirse otras dependencias
de runtime externas a este stack.

**Racional**: Garantiza un unico stack predecible, compilacion segura y peso
controlado en el navegador; PixiJS aporta el render WebGL con Z-sorting y
particulas, mientras el fallback Canvas 2D preserva portabilidad y depuracion
cuando WebGL no existe. Cualquier desviacion del stack ratificado rompe la
portabilidad del juego.

### II. Runtime sin Backend ni Motores de Juegos

El juego NO DEBE incluir backend, servidor, base de datos ni persistencia de red.
NO DEBEN utilizarse motores de juegos externos. Howler.js DEBE usarse como capa
de audio preparada para archivos MP3 futuros (`public/audio/`); mientras no
existan esos archivos, el audio DEBE operar por defecto con el sintetizador Web
Audio mejorado en `SoundSynth`, sin requerir archivos de audio en el repositorio.
El mute global DEBE silenciar a la vez Howler y la sintesis. NO DEBE exigirse la
presencia de MP3 para que la feature este completa ni jugable.

**Racional**: El proyecto es una aplicacion 100% estatica; backend y motores
anadirian complejidad, dependencias y puntos de fallo innecesarios. Howler queda
listo para pulido sonoro futuro sin bloquear la entrega actual, y el synth
mejorado mantiene el juego autónomo ante assets ausentes.

### III. Arte con Sprites y Assets del Proyecto

El protagonista y los enemigos DEBEN representarse con sprites PNG transparentes
propios del proyecto (`public/sprites/`), anclando los pies de cada pose a la
posicion del suelo; si las imagenes fallan al cargar, DEBE usarse el rectangulo
geometrico actual como fallback sin bloquear el juego. El fondo urbano DEBE
usar `public/sprites/bg_street.png` cuando cargue, con fallback al fondo
geometrico actual si falta o esta corrupto. Los objetos rompibles y el pollo
DEBEN usarse desde `public/sprites/props.png` cuando cargue, con fallback a
figuras geometricas de respaldo. Las sombras, el HUD y los demas elementos
DECORATIVOS menores DEBEN seguir representandose con figuras geometricas. Las
hitboxes de ataque NO DEBEN dibujarse durante el renderizado normal del juego
(clausula v3.0.0 intacta: se permite ocultarlas por completo; la depuracion de
colisiones queda relegada a la depuracion geometrica de respaldo). NO DEBEN
usarse texturas ni assets graficos externos distintos de los sprites PNG del
proyecto (`public/sprites/`: protagonista, enemigos, props y fondo).

**Racional**: Los sprites PNG del proyecto aportan el estilo visual pedido
protagonista, enemigos, escenario urbano y props sin romper el caracter
autocontenido del proyecto; el fallback geometrico preserva la depuracion
visual de colisiones y la portabilidad ante la ausencia de los assets; ocultar
las hitboxes en el juego normal elimina arte de depuracion de la pantalla.

### IV. Desacoplamiento en Modulos de Una Responsabilidad

El codigo DEBE estar desacoplado en modulos de una responsabilidad. Los modulos
existentes `GameEngine`, `Player`, `Enemy`, `InputHandler`, `SoundSynth`,
`SpriteSheetLoader` DEBEN conservar su rol actual: `GameEngine` posee el bucle
principal y la coordinacion; `Player` y `Enemy` encapsulan su propio estado y
comportamiento; `InputHandler` es el unico punto de lectura de eventos de
entrada; `SoundSynth` es el unico punto de generacion/escucha de audio (incluida
la delegacion a Howler); `SpriteSheetLoader` es el unico punto de carga y recorte
de sprites. Las features ratificadas PODRAN anadir modulos nuevos (p. ej.
`Renderer` para el pipeline Pixi/Canvas, `Props` para objetos rompibles) siempre
que cada uno tenga una unica responsabilidad clara y no duplicen logica existente.
El archivo de entrada (`main.ts`) NO DEBE contener logica de juego: solo ensambla
dependencias y arranca el motor.

**Racional**: La separacion de responsabilidades permite probar, extender y
mantener cada subsistema de forma independiente sin acoplamientos ocultos; la
enumeracion abierta de modulos nuevos evita que una feature valida quede bloqueada
por una lista cerrada, manteniendo el patron de una responsabilidad por archivo.

### V. Simplicidad y YAGNI

Se DEBE favorecer la implementacion mas simple que resuelva el requisito. NO DEBEN
anadirse abstracciones, capas ni funcionalidades especulativas que no esten en la
especificacion activa. Cada nueva complejidad DEBE justificarse explicitamente
durante la revision.

**Racional**: Evita sobreingenieria y mantiene el ritmo de entrega incrementos
pequenos y verificables.

## Restricciones Tecnologicas y de Recursos

- Stack unico: TypeScript estricto + Vite + CSS puro; render PixiJS/WebGL con
  fallback Canvas 2D.
- Sin backend, sin motores de juegos, sin frameworks CSS. Dependencias de runtime
  permitidas: `pixi.js` (render) y `howler` (audio).
- Assets binarios permitidos: los sprites PNG del proyecto en `public/sprites/`
  (protagonista, enemigos, `props.png`, `bg_street.png`); audio por defecto por
  sintesis Web Audio mejorada en `SoundSynth`; Howler preparado para MP3
  opcionales futuros en `public/audio/` (no requeridos).
- El arte visual de protagonista, enemigos, props y fondo son sus PNG del
  proyecto (con fallback geometrico); el HUD y las sombras se limitan a
  figuras geometricas; las hitboxes de ataque no se dibujan.
- Los archivos de configuracion de Vite y TypeScript DEBEN hacer cumplir el
  modo estricto.

## Flujo de Desarrollo y Compuertas de Calidad

- Toda funcionalidad DEBE pasar la verificacion de tipos (`tsc --noEmit`) con
  `strict: true` antes de considerarse completa.
- El build de produccion DEBE generarse con Vite sin errores ni advertencias
  criticas.
- En revision se DEBE verificar que no existan llamadas a redes externas ni
  etiquetas `<img>` / `<audio>` / `<video>` en el codigo (Howler carga MP3
  same-origin desde `public/` solo si el archivo existe; la sintesis no usa
  etiquetas).
- En revision se DEBE verificar que protagonista, enemigos, props y fondo se
  dibujen con los sprites del proyecto y caigan al respaldo geometrico si no
  cargan; y que sin WebGL el juego siga jugable con Canvas 2D.
- En revision se DEBE verificar que la logica este confinada a los modulos
  existentes (`GameEngine`, `Player`, `Enemy`, `InputHandler`, `SoundSynth`,
  `SpriteSheetLoader`) y a los modulos nuevos ratificados (p. ej. `Renderer`,
  `Props`), y que las hitboxes de ataque NO se dibujen en el renderizado normal.
- En revision se DEBE verificar que el audio opere con el synth Web Audio
  mejorado sin archivos MP3 presentes, que Howler quede cableado para uso
  futuro, y que la tecla M silencie ambos caminos al instante.
- Los cambios que violen estos principios DEBEN rechazarse o acompanarse de una
  enmienda ratificada a esta constitucion.
- Esta constitucion es la autoridad maxima del proyecto y prevalece sobre
  cualquier otra practica o convencion. Las enmiendas DEBEN documentarse con el
  cambio propuesto, su racional, el impacto en el codigo existente y la
  aprobacion del equipo antes de aplicarse.

## Governance

Esta constitucion es la autoridad maxima del proyecto y prevalece sobre cualquier
otra practica o convencion. Las enmiendas DEBEN documentarse con el cambio
propuesto, su racional, el impacto en el codigo existente y la aprobacion del
equipo antes de aplicarse. El versionado sigue Semantic Versioning: CAMBIO MAYOR
para eliminar o redefinir principios, MENOR para anadir principios/secciones o
ampliar guias de forma material, y PARCHE para aclaraciones y correcciones no
semanticas. Toda revision de codigo DEBE verificar el cumplimiento de estos
principios.

**Version**: 5.0.0 | **Ratified**: 2026-11-19 | **Last Amended**: 2026-12-22
