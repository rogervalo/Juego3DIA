# Quickstart: Prototipo Beat 'em Up 2.5D

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) |
**Contracts**: [ui-input.md](./contracts/ui-input.md) | **Model**: [data-model.md](./data-model.md)

Guía de validación de extremo a extremo. Contiene comandos y escenarios de comprobación,
no código de implementación.

## Prerrequisitos

- Node.js 18+ y npm.
- Navegador de escritorio reciente con teclado físico (Chromium y un segundo motor
  recomendado).
- Sin servicios externos, credenciales ni archivos de audio/imagen.

## Puesta en marcha

```bash
npm install
npm run dev
```

Abrir la URL local que muestra Vite. Para comprobar la versión de producción:

```bash
npm run typecheck
npm run build
npm run preview
```

`typecheck` y `build` deben terminar sin errores. No debe aparecer ninguna petición
de red a dominios externos.

## Escenarios de validación manual

1. **Arranque y HUD** — Al cargar, se ven el canvas, la barra de vida llena arriba a
   la izquierda y el panel con Mover/Golpe/Salto/Especial abajo. Sin errores en consola.
2. **Movimiento en ocho direcciones** — Probar Flechas y WASD. El personaje se mueve
   en calle y profundidad, y se detiene en los bordes del área jugable.
3. **Profundidad visual** — Mover al jugador junto al dummy de profundidad a la
   misma altura de calle; quien esté más abajo en pantalla debe tapar al otro. Las
   sombras ovaladas quedan en el suelo.
4. **Combo** — Golpear con Z tres veces seguidas: se ven tres impactos y sus hitboxes
   semitransparentes. Una cuarta pulsación reinicia la cadena; si se espera más que
   la ventana de combo, la cadena también se reinicia.
5. **Salto** — Pulsar X: el personaje sube y baja por gravedad, la sombra permanece
   fija en el suelo y una segunda pulsación en el aire no produce otro salto.
6. **Especial** — Pulsar C cerca de un enemigo: el enemigo cae/retrocede, la barra de
   vida baja un 5% de la vida máxima y la vida nunca es negativa.
7. **Oleadas** — Confirmar que aparecen un enemigo básico lento y uno rápido, que
   persiguen, atacan a distancia corta y retroceden al recibir daño; al derrotarlos
   comienza la siguiente oleada sin interrumpir la partida.
8. **Panel iluminado** — Mantener pulsadas las teclas de movimiento, Z, X y C: sus
   teclas del panel se iluminan y se apagan al soltarlas. Probar alt-tab con una
   tecla pulsada: al volver, no queda iluminada ni se mueve el personaje.
9. **Audio** — Antes de la primera pulsación no se oye nada; tras ella, golpe, salto
   y daño suenan distinto. Desactivar el audio del navegador: el juego sigue jugable
   y la consola no muestra errores.
10. **Fin de partida** — Agotar la vida: aparece el estado final y se puede reiniciar
    para volver a la primera oleada.

## Criterios de aceptación de la validación

- Los diez escenarios se completan sin errores en consola.
- `npm run typecheck` y `npm run build` terminan correctamente.
- No se cargan imágenes, audio ni dependencias externas en tiempo de ejecución.
- Los resultados coinciden con el [contrato de UI y entrada](./contracts/ui-input.md)
  y con los criterios medibles de la [especificación](./spec.md).
