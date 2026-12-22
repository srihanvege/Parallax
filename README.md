# Parallax · Live behavioral research lab

A local-first camera and microphone app for exploring measurable facial and vocal changes while someone speaks. The long-term research goal is to test whether these signals generalize to controlled truthful/fabricated responses. The current base measures cues; it does not estimate whether someone is lying.

## Start the live app

Requires Node 22.12+ (tested with Node 24.10.0) and a recent browser with camera, Web Audio, WebAssembly and worker support.

```sh
npm ci
npm run dev -- --strictPort
```

Open **http://127.0.0.1:5173**, select Camera and/or Microphone, and click **Start live test**. For blink candidates, sample open and closed eyes for two seconds each. All processing stays on this computer. No recordings are made. Measurements stay in memory unless you explicitly download a numeric research export. An optional speaking reference keeps samples briefly in memory, then retains only summary values until Stop. Stop releases devices and clears values.

The model and runtime load from the local app. A checksum-verified model is included, and the pinned runtime is prepared automatically before dev/build. First startup may take a few seconds.

## Working in the base

- Live eye openness, mouth opening, relative iris offset and an eye/mouth overlay.
- Calibrated bilateral blink candidates with tracking-gap protection.
- Live microphone level and experimental periodic pitch.
- A 15-second personal speaking reference with per-channel medians, coverage and raw live differences.
- A 20-question “Have you ever…?” mode with post-answer self-labels, counters and per-question results. Probabilities remain unavailable; personal labels are not model predictions.
- Guided live memory-game trials with balanced assignments, answer review and opt-in numeric export.
- Offline pilot evaluation with participant/scene separation, control models and synthetic demonstrations; see [research instructions](research/README.md).
- Explicit missing values, model/device errors, multiple-face shutdown and safe stop/restart.
- Responsive live-first UI; original synthetic replay remains in an expandable section and in standalone `demo.html`.
- Separate local API foundation with consent-gated session state, volatile SQLite, erasure and typed observation schemas.

Read the [live self-test and limitations](docs/LIVE_TESTS.md) before interpreting measurements. Glasses, head turns, lighting, occlusion and microphone processing can distort results. No emotion, identity or deception inference is performed.

## Checks

```sh
npm run check
npm run prepare:browser-fixture
npm run test:browser
```

The browser suite uses synthetic streams and a public sample image, not your devices. macOS uses installed Google Chrome; Linux needs `npx playwright install --with-deps chromium`. Tests run against the production build. GitHub Actions runs frontend, API, schema and browser checks.

## Local API foundation

The live browser app is self-contained; starting the API is optional. Python 3.14 was tested.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r services/api/requirements.txt
.venv/bin/python -m pytest -q tests/test_api.py
.venv/bin/python -m services.api
```

The API binds to `127.0.0.1:8000` and prints a per-launch token. Requests require `Authorization: Bearer <launch-token>`; Host/Origin must match that origin. Data is memory-only, including when retention consent is selected. Media uploads, jobs and API-connected live measurements are not implemented. Regenerate contracts using `.venv/bin/python -m services.api.export_schema`.

## Roadmap

Current priority is live testing rather than recording/upload workflows. Next: validate live cues with opt-in self-tests, collect independent controlled pilot data, and improve quality gates. Guided in-memory experiments and an offline evaluation baseline are implemented. A meaningful deception percentage requires training, independent evaluation and probability calibration; the base does not fabricate one.

The [phase status](docs/STATUS.md) distinguishes working features from unfinished research. The [development log](docs/DEVELOPMENT.md) tracks milestones and commits. The original [prompt book](PROMPTS.md) and [system design](docs/02_SYSTEM.md) remain references for later phases. Startup automation is not configured.
