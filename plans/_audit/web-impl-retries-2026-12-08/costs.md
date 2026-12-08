# Cost and time per step, from the runs page

Read from `make runs` on 2026-12-08: means over the last 8 finished feature runs. Cost is API-equivalent dollars computed from the transcripts' token counts; minutes are agent wall-clock summed over attempts.

Whole feature run: $53.90, 2.62 review cycles.

| step | runs | cost $ | minutes | attempts |
|---|---|---|---|---|
| e2e-specs | 8 | 2.87 | 24 | 1.50 |
| daemon-impl | 8 | 2.65 | 35 | 3.38 |
| web-impl | 6 | 6.53 | 58 | 4.33 |
| daemon-tests | 8 | 1.72 | 27 | 2.12 |
| web-tests | 6 | 1.62 | 8 | 2.50 |
| render-tests | 6 | 2.94 | 52 | 4.17 |
| e2e-validate | 7 | 1.25 | 42 | 1.57 |
| review | 8 | 19.24 | 180 | 2.62 |
| review › correctness | 8 | 7.89 | 19 | 2.62 |
| review › browser | 6 | 8.79 | 34 | 2.50 |
| review › maintainability | 8 | 4.07 | 7 | 1.88 |
| review › critic | 8 | 0.69 | 1 | 2.62 |
| doc-reconcile | 8 | 0.44 | 16 | 1.00 |
| orchestrator | 8 | 14.95 | 0 | 0.00 |
| comment pass | 6 | 0.94 | 0 | 0.00 |
| decisions | 2 | 3.95 | 0 | 0.00 |
| other | 3 | 2.46 | 0 | 0.00 |
