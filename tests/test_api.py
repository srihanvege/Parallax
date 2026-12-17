import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from services.api.app import create_app
from services.api.models import Consent, Observation
from services.api.store import Store, Conflict, Capacity

TOKEN = 'test-token-' * 4

@pytest.fixture
def store():
    s = Store()
    yield s
    s.close()

@pytest.fixture
def client(store):
    with TestClient(create_app(TOKEN, store), base_url='http://127.0.0.1:8000', headers={'Authorization': f'Bearer {TOKEN}'}) as c:
        yield c


def test_consent_defaults_and_dependencies():
    assert not any(Consent().model_dump().values())
    for payload in ({'transcription': True}, {'torso': True}, {'audio': 'true'}, {'unknown': True}):
        with pytest.raises(ValidationError):
            Consent(**payload)


def test_boundaries(client):
    assert client.get('/v1/health').status_code == 200
    assert client.get('/v1/health', headers={'Authorization': ''}).status_code == 401
    assert client.get('/v1/health', headers={'Host': 'evil.test'}).status_code == 403
    assert client.get('/v1/health', headers={'Origin': 'https://evil.test'}).status_code == 403
    assert client.post('/v1/sessions', content='x' * 8193).status_code == 413


def test_session_transitions_and_erasure(client):
    created = client.post('/v1/sessions', json={'audio': True})
    assert created.status_code == 201
    sid = created.json()['id']
    route = f'/v1/sessions/{sid}'
    assert client.post(route + '/transitions', json={'state': 'recording'}).status_code == 409
    for state in ['consented', 'preview', 'calibration', 'recording', 'review', 'preview']:
        response = client.post(route + '/transitions', json={'state': state})
        assert response.status_code == 200
        assert response.json()['state'] == state
    assert client.delete(route).status_code == 204
    assert client.delete(route).status_code == 204
    assert client.get(route).status_code == 409
    assert client.post(route + '/transitions', json={'state': 'preview'}).status_code == 409
    assert client.get('/v1/sessions/missing').status_code == 404


def test_permission_denial(client):
    sid = client.post('/v1/sessions', json={}).json()['id']
    assert client.post(f'/v1/sessions/{sid}/transitions', json={'state': 'consented'}).status_code == 409


def sample(sid, **patch):
    return Observation(**dict({'schema': 1, 'session': sid, 'segment': 'g1', 'question': 'q1', 'channel': 'pitch', 't_us': -100, 'value': 180.0, 'unit': 'Hz', 'status': 'ok', 'extractor': 'synthetic-v1'}, **patch))


def test_observations_idempotency_and_late_write(store):
    sid = store.create(Consent(audio=True)).id
    for state in ['consented', 'preview', 'recording']:
        store.transition(sid, state)
    assert store.put_observation(sample(sid)) is True
    assert store.put_observation(sample(sid)) is False
    with pytest.raises(Conflict):
        store.put_observation(sample(sid, value=181.0))
    store.erase(sid)
    with pytest.raises(Conflict):
        store.put_observation(sample(sid))
    assert store.db.execute('SELECT count(*) FROM observations').fetchone()[0] == 0
    assert store.db.execute('SELECT consent FROM sessions').fetchone()[0] == '{}'


@pytest.mark.parametrize('patch', [{'value': None}, {'value': float('nan')}, {'value': float('inf')}, {'status': 'occluded'}, {'status': 'lie'}, {'t_us': 1.5}, {'label': 'fabricated'}])
def test_invalid_observations(patch):
    with pytest.raises(ValidationError):
        sample('s1', **patch)


def test_missing_observation():
    assert sample('s1', value=None, status='unvoiced').value is None


def test_capacity():
    s = Store(max_sessions=1)
    try:
        s.create(Consent())
        with pytest.raises(Capacity):
            s.create(Consent())
    finally:
        s.close()
