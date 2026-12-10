import re
from typing import Annotated

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException
from pymongo import ReturnDocument

from core.deps import get_current_user, prevent_caching
from core.rate_limit import RateLimitError, check_chat_rate_limit
from database import journal_entries_collection
from models.user import utcnow
from schemas.journal import (
    JournalEntry, JournalSearch, JournalSummary, JournalWrite, ReflectionRequest, ReflectionResponse,
)
from services.chat_service import ChatServiceUnavailable, get_journal_reflection

router = APIRouter(prefix="/journal", tags=["Personal Journal"], dependencies=[Depends(prevent_caching)])
CurrentUser = Annotated[dict, Depends(get_current_user)]
SUMMARY = {"title": 1, "day": 1, "mood": 1, "category": 1, "updated_at": 1}


def entry_filter(entry_id: str, user: dict) -> dict:
    if not ObjectId.is_valid(entry_id):
        raise HTTPException(404, "Journal entry not found.")
    return {"_id": ObjectId(entry_id), "user_id": user["_id"]}


def journal_response(entry: dict | None) -> dict:
    if entry is None:
        raise HTTPException(404, "Journal entry not found.")
    return {"id": str(entry["_id"]), **{key: value for key, value in entry.items() if key in (
        *SUMMARY, "text", "revision",
    )}}


def entry_values(body: JournalWrite) -> dict:
    return {**body.model_dump(mode="json"), "updated_at": utcnow(), "revision": str(ObjectId())}


def find_summaries(filters: dict) -> list[dict]:
    cursor = journal_entries_collection.find(filters, SUMMARY).sort("updated_at", -1)
    return [journal_response(entry) for entry in cursor]


@router.get("", response_model=list[JournalSummary])
def list_entries(user: CurrentUser):
    return find_summaries({"user_id": user["_id"]})


@router.post("/search", response_model=list[JournalSummary])
def search_entries(body: JournalSearch, user: CurrentUser):
    query = body.query.strip()
    if not query:
        return list_entries(user)
    literal = {"$regex": re.escape(query), "$options": "i"}
    return find_summaries({"user_id": user["_id"], "$or": [{"title": literal}, {"text": literal}]})


@router.post("", response_model=JournalEntry, status_code=201)
def create_entry(body: JournalWrite, user: CurrentUser):
    entry = {"user_id": user["_id"], "created_at": utcnow(), **entry_values(body)}
    result = journal_entries_collection.insert_one(entry)
    return journal_response({**entry, "_id": result.inserted_id})


@router.get("/{entry_id}", response_model=JournalEntry)
def read_entry(entry_id: str, user: CurrentUser):
    return journal_response(journal_entries_collection.find_one(entry_filter(entry_id, user)))


@router.patch("/{entry_id}", response_model=JournalEntry)
def update_entry(entry_id: str, body: JournalWrite, user: CurrentUser):
    entry = journal_entries_collection.find_one_and_update(
        entry_filter(entry_id, user), {"$set": entry_values(body)}, return_document=ReturnDocument.AFTER,
    )
    return journal_response(entry)


@router.delete("/{entry_id}", status_code=204)
def delete_entry(entry_id: str, user: CurrentUser):
    if not journal_entries_collection.delete_one(entry_filter(entry_id, user)).deleted_count:
        raise HTTPException(404, "Journal entry not found.")


@router.post("/{entry_id}/reflection", response_model=ReflectionResponse)
def reflect_on_entry(entry_id: str, body: ReflectionRequest, user: CurrentUser):
    if not body.consent:
        raise HTTPException(400, "Permission is required to share the entry text with Groq.")
    entry = read_entry(entry_id, user)
    if entry["revision"] != body.revision:
        raise HTTPException(409, "This entry has changed. Reopen it before requesting a reflection.")
    try:
        check_chat_rate_limit(f"journal:{user['_id']}")
        return {"reflection": get_journal_reflection(entry["text"])}
    except RateLimitError as exc:
        raise HTTPException(429, exc.detail) from None
    except ChatServiceUnavailable as exc:
        raise HTTPException(503, exc.detail) from None
