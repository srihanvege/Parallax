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
