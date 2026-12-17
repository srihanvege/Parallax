# 02 / System design

## Local-first stack

Use React, Vite, TypeScript and SVG for replay, Python 3.11 with FastAPI and Pydantic for local jobs, SQLite for metadata, Parquet for time series. Start with recorded clips. Add a bounded live preview only after offline replay is deterministic. Evaluate MediaPipe Face and Pose Landmarkers, OpenCV, PyAV, NumPy, SciPy, a local Whisper implementation, Praat via Parselmouth and scikit-learn. Pin versions and model checksums after a compatibility test on the target laptop. Offer a CPU path.

~~~mermaid
flowchart TD
  A[Opt-in capture] --> B[Clip and event clock]
  B --> C[Face and pose]
  B --> D[Audio and words]
  B --> E[Torso tracking]
  C --> F[Timestamped observations]
  D --> F
  E --> F
  F --> G[Quality masks and answer summaries]
  G --> H[Linked replay]
  G --> I[Consented research export]
  J[Separate task labels] --> K[Offline evaluation]
  I --> K
~~~

## Repository targets

| Location | Responsibility |
|---|---|
| apps/web/src | session state machine, capture controls, SVG lanes, transcript, accessibility |
| services/api | validation, consent gates, job queue, deletion, local auth |
| packages/contracts | JSON Schema generated from Python models, TypeScript bindings and golden fixtures |
| workers | decode once, fan out timestamped samples, emit typed observations |
| research | isolated label join, grouped splits, metrics and run manifests |
| tests/fixtures | synthetic frames, audio and export files only |

Session states are draft → consented → preview → calibration → recording → review → erased. A pause ends the current segment and releases devices. Resume creates a segment with a new time anchor. Reject recording without permission. Erasure cancels jobs and prevents late writes.

## HTTP contract to implement

Bind only to loopback. Serve UI and API from one origin, validate Origin and Host, require a per-launch token for requests, enforce upload size and duration limits, and reject paths supplied by clients. Keep media outside the served directory.

| Route | Behavior |
|---|---|
| POST /v1/sessions | Validate scoped permission flags and return opaque session ID |
| POST /v1/sessions/{id}/segments | Receive media, monotonic markers and content hash. Retry with the same hash returns the same segment |
| POST /v1/sessions/{id}/jobs | Queue an analysis version. Return 202 and job ID |
| GET /v1/jobs/{id}/events | Stream progress, warnings and completion as server-sent events |
| GET /v1/sessions/{id}/answers/{qid} | Return summaries, evidence spans and channel status |
| DELETE /v1/sessions/{id} | Invalidate access, cancel jobs, purge media and derivatives. Repeating is safe |

Return 409 for invalid transitions, 413 for oversized uploads, 422 for malformed markers. Never log transcript or media payloads. Isolate decoders with time and memory limits. Persist only with explicit retention permission. Default to volatile storage with a hard capacity limit.

## Canonical observation

~~~json
{"schema":1,"session":"s1","segment":"g1","question":"q2","channel":"lip_gap","t_us":2700000,"value":0.18,"unit":"mouth_width","status":"ok","extractor":"geometry-v1"}
~~~

Use unique keys (session, segment, channel, t_us, extractor). Missing samples carry null and a reason such as occluded, unvoiced, overlap, motion, clock_gap or disabled. Keep processing latency separate from acquisition time. Store words with start_us, end_us, speaker, text, source and revision. Store derived events with a half-open interval, source keys and rule version.

**Demo adapter**. The demo exports one trial, with rows[sample][channel], labels and units in matching order. Time equals sample index × step_ms × 1000 µs relative to question end. Trim unit strings, map null to unavailable and keep synthetic=true. The final sample is at 12 s. The demo has no word alignment or raw media. Disable unsupported controls.
