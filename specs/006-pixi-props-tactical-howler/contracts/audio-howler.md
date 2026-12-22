# Contract: Audio Howler preparado + synth Web Audio mejorado

**Feature**: 006-pixi-props-tactical-howler
**Fecha**: 2026-12-22
**Relación**: delta sobre `SoundSynth` de `specs/005/contracts/combat-feedback.md`
(sección de audio). Ratificación de usuario 2026-12-22: Howler **preparado**
para MP3 futuros, **sin requerir** archivos en `public/audio/` por ahora;
operación por defecto con **synth Web Audio mejorado**. Constitución **v5.0.0**
(Principio II).

---

## 1. Dependencia y confinamiento

| Ítem | Valor |
|---|---|
| Paquete | `howler@^2.2.4` |
| Importador único | `src/SoundSynth.ts` |
| Fachada | `SoundSynth` sigue siendo el único punto de audio (constitución IV) |
| API pública `play*` | firmas existentes **sin romperse**; + `playBreak()`, `playBgm()` |

## 2. Clips opcionales (sin archivos obligatorios)

| `AudioSourceKey` | Archivo futuro | Si existe y carga | Si falta / error |
|---|---|---|---|
| `bgm` | `/audio/bgm_street.mp3` | `Howl` loop `volume≈0.4`, arranca en unlock | **sin música** (no-op) |
| `punchLight` | `/audio/punch_light.mp3` | `Howl` `volume≈0.6` | synth `playHitLight` **mejorado** |
| `punchHeavy` | `/audio/punch_heavy.mp3` | idem | synth `playHitHeavy` **mejorado** |
| `breakCrate` | `/audio/break_crate.mp3` | idem | synth `playBreak` **nuevo** |

- Carga: crear `Howl({ src, preload: true })`; en `onloaderror`/`onplayerror`
  marcar no disponible y **no reintentar** en bucle.
- Sin `public/audio/` (estado actual del repo): **0 `Howl` activos**, todo el
  juego suena por synth — comportamiento esperado y completo.
- Efectos no listados (medios, derribo, caída, patada, empuje, bloqueo, salto,
  daño Mario, derrota, swing) **siguen 100 % sintetizados** siempre.

## 3. Matriz de emparejamiento de eventos (GameEngine → SoundSynth)

| Evento de juego | Método | Con mp3 | Sin mp3 |
|---|---|---|---|
| Golpes combo 1–3 | `playHitLight` | `punchLight` | synth ligero mejorado |
| Golpes combo 4–6 | `playHitMedium` | *(sin clip)* | synth (actual/mejorado) |
| Remate (7) / especial | `playHitHeavy` | `punchHeavy` | synth pesado mejorado |
| Derribo | `playKnockdown` | *(sin clip)* | synth |
| Ruptura de prop | `playBreak` | `breakCrate` | synth ruptura |
| Resto | métodos actuales | *(sin clip)* | synth |

## 4. Synth mejorado (por defecto)

- Misma Web Audio API (`OscillatorNode` + `AudioBuffer` noise) — sin archivos.
- Mejoras: capa doble (osc principal + sub corto), envolventes con attack
  breve antes del decay, presets más nítidos para ligero/pesado y `playBreak`
  (ruido filtrado + caída tonal).
- API interna `tone`/`noise` se pueden refinar sin tocar `GameEngine`.

## 5. Mute global (FR-016)

```
toggleMute():
  muted = !muted
  Howler.mute(muted)          // silencia todos los Howl
  // synth ya respeta muted en tone/noise
  return muted
```

- Instantáneo, también con juego en pausa (como 005).
- Badge DOM `#mute-indicator` sigue en `GameEngine.syncMuteBadge`.
- M antes del primer gesto: estado `muted` aplicado al unlock (BGM no arranca
  si muted).

## 6. Unlock / autoplay (FR-013)

- Mismo desbloqueo actual: `keydown`/`pointerdown` → `unlock()`.
- En `unlock`: reanudar `AudioContext` +, si `clips.bgm` loaded y
  `!muted`, `clips.bgm.play()` (loop).
- Navegadores con autoplay bloqueado: sin gesto → sin BGM (aceptado; el
  synth de SFX ya manejaba suspended).

## 7. Errores y degradación

| Situación | Comportamiento |
|---|---|
| Archivo 404 / corrupto | `onloaderror` → fallback synth, **sin** throw ni retry loop |
| `public/audio/` no existe | igual que 404 (estado actual) |
| Howler no inicializa | try/catch → solo synth |
| M + archivo presente | Howler.mute + synth muted, mismo frame |

## 8. Verificación

- Quickstart V9 (audio sin MP3 = synth mejorado audible, M unificado),
  V10 opcional (copiar un mp3 a `public/audio/` → se usa Howler; retirarlo →
  fallback).
- Tests: `audio-fallback.test.ts` (mock `Howl`; matriz presente/ausente;
  `toggleMute` invoca mute de Howler).
- grep: `from "howler"` solo en `SoundSynth.ts`; sin etiquetas `<audio>`;
  sin fetch a CDNs.
