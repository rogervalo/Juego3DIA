# Contract: Sprites de enemigos (carga, estados→cuadros, escala, degradación)

**Feature**: 005-enemy-sprites-knockdown-audio
**Fecha**: 2026-12-21
**Relación**: delta **aditivo** sobre `specs/003/contracts/sprite-sheets.md` (que
sigue rigiendo para las hojas del protagonista). Amparado por la enmienda
constitucional **v4.0.0** (Principio III: sprites PNG de enemigos permitidos con
fallback geométrico).

---

## 1. Assets

| Hoja | Ruta | Grid | Cuadros |
|---|---|---|---|
| Principal | `/sprites/enemy1.png` | 1 fila × 5 columnas (2688×1512) | `[0]` idle, `[1]` walk1, `[2]` walk2, `[3]` punch, `[4]` hurt1 |
| Derribo | `/sprites/enemy1_knockdown.png` | 1 fila × 5 columnas (2688×1512) | `[0]` hurt2, `[1]` airKnockback1, `[2]` airKnockback2, `[3]` lyingDown, `[4]` gettingUp |

- Recorte: partición redondeada por celda (`Math.round(i * W / 5)`) + bounding box
  por transparencia (alfa ≠ 0) — misma técnica que `scanPoses`/`scanCells`.
- Cargador único: `SpriteSheetLoader.loadEnemyMain` / `loadEnemyKnockdown` /
  `createEnemySprites` (constitución IV).

## 2. Mapeo estado → cuadro (observable en render)

| Estado / subestado | Hoja | Cuadros | Cadencia |
|---|---|---|---|
| `chase` moviéndose | main | `[0]` ↔ `[1]` | 140 ms ±10 (FR-003) |
| `chase` en rango (quieto) | main | `[0]` | estático |
| `attack` (ventana de golpe) | main | `[3]` durante toda la ventana (FR-004) |
| `stagger` (aturdimiento) | main + knockdown | `[4]` ↔ knockdown `[0]` | 140 ms ±10 (FR-005) |
| `air` (vuelo del derribo) | knockdown | `[1]` ↔ `[2]` | 140 ms |
| `lying` (vivo o muerto) | knockdown | `[3]` | estático (1.5 s vivo / muerte) |
| `gettingUp` | knockdown | `[4]` | estático ~0.4 s |

## 3. Escala y anclaje

- Escala **por tipo**: `scale = enemy.bodyHeight / refHeight`
  (`refHeight = main.rects[0].sh`). Idle renderiza exactamente a `bodyHeight`
  (68 px basic / 60 px fast); el tanque usa la misma escala (FR-012).
- Anclaje en los pies: `y = bottomY - rect.sh * scale`, con
  `bottomY = groundY - elevation` (el vuelo usa `elevation`). Desplazamiento
  entre cuadros ≤ 1 px (SC-001).
- **flipX**: `facing === "left"` → `scale(-1,1)` antes de `drawImage`; `facing`
  se recalcula hacia Mario en **todos** los estados (FR-006). Supuesto: el arte
  mira a la derecha (invertir en `drawEnemy` si V1 lo muestra al revés).

## 4. Tinte de variante tanque

- Con `ctx.filter = "brightness(0.72)"` solo durante el `drawImage` del tanque
  (restaurar a `"none"` después). Fallback procedural: colores RGB ×0.72.
- Solo difieren vida máxima y tinte: misma escala, velocidad y daño (FR-012).

## 5. Degradación (FR-007) — matriz obligatoria

| `enemy1.png` | `enemy1_knockdown.png` | Resultado |
|---|---|---|
| carga | carga | sprites completos |
| carga | falta/corrupta | hurt2 → main `[4]`; air/lying/gettingUp → main `[4]` (cuadro cercano) |
| falta/corrupta | cualquiera | render procedural actual (rectángulos, + tinte si `tank`), sin errores ni bloqueo |

- Ambas hojas se cargan en `Promise.allSettled` (paralelas, no bloquean el arranque).
- La degradación no altera reglas de combate (solo visual).

## 6. Verificación

- Quickstart V1 (caminata/flipX), V2 (ataque/hurt), V8 (degradación por renombre).
- Sin tests de DOM (sin precedente): typecheck + inspección manual.
