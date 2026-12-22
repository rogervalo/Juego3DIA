# Quickstart — 005-enemy-sprites-knockdown-audio

**Fecha**: 2026-12-21
**Objetivo**: validar de extremo a extremo los cuatro frentes de la feature
(sprites de enemigos, ciclo de derribo, HUD con tanques y audio/game feel),
más las compuertas de calidad.

---

## 1. Previos y comandos

| Paso | Comando | Resultado esperado |
|---|---|---|
| Instalar (si hace falta) | `npm install` | sin errores |
| Tipos | `npm run typecheck` | sale 0, sin errores TS |
| Tests | `npm test` | **todos verdes** (32 existentes + `enemy-knockdown` nuevo) |
| Build | `npm run build` | `tsc --noEmit` + `vite build` sin errores |
| Desarrollo | `npm run dev` | sirve en `http://localhost:5173` |

Ejecutar §1 completo antes de cualquier escenario manual.

## 2. Escenarios manuales (con el juego corriendo)

### V1 — Sprites de enemigos: caminata y orientación (FR-001, FR-003, FR-006, SC-001)
1. Empezar una oleada y observar a los enemigos persiguiendo a Mario ≥ 30 s.
2. **Esperado**: ya **no** son rectángulos; caminan alternando **2 cuadros**
   (paso ↔ paso) a **140 ms ±10**; pies anclados a la línea de suelo
   (desplazamiento ≤ 1 px entre cuadros); tamaño coherente con su cuerpo actual
   (basic más alto que fast).
3. Mover a Mario a izquierda/derecha: los enemigos **siempre miran hacia él**
   (si aparecen del revés, invertir la condición de flipX en `drawEnemy` — supuesto
   R2: arte orientado a la derecha).

### V2 — Ataque y aturdimiento sin retroceso (FR-004, FR-005, FR-008, SC-002)
1. Dejar que un enemigo ataque al dummy/Mario → durante su golpe muestra el
   cuadro **[3] (punch)** fijo.
2. Encadenar 6 golpes confirmados contra un enemigo (combo terrestre):
   - **Esperado**: cada impacto lo deja **aturdido en el sitio** (Δx/Δy ≤ 1 px,
     sin retroceso), alterna **hurt1 ↔ hurt2** a 140 ms, su IA queda pausada
     ~0.25 s (reiniciándose con cada golpe) y su ataque en curso se cancela.
   - Sin hit-stop ni sacudida en estos 6 golpes.
3. Tras el último golpe normal, a los ~0.25 s reanuda la persecución.

### V3 — Ciclo de derribo e invulnerabilidad (FR-009, FR-010, FR-011, SC-003)
1. Encadenar hasta el **finisher (7.º golpe)** contra un enemigo con vida > 0.
   **Esperado**: sale **lanzado en parábola** (airKnockback1/2 alternando a 140 ms
   con retroceso horizontal) → cae → **tirado 1.5 s** → **levantándose ~0.4 s**
   → vuelve a perseguir (≤ ~0.1 s adicional).
2. Repetir con **patada aérea (J+O)**, **empuje en carrera** y **especial (C)**
   → mismo ciclo.
3. **Invulnerabilidad**: mientras vuela/tirado/levantándose, golpearlo
   repetidamente → **la vida no baja**, los timers no se reinician ni cambia su
   trayectoria.
4. **Stagger sobre derribo**: un golpe normal durante el stagger reinicia 0.25 s;
   un derribo durante el stagger lanza de inmediato.
5. **Muerte**: llevar un enemigo a 0 de vida (incluso con el finisher) →
   **cae y desvanece sin gettingUp**; la escena lo retira igual que antes.

### V4 — HUD de vida y tanques (FR-012, FR-013, SC-004)
1. Golpear por primera vez a un enemigo → aparece junto a VIDA la barra
   **ENEMIGO** con su vida actual/máxima; se actualiza **en el mismo frame** de
   cada impacto.
2. Matar al enemigo referenciado → la barra queda en **0** hasta el siguiente
   impacto (que la reasigna al nuevo enemigo).
3. Generar ~15 enemigos (varias oleadas) → **3-7 (≈1/3)** aparecen con **tinte
   oscuro** y aguantan **el doble** de golpes; mismo tamaño/velocidad/daño.
4. El dummy también puede salir tanque (sorteo por instancia); su vida nunca baja
   de 1.

### V5 — Audio retro y mute (FR-014, FR-015, SC-005)
1. Con sonido activo, provocar cada evento y verificar que **suenan distintos**:
   golpes 1-3 (ligero), 4-6 (medio), finisher (pesado), derribo, caída al suelo,
   patada aérea, empuje, bloqueo con **K** (metálico), salto con **J**, daño
   recibido por Mario, derrota de un enemigo.
2. Presionar **M** → silencia/reactiva **al instante** (funciona también en
   pausa) y el badge **MUTE** del HUD aparece/desaparece en el mismo frame.
3. El audio efectivo arranca con el primer gesto (desbloqueo actual intacto);
   M pulsado antes también actualiza el indicador.
4. El swing del golpe (prensa sin impacto) sigue sonando como hasta ahora.

### V6 — Chispas, hit-stop y screen shake (FR-016, FR-017, SC-006)
1. Golpear al enemigo → **chispas amarillas/blancas** en el punto de impacto.
2. Bloquear frontalmente un ataque enemigo con **K** → **chispas azules** +
   sonido metálico.
3. Derribar (finisher/patada/empuje/especial) → la acción **se congela ~45 ms**
   y la cámara **vibra brevemente**.
4. Los 6 golpes normales del combo: **ni hit-stop ni shake** (contraste directo
   con V6.3).

### V7 — Degradación de hojas (FR-007, SC-007)
1. Renombrar `public/sprites/enemy1_knockdown.png` (p. ej. a `.bak`) → recargar.
   **Esperado**: arranca sin errores; stagger muestra solo hurt1; vuelo/tirado/
   levantamiento usan el cuadro disponible de `enemy1.png`; combate intacto.
2. Renombrar **también** `enemy1.png` → recargar. **Esperado**: enemigos vuelven
   al **render procedural actual** (rectángulos, con tinte si son tanques), sin
   errores.
3. Restaurar ambos archivos y recargar → V1 vuelve a funcionar.

### V8 — Regresión de specs 001-004 (SC-007)
1. Controles: **WASD** mover, doble-tap correr, **O** combo con hit-confirm
   (whiff→jab, 7 pasos), **J** salto, **K** bloqueo, **C** especial, **P** pausa —
   sin cambios; panel de controles actualizado con el grupo **M**.
2. Sprites de Mario (caminata/carrera/pesas), sombra, tinte del especial,
   prioridad de pose de daño, ondas, separación de enemigos, límites → sin cambios.
3. **Cero hitboxes dibujadas** durante ≥ 60 s de juego (incluidos derribos y
   chispas: las chispas son partículas, no hitboxes).

## 3. Compuertas de calidad (antes de dar la feature por completa)

- [x] `npm run typecheck` → 0 errores
- [x] `npm test` → todos verdes (incluye `tests/unit/enemy-knockdown.test.ts`)
- [x] `npm run build` → build de producción sin errores
- [x] Revisión sin etiquetas `<img>`/`<audio>`/`<video>` ni llamadas de red
- [x] V8.3: sin restos de dibujo de hitboxes (`grep` de `spec.rect` solo en usos
      de colisión)
- [ ] Fallback procedural operativo con **ambas** hojas ausentes (V7) — constitución III
- [ ] Fallback del protagonista intacto (V8) — constitución III
- [x] Lógica confinada a `GameEngine`, `Player`, `Enemy`, `InputHandler`,
      `SoundSynth`, `SpriteSheetLoader`, `types`, `main.ts` — constitución IV
      (sin clases nuevas; solo interfaces de datos)
- [x] Audio 100 % sintetizado (Web Audio API) — constitución I/II

## 4. Referencias

- Ciclo de derribo: [contracts/knockdown-lifecycle.md](./contracts/knockdown-lifecycle.md)
- Hojas y mapeo de cuadros: [contracts/enemy-sprites.md](./contracts/enemy-sprites.md)
- HUD/audio/game feel: [contracts/combat-feedback.md](./contracts/combat-feedback.md)
- Estados y transiciones: [data-model.md](./data-model.md)
- Decisiones: [research.md](./research.md)
