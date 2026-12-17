# Local face landmark model

Unmodified MediaPipe Face Landmarker float16 bundle, upstream version 1.

- Source: https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task
- SHA-256: `64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff`
- License: Apache-2.0; included LICENSE. Model cards/license declaration: https://huggingface.co/litert-community/MediaPipe-FaceLandmarker
- Runtime: `@mediapipe/tasks-vision` 1.4.0 (locked in package-lock.json). Its LICENSE and third-party NOTICE are copied beside the generated WASM assets by `npm run prepare:vision`.
- Runtime documentation: https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker?tab=Web

The browser requests model/runtime assets from this app's own origin. Camera frames stay in memory on the computer. No face identity, emotion, intent or deception classifier is included. Model presence is not proof that a partially occluded face has accurate landmarks; real-world cue accuracy remains experimental.
