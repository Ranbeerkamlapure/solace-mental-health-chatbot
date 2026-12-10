from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StrictBool, StringConstraints

from schemas.mood import Mood

Category = Literal["daily-life", "gratitude", "growth", "relationships", "studies-work", "other"]
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
EntryText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=6000)]
Revision = Annotated[str, StringConstraints(pattern=r"^[a-f0-9]{24}$")]


class JournalFields(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: Title
    day: date
    mood: Mood | None = None
    category: Category | None = None


class JournalWrite(JournalFields):
    text: EntryText


class JournalSummary(JournalFields):
    id: str
    updated_at: datetime


class JournalEntry(JournalSummary):
    text: EntryText
    revision: Revision


class JournalSearch(BaseModel):
    model_config = ConfigDict(extra="forbid")

    query: str = Field(min_length=1, max_length=100)


class ReflectionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    consent: StrictBool
    revision: Revision


class ReflectionResponse(BaseModel):
    reflection: str
