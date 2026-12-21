# Delivery status · 2026-12-21

The live research base works end to end: device opt-in → local measurements → controlled answers → reviewed numeric export → offline aggregate evaluation. This is not 95% of the original twelve-phase blueprint, and software completion is separate from scientific validation.

| Blueprint phase | Current state | Remaining work |
|---|---|---|
| 1. Dashboard | Working live UI and synthetic replay | Further usability testing and visual refinement |
| 2. Backend/database | Tested local consent/state/erasure API; volatile SQLite | Optional live integration, durable consent-aware storage and migrations |
| 3. Camera/microphone | Working opt-in streams and shutdown handling | Wider device/browser testing |
| 4. Face/eyes | Local landmarks, geometry, calibrated blink candidates | Validation across head positions, lighting, glasses and tracking failures |
| 5. Voice | Local level and experimental periodic pitch | Validated voice activity, pauses, jitter/shimmer and prosody measures |
| 6. Language | Optional manually reviewed transcript counts | Automatic local transcription and word-level timing |
| 7. Body/respiration | Not implemented | Pose tracking, normalization, measurement validation; respiration requires separate evidence |
| 8. Personal baseline | Working 15-second reference with coverage gates | Study-specific reference integration and repeatability validation |
| 9. Controlled dataset | Working guided pilot protocol and explicit numeric export | Voluntary independent participants, reviewed compliance and frozen collection plan |
| 10. ML pipeline | Offline logistic baseline, grouped split, controls and aggregate reports | Independent real-data validation, calibration, stronger uncertainty analysis and reproducibility manifests |
| 11. Advanced models | Not implemented | Enough independent data to justify temporal models and compare them fairly |
| 12. Testing/release | Unit, API, browser and GitHub checks; private repository | Broader hardware/accessibility QA and a reviewed portfolio release |

## Next acceptance milestones

1. Validate face and voice measurements against known inputs and reviewed self-tests. Document errors and failure rates, not just successful screenshots.
2. Add local transcription and pose as independently tested measurement modules; keep missing channels explicit.
3. Freeze the pilot protocol and evaluation decisions before interpreting real outcomes. Use consistent participant codes and separate scene families.
4. Collect enough independent voluntary participants to estimate variability, then plan an untouched final study. Report negative or inconclusive results honestly.
5. Consider a probability display only after appropriate external validation and calibration. An assigned invented-detail instruction is not the same target as lying intent.

Startup/background work is not configured. Commits represent completed changes; an active computer alone does not trigger development.
