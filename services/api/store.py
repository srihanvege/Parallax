"""Bounded, volatile SQLite state. All writes share the erasure lock."""
import sqlite3
from threading import RLock
from uuid import uuid4
from .models import Consent, Observation, Session


class Conflict(Exception):
    pass


class Capacity(Exception):
    pass


class Store:
    transitions = {
        'draft': {'consented'}, 'consented': {'preview'},
        'preview': {'calibration', 'recording', 'review'},
        'calibration': {'recording', 'review'},
        'recording': {'review'}, 'review': {'preview'},
    }

    def __init__(self, max_sessions=100, max_observations=100_000):
        self.lock = RLock()
        self.db = sqlite3.connect(':memory:', check_same_thread=False)
        self.max_sessions = max_sessions
        self.max_observations = max_observations
        self.db.executescript('''
            CREATE TABLE sessions (id TEXT PRIMARY KEY, state TEXT, consent TEXT);
            CREATE TABLE observations (
              session TEXT, segment TEXT, channel TEXT, t_us INTEGER,
              extractor TEXT, payload TEXT,
              PRIMARY KEY(session, segment, channel, t_us, extractor));
        ''')

    def close(self):
        with self.lock:
            self.db.close()

    def get(self, session_id):
        with self.lock:
            row = self.db.execute('SELECT state, consent FROM sessions WHERE id=?', (session_id,)).fetchone()
            if row is None:
                raise KeyError(session_id)
            if row[0] == 'erased':
                raise Conflict('Session erased')
            return Session(id=session_id, state=row[0], consent=Consent.model_validate_json(row[1]))

    def create(self, consent: Consent):
        with self.lock, self.db:
            if self.db.execute('SELECT count(*) FROM sessions').fetchone()[0] >= self.max_sessions:
                raise Capacity('Session capacity reached; restart the volatile service')
            sid = uuid4().hex
            self.db.execute('INSERT INTO sessions VALUES (?, ?, ?)', (sid, 'draft', consent.model_dump_json()))
            return self.get(sid)

    def transition(self, sid, target):
        with self.lock, self.db:
            current = self.get(sid)
            if target not in self.transitions.get(current.state, set()):
                raise Conflict(f'Cannot transition from {current.state} to {target}')
            if target in {'consented', 'preview', 'calibration', 'recording'} and not (current.consent.camera or current.consent.audio):
                raise Conflict('Camera or audio consent is required')
            self.db.execute('UPDATE sessions SET state=? WHERE id=?', (target, sid))
            return self.get(sid)

    def erase(self, sid):
        with self.lock, self.db:
            # Retain a bounded, content-free tombstone so late writers cannot revive data.
            row = self.db.execute('SELECT id FROM sessions WHERE id=?', (sid,)).fetchone()
            if row is None:
                raise KeyError(sid)
            self.db.execute('DELETE FROM observations WHERE session=?', (sid,))
            self.db.execute("UPDATE sessions SET state='erased', consent='{}' WHERE id=?", (sid,))

    def put_observation(self, sample: Observation):
        with self.lock, self.db:
            session = self.get(sample.session)
            if session.state not in {'recording', 'review'}:
                raise Conflict('Observations require a recording or review session')
            key = (sample.session, sample.segment, sample.channel, sample.t_us, sample.extractor)
            payload = sample.model_dump_json(by_alias=True)
            prior = self.db.execute('SELECT payload FROM observations WHERE session=? AND segment=? AND channel=? AND t_us=? AND extractor=?', key).fetchone()
            if prior:
                if prior[0] != payload:
                    raise Conflict('Observation key already contains a different sample')
                return False
            if self.db.execute('SELECT count(*) FROM observations').fetchone()[0] >= self.max_observations:
                raise Capacity('Observation capacity reached')
            self.db.execute('INSERT INTO observations VALUES (?, ?, ?, ?, ?, ?)', (*key, payload))
            return True
