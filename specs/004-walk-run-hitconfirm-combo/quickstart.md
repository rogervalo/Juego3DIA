# Quickstart — 004-walk-run-hitconfirm-combo

**Fecha**: 2026-12-21
**Objetivo**: validar de extremo a extremo los tres frentes de la feature
(animaciones multi-frame, hit-confirm del combo y ausencia de hitboxes dibujadas),
más las compuertas de calidad.

---

## 1. Previos y comandos

| Paso | Comando | Resultado esperado |
|---|---|---|
| Instalar (si hace falta) | `npm install` | sin errores |
| Tipos | `npm run typecheck` | sale 0, sin errores TS |
| Tests | `npm test` | **todos verdes** (2 nuevos + 1 existente actualizado) |
| Build | `npm run build` | `tsc --noEmit` + `vite build` sin errores |
| Desarrollo | `npm run dev` | sirve en `http://localhost:5173` |

Ejecutar §1 completo antes de cualquier escenario manual.

## 2. Escenarios manuales (con el juego corriendo)

### V1 — Caminata (FR-001, SC-001)
1. Mover a Mario por el suelo manteniendo una dirección ≥ 30 s.
2. **Esperado**: ciclo continuo de **4 cuadros** (paso abierto ↔ cerrado) del sheet
   nuevo a **110 ms/cuadro**; sin congelamientos; sin parpadeos a pose estática.
3. Comprobación de cadencia: DevTools → grabación de Performance o simplemente
   alternancia visible marcada (≈9 cuadros/seg).

### V2 — Carrera (FR-002, SC-002) — estado forzado
> La carrera no tiene activador hasta la spec 002 (Q1=A). Para validar el clip:

1. Temporalmente cambiar el valor inicial de `running` en `src/Player.ts` a `true`.
2. `npm run dev` → mantener dirección.
3. **Esperado**: ciclo de **3 cuadros** (cuadros 4-5 del sheet nuevo + frame de
   carrera de `mario_combat2.png`) a **90 ms/cuadro**, en bucle.
4. **Revertir** el cambio (`running = false`) antes de continuar.

### V3 — Anclaje y tamaño (FR-003, SC-001/002)
1. Con V1 activo, observar la línea de suelo (o capturar 2 cuadros consecutivos).
2. **Esperado**: los pies permanecen en la misma línea (desplazamiento ≤ 1 px) y
   el tamaño del personaje no salta respecto a `idle` ni entre cuadros del ciclo
   (incluido el frame de `mario_combat2.png` dentro del ciclo de carrera).
3. Si el frame de carrera cambia de tamaño de forma perceptible → incidencia para
   la mitigación de R2 (normalización por frame).

### V4 — Hit-confirm del combo (FR-004..FR-007, SC-003/004)
1. **Whiff**: con ningún enemigo cerca, presionar golpe 3 veces seguidas
   (entre pulsaciones, sin impactos) → **cada** golpe debe ser el jab (paso 1).
2. **Confirmación**: impactar al enemigo dummy (1 golpe visible) y, dentro de
   0,7 s, presionar golpe de nuevo → debe salir el **paso 2**.
3. **Cadena completa**: 7 golpes confirmados seguidos (impactando siempre dentro
   de la ventana) → el 7.º es el **finisher** (mayor alcance/daño 20) y el
   siguiente vuelve a jab.
4. **Cambio de objetivo**: confirmar paso contra el enemigo A y, dentro de la
   ventana, impactar al enemigo B → la cadena **continúa** (paso n+1), no vuelve
   a jab.
5. **Daño propio**: con la cadena activa, recibir un golpe sin bloquear → el
   siguiente golpe es jab.
6. **Especial/sostenidos**: patada aérea, placaje y especial no alteran la cadena
   (presionarlos entre golpes del combo y verificar que el paso no avanza por ellos).

### V5 — Cero hitboxes dibujadas (FR-008/FR-009, SC-005)
1. Jugar ≥ 60 s: golpes del jugador (combo, especial), patada aérea, placaje y
   ataques de enemigos (incluido el telegraph de su ataque).
2. **Esperado**: **cero** rectángulos de ataque en pantalla; sombras, sprites,
   tinte del especial y panel siguen visibles.
3. Verificación estática: `grep -n "drawAttacks\|spawnEnemyAttackHitbox\|sustainedVisual\|ActiveAttack\|ENEMY_ATTACK_DURATION\|SUSTAINED_VISUAL_DURATION" src/` → sin resultados; `grep -rn "spec.rect" src/GameEngine.ts` → solo usos de colisión (no de dibujo).

### V6 — Degradación sin el sheet3 (FR-010)
1. Renombrar `public/sprites/mario_walk_run.png` (p. ej. a `.bak`) y recargar.
2. **Esperado**: el juego arranca sin errores; caminata y carrera usan el paso
   estático actual; el resto de poses/sprites funcionan; combo sin cambios.
3. Restaurar el archivo y recargar → V1 vuelve a funcionar.

### V7 — Regresión de la spec 003 (FR-011, SC-006)
1. flipX al cambiar de dirección, sombra, tinte `#a5b4fc` del especial, prioridad
   de pose de daño, bloqueo con K y fallback rectangular (con V6) → sin cambios.
2. Panel de controles de `index.html` → idéntico (sin teclas nuevas).

## 3. Compuertas de calidad (antes de dar la feature por completa)

- [x] `npm run typecheck` → 0 errores
- [x] `npm test` → todos verdes (incluye actualización de `player-combo.test.ts`
      a la semántica hit-confirm y los tests nuevos `player-hitconfirm` /
      `player-anim`)
- [x] `npm run build` → build de producción sin errores
- [x] Revisión sin etiquetas `<img>`/`<audio>`/`<video>` ni llamadas de red
- [x] V5 §2 (grep) sin restos de dibujo de hitboxes
- [ ] Fallback rectangular operativo (V6) — constitución III
- [x] Lógica confinada a `GameEngine`, `Player`, `Enemy`, `InputHandler`,
      `SoundSynth`, `SpriteSheetLoader` — constitución IV (sin clases nuevas)

## 4. Referencias

- Reglas de combo: [contracts/combo-hit-confirm.md](./contracts/combo-hit-confirm.md)
- Clips y hoja3: [contracts/sprite-animations.md](./contracts/sprite-animations.md)
- Alcance de hitboxes: [contracts/hitbox-visibility.md](./contracts/hitbox-visibility.md)
- Estados y transiciones: [data-model.md](./data-model.md)
- Decisiones: [research.md](./research.md)
