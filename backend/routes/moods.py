from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError

from core.deps import get_current_user, prevent_caching
from database import mood_entries_collection
from models.user import utcnow
from schemas.mood import MoodCreate, MoodDetails, MoodEntry

router = APIRouter(prefix="/moods", tags=["Mood Tracker"], dependencies=[Depends(prevent_caching)])
CurrentUser = Annotated[dict, Depends(get_current_user)]
ENTRY_FIELDS = {"_id": 0, "day": 1, "mood": 1, "factors": 1, "note": 1,
                "recorded_at": 1, "updated_at": 1}


@router.get("", response_model=list[MoodEntry])
def list_moods(user: CurrentUser):
    return list(mood_entries_collection.find({"user_id": user["_id"]}, ENTRY_FIELDS).sort("day", -1))


@router.post("", response_model=MoodEntry, status_code=201)
def create_mood(body: MoodCreate, user: CurrentUser):
    now = utcnow()
    entry = {
        **body.model_dump(exclude={"day"}),
        "day": body.day.isoformat(),
        "recorded_at": now,
        "updated_at": now,
    }
    try:
        mood_entries_collection.insert_one({"user_id": user["_id"], **entry})
    except DuplicateKeyError:
        raise HTTPException(409, "A mood is already recorded for this date.") from None
    return entry


@router.patch("/{day}", response_model=MoodEntry)
def update_mood(day: date, body: MoodDetails, user: CurrentUser):
    entry = mood_entries_collection.find_one_and_update(
        {"user_id": user["_id"], "day": day.isoformat()},
        {"$set": {**body.model_dump(), "updated_at": utcnow()}},
        projection=ENTRY_FIELDS,
        return_document=ReturnDocument.AFTER,
    )
    if entry is None:
        raise HTTPException(404, "Mood entry not found.")
    return entry


@router.delete("/{day}", status_code=204)
def delete_mood(day: date, user: CurrentUser):
    result = mood_entries_collection.delete_one({"user_id": user["_id"], "day": day.isoformat()})
    if not result.deleted_count:
        raise HTTPException(404, "Mood entry not found.")
