# Parallax / Coding prompt book

Paste the shared brief and one numbered block per session. Attach the extracted repository or grant your editor access to it. Start with 01. Each block describes a self-contained change.

## Shared brief

> Read README.md and relevant docs before editing. Inspect current code, tests and development log. Implement the requested milestone end to end. Preserve the offline demo. Keep synthetic fixtures explicitly labeled. Use local processing, scoped opt-in, typed interfaces and explicit missing values. Describe measurable behavior only. Keep task labels isolated from replay. Add deterministic tests, run the relevant checks and update the log with commands, decisions and remaining risks. Do not claim that untested hardware or untrained models work.

## 01 / Replay studio

> Port demo.html into apps/web with strict TypeScript. Generate three JSON fixtures from its exporter. Validate shape, timestamps, units, finite numbers and nulls. Build TrialPicker, ReplayClock, SignalLane, EvidenceCard and ExportButton. Keep one clock. Split SVG paths at nulls. Provide keyboard control, a data table and responsive layouts. Recompute medians and coverage from inputs. Test trial 02 at 2.6 s and trial 03 at 5 s. No backend required.

## 02 / Contracts and local jobs

> Implement docs/02_SYSTEM.md using Pydantic, FastAPI, SQLite and a deterministic synthetic worker. Generate TypeScript types. Validate session transitions and observation keys. Implement idempotent upload, job status, cancellation and deletion on loopback. Reject unsolicited origins and unsafe files. Test duplicate submissions, malformed timestamps, late worker writes and unknown sessions. Connect replay to the API while retaining offline fixtures.

## 03 / Studio and clock

> Implement consent and capture from docs/05_PROTOCOL.md. Support audio-only and video-only. Preview devices only after permission. Include a prompt player, manual end marker, skip, pause, stop and erase. Store segment anchors and media presentation timestamps. Add a simulated camera and mic for automated tests. Demonstrate that permission loss releases tracks and show measured sync error from a three-marker fixture.

## 04 / Face mesh and eye motion

> Implement the face sections of docs/03_SIGNALS.md as a Python worker. Separate pure geometry from model inference. Create a versioned landmark map and an overlay for verifying left and right. Emit EAR, iris offset, brow displacement, mouth aperture and head pose. Add a bilateral blink state machine and quality reasons. Test roll, scale, mirrored preview, zero width, face loss and a second face. Benchmark CPU processing on a locally approved clip if available.

## 05 / Prosody and answer timing

> Decode timestamped audio with PyAV. Implement voice activity, manual boundary overrides, signed latency, pauses, pitch and relative energy. Add a synchronized waveform with an editable onset flag. Handle interviewer overlap explicitly. Test known tones, clipping, silence, early speech, dropped samples and a delayed first word. Report which estimates depend on microphone gain.

## 06 / Diction and transcript

> Add an opt-in local transcription adapter with timestamped words and a fake adapter for CI. Make word chips seek replay. Preserve edits separately. Compute reviewed filler spans, repetitions, corrections and speech rates. Implement language-specific rules with an unsupported-language state. Test “I like music”, “um”, repeated words, empty transcripts, edited timestamps and hostile markup. Recompute affected summaries after edits.

## 07 / Pose and torso lab

> Add shoulder-relative wrist velocity, torso lean and gross motion masks. Build a separate experimental chest-displacement worker using docs/03_SIGNALS.md. Show tracked patches so a reviewer can diagnose drift. Test camera pans, an occluded wrist, an injected periodic wave and movement during speech. Disable breathing-rate display for real recordings until independent validation is documented.

## 08 / Linked evidence

> Implement docs/04_ANALYSIS.md. Add synchronized video, phrase looping, two-answer comparison and a toggle between question-end and first-word alignment. Compute practice medians, MAD, valid time and missing reasons. Build template reports with clickable evidence IDs. Test zero spread, inadequate reference data, clock drift and unsupported claims. Add the optional claim ledger as a separate reviewed view.

## 09 / Controlled study

> Build the digital tabletop game from docs/06_RESEARCH.md with seeded constrained randomization. Generate a practice block and 24 balanced trials. Isolate instructions, scene logs and compliance checks from feature storage. Support withdrawal and opt-in research export. Add a dry run with fictional participants. Verify counterbalancing, no label fields in replay and complete deletion.

## 10 / Research pipeline

> Implement an offline Python evaluation CLI using the preregistered design in docs/06_RESEARCH.md. Start with synthetic data containing a known shortcut. Reject participant or scene leakage. Train controls and regularized logistic regression inside grouped folds. Add participant bootstrap intervals, blocked permutation checks, ablations and a reproducible aggregate report. Demonstrate shortcut detection. Label every synthetic result and never expose individual truth predictions in the application.

## 11 / Advanced modeling

> After collecting sufficient approved data, compare masked temporal convolutions and out-of-fold late fusion with the locked baseline. Implement modality dropout, learning curves, repeated seeds and missing-channel stress tests. Use development data for architecture choices. If data are insufficient, provide a synthetic shape and masking test plus a sample-size simulation instead. Preserve the final test set.

## 12 / Portfolio release

> Execute docs/07_TESTS.md. Run offline and privacy checks with external network access disabled. Profile a long synthetic session. Add CI, setup instructions, model licenses, a data flow inventory and a limitations section. Record a synthetic walkthrough using docs/01_PRODUCT.md. Remove all private captures from release artifacts. Report failing and skipped checks explicitly.
