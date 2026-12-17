# 07 / Build gates

Each row is a reproducible acceptance test. These are targets for the future application.

| Fixture or action | Expected result |
|---|---|
| Import demo trial 02 | 121 rows, first word 2600 ms, difference +1650 ms, one “Um” |
| Import trial 03 at 5000 ms | Four null face channels, valid wrist speed, unavailable chest, 70% rounded face coverage |
| Input negative latency | Preserve signed value and flag overlap |
| Silent or skipped answer | Null onset and rate, no classification |
| Duplicate or decreasing timestamps | Reject malformed stream with row and reason |
| Zero practice MAD | Show raw difference only |
| Double frame rate on the same synthetic path | Same displacement per second within numerical tolerance |
| Blink interrupted by face loss | No complete blink counted |
| Pure 180 Hz tone plus silence | Voiced estimate near 180 Hz, no pitch in silence |
| Synthetic 0.25 Hz clean torso wave for 60 s | Test algorithm finds 15 cycles/min. Adding gross motion suppresses output |
| Inject 150 ms residual clock skew | Disable event coincidence analysis |
| Decline camera permission | No video stream, other consented features remain usable |
| Delete while analysis runs | Workers terminate and no derivatives reappear |
| Transcript containing HTML or commands | Render literal text, no script or tool execution |
| Participant or scene overlaps final split | Abort training before fitting |

## Validation on real data

Have two reviewers independently mark a consented subset without seeing task labels. Measure reviewer agreement first. Match blinks one-to-one within a declared tolerance, report precision and recall. Report onset absolute error, word error rate, gaze calibration error and coverage across lighting, glasses, device and pose. Compare failures as well as successes. Report processing time per minute of video, peak memory and dropped-frame counts on named hardware.

## Release sequence

- **Replay** ships when the three synthetic trials import, scrub and export offline with keyboard access.
- **Capture** ships after permission denial, pause, deletion and restart tests pass.
- **Measurement** ships by channel after comparison with manual or independent references. Label unvalidated channels experimental.
- **Research** ships when split audits, negative controls and reproducibility checks pass. Publish null results and limitations alongside any positive results.
