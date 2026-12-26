# Development log — 2026-12-17

**Current status:** the live facial/audio measurement base is implemented and locally acceptance-tested. See [LIVE_TESTS.md](LIVE_TESTS.md) for startup, calibration, verified behavior and remaining validation. Entries below are chronological; earlier blockers and phase descriptions may be superseded.

Starter committed as cecc468. React/TypeScript replay source implemented with validated synthetic import/export, shared clock, gap-preserving charts, keyboard controls, data table and computed evidence. Original demo preserved.

Validation: original smoke test passed; Node native TypeScript checks passed for onset 2600 ms, practice delta 1650 ms, four missing face channels at 5 s, wrist continuity, missing chest, 70% face coverage and split SVG paths. Full dependency install, type check, Vitest and production build are blocked by disk ENOSPC. No browser verification yet.

## Daily workflow
User requests 8–11 meaningful commits per active day and daily work across phases. Review each phase daily and advance code/tests/design where dependencies permit; never pad commits or claim blocked phases complete. Inspect status and this log first, preserve user changes, run relevant checks, commit coherent changes locally. No remote publishing configured.

Automatic startup/wake work is NOT configured: available tools expose automation lookup/update only. The user's ongoing request supersedes the attached starter prompt's stop-after-milestone wording. Documents are project references.

## Phase board
1. Replay: initial source implemented; next install dependencies and browser acceptance.
2. Backend: next typed observation contract and SQLite session transitions.
3. Capture: next consent state machine and fake device release tests.
4. Face: next pure geometry fixtures and occlusion handling.
5. Voice: next tone/silence fixtures and signed onset tests.
6. Language: demo filler count only; next reviewed words and edit history.
7. Body: synthetic replay only; next shoulder-relative geometry tests.
8. Baselines: median/MAD/sample coverage implemented; next duration coverage.
9. Study: protocol only; next seeded balanced trial generator.
10. ML: plan only; next participant/scene leakage audit fixtures.
11. Advanced: blocked on evaluation; next synthetic masking shape tests.
12. Release: smoke check passes; next CI and offline browser checks.

No real capture, backend, inference, aligned words or trained model exists. Synthetic sample coverage uses iris availability. Imported signed negative onset remains visible but seeks to earliest available sample. Null means unavailable; the demo export contains no per-sample reason.

Start after dependencies install: npm install, then npm run dev (http://127.0.0.1:5173). Full check: npm run check.

## Additional chat context reviewed

Reviewed the supplied prior-chat export on 2026-12-17. It confirms the existing twelve-phase scope and local React/TypeScript/Vite, Python/FastAPI, SQLite/Parquet architecture. The long Mermaid CSS block is an export artifact, not application code or a styling requirement.

Product priorities retained: synchronized facial/eye/mouth, voice, language and body observations; personal baseline comparisons; measurements that seek to supporting recording timestamps; separate controlled research evaluation. Respiratory motion remains experimental. A possible research paper is an aspiration mentioned by the previous assistant, not a release requirement or evidence of validated results.

The prior-chat example table is illustrative and differs from the actual demo fixtures (for example, six filler words versus one “Um” in trial 02). Preserve fixture-derived calculations; do not substitute those example values or describe them as measured results. Real capture, model inference and trained evaluation remain future work.

The export does not authorize cache deletion, publishing to GitHub, device access or a startup service. Disk-space cleanup approval remains pending; automatic startup work is still not configured.

## Installation and launch completed

The user approved npm cache cleanup. Cleared the regenerable cache, recovered approximately 3 GB and installed dependencies successfully. Added package-lock.json for reproducible installs.

Validation: `npm run check` passed (13 Vitest tests, strict TypeScript checking, Vite production build, original three-trial smoke checks). Aside browser interaction checks confirmed trial 02 seeks to 2.60 s and trial 03 at 5.00 s displays four unavailable face channels, a wrist value and unavailable chest motion. The 390px viewport exposes a scrollable trial picker and all replay controls; comprehensive visual/accessibility auditing remains future work.

Replaced the temporary Python demo server with the React Vite server on 127.0.0.1:5173. Restart using `npm run dev -- --strictPort`. GitHub remote is https://github.com/srihanvege/Parallax, verified PRIVATE. Startup automation remains unconfigured. Earlier disk-space and dependency-validation blockers are resolved.

## Backend, device preview and CI foundations

Phase 02: added FastAPI endpoints for session creation, lookup, transitions and erasure. SQLite is memory-only with session/observation limits, strict consent dependencies, idempotent observation insertion and content-free erased-session tombstones that block late writes. Authenticated requests check Host/Origin and an 8 KB body limit. Pydantic consent/session/observation schemas are exported under packages/contracts. No upload/job endpoints, durable retention, generated TypeScript or API-to-replay connection yet.

Phase 03: added opt-in Studio camera/audio preview and a generation-guarded stream lifecycle. Pending permission results are stopped after cancellation. Stop, pagehide, tab hiding, component unmount and track-ended events release streams. No recording, prompt delivery, segmentation or synchronization measurements yet. Real hardware has not been exercised.

Phase 12: added GitHub Actions for web/API tests and generated-schema drift. Local validation: 18 frontend tests and 14 API tests pass; TypeScript, production build and legacy demo checks pass. Python 3.14 produces dependency deprecation warnings from FastAPI/Starlette; no application test failures. CI execution status is separate from these local checks.

Next: integrate same-origin session API into Studio, implement fake-media capture acceptance tests and bounded idempotent segment uploads. Other phases remain as listed on the board; this entry is not a claim of completing the twelve-phase roadmap.

## Live-first direction

User explicitly requested live tests instead of recording sessions. Prioritize in-memory camera/audio processing and feedback; defer recording and upload milestones. Added live local microphone level and experimental periodic-pitch estimation (65–400 Hz), updated roughly every 100 ms with one 4096-sample analyzer buffer. No audio-to-speaker connection, persistence or upload. Audio analysis and streams stop on cancellation, tab hiding, page exit, unmount or track ending. Values clear on stop.

Tests cover known pitches at multiple sample rates, silence, DC offset, low amplitude, clipping, seeded noise and cancellation during AudioContext activation. Facial extraction and an experimental deception model are not implemented; the live UI explicitly shows facial cues unavailable. Camera remains preview-only. Next: local face landmarks and quality-gated geometry for blink/lid/mouth measurements; validate against live self-tests. Do not invent a percentage score before a model and calibration exist.

Validation: 29 frontend tests, strict TypeScript, production build and original demo checks pass. Browser live-path test injected a synthetic 180 Hz stream (no hardware access), displayed 180 Hz and -17.0 dBFS, and confirmed Stop clears metrics. Real microphone/voice performance remains unvalidated.


## Live face measurement base

Added versioned MediaPipe geometry (anatomical eyes, mouth and iris), two-position eye calibration, and gap-aware bilateral blink candidates. Nine geometry/calibration tests cover scale, aspect ratio, roll, face loss, multiple faces, degenerate coordinates, closure duration and calibration failures. Raw ratios are experimental; no emotion or deception inference is implemented.

Integrated pinned MediaPipe 1.4.0 and checksum-verified model v1. The CPU-delegate worker processes one transferable bitmap at a time. All assets are same-origin, frames close after use, and Stop terminates the worker. Quality gates mask bad geometry, stale results are suppressed, long tracking absence requires recalibration, and a detected second face releases all devices. Face and audio metrics update side by side with a landmark overlay; live testing is now the opening screen.

Added Playwright production-build acceptance tests with synthetic camera/audio. Local result: 38 frontend unit tests + 14 backend tests + 8 browser tests pass. Type checking, production build and original demo smoke checks pass. Public test photo produced real model landmarks and live eye/mouth metrics; generated audio showed 180 Hz. Browser checks cover no-face masking, calibration sampling, tracking loss/restart, multi-face stop, denial/cancellation, model-load failure, device loss/tab hiding, no external live-test requests and mobile overflow. Desktop/mobile screenshots inspected. First-load Vite dependency optimization caused a reload; explicit worker dependency prebundling fixes it. ENOSPC while saving artifacts was resolved by previously authorized npm-cache cleanup and disabling large local traces.

Aside was unavailable because its profile was disconnected; browser acceptance used installed Chrome through Playwright. No user's physical devices were activated. The test photo stays in an ignored, test-only path and is not shipped. Added model provenance/license and a manual live self-test guide. Browser CI is being added; its remote execution status must be checked separately.

Next: user self-test on actual devices and cue validation (especially closed-eye calibration/blink reliability), then controlled live prompt trials. Recording/upload work remains deferred at the user's request. A calibrated deception model and reliable individual percentage are not yet available.

Calibration hardening: use the standard averaged median for even sample counts and invalidate prior endpoints if recalibration cannot distinguish open from closed eyes. Regression test added to avoid retaining a seemingly ready calibration after failure.


## 2026-12-20 · Session-only speaking reference

Confirmed the prior corrected CI run passed all jobs. Added a 15-second reference with a fixed 100 ms grid and bounded per-channel samples. The latest observation in each slot prevents high-rate camera streams from receiving extra weight. At least 80% valid slots are required per channel; missing and clipped data suppress comparisons instead of becoming zeros. Shows reference median, current value, raw delta and coverage only. No combined score or deception inference.

The UI provides guided speaking instructions, progress, cancel and clear. Stopping/hiding the session, recalibrating eyes, and prolonged face loss clear the reference. Samples are discarded after aggregation; summaries exist only in memory. Six new unit cases cover medians, timing boundaries/order, missing-data thresholds, modality independence and erasure. Browser cases exercise the full 15-second flow with a 180 Hz signal changed to 220 Hz (+40 Hz) and cancellation while input stays live.

Local source writes initially failed with ENOSPC. Cleared the already-authorized npm cache (nearly empty) and removed regenerable build output. Available disk space subsequently recovered enough to run checks. Found 1.6 GB of pip download cache; requested permission to clear it, but have not removed it. No private/user files were deleted.

## 2026-12-21 — controlled live trials and offline pilot evaluation

- Added fixed-slot answer summaries, coverage gates, periodic-audio onset and optional reviewed transcript counts.
- Added five practice plus 24 balanced recall/invent × easy/hard trials, counterbalance groups, explicit review, skips, a halfway break and a 30-second answer limit.
- Added explicit numeric export consent, separate feature/assignment arrays, session identifiers and stop-time erasure. No media or transcript text enters exports.
- Added a standard-library logistic baseline with participant/scene-disjoint splits, training-only preprocessing, duration/quality/modality controls, participant bootstrap intervals and exploratory permutation checks.
- Added synthetic positive-signal and acquisition-shortcut datasets. These validate software behavior, not human deception accuracy.
- Research commands and remaining limitations are documented in research/README.md. No completion percentage or real-world accuracy is claimed.

### Personal-question practice

Added 20 everyday “Have you ever…?” prompts with user-selected truthful or deliberately changed answers. Post-answer review distinguishes deliberate changes from uncertainty; counters and per-question rows are explicitly self-reported. No numerical deception probability is fabricated. Answers reuse bounded live summaries and the 30-second cap, and results clear with device shutdown. Memory-game collection and personal-question practice are mutually exclusive and keep their datasets separate.

## 2026-12-26 · Blink counting fix from first real self-test

User reported normal blinks were not counted on their webcam. Measured the pipeline on this Mac: a steady 20 face results/s (50 ms spacing), 13 ms median inference. Root cause: duration was measured first-closed→first-reopened, so a normal blink caught on one closed frame measured 50 ms and was rejected by the 80 ms minimum; the old test suite encoded this as "short flicker". The counter now uses duration bounds from frame timing (min first→last closed, max last open→reopened) and counts when they overlap 80–500 ms. Thresholds (0.3/0.6) are unchanged pending data. Added a "Last eye dip" readout (lowest less-closed-eye openness and outcome) to tell whether the 0.3 closure threshold also misses real blinks. Real-camera recheck by the user is still required.

## 2026-12-26 · Truth game

User-approved design: 5 truthful baseline answers, then 14 answers with 7 truths and 7 lies privately assigned by the app; all guesses are revealed only at the end. The question stays hidden until the answer clock starts, so pause length is not contaminated by reading ahead. Prompts are shuffled per game so no question is tied to an instruction.

The guess is a difference score, not a trained model: mean capped |x − median| / (1.4826 × MAD) over available features, using at least four baseline answers and suppressing sub-resolution spread. The half that differs most is guessed as lies. Scoring code receives measurements only. The reveal reports the exact share of random guessers that would score at least as well. Unfollowed and skipped answers are excluded. This deliberately departs from the blueprint's rule against individual predictions in the app, at the user's request, and only inside a game whose answers are known.

Pitch in the game needs ten periodic samples rather than 80% coverage, because ordinary speech is unvoiced much of the time. The study protocol is unchanged.
