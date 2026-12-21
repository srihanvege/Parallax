from dataclasses import replace
import pytest
from research.data import parse_export
from research.evaluate import synthetic_rows, split_rows, audit_split, LogisticBaseline, evaluate, shuffled


def test_split_is_independent_and_excludes_practice():
    rows = synthetic_rows()
    train, test, excluded = split_rows(rows + [replace(rows[0], practice=True)], 42)
    assert excluded == 193
    assert not {r.participant for r in train} & {r.participant for r in test}
    assert not {r.family for r in train} & {r.family for r in test}
    with pytest.raises(ValueError, match='Participant leakage'):
        audit_split(train, test + [train[0]])
    with pytest.raises(ValueError, match='Scene-family leakage'):
        audit_split(train, [replace(r, family=train[0].family) for r in test])


def test_preprocessing_is_fit_on_training_only():
    train, test, _ = split_rows(synthetic_rows(), 42)
    model = LogisticBaseline(('pitchHz_median',)).fit(train)
    before = (model.medians[:], model.means[:], model.scales[:])
    model.predict([replace(test[0], features={'pitchHz_median': 100000})])
    assert before == (model.medians, model.means, model.scales)
    with pytest.raises(ValueError):
        LogisticBaseline(('instruction',))


def test_synthetic_signal_and_shortcut_control():
    report = evaluate(synthetic_rows(), True, permutations=1)
    assert report['models']['full_numeric']['participant_macro_balanced_accuracy'] > .8
    assert report['models']['majority']['participant_macro_balanced_accuracy'] == .5
    assert report['permutation_controls']['runs'] == 1
    assert any('SYNTHETIC' in w for w in report['warnings'])
    shortcut = evaluate(synthetic_rows(True), True, permutations=0)
    assert any('quality_only approaches' in w for w in shortcut['warnings'])


def test_permutation_preserves_person_difficulty_counts():
    rows = synthetic_rows()
    permuted = shuffled(rows, 42)
    for p, d in {(r.participant, r.difficulty) for r in rows}:
        assert sum(r.label for r in rows if (r.participant,r.difficulty)==(p,d)) == sum(r.label for r in permuted if (r.participant,r.difficulty)==(p,d))
    assert {r.key:r.label for r in rows} != {r.key:r.label for r in permuted}


def export():
    return {'schema':1,'source':'live-unvalidated','session':'session-1','features':[{'trial_id':'t1','participant':'p1','scene_family':'f1','practice':False,'skipped':False,'features':{'pitchHz_median':180}}], 'assignments':[{'trial_id':'t1','instruction':'recall','difficulty':'easy','compliance':'unsure'}]}


def test_export_join_and_reject_label_features():
    data = export()
    rows, synthetic = parse_export(data)
    assert not synthetic and rows[0].label == 0
    data['features'][0]['features']['instruction'] = 1
    with pytest.raises(ValueError, match='Unknown predictor'):
        parse_export(data)


@pytest.mark.parametrize('value', [float('nan'),float('inf'),True,'180'])
def test_non_numeric_features_rejected(value):
    data = export(); data['features'][0]['features']['pitchHz_median'] = value
    with pytest.raises(ValueError):
        parse_export(data)


@pytest.mark.parametrize('data', [[],None,{'schema':1,'source':'live-unvalidated','session':'x','features':[None],'assignments':[None]}])
def test_malformed_exports_rejected(data):
    with pytest.raises(ValueError):
        parse_export(data)


def test_duplicate_sessions_and_mixed_provenance_rejected(tmp_path):
    import json
    from research.data import load_exports
    first = tmp_path / 'one.json'; second = tmp_path / 'two.json'
    data = export(); first.write_text(json.dumps(data)); second.write_text(json.dumps(data))
    with pytest.raises(ValueError, match='Duplicate session'):
        load_exports([str(first), str(second)])
    data['session'] = 'session-2'; second.write_text(json.dumps(data))
    rows, _ = load_exports([str(first), str(second)])
    assert len(rows) == 2
    data['source'] = 'synthetic'; second.write_text(json.dumps(data))
    with pytest.raises(ValueError, match='mix synthetic'):
        load_exports([str(first), str(second)])


def test_extreme_numbers_rejected_before_preprocessing():
    data = export(); data['features'][0]['features']['pitchHz_median'] = 1e308
    with pytest.raises(ValueError):
        parse_export(data)
