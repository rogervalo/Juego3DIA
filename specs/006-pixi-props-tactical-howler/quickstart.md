# Quickstart — 006-pixi-props-tactical-howler

**Fecha**: 2026-12-22
**Objetivo**: validar de extremo a extremo los cuatro frentes de la feature
(PixiJS/scroll/GO, combate pegajoso + IA táctica, props/pollo, audio Howler
con synth por defecto), más las compuertas de calidad de la constitución v5.0.0.

---

## 1. Previos y comandos

| Paso | Comando | Resultado esperado |
|---|---|---|
| Instalar (añade pixi.js + howler) | `npm install` | sin errores |
| Tipos | `npm run typecheck` | sale 0, sin errores TS |
| Tests | `npm test` | **todos verdes** (44 existentes + táctica/props/audio nuevos) |
| Build | `npm run build` | `tsc --noEmit` + `vite build` sin errores |
| Desarrollo | `npm run dev` | sirve en `http://localhost:5173` |

Ejecutar §1 completo antes de cualquier escenario manual.

## 2. Escenarios manuales (con el juego corriendo)

### V1 — PixiJS, Z-sorting y actores (FR-001, SC-001, SC-007)
1. Abrir con WebGL habilitado → el juego renderiza (verificar en devtools que
   Pixi monta su view / no hay excepción de Application).
2. Observar ≥ 30 s: caminata Mario/enemigos 2 cuadros @140 ms, ataque [3],
   hurt, flipX, tinte tanque, hit-stop y shake **idénticos** a la spec 005.
3. Enfrentar a Mario y un enemigo en profundidades distintas (groundY 370 vs
   470): el de groundY menor se pinta **detrás**; un enemigo en el aire sigue
   ordenándose por su suelo.
4. Chispas de impacto siempre **encima** de los actores.

### V2 — Scroll por zonas y señal GO (FR-002, FR-003, SC-003)
1. Mover a Mario a izquierda/derecha → la cámara sigue con clamp a la zona
   actual; `bg_street.png` se desplaza en tiles (sin costuras visibles
   apreciables en el carril).
2. No se puede cruzar el borde derecho de la zona con enemigos vivos.
3. Derrotar la oleada de la zona 0 → **GO →** parpadea a la derecha.
4. Cruzar al sector 2 → GO desaparece, nueva oleada, fondo continúa.
5. Repetir hasta zona 2; al limpiarla, sin GO (o se oculta).

### V3 — Farolas y luces (FR-004)
1. Observar resplandores cálidos en las farolas por detrás de los actores,
   estables a 60 fps sin flicker raro.

### V4 — Props rompibles y pollo (FR-009..FR-012, SC-005)
1. En cada zona ver botes y cajas anclados al suelo (`props.png`).
2. Golpear un **bote** con cualquier ataque → sonido de ruptura, chispas,
   frame **roto** permanece, **1 pollo** aparece.
3. Golpear una **caja** → sonido, chispas, caja **desaparece**, 1 pollo.
4. Tocar el pollo → vida **+30** (tope max) y pollo desaparece.
5. Golpear de nuevo un bote roto → **nada** (inerte).
6. Vida llena + tocar pollo → pollo desaparece, vida igual (sin error).
7. `npm` no requiere nada en `public/audio/` para esto (el sonido de rotura
   sale del synth si no hay mp3).

### V5 — Derribo pegajoso (FR-006, SC-003)
1. Finisher (7.º golpe), patada aérea, empuje ×1.5, especial → el enemigo
   vuela **corto** (≤ ~140 px) y aterriza **en pantalla**, sin salir volando
   ni al borde de la cámara.
2. Ciclo tirado 1.5 s → levantarse 0.4 s → perseguir **sin cambios**.

### V6 — IA táctica (FR-007, FR-008, SC-004)
1. Juntar **4+ enemigos** vivos → contar en `attack`: **nunca > 2**
   (instrumentar con log temporal si hace falta; o bien observar que solo
   dos atacan a la vez).
2. Los demás se colocan a los **costados** de Mario (izq/der), sin
   amontonarse en la misma x (separación ≥ 42 px visible).
3. Matar/aturdir a un atacante → **otro** toma el hueco en el siguiente
   intercambio.
4. El dummy sigue sin atacar.

### V7 — Degradación de assets y WebGL (FR-005, FR-007 de render, SC-007)
1. Renombrar `public/sprites/bg_street.png` → recargar: **fondo geométrico
   actual**, sin errores, scroll y GO siguen.
2. Renombrar `public/sprites/props.png` → recargar: props como **rectángulos
   de respaldo**, misma máquina de ruptura/pollo.
3. Restaurar ambos → V1–V4 vuelven.
4. Forzar fallback WebGL (p. ej. flags de navegador que deshabilitan WebGL
   o lanzar excepción controlada en init de prueba) → el juego arranca en
   **Canvas 2D** y es jugable 60 s sin errores.
5. Renombrar hojas de Mario/enemigos → degradaciones 005 intactas.

### V8 — Audio: synth por defecto y M (FR-013..FR-016, SC-006)
1. Con **`public/audio/` ausente** (estado real del repo): primer gesto
   desbloquea audio; golpes ligeros/pesados y roturas suenan con el **synth
   mejorado** (distinguible, sin errores en consola).
2. **No** hay música (esperado sin mp3) y no hay errores por ficheros 404
   repetidos.
3. Tecla **M** → silencia al instante (también en pausa); badge MUTE
   sincronizado; M de nuevo → reactiva.
4. Opcional con mp3: copiar `bgm_street.mp3` / `punch_light.mp3` /
   `punch_heavy.mp3` / `break_crate.mp3` a `public/audio/` → BGM en bucle
   desde el primer gesto y esos efectos usan Howler; retirar el archivo →
   fallback synth sin recargar reglas.
5. Resto de efectos (derribo, bloqueo, salto, daño, derrota) siguen
   sintetizados siempre.

### V9 — Regresión specs 001–005 (SC-001, SC-007)
1. Controles WASD/O/J/K/C/P/M y panel actualizados (sin cambios de teclas).
2. Hit-confirm, combo 7 pasos, bloqueo 30 %, tanques, HUD enemigo, ondas,
   separación → sin cambios de regla.
3. **Cero hitboxes dibujadas** ≥ 60 s (incluidos props: sí se dibuja el prop
   como arte, no su rect de colisión).

## 3. Compuertas de calidad (antes de dar la feature por completa)

- [ ] `npm run typecheck` → 0 errores
- [ ] `npm test` → todos verdes (incluye `tactical-ai`, `props-lifecycle`,
      `audio-fallback`)
- [ ] `npm run build` → build de producción sin errores
- [ ] Revisión sin etiquetas `<img>`/`<audio>`/`<video>` ni red externa
- [ ] `grep 'from "pixi.js"'` solo en `src/Renderer.ts`
- [ ] `grep 'from "howler"'` solo en `src/SoundSynth.ts`
- [ ] Sin restos de dibujo de hitboxes (`spec.rect` solo en colisión)
- [ ] Fallback WebGL → Canvas 2D jugable (V7.4)
- [ ] Fallback `bg_street` y `props.png` (V7.1–V7.2)
- [ ] Audio 100 % operativo **sin** archivos en `public/audio/` (V8.1–V8.3)
- [ ] Lógica confinada a `GameEngine`, `Player`, `Enemy`, `InputHandler`,
      `SoundSynth`, `SpriteSheetLoader` + **`Renderer`, `Props`** (v5.0.0)
- [ ] Constitución en **v5.0.0** con enmienda ratificada 2026-12-22

## 4. Referencias

- Render/cámara/GO: [contracts/pixi-render.md](./contracts/pixi-render.md)
- Props y pollo: [contracts/props-lifecycle.md](./contracts/props-lifecycle.md)
- Derribo e IA táctica: [contracts/tactical-ai.md](./contracts/tactical-ai.md)
- Audio Howler/synth: [contracts/audio-howler.md](./contracts/audio-howler.md)
- Estados y entidades: [data-model.md](./data-model.md)
- Decisiones: [research.md](./research.md)
- Gate de constitución: [plan.md](./plan.md) § Constitution Check
