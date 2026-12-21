"""Strictly join separate assignments; never pass metadata into predictors."""
import json
import math
from dataclasses import dataclass
from pathlib import Path

CHANNELS = ('leftEAR', 'rightEAR', 'mouthGap', 'pitchHz', 'levelDb')
FEATURES = ('duration_ms', 'first_periodic_ms', 'manual_latency_ms', 'word_count', 'filler_count', 'repetition_count', 'words_per_minute') + tuple(f'{channel}_{suffix}' for channel in CHANNELS for suffix in ('median', 'iqr', 'coverage'))

@dataclass(frozen=True)
class Row:
    participant: str
    family: str
    key: str
    label: int
    difficulty: str
    practice: bool
    skipped: bool
    compliance: str
    features: dict[str, float | None]


def parse_export(data: dict) -> tuple[list[Row], bool]:
    if not isinstance(data, dict) or type(data.get('schema')) is not int or data.get('schema') != 1 or data.get('source') not in {'synthetic', 'live-unvalidated'}:
        raise ValueError('Unsupported export schema or provenance')
    session = data.get('session')
    if not isinstance(session, str) or not session or len(session) > 128:
        raise ValueError('A session identifier is required')
    assignments = data.get('assignments')
    features = data.get('features')
    if not isinstance(features, list) or not isinstance(assignments, list) or len(features) > 10000 or len(assignments) > 10000:
        raise ValueError('Expected bounded feature and assignment arrays')
    labels = {}
    for item in assignments:
        if not isinstance(item, dict):
            raise ValueError('Invalid assignment row')
        key = item.get('trial_id')
        if not isinstance(key, str) or key in labels:
            raise ValueError('Duplicate or invalid assignment key')
        if item.get('instruction') not in {'recall', 'invent'} or item.get('difficulty') not in {'easy', 'hard'}:
            raise ValueError('Unknown instruction or difficulty')
        if item.get('compliance') not in {'followed', 'not-followed', 'unsure'}:
            raise ValueError('Unknown compliance value')
        labels[key] = item
    rows, seen = [], set()
    for item in features:
        if not isinstance(item, dict):
            raise ValueError('Invalid feature row')
        trial = item.get('trial_id')
        if not isinstance(trial, str) or trial in seen or trial not in labels:
            raise ValueError('Duplicate trial or missing assignment')
        seen.add(trial)
        for field in ('participant', 'scene_family'):
            if not isinstance(item.get(field), str) or not item[field] or len(item[field]) > 128:
                raise ValueError(f'Invalid {field}')
        if type(item.get('practice')) is not bool or type(item.get('skipped')) is not bool:
            raise ValueError('Practice and skipped flags must be booleans')
        values = item.get('features')
        if not isinstance(values, dict) or not set(values) <= set(FEATURES):
            raise ValueError('Unknown predictor; IDs, task labels and text are forbidden as features')
        for key, value in values.items():
            if value is not None and (type(value) not in (int, float) or not math.isfinite(value) or abs(value) > 1_000_000_000):
                raise ValueError(f'Nonfinite or nonnumeric feature: {key}')
            if key.endswith('_coverage') and value is not None and not 0 <= value <= 1:
                raise ValueError('Coverage must be between zero and one')
        label = labels[trial]
        rows.append(Row(item['participant'], item['scene_family'], f'{item["participant"]}:{session}:{trial}', int(label['instruction'] == 'invent'), label['difficulty'], item['practice'], item['skipped'], label['compliance'], {key: values.get(key) for key in FEATURES}))
    if seen != set(labels):
        raise ValueError('Orphan assignments are not allowed')
    return rows, data['source'] == 'synthetic'


def load_exports(paths: list[str]) -> tuple[list[Row], bool]:
    rows, provenance = [], set()
    for name in paths:
        path = Path(name)
        if path.stat().st_size > 10_000_000:
            raise ValueError('Export exceeds 10 MB limit')
        parsed, synthetic = parse_export(json.loads(path.read_text()))
        rows.extend(parsed); provenance.add(synthetic)
    if len(provenance) != 1:
        raise ValueError('Do not mix synthetic and live data')
    if len({row.key for row in rows}) != len(rows):
        raise ValueError('Duplicate session/trial records across exports')
    return rows, provenance.pop()
