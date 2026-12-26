# Local face landmark model

Unmodified MediaPipe Face Landmarker float16 bundle, upstream version 1.

- Source: https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task
- SHA-256: `64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff`
- License: Apache-2.0; included LICENSE. Model cards/license declaration: https://huggingface.co/litert-community/MediaPipe-FaceLandmarker
- Runtime: `@mediapipe/tasks-vision` 1.4.0 (locked in package-lock.json). Its LICENSE and third-party NOTICE are copied beside the generated WASM assets by `npm run prepare:vision`.
- Runtime documentation: https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker?tab=Web

The browser requests model/runtime assets from this app's own origin. Camera frames stay in memory on the computer. No face identity, emotion, intent or deception classifier is included. Model presence is not proof that a partially occluded face has accurate landmarks; real-world cue accuracy remains experimental.

## Body landmark model

Unmodified MediaPipe Pose Landmarker Lite float16 bundle, upstream version 1. Used only when “Track shoulders and hands” is on.

- Source: https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task
- SHA-256: `59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a`
- License: Apache-2.0

## Speech model (optional, not in Git)

`npm run setup:speech` downloads the 8-bit ONNX conversion of OpenAI Whisper tiny.en with word timestamps (about 42 MB) and checks every file against a pinned SHA-256.

- Source: https://huggingface.co/onnx-community/whisper-tiny.en_timestamped at revision `aeaa13760958b03fac5062f457d317d3319c3168`
- Original model: https://huggingface.co/openai/whisper-tiny.en (Apache-2.0)
- Runtime: `@huggingface/transformers` 4.3.2 (Apache-2.0) and ONNX Runtime Web (MIT), copied from npm and served from this app's origin
