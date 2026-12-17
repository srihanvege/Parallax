"""Regenerate reviewable JSON Schema artifacts: python -m services.api.export_schema."""
import json
from pathlib import Path
from .models import Consent, Observation, Session

if __name__ == '__main__':
    target = Path(__file__).resolve().parents[2] / 'packages' / 'contracts'
    target.mkdir(parents=True, exist_ok=True)
    for model in (Consent, Observation, Session):
        (target / f'{model.__name__.lower()}.schema.json').write_text(json.dumps(model.model_json_schema(), indent=2) + '\n')
