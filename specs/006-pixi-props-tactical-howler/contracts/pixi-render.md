# Contract: Render PixiJS, cámara/scroll, Z-sorting, GO y luces

**Feature**: 006-pixi-props-tactical-howler
**Fecha**: 2026-12-22
**Relación**: reemplaza el pipeline de dibujo de `GameEngine.render()` de las
specs 001–005; conserva la resolución de poses/cuadros en el motor. Amparado por
la enmienda constitucional **v5.0.0** (Principio I: PixiJS/WebGL con fallback
Canvas 2D; Principio III: `bg_street.png` con fallback geométrico).

---

## 1. Dependencia y módulo

| Ítem | Valor |
|---|---|
| Paquete | `pixi.js@^8.24` (única librería de render de runtime) |
| Importador único | `src/Renderer.ts` (ningún otro archivo importa `pixi.js`) |
| Viewport | 960 × 540 px (idéntico al `#game-canvas` actual) |

## 2. Modos y degradación (FR-005)

| WebGL / Pixi init | `bg_street.png` | Resultado |
|---|---|---|
| OK | carga | `mode = "pixi"`, fondo por tiles |
| OK | falta/corrupta | `mode = "pixi"`, fondo geométrico actual (horizonte + edificios + suelo) |
| falla/excepción | cualquiera | `mode = "canvas"`, dibujo Canvas 2D (mismo descriptor `Drawable`) |
| falla | falla | `mode = "canvas"` + fondo geométrico |

- Init en try/catch en `main.ts`/`Renderer` antes de `GameEngine.start()`.
- La degradación **no** bloquea el arranque ni altera reglas de juego.

## 3. Z-sorting (FR-001)

1. Cada frame el motor empuja `Drawable` con `groundY` (+ `zBias`).
2. Orden final: `(groundY + zBias)` **ascendente**; pintar en ese orden.
3. `zBias`: sombra `−0.5` (siempre bajo su actor), fx/chispas `+1` (siempre
   encima), resto `0`.
4. `elevation` (salto/vuelo) **no** cambia `groundY` de orden.
5. Capas fijas: fondo/luces (tras el sort) → mundo sortado → fx → GO es DOM.

**Verificable**: dos actores con `groundY` 400 y 450 → el de 400 se pinta
primero aunque su `elevation` sea alto.

## 4. Cámara y scroll por zonas (FR-002, FR-003)

| Constante | Valor |
|---|---|
| `ZONES` | 3 |
| `ZONE_WIDTH` | 1920 (2 × viewport) |
| Zona 0 / 1 / 2 | x ∈ [0,1920) / [1920,3840) / [3840,5760) |
| `camera.x` | `clamp(player.x − 480, zone.minX, zone.maxX − 960)` |
| Eje Y | sin scroll (fijo, como hoy) |

- Actores: `PlayfieldBounds` **de zona** (`minX = zone.minX + 50`,
  `maxX = zone.maxX − 50`, groundY 300–505 intactos).
- El jugador no cruza el borde derecho de una zona **no limpia**;
  con `cleared` puede avanzar a la siguiente.

## 5. Fondo `bg_street.png`

- Escala: `540 / 1512` → ancho de tile pintado **960 px**.
- Réplica horizontal para cubrir la zona (`tileX` alineado a múltiplos de 960
  según `camera.x`); 2 tiles por zona.
- Pixi: `Sprite`/`TilingSprite`; Canvas: `drawImage` en `x` y `x+960`.
- Falta → fondo geométrico actual (`HORIZON_Y`, `BUILDINGS`).

## 6. Farolas y luz cálida (FR-004)

- 2–3 lámparas por zona (constantes de `world`, alineadas al carril).
- Dibujo: radial cálido (`#ffb347` alpha ~0.25, radio ~80–120 px) **detrás**
  de actores (misma pasada que fondo/luces).
- Canvas: `createRadialGradient`; Pixi: `Graphics` equivalente o textura
  generada una vez al arrancar.
- Chispas de impacto: sistema `Spark` 005, pintadas en la capa fx (zBias +1).

## 7. Señal GO → (FR-003)

- Elemento DOM `#go-signal` (no Pixi Text, no `<img>`).
- Visible ⇔ zona actual `cleared === true` y aún no se cruzó.
- Parpadeo CSS (`opacity` keyframes ~0.6–1 Hz).
- Ocultar al entrar a la siguiente zona (o al limpiar la última: sin GO).

## 8. Relación con el motor

- `GameEngine` **no** importa Pixi; construye drawables o llama
  `renderer.draw*(...)`.
- Resolución de frames de sprite (hojas Mario/enemigos, flipX, tinte tanque)
  permanece en `GameEngine` (lógica de juego), se entrega como descriptor.
- Hit-stop: `update` salta; el render sigue dibujando el último estado.
- Shake: offset aplicado en `beginFrame(camera)` (Pixi stage position o
  `ctx.translate`).

## 9. Verificación

- Quickstart V1–V3 (Pixi activo, sort, scroll, GO), V7 (fallback WebGL por
  forzar, fallback `bg_street` por renombre), V8 (regresión sin hitboxes).
- typecheck: `Renderer` estricto, `Drawable` sin `any`.
- grep: `from "pixi.js"` solo en `Renderer.ts`.
