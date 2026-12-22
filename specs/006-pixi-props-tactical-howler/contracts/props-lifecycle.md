# Contract: Props rompibles y pollo de curación

**Feature**: 006-pixi-props-tactical-howler
**Fecha**: 2026-12-22
**Relación**: añade interacción con el escenario sobre el modelo de actor de
specs 003–005. Amparado por constitución **v5.0.0** (Principio III:
`props.png` con fallback geométrico; Principio IV: módulo `Props` de una
responsabilidad).

---

## 1. Asset

| Ítem | Valor |
|---|---|
| Ruta | `/sprites/props.png` |
| Grid | 1 fila × 4 columnas (2688×1512 → celdas 672×1512) |
| `[0]` | bote sano |
| `[1]` | bote roto |
| `[2]` | caja de madera |
| `[3]` | pollo de curación |

- Corte: `scanCells(image, 4)` — misma técnica que hojas existentes
  (partición redondeada + bbox alfa).
- Cargador único: `SpriteSheetLoader.loadPropsSheet` / `createPropsSheet`.
- Escala anclada al suelo: alto lógico **48–56 px** (bote/caja) y
  **36–40 px** (pollo): `scale = targetH / cell.sh`.

## 2. Distribución por zona (FR-009)

- Posiciones fijas (constantes), 2–3 props por zona, `groundY ∈ [300,505]`,
  `x` dentro de los bounds de la zona.
- Se instancian al cargar/entrar en la zona; se limpian al cambiar de zona
  (los rotos no persisten entre zonas).
- Mezcla botes y cajas (p. ej. `[bottle, crate, bottle]` por zona — el plan
  de tareas fija el patrón exacto).

## 3. Máquina de estados (FR-010, FR-011)

```
bottle:  intact --cualquier AttackSpec del jugador--> broken
         broken  --golpes posteriores--> sin efecto (inerte)

crate:   intact  --cualquier AttackSpec del jugador--> destroyed
         (desaparece; sin cuadro roto en la hoja)
```

Al pasar `intact → broken|destroyed`:
1. `sound.playBreak()` (Howler si existe el mp3, si no synth — contrato de audio).
2. Partículas en la posición del prop (colores de impacto existentes).
3. Bote: `frameIndex = 1`. Caja: retirar de la lista.
4. **Una sola vez**: soltar `Chicken` en `(prop.x, prop.groundY − 8)`.

Colisión de ataque: mismo criterio que actores (`meleeHits`/`radialHits` con
el rect del prop + `depthTolerance`); los props **no** reciben daño de IA
enemiga (solo golpes del jugador, p. ej. `spec.source === "player"`).

## 4. Pollo (FR-011)

| Regla | Detalle |
|---|---|
| Recogida | dist. x ≤ ~28 px y |groundY Δ| ≤ ~24 px con el jugador |
| Efecto | `player.heal(30)` → `min(maxHealth, health + 30)` |
| Vida llena | igual se retira (`collected = true`), sin efecto visible |
| Tras recoger | se elimina del array (sin estado extra) |
| Suelo | estático hasta recoger (sin timer obligatorio) |

## 5. Degradación (FR-012) — matriz

| `props.png` | Resultado |
|---|---|
| carga | sprites de la hoja, mismas reglas |
| falta/corrupta | rects de respaldo: bote azul, bote roto más oscuro, caja marrón, pollo crema — mismas reglas |

- Carga en `Promise.allSettled` (no bloquea arranque).
- Fallback **no** cambia reglas (solo visual).

## 6. Quién hace qué

| Responsabilidad | Módulo |
|---|---|
| Carga/corte de `props.png` | `SpriteSheetLoader` |
| Estados, spawn, colisión pollo, fallback | `Props` |
| Detectar impactos del jugador y llamar `hit` | `GameEngine` |
| `playBreak` | `SoundSynth` |
| Dibujo de props/pollos | `Renderer` (drawables del motor) |

## 7. Verificación

- Quickstart V4 (romper bote/caja, pollo, heal, inerte), V7 (renombrar
  `props.png` → rects, sin errores).
- Tests: `props-lifecycle.test.ts` (máquina, una vez, clamp heal, fallback).
- grep: sin `<img>`; rectángulos de hitbox de prop **no** dibujados como
  debug (el prop sí se dibuja como parte del arte).
