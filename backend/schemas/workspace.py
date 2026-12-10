from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StrictBool, StringConstraints, field_validator

Style = Literal["balanced", "brief", "reflective"]
Language = Literal["auto", "en", "hi", "mr"]
Keyword = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=35)]


class ChatPreferences(BaseModel):
    model_config = ConfigDict(extra="forbid")

    style: Style = "balanced"
    language: Language = "auto"
    memory_enabled: StrictBool = False


class MemoryWrite(BaseModel):
    model_config = ConfigDict(extra="forbid")

    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)]
    keywords: list[Keyword] = Field(min_length=1, max_length=5)

    @field_validator("keywords")
    @classmethod
    def validate_keywords(cls, values: list[str]) -> list[str]:
        normalized = [" ".join(value.casefold().split()) for value in values]
        if any(not any(char.isalnum() for char in value) for value in normalized):
            raise ValueError("Each keyword needs a letter or number")
        return list(dict.fromkeys(normalized))


class MemoryEntry(MemoryWrite):
    id: str


class SupportFeedback(BaseModel):
    model_config = ConfigDict(extra="forbid")

    topic: Literal["suggestion", "problem", "other"]
    message: Annotated[str, StringConstraints(strip_whitespace=True, min_length=5, max_length=1200)]
