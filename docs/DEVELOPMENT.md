# Development log — 2026-12-17

Starter committed as cecc468. React/TypeScript replay source implemented with validated synthetic import/export, shared clock, gap-preserving charts, keyboard controls, data table and computed evidence. Original demo preserved.

Validation: original smoke test passed; Node native TypeScript checks passed for onset 2600 ms, practice delta 1650 ms, four missing face channels at 5 s, wrist continuity, missing chest, 70% face coverage and split SVG paths. Full dependency install, type check, Vitest and production build are blocked by disk ENOSPC. No browser verification yet.

## Daily workflow
User requests 8–11 meaningful commits per active day and daily work across phases. Review each phase daily and advance code/tests/design where dependencies permit; never pad commits or claim blocked phases complete. Inspect status and this log first, preserve user changes, run relevant checks, commit coherent changes locally. No remote publishing configured.

Automatic startup/wake work is NOT configured: available tools expose automation lookup/update only. The user's ongoing request supersedes the attached starter prompt's stop-after-milestone wording. Documents are project references.

## Phase board
1. Replay: initial source implemented; next install dependencies and browser acceptance.
2. Backend: next typed observation contract and SQLite session transitions.
3. Capture: next consent state machine and fake device release tests.
4. Face: next pure geometry fixtures and occlusion handling.
5. Voice: next tone/silence fixtures and signed onset tests.
6. Language: demo filler count only; next reviewed words and edit history.
7. Body: synthetic replay only; next shoulder-relative geometry tests.
8. Baselines: median/MAD/sample coverage implemented; next duration coverage.
9. Study: protocol only; next seeded balanced trial generator.
10. ML: plan only; next participant/scene leakage audit fixtures.
11. Advanced: blocked on evaluation; next synthetic masking shape tests.
12. Release: smoke check passes; next CI and offline browser checks.

No real capture, backend, inference, aligned words or trained model exists. Synthetic sample coverage uses iris availability. Imported signed negative onset remains visible but seeks to earliest available sample. Null means unavailable; the demo export contains no per-sample reason.

Start after dependencies install: npm install, then npm run dev (http://127.0.0.1:5173). Full check: npm run check.
