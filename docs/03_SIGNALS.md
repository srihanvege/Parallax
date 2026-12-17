# 03 / Signal engineering notebook

All thresholds below are starting points. Retain raw timestamps, quality flags and extractor version. Validate geometry with opt-in self-recordings before interpreting changes. Use image pixels corrected for aspect ratio. Never compute distance using raw normalized x and y on a rectangular frame.

## Eyes and expressions

1. Fit face landmarks independently per frame. Require exactly one visible face. Estimate roll from outer eye corners and align coordinates. Preserve unaligned points for head motion. Use a model-specific landmark map checked against an overlay, with left/right defined anatomically.
2. For six ordered eye points (left corner, two upper, right corner, two lower), compute EAR = (distance(2,6) + distance(3,5)) / (2 × distance(1,4)). Reject tiny denominators. Collect relaxed-open and voluntary closure examples. Normalize per eye with those endpoints.
3. Start a candidate closure below 0.3 normalized openness, reopen above 0.6. Merge bilateral events overlapping in time. Initially label 80–500 ms complete closures as blink candidates. Keep longer events separate. Never bridge a tracking gap. Report counts per valid minute only over sufficiently long segments.
4. Project iris center minus eye midpoint onto the eye axis and divide by eye width. Calibrate with five screen targets, repeat in shuffled order and measure held-out error. Gate at large head angles, reflections or eyelid obstruction. Without acceptable calibration show relative iris displacement only. A webcam generally cannot resolve fine saccades reliably.
5. Track eyebrow-to-eye distance, mouth corner lift, jaw opening and left/right movement separately. Optional blendshape coefficients describe model outputs. Display onset, peak, recovery and duration. Do not assign emotions, intent or concealed meaning.

## Mouth and voice

- Divide inner lip separation by corner width. Track width separately relative to interocular distance. Estimate lip motion from timestamped differences. Separate speech and listening periods. During visible speech compare lip motion with the audio envelope as a sync diagnostic.
- Preserve original audio timing. Prepare mono 16 kHz for transcription. Use a separate microphone track or prerecorded prompts with headphones. Tag overlapping speech and keep an editable onset marker. A voice activity detector alone cannot identify a speaker.
- Use 30 ms activity windows and a minimum voiced run of 120 ms as a starting rule. Record silence before speech separately from within-answer gaps of at least 300 ms. Compare automatic timing with manual labels.
- Estimate fundamental frequency on voiced audio with a 10 ms hop and speaker-adjusted range. Inspect octave jumps. Convert to semitones with 12 × log2(F0 / practice median F0). Report median, interquartile range, phrase-final slope and RMS energy in dBFS. Automatic microphone gain can distort energy comparisons. Never treat unvoiced frames as zero pitch.
- Obtain local word timestamps. Show original and corrected text with an edit history. Count fillers using a language-specific lexicon, adjacent repetitions and explicitly marked corrections. Show matching spans. “Like” can be a verb. Require review for ambiguous matches. Report words per elapsed minute and per voiced minute separately. Suppress rates for tiny samples. Accent, speech differences and recognition errors affect these metrics.

## Body and breathing-related motion

Estimate the shoulder midpoint, shoulder width and hip midpoint. Compute torso lean relative to vertical. Express wrist positions relative to shoulder midpoint in shoulder widths. Speed = displacement / elapsed seconds. Reject low-visibility joints, long gaps and camera movement. Keep whole-body translation separate so centering does not erase it.

For an optional quiet calibration, record 45–60 seconds of seated stillness. Track several textured upper-torso patches with optical flow, subtract background camera translation and remove gross rigid torso motion. Estimate residual vertical displacement using a robust median. Compare left and right patches. For exploratory offline analysis detrend, resample uniformly and inspect a candidate 0.1–0.5 Hz band using a spectrum and autocorrelation. This band is a design choice and excludes some real breathing patterns.

Reject speech, shoulder gestures, loose fabric artifacts, short windows, patch disagreement and poor periodicity. Show a displacement trace in pixels. Only consider reporting cycles per minute after independent validation against a synchronized respiratory reference across conditions. Never infer breath holding from a flat or missing signal. Short spoken answers will often have no usable estimate.
