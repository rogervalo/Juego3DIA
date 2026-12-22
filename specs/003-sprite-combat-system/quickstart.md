# Quickstart: validación de 003-sprite-combat-system

**Feature**: 003-sprite-combat-system | **Date**: 2026-12-17
**Spec**: [spec.md](./spec.md) | **Contratos**: [sprite-sheets.md](./contracts/sprite-sheets.md), [ui-input.md](./contracts/ui-input.md) | **Modelo**: [data-model.md](./data-model.md)

Guía de validación manual/automatizable por comandos. Sin código de
implementación: los escenarios prueban el comportamiento observable del spec.

## 1. Requisitos previos

- Node.js ≥ 18 y npm.
- Los dos assets en `public/sprites/` (ver [contrato](./contracts/sprite-sheets.md) §1).
- Navegador de escritorio reciente.

## 2. Comandos

```bash
npm install        # una vez
npm run typecheck  # tsc --noEmit (strict) — debe terminar sin errores
npm run build      # tsc + vite build — sin errores ni warnings críticos
npm run dev        # servidor local de Vite
```

Estado esperado: los tres comandos en verde antes de probar en el navegador;
`npm run dev` sirve la partida en la URL indicada (p. ej. localhost:5173).

## 3. Escenarios de validación (→ criterios de éxito)

| # | Escenario | Pasos | Esperado (SC) |
|---|---|---|---|
| V1 | Carga y poses | Abrir la partida; observar idle → caminar → saltar | Pose de sprite en cada estado, sin rectángulos azules (SC-001 base, FR-001) |
| V2 | Anclaje de pies | Caminar y encadenar 7 golpes frente a cámara | Sin "saltos" ni desplazamientos verticales entre frames: los pies pegados al suelo (SC-003, ≤1 px) |
| V3 | Volteo | Mover a la izquierda / derecha | Sprite volteado al mirar a la izquierda; sombra siempre en el suelo durante el salto (SC-005) |
| V4 | Combo de 7 | Con enemigo a distancia, pulsar Z 7 veces seguidas < 0,7 s entre pulsaciones | punch1→…→finisher en orden; finisher ≥ 2× daño y enemigo retrocede claramente más (SC-001, SC-002) |
| V5 | Reinicio de ventana | Pulsar Z, esperar > 0,7 s, pulsar Z | Nueva cadena por punch1 (SC-001) |
| V6 | Patada aérea | Saltar (X) y pulsar Z en el aire sobre un enemigo | Pose jumpKick, hitbox visible, enemigo dañado 1× por salto, hitbox desaparece al aterrizar (SC-006) |
| V7 | Placaje en carrera* | Doble toque D (spec 002) → correr → pulsar Z hacia un enemigo | Pose dashShove; todo enemigo de la trayectoria recibe daño y retroceso; sin hitbox al terminar (SC-007) |
| V8 | Bloqueo frontal | Mantener K con enemigo al frente que ataca | Pose block; vida bajada ≤ 30 % del golpe base; jugador sin retroceso (SC-008) |
| V9 | Bloqueo dorsal | Girar/esquivar para recibir un golpe por la espalda con K mantenido | 100 % del daño con retroceso normal (SC-008) |
| V10 | Z con guarda | Mantener K y pulsar Z | Se cancela la guarda y sale punch1 (US4-4) |
| V11 | K en el aire | Saltar y mantener K | Sin bloqueo ni pose block (US4-5) |
| V12 | Fallback | Renombrar `public/sprites/mario_combat1.png` (o bloquear la red) y recargar | Rectángulo azul de respaldo; el juego entero sigue jugable (SC-004) |
| V13 | Regresión 001 | Movimiento 8 direcciones, X salto, C especial, panel de teclas, Enter reinicia, oleadas | Comportamiento idéntico al previo (SC-009) |
| V14 | Panel | Observar el panel inferior; pulsar K | Quinto grupo «Bloqueo» visible; la tecla K se ilumina mientras se mantiene (FR-015) |
| V15 | Rendimiento | Jugar 60 s con enemigos y combos | 60 fps perceptibles; sin congelaciones (arranque con escaneo único) |

\* V7 requiere la spec 002 (carrera por doble toque) implementada; sin ella,
verificar que `running` nunca se activa y el placaje no se dispara (seam R11),
mientras V1-V6, V8-V15 pasan igualmente.

## 4. Verificación de calidad (compuertas constitucionales)

```bash
npm run typecheck && npm run build
```

- [ ] Sin errores `tsc --noEmit` con `strict: true`.
- [ ] Build Vite sin errores ni warnings críticos.
- [ ] Sin etiquetas `<img>`/`<audio>`/`<video>` ni llamadas a red en `src/`.
- [ ] Lógica confinada a `GameEngine`, `Player`, `Enemy`, `InputHandler`,
      `SoundSynth` y `SpriteSheetLoader`.
- [ ] Hitboxes dibujadas semitransparentes (incluida la sostenida del
      jumpKick/placaje).
- [ ] Con PNG bloqueado → respaldo rectangular (compuerta de fallback).

## 5. Puntos de fallo conocidos

| Síntoma | Causa probable | Referencia |
|---|---|---|
| Pose con los pies "flotando" | anclaje por centro en vez de bbox bottom | research R3 |
| Celdas mezcladas (brazo de otra pose) | partición sin `round` en bordes | research R1 |
| `getImageData` lanza SecurityError | origen distinto de `public/` (p. ej. `file://`) → debe caer a fallback | research R5/R14 |
| Placaje nunca dispara | spec 002 no implementada (`running = false`) | research R11 |
| Daño frontal no reducido con K | frontal calculado sin `facing` o guarda anulada por ataque en curso | data-model §7, R6 |
