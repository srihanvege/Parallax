# Live-testing base

## Try your own devices

1. Run `npm ci` once, then `npm run dev -- --strictPort` and open http://127.0.0.1:5173.
2. Select Camera and Microphone, then Start live test. Browser permission is required. Stay alone in frame with even light and face the camera.
3. The local model loads. Confirm the eye outlines and mouth dots follow your features. Mirroring affects preview only; anatomical left/right measurements retain their meaning.
4. Speak and open your mouth. Observe eye aspect ratios, lip-gap / mouth-width ratio, relative iris offsets, experimental pitch and digital input level.
5. Sample open eyes while keeping them comfortably open for two seconds. Sample closed eyes while gently closing both for two seconds. Blink candidates become available only after both distinct positions pass calibration. Each calibration step resets the candidate count.
6. Leave the frame: face values should become unavailable, never zero. Return after more than two seconds: recalibrate. A second detected face ends the test and releases all devices.
7. Stop and confirm the camera indicator turns off and all values clear. Tab hiding, page exit, permission loss and component cleanup also release devices. No media or measurements are written to disk.

## Compare with a short speaking reference

While live input is active, choose **Collect 15-second reference** and describe a familiar room at your usual speaking pace. Continue speaking after collection to compare similar behavior. The table shows each channel's reference median, current value, raw difference and valid-sample coverage. It does not combine cues into a score.

Collection uses 150 fixed 100 ms slots, taking the latest sample for each channel within each slot. A channel needs at least 120 valid slots (80%) for a comparison. Nulls, missing frames, nonfinite values and clipped audio lower coverage; quiet/unvoiced frames do not become zero pitch. Disabled channels are omitted. This is a short exploratory reference, not the five matched practice answers required for a validated behavioral baseline.

Samples are bounded and discarded when collection finishes; only aggregate values remain in memory. Cancel clears collection while leaving devices active. Clear reference, Stop, tab hiding, eye recalibration, or prolonged face-tracking loss removes the reference. No automatic storage or export is performed.

## What the measurements mean

- Eye aspect ratio is the sum of two vertical lid distances divided by twice eye width, using pixel coordinates corrected for frame aspect ratio.
- Eye calibration maps per-eye closed/open reference ratios to 0–1 internally. A bilateral closure below 0.3 (both eyes), then reopening above 0.6, is a blink candidate when its possible duration overlaps 80–500 ms. Frames arrive about every 50 ms, so duration is bounded: at least first→last closed frame, at most last open→first reopened frame. A normal blink caught on a single closed frame therefore counts. Missing samples, frame gaps over 150 ms, and closures of 500 ms or more invalidate a candidate. Below the count, “Last eye dip” shows the lowest openness reached (the less-closed eye) and why the dip was or was not counted — use it to report misses.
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

Verified locally: 44 frontend tests, 14 API tests, strict TypeScript, production build, the original offline demo checks and ten browser acceptance tests. The latter cover real face-model inference on the sample image, 180 Hz audio, open-eye calibration, tracking loss, restart, multiple-face stop, denied/pending permission, failed model load, track-ended/tab-hidden cleanup, no outbound requests during the live test, mobile layout, a 180-to-220 Hz reference comparison showing +40 Hz, and reference cancellation/erasure.

This proves the software path operates on controlled inputs. Real webcam performance, closed-eye calibration across people, blink precision/recall, speech pitch accuracy and behavior-to-deception relationships remain unvalidated. Use the manual self-test above to report failures before collecting research data.

## Guided memory-game test

Start the chosen devices, then select **Begin guided test**. Remember the five-second scene, follow the hidden-scene instruction, and press **Start answer**. Finish within 30 seconds, review compliance and factual match, and accept or skip. Five practice answers precede 24 study answers; a break follows the first 12 study answers. The live measurement display is hidden while answering.

Optional manual text produces word/filler/repetition counts, not automatic speech transcription. A periodic-audio onset is not verified speech onset. Download requires a separate checkbox; only numeric cues and separate assignments are included. Stop, device loss or hiding the tab clears the study. Export before stopping if you intend to retain results. Downloaded files are not erased by Stop.

See [offline evaluation](../research/README.md). One person's repeated answers cannot establish cross-person accuracy.

## Personal questions

Select **Begin personal questions** after starting your devices. Answer each “Have you ever…?” prompt aloud, choosing privately when to deliberately change your answer. Click **Finish personal answer**, then choose **Truthful**, **Deliberately changed**, or **Unsure**. These are your labels; the app does not know the facts of your life. Skipping records no measurements. Answers automatically end after 30 seconds.

Counters and per-question results summarize those self-reports. The probability column says **Not calibrated** because there is no validated personal-answer prediction model. A facial or vocal change is not a truth verdict. No media or answer text is saved, and this mode does not export into the randomized memory-game dataset. Stop, Clear, device loss or hiding the tab erases this run. Only one question mode can run at a time.
