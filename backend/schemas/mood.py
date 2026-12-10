import re
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

Mood = Literal["very-low", "low", "okay", "good", "great"]
Factor = Literal["studies", "work", "relationships", "family", "health", "sleep", "personal", "other"]


class MoodDetails(BaseModel):
    model_config = ConfigDict(extra="forbid")

    mood: Mood
    factors: list[Factor] = Field(default_factory=list, max_length=8)
    note: str = Field(default="", max_length=500)

    @field_validator("factors")
    @classmethod
    def unique_factors(cls, factors: list[Factor]) -> list[Factor]:
        if len(factors) != len(set(factors)):
            raise ValueError("Each contributing factor can be selected once")
        return factors

    @field_validator("note")
    @classmethod
    def trim_note(cls, note: str) -> str:
        return note.strip()


class MoodCreate(MoodDetails):
    day: date

    @field_validator("day", mode="before")
    @classmethod
    def validate_day(cls, day: object) -> date:
        if not isinstance(day, str) or not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", day):
            raise ValueError("Use a calendar date in YYYY-MM-DD format")
        return date.fromisoformat(day)


class MoodEntry(MoodDetails):
    day: date
    recorded_at: datetime
    updated_at: datetime
