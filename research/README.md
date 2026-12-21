# Offline pilot evaluation

The browser's **Begin guided test** runs five practice and 24 balanced memory-game trials. Start camera and/or microphone first. Each scene lasts five seconds, then disappears before the instruction. Answers stop at 30 seconds; review instruction compliance and factual match separately. Optional typed text produces counts only. Live feedback is hidden during answers. Stop clears results; export numeric JSON explicitly before stopping if you want to keep it.

Reuse one pseudonymous participant code for the same person across sessions. Rotate counterbalance groups between participants. The same person with multiple codes invalidates participant separation. This is an exploratory pilot, not a preregistered final experiment.

## Run a software demonstration

No additional Python dependencies are needed:

```sh
python3 -m research.evaluate --synthetic --output research-output/synthetic.json
python3 -m research.evaluate --synthetic --shortcut --output research-output/shortcut.json
```

The first dataset contains an artificial signal; the second deliberately leaks labels through acquisition quality. Both outputs are marked synthetic and must never be represented as measured accuracy.

## Evaluate voluntary live exports

Put files in ignored `research-data/`, then:

```sh
python3 -m research.evaluate research-data/*.json --output research-output/pilot.json
```

At least four independent participants and four scene families are required. This minimum only lets the software run; it is not adequate evidence of reliability. Practice and skipped trials are excluded. Participants and scene families are simultaneously disjoint between training and testing; cross intersections are excluded and counted. Post-answer reviews remain outside predictors. No individual predictions or model weights are exported.

The fixed logistic baseline uses training-only median imputation, missing indicators, scaling, class weighting and regularization. Reports include majority, duration-only, quality-only, face-only, voice-only and full-feature controls; participant-macro balanced accuracy and participant bootstrap intervals; pooled AUROC/Brier; hard-recall false positives; and exploratory shuffled-label controls. Ten default permutations are a smoke check, not a definitive hypothesis test. Probability calibration, nested tuning, scene-cluster uncertainty, automatic transcription, pose features and deep learning are not implemented.

The target is randomized **recall versus invented-detail instruction**, not lying intent. Synthetic success does not establish human performance. Even live results apply only to this task and require independent replication. Do not repeatedly change split seeds or features after inspecting held-out results and then call them final validation.

Exports contain potentially identifying numeric measurements and participant codes. Keep them private. Reports contain split participant codes as well as aggregate metrics; redact those before sharing. Ignored files are still on disk and require manual deletion. The browser never uploads exports to the API.
