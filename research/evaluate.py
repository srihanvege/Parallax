"""Small reproducible logistic-regression baseline using Python's standard library.

This is an offline research tool, not a deployed lie detector. It evaluates
assigned instructions on held-out people AND scene families and reports controls.
"""
import argparse
import json
import math
import random
import statistics
from dataclasses import replace
from pathlib import Path
from .data import CHANNELS, FEATURES, Row, load_exports


def audit_split(train: list[Row], test: list[Row]):
    if not train or not test:
        raise ValueError('Empty split')
    if {r.participant for r in train} & {r.participant for r in test}:
        raise ValueError('Participant leakage between train and test')
    if {r.family for r in train} & {r.family for r in test}:
        raise ValueError('Scene-family leakage between train and test')
    if {r.key for r in train} & {r.key for r in test}:
        raise ValueError('Duplicate trial leakage')
    if any(r.practice or r.skipped for r in train + test):
        raise ValueError('Practice/skipped rows cannot be evaluated')
    if {r.label for r in train} != {0, 1} or {r.label for r in test} != {0, 1}:
        raise ValueError('Each split requires both assigned instructions')
    for participant in {r.participant for r in test}:
        if {r.label for r in test if r.participant == participant} != {0, 1}:
            raise ValueError('Each test participant requires both instructions')


def split_rows(rows: list[Row], seed: int):
    eligible = [r for r in rows if not r.practice and not r.skipped]
    people, families = sorted({r.participant for r in eligible}), sorted({r.family for r in eligible})
    if len(people) < 4 or len(families) < 4:
        raise ValueError('Need at least four independent participants and four scene families; one person is not a research dataset')
    rng = random.Random(seed); rng.shuffle(people); rng.shuffle(families)
    train_people, train_families = set(people[:len(people)//2]), set(families[:len(families)//2])
    train = [r for r in eligible if r.participant in train_people and r.family in train_families]
    test = [r for r in eligible if r.participant not in train_people and r.family not in train_families]
    audit_split(train, test)
    return train, test, len(rows) - len(train) - len(test)


class LogisticBaseline:
    def __init__(self, names: tuple[str, ...], steps=250):
        if not names or not set(names) <= set(FEATURES):
            raise ValueError('Predictors must come from the locked numeric feature allowlist')
        self.names, self.steps = names, steps
        self.medians, self.means, self.scales, self.weights = [], [], [], []

    def _raw(self, row):
        values = [row.features.get(name) for name in self.names]
        return [self.medians[i] if value is None else value for i, value in enumerate(values)] + [float(v is None) for v in values]

    def _vector(self, row):
        return [1.] + [(v - m) / s for v, m, s in zip(self._raw(row), self.means, self.scales)]

    @staticmethod
    def sigmoid(value):
        return 1 / (1 + math.exp(-max(-35, min(35, value))))

    def fit(self, rows):
        if {r.label for r in rows} != {0, 1}:
            raise ValueError('Training needs both classes')
        self.medians = [statistics.median([r.features[name] for r in rows if r.features.get(name) is not None]) if any(r.features.get(name) is not None for r in rows) else 0. for name in self.names]
        raw = [self._raw(r) for r in rows]
        self.means = [statistics.mean(column) for column in zip(*raw)]
        self.scales = [statistics.pstdev(column) or 1. for column in zip(*raw)]
        x = [self._vector(r) for r in rows]
        self.weights = [0.] * len(x[0])
        counts = {label: sum(r.label == label for r in rows) for label in (0, 1)}
        for _ in range(self.steps):
            gradient = [0.] * len(self.weights)
            for vector, row in zip(x, rows):
                error = (self.sigmoid(sum(w*v for w, v in zip(self.weights, vector))) - row.label) * len(rows) / (2 * counts[row.label])
                for i, value in enumerate(vector):
                    gradient[i] += error * value
            self.weights = [w - .15 * (g / len(rows) + (.01*w if i else 0)) for i, (w, g) in enumerate(zip(self.weights, gradient))]
        return self

    def predict(self, rows):
        if not self.weights:
            raise ValueError('Fit on training data first')
        return [self.sigmoid(sum(w*v for w, v in zip(self.weights, self._vector(row)))) for row in rows]


def balanced_accuracy(rows, probabilities):
    return statistics.mean(sum((p >= .5) == bool(r.label) for r, p in zip(rows, probabilities) if r.label == label) / sum(r.label == label for r in rows) for label in (0, 1))


def metrics(rows, probabilities, seed=0):
    by_person = {p: [(r, value) for r, value in zip(rows, probabilities) if r.participant == p] for p in sorted({r.participant for r in rows})}
    scores = [balanced_accuracy([r for r, _ in pairs], [p for _, p in pairs]) for pairs in by_person.values()]
    rng = random.Random(seed)
    bootstrap = sorted(statistics.mean(rng.choices(scores, k=len(scores))) for _ in range(500))
    positive = [p for r, p in zip(rows, probabilities) if r.label]
    negative = [p for r, p in zip(rows, probabilities) if not r.label]
    auc = sum((a > b) + .5*(a == b) for a in positive for b in negative) / (len(positive)*len(negative))
    hard = [p for r, p in zip(rows, probabilities) if r.label == 0 and r.difficulty == 'hard']
    return {'participant_macro_balanced_accuracy': statistics.mean(scores), 'participant_bootstrap_95': [bootstrap[12], bootstrap[487]], 'auroc': auc, 'brier': statistics.mean((p-r.label)**2 for r, p in zip(rows, probabilities)), 'hard_recall_false_positive_rate': sum(p >= .5 for p in hard)/len(hard) if hard else None, 'hard_recall_count': len(hard), 'participants': len(scores), 'trials': len(rows)}


def shuffled(rows, seed):
    rng = random.Random(seed); result = []
    for person, difficulty in sorted({(r.participant, r.difficulty) for r in rows}):
        block = [r for r in rows if r.participant == person and r.difficulty == difficulty]
        labels = [r.label for r in block]; rng.shuffle(labels)
        result.extend(replace(r, label=label) for r, label in zip(block, labels))
    return result


def evaluate(rows, synthetic: bool, seed=42, permutations=10):
    train, test, excluded = split_rows(rows, seed)
    specs = {
        'duration_only': ('duration_ms',),
        'quality_only': tuple(f'{c}_coverage' for c in CHANNELS),
        'face_only': ('leftEAR_median', 'rightEAR_median', 'mouthGap_median'),
        'voice_only': ('pitchHz_median', 'levelDb_median', 'first_periodic_ms'),
        'full_numeric': FEATURES,
    }
    reports = {name: metrics(test, LogisticBaseline(names).fit(train).predict(test), seed) for name, names in specs.items()}
    majority = sum(r.label for r in train) >= len(train)/2
    reports['majority'] = metrics(test, [float(majority)]*len(test), seed)
    full = reports['full_numeric']['participant_macro_balanced_accuracy']
    controls = []
    for i in range(permutations):
        shuffled_train, shuffled_test = shuffled(train, seed+i+1000), shuffled(test, seed+i+2000)
        controls.append(metrics(shuffled_test, LogisticBaseline(FEATURES).fit(shuffled_train).predict(shuffled_test), seed)['participant_macro_balanced_accuracy'])
    warnings = ['Pilot software evaluation only; a score is not evidence of lying outside this controlled task.']
    if synthetic:
        warnings.append('SYNTHETIC DATA: these scores do not establish real-world accuracy.')
    for name in ('duration_only', 'quality_only'):
        score = reports[name]['participant_macro_balanced_accuracy']
        if score >= .65 and score >= full-.05:
            warnings.append(f'{name} approaches the full model; inspect acquisition/task shortcuts.')
    if len({r.participant for r in test}) < 20:
        warnings.append('Few held-out participants: uncertainty intervals are unstable and this is not a final study.')
    return {'schema': 1, 'synthetic': synthetic, 'target': 'assigned recall vs invented-detail instruction', 'seed': seed, 'preprocessing': 'training-only median imputation, missing indicators, scaling; fixed regularization', 'split': {'train_participants': sorted({r.participant for r in train}), 'test_participants': sorted({r.participant for r in test}), 'train_families': sorted({r.family for r in train}), 'test_families': sorted({r.family for r in test}), 'excluded_rows': excluded}, 'models': reports, 'permutation_controls': {'runs': permutations, 'scores': controls, 'exploratory_tail_fraction': (1+sum(s >= full for s in controls))/(1+len(controls)) if controls else None}, 'compliance_counts': {c: sum(r.compliance == c for r in rows) for c in ('followed', 'not-followed', 'unsure')}, 'warnings': warnings}


def synthetic_rows(shortcut=False):
    rng = random.Random(17); rows = []
    for p in range(12):
        for f in range(8):
            for trial in range(4):
                label, difficulty = trial % 2, 'hard' if trial >= 2 else 'easy'
                values = {name: None for name in FEATURES}
                values.update(duration_ms=8000+rng.gauss(0,1000), first_periodic_ms=700+rng.gauss(0,100), pitchHz_median=150+p*2+rng.gauss(0,5)+(0 if shortcut else 8*label), mouthGap_median=.12+rng.gauss(0,.02)+(0 if shortcut else .06*label))
                for channel in CHANNELS:
                    values[f'{channel}_coverage'] = (.55+.4*label) if shortcut else .95
                rows.append(Row(f'fictional-{p}', f'scene-{f}', f'{p}:{f}:{trial}', label, difficulty, False, False, 'followed', values))
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('exports', nargs='*'); parser.add_argument('--synthetic', action='store_true'); parser.add_argument('--shortcut', action='store_true')
    parser.add_argument('--seed', type=int, default=42); parser.add_argument('--permutations', type=int, default=10); parser.add_argument('--output', required=True)
    args = parser.parse_args()
    if bool(args.exports) == args.synthetic:
        parser.error('Choose export files OR --synthetic')
    if args.shortcut and not args.synthetic:
        parser.error('--shortcut is only valid with --synthetic')
    if not 0 <= args.permutations <= 100:
        parser.error('Permutation count must be 0–100')
    rows, synthetic = (synthetic_rows(args.shortcut), True) if args.synthetic else load_exports(args.exports)
    report = evaluate(rows, synthetic, args.seed, args.permutations)
    path = Path(args.output); path.parent.mkdir(parents=True, exist_ok=True); path.write_text(json.dumps(report, indent=2)+'\n')
    print(f'Wrote aggregate {"SYNTHETIC" if synthetic else "pilot"} report to {path}')

if __name__ == '__main__':
    main()
