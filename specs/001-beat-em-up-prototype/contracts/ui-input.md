# UI & Input Contract: Prototipo Beat 'em Up 2.5D

**Feature**: [spec.md](./spec.md) | **Data model**: [data-model.md](./data-model.md)

Esta es la interfaz observable por el jugador: teclado, HUD y presentación visual en
canvas. No hay APIs de red ni servicios externos.

## 1. Contrato de teclado

| Tecla(s) | Acción | Tipo | Comportamiento observable |
|----------|--------|------|---------------------------|
| Flecha izquierda / A | Mover a la izquierda | Sostenida | El personaje avanza en `x` hacia la izquierda y mira a la izquierda |
| Flecha derecha / D | Mover a la derecha | Sostenida | El personaje avanza en `x` hacia la derecha y mira a la derecha |
| Flecha arriba / W | Alejarse en profundidad | Sostenida | `groundY` disminuye; el personaje sube en pantalla |
| Flecha abajo / S | Acercarse en profundidad | Sostenida | `groundY` aumenta; el personaje baja en pantalla |
| Z | Golpear | Única (con repeticiones contadas) | Encadena hasta tres golpes si se pulsa dentro de la ventana; cuarta pulsación reinicia la cadena |
| X | Saltar | Única | Trayectoria con gravedad; ignorada si ya está en el aire |
| C | Ataque especial giratorio | Única | Derriba enemigos cercanos y reduce la vida del jugador un 5% de la vida máxima, sin bajar de cero |

**Reglas**

- Mantener pulsada una tecla de dirección produce movimiento continuo.
- Los eventos repetidos del sistema operativo no disparan acciones únicas extra.
- Las teclas mapeadas no desplazan la página.
- Al perder el foco la ventana, todas las teclas se consideran soltadas.
- El jugador nunca sale del área jugable en ninguno de los dos ejes.

## 2. Contrato del HUD

| Elemento | Ubicación | Estado observable |
|----------|-----------|-------------------|
| Barra de vida | Esquina superior izquierda | Se rellena proporcionalmente a `health / maxHealth`; disminuye con el daño recibido y con el especial |
| Panel de controles | Parte inferior de la pantalla | Muestra cuatro grupos etiquetados: **Mover**, **Golpe**, **Salto**, **Especial**, con sus teclas |
| Teclas del panel | Dentro de cada grupo | Se iluminan mientras la tecla correspondiente esté pulsada; se apagan al soltarla o al perder el foco |
| Estado final | Centro de la pantalla (si aplica) | Aparece al agotar la vida y permite reiniciar |

El panel **Mover** representa las ocho direcciones; el estado iluminado que se
muestra para una pulsación concreta corresponde a la tecla real pulsada.

## 3. Contrato visual del canvas

| Elemento | Forma | Regla |
|----------|-------|-------|
| Personajes (jugador y enemigos) | Rectángulos | Dos colores distinguen al jugador del tipo básico y del rápido |
| Sombra | Óvalo en el suelo | Se dibuja en `(x, groundY)` para todos los actores, también durante el salto |
| Hitboxes de ataque | Rectángulos semitransparentes | Visibles mientras existe el ataque; permiten ver el alcance real |
| Orden de dibujo | Por `groundY` ascendente | El actor con `groundY` mayor (más abajo en pantalla) se dibuja el último y tapa a los demás |

No se usan imágenes, sprites, texturas, archivos de audio ni efectos de librerías
externas. Todo lo anterior se genera con primitivas de Canvas 2D y CSS.

## 4. Contrato de audio

| Evento | Efecto | Disponibilidad |
|--------|--------|----------------|
| Golpe (Z) | Golpe retro corto | Tras la primera interacción del usuario |
| Salto (X) | Barrido ascendente | Tras la primera interacción del usuario |
| Daño (jugador o enemigo) | Efecto más grave y largo | Tras la primera interacción del usuario |

Si el navegador bloquea o no soporta audio, el juego continúa sin interrupción y
sin errores en consola.
