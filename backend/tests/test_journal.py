import os
import unittest
from unittest import mock

from bson import ObjectId
from fastapi import HTTPException
from pydantic import ValidationError

os.environ.setdefault("MONGODB_URI", "mongodb://example.invalid:27017/")
os.environ.setdefault("JWT_SECRET", "x" * 40)
os.environ.setdefault("GROQ_API_KEY", "test-groq-key-not-real")

from routes import journal  # noqa: E402
from schemas.journal import JournalSearch, JournalWrite, ReflectionRequest  # noqa: E402
from services import chat_service  # noqa: E402


class JournalTests(unittest.TestCase):
    def setUp(self):
        self.user = {"_id": ObjectId()}
        self.id = str(ObjectId())
        self.revision = str(ObjectId())
        self.text = "A quiet walk helped me slow down."
        self.body = JournalWrite(title="A walk", day="2026-12-10", text=self.text)
        self.entry = {"_id": ObjectId(self.id), **self.body.model_dump(mode="json"), "revision": self.revision}
        patch = mock.patch.object(journal, "journal_entries_collection")
        self.collection = patch.start()
        self.addCleanup(patch.stop)

    def test_validates_fields_and_requires_explicit_boolean_consent(self):
        for details in ({"title": " "}, {"day": "2026-02-30"}, {"text": " "},
                        {"text": "x" * 6001}, {"mood": "wrong"}, {"category": "wrong"}):
            with self.subTest(field=next(iter(details))):
                with self.assertRaises(ValidationError):
                    JournalWrite.model_validate({**self.body.model_dump(mode="json"), **details})
        with self.assertRaises(ValidationError):
            ReflectionRequest(consent="true", revision=self.revision)

    def test_search_scopes_to_owner_and_escapes_user_input(self):
        self.collection.find.return_value.sort.return_value = []
        journal.search_entries(JournalSearch(query="a.*b"), self.user)
        filters, projection = self.collection.find.call_args.args
        self.assertEqual(filters["user_id"], self.user["_id"])
        self.assertEqual(filters["$or"][1]["text"]["$regex"], r"a\.\*b")
        self.assertNotIn("text", projection)

    def test_create_and_updates_set_a_new_revision_without_groq(self):
        self.collection.insert_one.return_value.inserted_id = ObjectId(self.id)
        self.collection.find_one_and_update.return_value = self.entry
        with mock.patch.object(journal, "get_journal_reflection") as reflect:
            saved = journal.create_entry(self.body, self.user)
            journal.update_entry(self.id, self.body, self.user)
        inserted = self.collection.insert_one.call_args.args[0]
        filters, update = self.collection.find_one_and_update.call_args.args
        self.assertEqual(inserted["user_id"], self.user["_id"])
        self.assertNotIn("user_id", saved)
        self.assertEqual(filters, {"_id": ObjectId(self.id), "user_id": self.user["_id"]})
        self.assertNotEqual(saved["revision"], update["$set"]["revision"])
        reflect.assert_not_called()

    def test_read_and_delete_are_scoped_to_the_authenticated_owner(self):
        self.collection.find_one.return_value = None
        self.collection.delete_one.return_value.deleted_count = 0
        for endpoint in (journal.read_entry, journal.delete_entry):
            with self.assertRaises(HTTPException) as failed:
                endpoint(self.id, self.user)
            self.assertEqual(failed.exception.status_code, 404)
        filters = {"_id": ObjectId(self.id), "user_id": self.user["_id"]}
        self.collection.find_one.assert_called_once_with(filters)
        self.collection.delete_one.assert_called_once_with(filters)

    def test_denies_unapproved_or_stale_reflections_before_contacting_groq(self):
        self.collection.find_one.return_value = self.entry
        with mock.patch.object(journal, "get_journal_reflection") as reflect:
            for permitted, revision, status in ((False, self.revision, 400), (True, str(ObjectId()), 409)):
                with self.assertRaises(HTTPException) as denied:
                    journal.reflect_on_entry(self.id, ReflectionRequest(consent=permitted, revision=revision), self.user)
                self.assertEqual(denied.exception.status_code, status)
        reflect.assert_not_called()

    def test_only_entry_text_is_shared_for_an_approved_reflection(self):
        self.collection.find_one.return_value = self.entry
        with (
            mock.patch.object(journal, "check_chat_rate_limit"),
            mock.patch.object(chat_service, "request_groq", return_value="That walk sounds meaningful.") as groq,
        ):
            response = journal.reflect_on_entry(self.id, ReflectionRequest(consent=True, revision=self.revision), self.user)
        self.assertEqual(response, {"reflection": "That walk sounds meaningful."})
        messages = groq.call_args.args[0]["messages"]
        self.assertEqual(messages[1:], [{"role": "user", "content": self.text}])
        self.assertIn("Never diagnose", messages[0]["content"])

    def test_crisis_phrases_use_a_local_response(self):
        with mock.patch.object(chat_service, "request_groq") as groq:
            self.assertIn("local emergency services", chat_service.get_journal_reflection("I want to die"))
        groq.assert_not_called()
