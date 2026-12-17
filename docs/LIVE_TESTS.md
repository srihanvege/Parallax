# Live-testing base

## Try your own devices

1. Run `npm ci` once, then `npm run dev -- --strictPort` and open http://127.0.0.1:5173.
2. Select Camera and Microphone, then Start live test. Browser permission is required. Stay alone in frame with even light and face the camera.
3. The local model loads. Confirm the eye outlines and mouth dots follow your features. Mirroring affects preview only; anatomical left/right measurements retain their meaning.
4. Speak and open your mouth. Observe eye aspect ratios, lip-gap / mouth-width ratio, relative iris offsets, experimental pitch and digital input level.
5. Sample open eyes while keeping them comfortably open for two seconds. Sample closed eyes while gently closing both for two seconds. Blink candidates become available only after both distinct positions pass calibration. Each calibration step resets the candidate count.
6. Leave the frame: face values should become unavailable, never zero. Return after more than two seconds: recalibrate. A second detected face ends the test and releases all devices.
7. Stop and confirm the camera indicator turns off and all values clear. Tab hiding, page exit, permission loss and component cleanup also release devices. No media or measurement history is saved.

## What the measurements mean

- Eye aspect ratio is the sum of two vertical lid distances divided by twice eye width, using pixel coordinates corrected for frame aspect ratio.
- Eye calibration maps per-eye closed/open reference ratios to 0–1 internally. A bilateral closure below 0.3, then reopening above 0.6 after 80–500 ms, is a blink candidate. Missing samples, frame gaps over 150 ms, and long closures invalidate a candidate. Fast blinks may be missed at low frame rates.
- Iris offsets are relative projections along the eye axis. They are not calibrated gaze locations or evidence of attention/intent; closed-eye estimates are suppressed.
- Mouth opening is inner lip separation divided by mouth width.
- Pitch uses periodicity in a short local audio window, with an experimental 65–400 Hz range. It is not a speech detector. Input level is dBFS, not acoustic loudness. Microphone processing and background sounds affect both.
- Geometry is suppressed for absent/multiple faces, landmarks outside the frame, tiny features, large roll, or strongly unequal apparent eye widths. These are engineering heuristics, not a validated quality score. Partial occlusion can still produce inaccurate landmarks.

## Architecture and data boundary

MediaPipe runs with the CPU delegate in a dedicated worker. Only one camera bitmap is in flight, at up to about 20 frames/second. Frames are closed after use; stopping terminates the worker. Results older than 750 ms are suppressed. Audio and face observations are live displays, not precisely synchronized scientific annotations.

Model/runtime assets are served from the app's own origin. Runtime files are copied from the pinned npm dependency before dev/build. The model bundle is versioned and checksum-verified; license and provenance are in `apps/web/public/models/README.md`. No runtime CDN or cloud inference is used. No individual deception score, emotion label, identification or trained research model exists.

## Automated verification

```sh
npm run check
.venv/bin/python -m pytest -q tests/test_api.py
npm run prepare:browser-fixture
npm run test:browser
```

The browser tests serve a production build on port 5174. On macOS they use installed Google Chrome; on Linux install Chromium with `npx playwright install --with-deps chromium`. The fixture preparation command downloads a checksum-pinned public MediaPipe sample image to an ignored test-only path. It is never included in the application or Git. Camera/audio inputs are simulated; no test requests your physical devices.

Verified locally: 37 frontend tests, 14 API tests, strict TypeScript, production build, the original offline demo checks and eight browser acceptance tests. The latter cover real face-model inference on the sample image, 180 Hz audio, open-eye calibration, tracking loss, restart, multiple-face stop, denied/pending permission, failed model load, track-ended/tab-hidden cleanup, no outbound requests during the live test, and mobile layout.

This proves the software path operates on controlled inputs. Real webcam performance, closed-eye calibration across people, blink precision/recall, speech pitch accuracy and behavior-to-deception relationships remain unvalidated. Use the manual self-test above to report failures before collecting research data.
