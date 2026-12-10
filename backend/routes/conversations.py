from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, status

from core.deps import get_current_user
from core.rate_limit import RateLimitError, check_chat_rate_limit
from schemas.chat import ChatMessage, ConversationPublic, MessageIn, ResponseAction, ResponseFeedback
from services.chat_service import ChatServiceUnavailable
from services.conversation_service import (
    ConversationNotFound,
    ResponseChanged,
    add_message,
    clear_conversations,
    delete_conversation,
    list_conversations,
    rate_reply,
    regenerate_reply,
    start_conversation,
)

router = APIRouter(prefix="/conversations", tags=["Conversations"])
MessageIndex = Annotated[int, Path(ge=0)]


def _limit(user: dict) -> None:
    try:
        check_chat_rate_limit(str(user["_id"]))
    except RateLimitError as exc:
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=exc.detail) from None


@router.get("", response_model=list[ConversationPublic])
def list_mine(current_user: dict = Depends(get_current_user)):
    return list_conversations(current_user["_id"])


@router.post("", response_model=ConversationPublic, status_code=status.HTTP_201_CREATED)
def create(body: MessageIn, current_user: dict = Depends(get_current_user)):
    _limit(current_user)
    try:
        return start_conversation(current_user["_id"], body.message, user=current_user)
    except ChatServiceUnavailable as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=exc.detail
        ) from None


@router.post("/{conversation_id}/messages", response_model=ConversationPublic)
def send(conversation_id: str, body: MessageIn, current_user: dict = Depends(get_current_user)):
    _limit(current_user)
    try:
        return add_message(current_user["_id"], conversation_id, body.message, user=current_user)
    except ConversationNotFound:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found") from None
    except ChatServiceUnavailable as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=exc.detail
        ) from None


@router.delete("", status_code=status.HTTP_204_NO_CONTENT)
def clear_history(current_user: dict = Depends(get_current_user)):
    clear_conversations(current_user["_id"])


@router.delete("/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove(conversation_id: str, current_user: dict = Depends(get_current_user)):
    try:
        delete_conversation(current_user["_id"], conversation_id)
    except ConversationNotFound:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found") from None


@router.post("/{conversation_id}/messages/{index}/regenerate", response_model=ConversationPublic)
def regenerate(conversation_id: str, index: MessageIndex, body: ResponseAction, current_user: dict = Depends(get_current_user)):
    _limit(current_user)
    try:
        return regenerate_reply(current_user["_id"], conversation_id, index, body.response_id, user=current_user)
    except ConversationNotFound:
        raise HTTPException(404, "Conversation not found") from None
    except ResponseChanged:
        raise HTTPException(409, "Only the latest available reply can be regenerated. Refresh if the conversation changed.") from None
    except ChatServiceUnavailable as exc:
        raise HTTPException(503, detail=exc.detail) from None


@router.patch("/{conversation_id}/messages/{index}/feedback", response_model=ChatMessage)
def feedback(conversation_id: str, index: MessageIndex, body: ResponseFeedback, current_user: dict = Depends(get_current_user)):
    try:
        return rate_reply(current_user["_id"], conversation_id, index, body.response_id, body.feedback)
    except ConversationNotFound:
        raise HTTPException(404, "Conversation not found") from None
    except ResponseChanged:
        raise HTTPException(409, "This reply changed. Refresh the chat before rating it.") from None
