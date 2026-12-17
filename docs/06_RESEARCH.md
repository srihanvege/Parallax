# 06 / Can the system learn anything beyond task difficulty?

## Controlled experiment

Use a digital tabletop with a key, card, cup and shapes. Log the exact scene. Show a participant a scene, hide it, then privately assign accurate recall or invent-one-detail. Ask for a full sentence. Keep the prompt wording identical across conditions. Let the participant mark “unsure” and verify instruction compliance after each answer.

Cross two factors — accurate vs fabricated instruction and easy vs difficult recall. Vary difficulty through distractors while holding display duration constant. Randomize order within balanced blocks. Rotate scenes across conditions between people. Match the distribution of spoken object names and colors. Include difficult truthful trials to test whether the model mostly detects cognitive load.

A pilot could use 24 trials per participant, six in each cell, with a break halfway. Use the pilot to estimate attrition, measurement variance and participant clustering. Plan the main sample size using simulations of the smallest effect worth detecting. Twenty-four answers from one person are still one participant.

## Keep three fields separate

| Field | Example | Source |
|---|---|---|
| instruction | invent one detail | Randomized assignment |
| factual match | incorrect color | Scene log and reviewed answer |
| compliance | uncertain | Participant check and blinded review |

Primary target is assigned instruction. Report noncompliance and missingness by arm. Predefine a secondary compliant-only analysis. Someone may honestly misremember. Never turn a factual mismatch into a label for intent.

## Modeling ladder

1. Preregister the primary endpoint, exclusion rules, feature list, split seed and analysis before inspecting outcomes. Freeze a final test set with disjoint participants **and** scene families. Reserve those families for those participants at collection time. Audit for duplicate clips.
2. Compare majority, duration-only, quality-only, prompt-only and word-content-only controls. The last four expose shortcuts. Use regularized logistic regression with one row per answer as the primary multimodal baseline.
3. Fit imputers, scalers and feature selection only on training folds. Compute personal references from that participant's earlier practice block only. Keep every person's trials together. Tune on inner grouped folds. Exclude IDs, task cues, scene logs, instructions, filenames, trial order and post-answer checks from predictors.
4. Compare face, prosody, diction and pose alone. Perform leave-one-modality-out tests. For late fusion train the second-stage classifier only on out-of-fold predictions. Test missing channels explicitly. Keep exploratory chest analysis separate until validated.
5. With sufficient independent data, compare a masked temporal convolutional network to the simple model. Use per-channel encoders, padding masks, modality dropout and pooled embeddings. Inspect learning curves and repeat seeds. Keep the simpler model if gains fail to replicate.

## Decision rule and reporting

Primary measure — participant-macro balanced accuracy on the untouched test set, with both classes per participant. Report the paired difference from duration-only and a 95% participant-cluster bootstrap interval. Report AUROC, Brier score, false positives on hard truthful trials, exclusions and coverage. If generalizing over scenes, quantify scene variability too. Shuffle assignments within participant and difficulty blocks, preserving randomization constraints, and rerun the full procedure as a negative control.

If quality alone predicts the instruction, investigate collection artifacts. If shuffled labels perform well, stop and inspect leakage. If intervals include no improvement, report the evidence as inconclusive. Even a robust positive result describes this game only.

## Results template

| Model | People / trials | Coverage | Balanced accuracy [95% CI] | Hard recall false positive rate | Δ vs duration |
|---|---|---|---|---|---|
| Duration only | pending | — | — | — | — |
| Quality only | pending | — | — | — | — |
| Full baseline | pending | — | — | — | — |

Archive a run manifest with dataset hash, split IDs stored privately, code revision, dependencies, feature schema, seed, exclusions and metrics. Publish only approved aggregate findings.
