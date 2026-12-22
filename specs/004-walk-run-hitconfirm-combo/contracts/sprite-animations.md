# Contract: Sprites de animación (hoja3 y clips multi-frame)

**Feature**: 004-walk-run-hitconfirm-combo
**Fecha**: 2026-12-21
**Relación**: delta **aditivo** sobre `specs/003-sprite-combat-system/contracts/sprite-sheets.md`
(que sigue vigente para las hojas 1 y 2).

---

## 1. Asset: `public/sprites/mario_walk_run.png`

| Propiedad | Valor |
|---|---|
| Dimensiones | 2986 × 1280 px, RGBA (con alfa) |
| Cuadrícula | 1 fila × 6 columnas (celdas ≈ 497,67 × 1280 px) |
| Partición de columnas | `x_i = round(i × 2986 / 6)` (misma técnica R1 de la spec 003) |
| Cuadros 0–3 | Caminata: paso abierto/cerrado alternado |
| Cuadros 4–5 | Carrera (combinados con el cuadro 0 de `mario_combat2.png`) |
| Recorte | Bounding box por celda vía escaneo de alfa (`alpha > 0`), igual que las hojas 1-2 |
| Opcionalidad | **Opcional**: su ausencia/fallo no degrada las hojas 1-2 (FR-010) |

## 2. Clips publicados en `SpriteSet.animations`

| Pose | Cuadros | `frameMs` | Origen de imágenes |
|---|---|---|---|
| `walk` | `[0, 1, 2, 3]` de mario_walk_run.png | **110** | hoja3 |
| `run` | `[4, 5]` de mario_walk_run.png + `[run]` de mario_combat2.png | **90** | hoja3, hoja3, hoja2 (en ese orden, bucle) |

**Reglas**:
1. Bucle continuo (`floor(t / frameMs) % length`); al cambiar de pose el ciclo
   arranca en el cuadro 0 (FR-001/FR-002, escenario 4 de US1).
2. `scale` único por hoja3: `scale3 = 74 / sh(frames[0])`, aplicado a **todos**
   los cuadros de ambos clips (incluido el `run` de combat2) → el cuadro de
   referencia renderiza a 74 px, igual que `idle` (FR-003).
3. Anclaje: pie del bounding box sobre la línea de suelo (`y = bottomY - sh×scale`);
   desplazamiento permitido ≤ 1 px entre cuadros (FR-003).
4. El cuadro `run` de combat2 conserva su rect de la hoja2 pero se dibuja con
   `scale3` dentro del clip (verificación visual obligatoria: quickstart V3).
5. Si el sheet3 falta/corrupto → `animations` ausente; caminata/carrera usan el
   rect estático actual (`walk` de hoja1, `run` de hoja2) sin errores.

## 3. Consumidores

- `SpriteSheetLoader.loadSheet3()` / `createSpriteSet(first, second, third?)`
  (único punto de carga y recorte — constitución IV).
- `GameEngine.drawPlayer` (único punto de dibujo).
- `Player` no conoce este contrato: solo aporta `animTime`; `frameMs` vive en el clip.

## 4. Fuera de alcance

- Sin cuadros de ataque, daño ni UI en esta hoja.
- Sin activador de carrera (el estado `running` lo habilita la spec 002 — FR-002).
- Sin cambios en las hojas 1-2 ni en sus contratos.
