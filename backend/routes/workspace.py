"""Preferences and memories belong to the authenticated account."""
from typing import Annotated

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Response
from pymongo import ReturnDocument

from core.deps import get_current_user, prevent_caching
from core.rate_limit import RateLimitError, check_chat_rate_limit
from database import support_feedback_collection, users_collection
from models.user import utcnow
from schemas.workspace import ChatPreferences, MemoryEntry, MemoryWrite, SupportFeedback

router = APIRouter(tags=["Workspace"], dependencies=[Depends(prevent_caching)])
CurrentUser = Annotated[dict, Depends(get_current_user)]


@router.get("/preferences", response_model=ChatPreferences)
def read_preferences(user: CurrentUser):
    return user.get("chat_preferences", {})


@router.patch("/preferences", response_model=ChatPreferences)
def save_preferences(body: ChatPreferences, user: CurrentUser):
    fields = body.model_dump(exclude_unset=True)
    if not fields:
        return read_preferences(user)
    updated = users_collection.find_one_and_update(
        {"_id": user["_id"]},
        {"$set": {f"chat_preferences.{key}": value for key, value in fields.items()}},
        projection={"chat_preferences": 1}, return_document=ReturnDocument.AFTER,
    )
    if updated is None:
        raise HTTPException(401, "Account unavailable.")
    return updated["chat_preferences"]


@router.get("/memories", response_model=list[MemoryEntry])
def list_memories(user: CurrentUser):
    return user.get("memories", [])


@router.post("/memories", response_model=MemoryEntry, status_code=201)
def create_memory(body: MemoryWrite, user: CurrentUser):
    entry = {"id": str(ObjectId()), **body.model_dump()}
    result = users_collection.update_one(
        {"_id": user["_id"], "memories.29": {"$exists": False}},
        {"$push": {"memories": entry}},
    )
    if not result.matched_count:
        raise HTTPException(409, "You can save up to 30 memories. Remove one to make room.")
    return entry


@router.put("/memories/{memory_id}", response_model=MemoryEntry)
def update_memory(memory_id: str, body: MemoryWrite, user: CurrentUser):
    entry = {"id": memory_id, **body.model_dump()}
    result = users_collection.find_one_and_update(
        {"_id": user["_id"], "memories.id": memory_id},
        {"$set": {"memories.$": entry}},
        projection={"_id": 1}, return_document=ReturnDocument.AFTER,
    )
    if result is None:
        raise HTTPException(404, "Memory not found.")
    return entry


@router.delete("/memories/{memory_id}", status_code=204)
def delete_memory(memory_id: str, user: CurrentUser) -> Response:
    result = users_collection.update_one(
        {"_id": user["_id"], "memories.id": memory_id},
        {"$pull": {"memories": {"id": memory_id}}},
    )
    if not result.matched_count:
        raise HTTPException(404, "Memory not found.")
    return Response(status_code=204, headers={"Cache-Control": "no-store"})


@router.post("/support/feedback", status_code=201)
def submit_feedback(body: SupportFeedback, user: CurrentUser):
    try:
        check_chat_rate_limit(f"support:{user['_id']}")
    except RateLimitError as exc:
        raise HTTPException(429, "Please wait before submitting more feedback.") from exc
    support_feedback_collection.insert_one({
        **body.model_dump(), "user_id": user["_id"], "created_at": utcnow(),
    })
    return {"saved": True}
