# Checklist: Spec Quality — 005-enemy-sprites-knockdown-audio

**Date**: 2026-12-21

## Content Quality

- [x] No implementation details (tech stack, APIs, code structure) — solo comportamiento observable
- [x] All mandatory sections present (User Scenarios, Requirements, Success Criteria, Assumptions)
- [x] Every requirement has a unique FR-XXX identifier
- [x] All user stories have acceptance scenarios with Given/When/Then
- [x] All priorities assigned (P1/P2/P3)
- [x] Requirements are unambiguous and testable
- [x] Edge cases identified (asset ausente, muerte durante derribo, invulnerabilidad, aturdimiento reiniciado, dummy, bloqueo, M previo al desbloqueo, hit-stop, HUD 0 tras muerte, etc.)
- [x] Success criteria are measurable and technology-agnostic

## Coverage

- [x] All FRs trace to at least one user story
- [x] Each user story maps to at least one FR
- [x] Assumptions documented (frase truncada → cuadro [3], celdas 537.6 px, escala = cuerpo actual, cadencia 140 ms en vuelo, gettingUp/lying estáticos, dummy, hit-stop = dt 0, chispas ≠ hitboxes, etc.)
- [x] Dependencies identified (assets `enemy1.png` y `enemy1_knockdown.png` — verificados 2688×1512, reglas vigentes specs 003/004, Constitución v3.0.0)

## Open Questions

- [x] **No [NEEDS CLARIFICATION] markers remain** — resueltas el 2026-12-21 (Q1=ambos assets OK tras entrega del usuario, Q2=HUD superior único, Q3=1/3 aleatorio + tinte oscuro, Q4=hit-stop/shake solo en derribos, Q5=aturdimiento 0.25 s por golpe con IA pausada)

## Constitution Alignment

- [x] Principio I (remitido del gameplay): aturdimiento, derribo, invulnerabilidad y HUD descritos como reglas observables sin imponer algoritmo
- [x] Principio II (rendimiento): cadencias de 140 ms, hit-stop de 45 ms y timers 1.5 s/0.4 s como observables; sin requisitos contradictorios
- [x] **Principio III (hitboxes)**: v3.0.0 vigente — no se dibujan hitboxes de ataque; las chispas son partículas de impacto sobre el punto de colisión, no rectángulos de hitbox
