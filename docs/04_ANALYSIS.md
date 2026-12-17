# 04 / From samples to an answer

## Synchronization

Define zero at the end of the question. Capture the actual prompt playback boundary and monotonic device timestamps. Preserve negative times for early answers. Convert presentation timestamps using the stream time base. Avoid frame index divided by nominal FPS. For independent clocks, use a visible clap with an audible peak at both ends to fit offset and drift. Verify with a third marker. Flag residual error over 80 ms and suppress cross-channel timing claims. This is an initial test budget.

Maintain separate windows for listening, response latency, first speech through last speech and recovery. Use [start,end) intervals. If the participant skips or never speaks, record a missing answer. If already speaking at question end, keep signed latency and mark overlap. Let a reviewer correct boundaries without overwriting the originals.

## Practice comparison

Use at least five usable practice answers matched by task and speaking state. Keep practice separate from test trials. A neutral face at rest is a poor reference for a speaking mouth. For each feature, calculate the practice median m and median absolute deviation MAD. Show the raw difference x − m first. A robust standardized difference is (x − m) / (1.4826 × MAD). Suppress it for zero or sub-resolution spread. Small practice sets produce unstable estimates. Never convert this value to a probability.

Example practice latencies in ms are 800, 1100, 950, 900 and 1250. Sorted deviations from 950 are 0, 50, 150, 150 and 300. For a 2600 ms answer, the raw change is +1650 ms. Check whether a harder prompt or a misdetected first word explains it.

Coverage = valid time / eligible time. Count gaps as missing and cap each sample's support at twice the expected sample interval. No eligible time means unavailable. Start with 80% minimum coverage for a comparison. Show counts and missing reasons even when suppressing a statistic. The uniform demo approximates coverage with sample counts.

## Advanced replay

- Project continuous signals to a shared 100 ms display grid using valid medians. Keep blink boundaries and word onsets at native precision. Preserve gaps in plots and decimate with min/max envelopes for long sessions.
- Detect sustained changes on smoothed valid runs using a change-point algorithm such as PELT. Tune its penalty on synthetic steps and quiet controls. Keep abrupt tracking loss out of the detector.
- Group events within a 250 ms window only if sync passed. Display each observation, uncertainty and span. Test coincidences against time-shifted traces that preserve autocorrelation. Mouth opening and speech energy are correlated by construction.
- Build reports from templates populated by computed fields. Each statement links to an event or measurement. Allow a language model to paraphrase only reviewed facts, validate every number and fall back to templates on error. Treat transcripts as untrusted data.
