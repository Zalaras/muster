# Minor check: sweep-2026-12-13-1, review cycle 1

| Minor | Commit | Satisfied how |
|---|---|---|
| maintainability Minor 1 (`hovertip.ts` `tipAction` domain) | 38ebb2ab, 97fe7d1a | `tipAction(openKey: string, next: unknown): "keep" \| "rebuild"`; `refresh` closes on a null model before calling it, so no unreachable state remains and the extra `current !== null` check is gone; the three unreachable table rows were dropped (close-on-null stays covered in a browser by `render/card-location.spec.ts`, focused session goes away). |
| maintainability Minor 2 (`focusview.ts` doc comments) | 38ebb2ab | `sizenoteState` has its own doc describing the returned state; `renderSizenote` carries the `reserving`/NBSP explanation again, where `features/focus.ts:276` points. |
| code Minor 1 (`rail.spec.ts` step title) | c418b1f9 | Test and step titles now claim only what is asserted: (ii) the uninvolved card keeps focus, (iii) no terminal takes focus. |
| code Minor 2 (`card-location.spec.ts` pre-delay timing) | c418b1f9 | The two pre-delay checks pause the page clock, so the 350 ms timer advances only by `settleFor` (virtual 200 ms; 200 ms, leave, 500 ms) and cannot fire on real time. |

Note: comment pass cycle 2 dropped the one-line `sizenoteState` doc as restating its code (judge: explains, doesn't guard). The load-bearing half of maintainability Minor 2 — the `reserving`/NBSP explanation on `renderSizenote`, where `features/focus.ts:276` points — was kept.
