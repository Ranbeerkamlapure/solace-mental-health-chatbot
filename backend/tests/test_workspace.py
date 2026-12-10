"""Memory consent, chat context, and owner-scoped workspace actions."""
import os
import unittest
from unittest import mock

from bson import ObjectId
from fastapi import HTTPException
from pydantic import ValidationError

os.environ.setdefault("MONGODB_URI", "mongodb://example.invalid:27017/")
os.environ.setdefault("JWT_SECRET", "x" * 40)
os.environ.setdefault("GROQ_API_KEY", "test-groq-key-not-real")

from routes import workspace
from schemas.workspace import ChatPreferences, MemoryWrite
from services import chat_service, conversation_service
from services.personalization import personalization


class WorkspaceTests(unittest.TestCase):
    def setUp(self):
        self.owner = ObjectId()
        self.user = {"_id": self.owner, "memories": [
            {"text": "I prefer short breaks.", "keywords": ["exam prep"]},
            {"text": "Reading helps me unwind.", "keywords": ["पढ़ाई"]},
        ]}

    def test_memory_requires_opt_in_and_a_whole_keyword_match(self):
        self.assertEqual(personalization("Exam prep", self.user), {})
        self.user["chat_preferences"] = {"memory_enabled": True}
        self.assertEqual(personalization("Exams matter", self.user), {})
        self.assertEqual(personalization("My EXAM-prep plan", self.user)["memories"], ["I prefer short breaks."])
        self.assertEqual(personalization("मुझे पढ़ाई में मदद चाहिए", self.user)["memories"], ["Reading helps me unwind."])

    def test_chat_uses_one_existing_provider_request_with_preferences_and_relevant_memories(self):
        self.user["chat_preferences"] = {"memory_enabled": True, "style": "brief", "language": "hi"}
        with (
            mock.patch.object(chat_service, "request_groq", return_value="A synthetic reply.") as groq,
            mock.patch.object(conversation_service, "conversations_collection") as collection,
        ):
            collection.insert_one.return_value.inserted_id = ObjectId()
            conversation_service.start_conversation(self.owner, "Exam prep feels hard.", user=self.user)
        groq.assert_called_once()
        payload = groq.call_args.args[0]
        self.assertIn("Hindi", payload["messages"][0]["content"])
        self.assertIn("one or two short sentences", payload["messages"][0]["content"])
        self.assertIn("I prefer short breaks.", payload["messages"][1]["content"])
        self.assertNotIn("Reading helps", str(payload))
        self.assertNotIn(str(self.owner), str(payload))

    def test_crisis_reply_does_not_share_memory_or_call_provider(self):
        with mock.patch.object(chat_service, "request_groq") as groq:
            reply = chat_service.get_chat_reply("I want to die", memories=["Private detail"], language="Hindi")
        self.assertEqual(reply, chat_service.CRISIS_RESPONSE)
        groq.assert_not_called()

    def test_toggling_memory_updates_only_that_preference(self):
        with mock.patch.object(workspace, "users_collection") as accounts:
            accounts.find_one_and_update.return_value = {"chat_preferences": {"memory_enabled": False, "style": "brief"}}
            settings = workspace.save_preferences(ChatPreferences(memory_enabled=False), self.user)
        query, update = accounts.find_one_and_update.call_args.args
        self.assertEqual(query, {"_id": self.owner})
        self.assertEqual(update, {"$set": {"chat_preferences.memory_enabled": False}})
        self.assertEqual(settings["style"], "brief")

    def test_memory_mutations_and_history_deletion_use_authenticated_owner(self):
        with mock.patch.object(workspace, "users_collection") as accounts:
            accounts.find_one_and_update.return_value = None
            accounts.update_one.return_value.matched_count = 0
            with self.assertRaises(HTTPException) as update:
                workspace.update_memory("another", MemoryWrite(text="Text", keywords=["valid"]), self.user)
            self.assertEqual(update.exception.status_code, 404)
            self.assertEqual(accounts.find_one_and_update.call_args.args[0],
                             {"_id": self.owner, "memories.id": "another"})
            with self.assertRaises(HTTPException) as delete:
                workspace.delete_memory("another", self.user)
            self.assertEqual(delete.exception.status_code, 404)
            self.assertEqual(accounts.update_one.call_args.args[0], {"_id": self.owner, "memories.id": "another"})
        with mock.patch.object(conversation_service, "conversations_collection") as chats:
            conversation_service.clear_conversations(self.owner)
        chats.delete_many.assert_called_once_with({"user_id": self.owner})

    def test_memory_and_preference_inputs_are_constrained(self):
        with self.assertRaises(ValidationError):
            MemoryWrite(text="Valid", keywords=["!!!"])
        with self.assertRaises(ValidationError):
            ChatPreferences(memory_enabled="true")
        with self.assertRaises(ValidationError):
            ChatPreferences(language="unsupported")
