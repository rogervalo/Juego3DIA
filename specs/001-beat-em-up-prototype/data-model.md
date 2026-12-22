# Data Model: Prototipo Beat 'em Up 2.5D

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

## Modelo de coordenadas

| Campo | Significado | Regla |
|-------|-------------|-------|
| `x` | Posición horizontal en la calle | Limitada al rango `[minX, maxX]` del canvas |
| `groundY` | Posición en el suelo (profundidad); mayor valor = más cerca del observador | Limitada a `[minGroundY, maxGroundY]`; clave de orden de dibujo |
| `elevation` | Altura del salto sobre el suelo, en píxeles | `>= 0`; `0` significa en el suelo |
| `vy` | Velocidad vertical del salto | Se integra con gravedad; se anula al aterrizar |

El cuerpo se dibuja en `(x, groundY - elevation)`; la sombra ovalada, en
`(x, groundY)`. El orden de dibujo es por `groundY` ascendente.

## Entidades

### Player (jugador)

| Campo | Tipo | Descripción / validación |
|-------|------|--------------------------|
| `health` | number | `0 <= health <= maxHealth` (100 por defecto) |
| `maxHealth` | number | Constante de 100 para el prototipo |
| `position` | Coordenadas | `x`, `groundY`, `elevation`, `vy` |
| `facing` | `'left' \| 'right'` | Determina el lado del golpe; cambia con el movimiento horizontal |
| `jumpState` | `'grounded' \| 'airborne'` | `X` solo actúa si está `grounded` |
| `comboStep` | `0 \| 1 \| 2 \| 3` | `0` = sin cadena; se reinicia tras el tercer golpe o al expirar |
| `comboTimer` | number (s) | Cuenta atrás de la ventana de ~0.5 s; `<= 0` reinicia `comboStep` |
| `attackTimer` | number (s) | Duración visible de la hitbox del golpe actual |
| `specialTimer` | number (s) | Duración de la animación giratoria |

**Transiciones**

- Movimiento: cualquiera → desplazamiento en `x`/`groundY` (sin cambiar de estado).
- Salto: `grounded` --X--> `airborne` --gravedad/elevation=0--> `grounded`.
- Golpe: pulsar Z con `comboTimer > 0` avanza `1 → 2 → 3`; expirar o cuarta
  pulsación reinicia a `1`. Cada paso crea una hitbox temporal.
- Especial: pulsar C descuenta `ceil(maxHealth * 0.05)` sin bajar de `0`, aplica
  derribo en radio y reproduce el efecto; no se encadena con el combo.

### Enemy (enemigo)

| Campo | Tipo | Descripción / validación |
|-------|------|--------------------------|
| `kind` | `'basic' \| 'fast'` | Básico lento / rápido |
| `health` | number | `0 <= health <= maxHealth`; al llegar a `0` pasa a `down` |
| `speed` | number | `speed(fast) > speed(basic)` |
| `position` | Coordenadas | Misma convención que el jugador; sin salto en el prototipo |
| `state` | `'chase' \| 'attack' \| 'knockback' \| 'down'` | Ver transiciones |
| `stateTimer` | number (s) | Controla cooldown, retroceso y derribo |
| `attackCooldown` | number (s) | Evita ataques continuos en cada frame |

**Transiciones**

- `chase` --distancia <= rango--> `attack` --cooldown--> `chase`.
- `cualquiera` --recibe golpe--> `knockback` --temporizador--> `chase`.
- `cualquiera` --recibe especial--> `down` --temporizador-->
  eliminado de la oleada.
- `health <= 0` → `down` → se elimina de la lista activa.

### Wave (oleada)

| Campo | Tipo | Descripción / validación |
|-------|------|--------------------------|
| `number` | number | `>= 1`; se incrementa al superar la anterior |
| `enemies` | Enemy[] | Oleada 1: exactamente un `basic` y un `fast`; oleadas siguientes: al menos un `basic` y un `fast`; se mantienen entidades separadas aunque compartan posición |
| `spawnDelay` | number (s) | Pausa de 1.2 s entre oleadas (la primera aparece a los 0.8 s); sin interrumpir la partida |

**Regla**: la oleada se considera superada cuando `enemies.length === 0`; entonces
se crea la siguiente automáticamente.

### Attack / Hitbox

| Campo | Tipo | Descripción / validación |
|-------|------|--------------------------|
| `source` | `'player' \| 'enemy'` | Define quién recibe el daño |
| `shape` | `'melee' \| 'radial'` | Golpes en cadena vs. especial giratorio |
| `rect` | `{x, y, width, height}` | Rectángulo semitransparente dibujado en canvas |
| `damage` | number | Positivo; se resta a la vida del objetivo |
| `duration` | number (s) | Tiempo que la hitbox existe y se visualiza |
| `depthTolerance` | number | Máxima diferencia de `groundY` para impactar |

### Shadow (sombra)

No es una entidad independiente: es un óvalo derivado de `x` y `groundY` de cada
actor. Se dibuja siempre en el suelo, incluso durante el salto.

## Estado global

`GameEngine` posee el estado de la partida: `player`, `wave`, lista de enemigos,
tiempo de juego y bandera de fin de partida. No hay persistencia ni serialización:
reiniciar la partida reconstruye el estado inicial.
