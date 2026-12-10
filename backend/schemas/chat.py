from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class MessageIn(BaseModel):
    message: str = Field(min_length=1, max_length=1000)


class ChatMessage(BaseModel):
    role: Literal["user", "ai"]
    content: str
    response_id: str | None = None
    can_regenerate: bool = False
    feedback: Literal["helpful", "unhelpful"] | None = None


class ResponseAction(BaseModel):
    response_id: str = Field(pattern=r"^[a-f0-9]{24}$")


class ResponseFeedback(ResponseAction):
    feedback: Literal["helpful", "unhelpful"] | None


class ConversationPublic(BaseModel):
    id: str
    title: str
    messages: list[ChatMessage]
    updated_at: datetime
