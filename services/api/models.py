"""Versioned local API contracts. Measurements never carry task labels."""
from enum import StrEnum
from math import isfinite
from pydantic import BaseModel, ConfigDict, Field, model_validator


class Contract(BaseModel):
    model_config = ConfigDict(extra='forbid', strict=True)


class Consent(Contract):
    camera: bool = False
    audio: bool = False
    transcription: bool = False
    torso: bool = False
    retention: bool = False
    research: bool = False
    sharing: bool = False

    @model_validator(mode='after')
    def validate_dependencies(self):
        if self.transcription and not self.audio:
            raise ValueError('Transcription requires audio consent')
        if self.torso and not self.camera:
            raise ValueError('Torso analysis requires camera consent')
        return self


class State(StrEnum):
    DRAFT = 'draft'
    CONSENTED = 'consented'
    PREVIEW = 'preview'
    CALIBRATION = 'calibration'
    RECORDING = 'recording'
    REVIEW = 'review'
    ERASED = 'erased'


class Transition(Contract):
    state: str


class Session(Contract):
    id: str
    state: str
    consent: Consent


class Observation(Contract):
    schema_version: int = Field(default=1, alias='schema', ge=1, le=1)
    session: str = Field(min_length=1, max_length=128)
    segment: str = Field(min_length=1, max_length=128)
    question: str = Field(min_length=1, max_length=128)
    channel: str = Field(min_length=1, max_length=64)
    t_us: int  # signed time relative to question end
    value: float | None
    unit: str = Field(min_length=1, max_length=64)
    status: str
    extractor: str = Field(min_length=1, max_length=128)

    @model_validator(mode='after')
    def validate_sample(self):
        missing = {'occluded', 'unvoiced', 'overlap', 'motion', 'clock_gap', 'disabled', 'unavailable'}
        if self.status not in missing | {'ok'}:
            raise ValueError('Unknown sample status')
        if self.status == 'ok' and (self.value is None or not isfinite(self.value)):
            raise ValueError('Valid samples require a finite value')
        if self.status != 'ok' and self.value is not None:
            raise ValueError('Unavailable samples must carry null')
        return self
