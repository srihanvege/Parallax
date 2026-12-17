# PARALLAX  /  Multimodal interview lab

**One question. Seven synchronized traces. A replay you can audit down to the frame.**

Open **demo.html** in a browser. No install, camera, microphone or network required. Select **02 · Pause**, jump to the first word and compare 2,600 ms with the practice median of 950 ms. Switch to **03 · Occlusion** and scrub to 5 seconds. The face channels go blank while the wrist trace continues. Export either trial as JSON.

The included prototype generates fictional signals. The Markdown files specify the system you'll build next. Real capture, inference and experimental results are future work.

## Where to start

1. Read [the product spec](docs/01_PRODUCT.md) and [architecture](docs/02_SYSTEM.md).
2. Give your coding assistant [START_HERE.md](START_HERE.md) in the extracted project directory.
3. Build one milestone at a time with [the prompt book](PROMPTS.md). The first working slice imports the demo JSON into a typed application.
4. Implement [signal extraction](docs/03_SIGNALS.md), then [time alignment and comparisons](docs/04_ANALYSIS.md).
5. Before involving anyone else, read [the participant protocol](docs/05_PROTOCOL.md). Use [the experiment plan](docs/06_RESEARCH.md) to test your hypothesis and [the release checklist](docs/07_TESTS.md) to decide what you can claim.

## The research question

Can synchronized changes in face, voice, language and posture help distinguish **instructed fabrication from accurate recall in a controlled game**, on participants and prompts the model has never seen? Does the effect survive when truthful answers are also hard to remember?

A person can pause to think, move to get comfortable or speak differently for countless reasons. Nonverbal cues to deception are weak and unreliable. Even a successful lab classifier cannot establish whether a person is lying in an interview. Keep the replay descriptive and the experimental results at group level.

Background reading includes [Vrij, Hartwig & Granhag, 2019](https://pubmed.ncbi.nlm.nih.gov/30609913/) and [Algorithmic insights of camera-based respiratory motion extraction, 2022](https://pubmed.ncbi.nlm.nih.gov/35255488/). Numeric settings in this kit are proposed engineering defaults to validate.

## Developer utilities

Three exported trials are in fixtures/. Run `node smoke.cjs` to check the synthetic calculations and JSON export with a simulated DOM. Run `node smoke.cjs --fixtures` to regenerate those files. No npm install is needed. Use a modern Node runtime with Blob support. Browser layout, playback and hardware still require separate testing.


## Run the React replay studio

Requires Node 22.12+; verified with Node 24.10.0.

```sh
npm ci
npm run dev -- --strictPort
```

Open http://127.0.0.1:5173. The server binds only to this computer's loopback interface. Select trial 02 and click **First word** for 2.60 s. Select trial 03 and scrub to 5.00 s to inspect missing face channels with available wrist data.

```sh
npm run check
```

This runs 13 unit tests, strict TypeScript checking, the production build and original offline demo checks. The standalone `demo.html` also remains usable without installation. See [development log](docs/DEVELOPMENT.md) for phase status. Camera capture, backend processing and trained models remain future work.


## Device preview and local API foundation

The Studio panel below replay has separate camera and microphone choices, both off initially. Click **Start live test** to request browser permission. Stop, tab hiding, page exit and revoked permission release the streams. The live test measures microphone level and experimental periodic pitch locally; it does not record or upload media. Camera input is preview-only until facial extraction is implemented. Real hardware compatibility has not yet been tested.

The API currently implements session creation, state transitions, lookup and erasure, with volatile SQLite storage, bounded capacity and typed observation contracts. Media uploads, jobs, retention, API-connected replay and generated TypeScript bindings are not implemented yet.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r services/api/requirements.txt
.venv/bin/python -m pytest -q tests
.venv/bin/python -m services.api
```

The API binds to `127.0.0.1:8000` and prints a new launch token in your terminal. Requests require `Authorization: Bearer <launch-token>`. Host and browser Origin must match `http://127.0.0.1:8000`; cross-origin requests from the separate Vite server are intentionally not integrated yet. Session metadata disappears on process exit even if retention consent is selected. Do not use this foundation to collect research data yet.

Regenerate JSON Schema with `.venv/bin/python -m services.api.export_schema`. GitHub Actions checks replay, API tests and schema drift on pushes and pull requests.


## Live tests (current priority)

Open the Studio panel, select Camera and/or Microphone, then click **Start live test**. With microphone enabled, input level (dBFS) and an experimental 65–400 Hz periodic pitch estimate update approximately ten times per second. Quiet, noisy and clipped frames suppress pitch. This is a periodicity estimator, not a speaker or speech detector; music and other voices can influence it. No recording, transcript, model score or facial-cue measurement is produced yet.

Processing uses a single short Web Audio buffer. Stop, tab hiding, page exit and device loss release devices and clear live values. Hardware compatibility and real speech accuracy remain unvalidated. Live testing now takes priority over recording/upload workflows.
