"""Mood validation and owner scoping without a live database."""

import os
import unittest
from datetime import date
from unittest import mock

from bson import ObjectId
from fastapi import HTTPException
from pydantic import ValidationError
from pymongo.errors import DuplicateKeyError

os.environ.setdefault("MONGODB_URI", "mongodb://example.invalid:27017/")
os.environ.setdefault("JWT_SECRET", "x" * 40)
os.environ.setdefault("GROQ_API_KEY", "test-groq-key-not-real")

from routes import moods  # noqa: E402
from schemas.mood import MoodCreate, MoodDetails  # noqa: E402


class MoodTests(unittest.TestCase):
    def setUp(self):
        self.user = {"_id": ObjectId()}
        self.day = date(2026, 4, 4)
        self.day_string = self.day.isoformat()
        patcher = mock.patch.object(moods, "mood_entries_collection")
        self.collection = patcher.start()
        self.addCleanup(patcher.stop)

    def test_invalid_moods_factors_notes_and_dates_are_rejected(self):
        for invalid in (
            {"mood": "unknown"},
            {"factors": ["sleep", "sleep"]},
            {"factors": ["unknown"]},
            {"note": "a" * 501},
            {"day": "2026-02-30"},
            {"day": 123},
            {"user_id": str(ObjectId())},
        ):
            with self.subTest(field=next(iter(invalid))):
                with self.assertRaises(ValidationError):
                    MoodCreate.model_validate({"mood": "good", "day": self.day_string, **invalid})

    def test_create_uses_authenticated_owner_and_trims_note(self):
        body = MoodCreate.model_validate({"mood": "okay", "day": self.day_string, "note": "  A calm day.  "})
        saved = moods.create_mood(body, self.user)
        inserted = self.collection.insert_one.call_args.args[0]
        self.assertEqual(inserted["user_id"], self.user["_id"])
        self.assertNotIn("user_id", saved)
        self.assertEqual(saved["note"], "A calm day.")
        self.assertEqual(saved["recorded_at"], saved["updated_at"])

    def test_duplicate_day_returns_conflict(self):
        self.collection.insert_one.side_effect = DuplicateKeyError("Duplicate daily entry")
        body = MoodCreate.model_validate({"mood": "good", "day": self.day_string})
        with self.assertRaises(HTTPException) as exc:
            moods.create_mood(body, self.user)
        self.assertEqual(exc.exception.status_code, 409)

    def test_reads_updates_and_deletes_use_authenticated_owner(self):
        moods.list_moods(self.user)
        self.collection.find.assert_called_once_with({"user_id": self.user["_id"]}, moods.ENTRY_FIELDS)
        moods.update_mood(self.day, MoodDetails(mood="low"), self.user)
        expected = {"user_id": self.user["_id"], "day": self.day_string}
        self.assertEqual(self.collection.find_one_and_update.call_args.args[0], expected)
        moods.delete_mood(self.day, self.user)
        self.collection.delete_one.assert_called_once_with(expected)

    def test_missing_records_return_not_found_for_update_and_delete(self):
        self.collection.find_one_and_update.return_value = None
        self.collection.delete_one.return_value = mock.Mock(deleted_count=0)
        with self.assertRaises(HTTPException) as update:
            moods.update_mood(self.day, MoodDetails(mood="low"), self.user)
        with self.assertRaises(HTTPException) as delete:
            moods.delete_mood(self.day, self.user)
        self.assertEqual(update.exception.status_code, 404)
        self.assertEqual(delete.exception.status_code, 404)
