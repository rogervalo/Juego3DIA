# Contract: Sprite sheets del protagonista (assets)

**Feature**: 003-sprite-combat-system | **Date**: 2026-12-17
**Consumidor**: `src/SpriteSheetLoader.ts` → `GameEngine.drawPlayer`
**Spec**: [spec.md](../spec.md) FR-001…FR-005, FR-013

Contrato de los dos archivos de asset que el juego carga. El loader es el único
módulo que los lee (Principio IV, constitución v2.1.0).

## 1. Archivos

| Ruta (same-origin) | Cuadrícula | Celdas | Pose indices |
|---|---|---|---|
| `/sprites/mario_combat1.png` | 2 filas × 5 columnas | 10 | 0-9 (fila 0: 0-4, fila 1: 5-9) |
| `/sprites/mario_combat2.png` | 1 fila × 5 columnas | 5 | 0-4 |

- Dimensiones verificadas: ambas **2688 × 1512**, RGBA 8 bits, no interlaced.
- Formato: PNG con transparencia alfa real (fondo α = 0).

## 2. Mapeo de poses (orden de lectura por fila, izquierda→derecha)

**mario_combat1.png** (2×5):

| Index | Pose | Index | Pose |
|---|---|---|---|
| 0 | `idle` | 5 | `uppercut` (combo 3) |
| 1 | `walk` | 6 | `knee` (combo 4) |
| 2 | `block` | 7 | `midKick` (combo 5) |
| 3 | `punch1` (combo 1) | 8 | `highKick` (combo 6) |
| 4 | `punch2` (combo 2) | 9 | `finisher` (combo 7) |

**mario_combat2.png** (1×5):

| Index | Pose |
|---|---|
| 0 | `run` |
| 1 | `dashShove` |
| 2 | `jump` |
| 3 | `jumpKick` |
| 4 | `hurt` |

## 3. Reglas de recorte y dibujo

1. **Partición de celdas**: `x_i = round(i × 2688 / 5)` → bordes
   `0, 538, 1075, 1613, 2150, 2688` (enteros, sin huecos ni solapes);
   filas de 756 px. La celda es solo una ventana de búsqueda.
2. **Bounding box**: por celda, rect mínimo de píxeles con `α > 0`
   (`sx, sy, sw, sh`). Escaneo único en arranque, nunca en el bucle.
3. **Escala**: un único factor global `escala = 74 / altoBBox(idle)`
   (74 px = `BODY_HEIGHT` actual). Las 15 poses comparten escala.
4. **Anclaje** (FR-002): en cada frame,
   `x_centro_dibujo = player.position.x` y
   `y_inferior_dibujo = player.position.groundY - player.position.elevation`
   (bbox bottom = línea de pies). Sin desplazamientos entre frames.
5. **Volteado** (FR-003): con `facing === "left"`, transformación de escala
   `-1` en X alrededor de `player.position.x`. Orientación base: derecha.
6. **Sombra** (FR-004): elipse existente en el suelo, independiente del
   dibujo del sprite, visible durante todo el vuelo.

## 4. Comportamiento ante fallos (fallback)

- Cualquier error (404, decode, canvas/`getImageData` no disponible,
  origen cruzado) ⇒ esa hoja (o el conjunto) resuelve a `null`.
- Con `SpriteSet = null`: el juego **debe** seguir jugable dibujando al
  jugador con el rectángulo geométrico actual (azul + capa + ojo), tamaño
  44 × 74 anclado igual (centro inferior). SC-004.
- Nunca se lanza un error que impida `engine.start()`.

## 5. Compatibilidad

- Same-origin bajo `public/` (Vite dev y build) ⇒ sin taint de canvas.
- Cambiar/reemplazar un PNG manteniendo cuadrícula y orden de poses es
  compatible sin tocar código; alterar el orden rompe este contrato.
