"""Saved chats stay tied to the user who created them."""
import os
import unittest
from unittest import mock

from bson import ObjectId
from models.user import utcnow

os.environ.setdefault("MONGODB_URI", "mongodb://user:secret-pw@example.invalid:27017/")
os.environ.setdefault("JWT_SECRET", "x" * 40)
os.environ.setdefault("GROQ_API_KEY", "test-groq-key-not-real")

from services.conversation_service import (  # noqa: E402
    ConversationNotFound,
    ResponseChanged,
    _public,
    add_message,
    delete_conversation,
    rate_reply,
    regenerate_reply,
    start_conversation,
)
from services.chat_service import ChatServiceUnavailable


class FakeCollection:
    def __init__(self):
        self.docs = []

    def insert_one(self, doc):
        doc["_id"] = ObjectId()
        self.docs.append(doc)
        return mock.Mock(inserted_id=doc["_id"])

    def find_one(self, query):
        for doc in self.docs:
            if doc["_id"] == query["_id"] and doc["user_id"] == query["user_id"]:
                return doc
        return None

    def delete_one(self, query):
        self.docs = [
            doc
            for doc in self.docs
            if not (doc["_id"] == query["_id"] and doc["user_id"] == query["user_id"])
        ]


class ConversationTests(unittest.TestCase):
    def test_a_chat_is_saved_and_hidden_from_another_user(self):
        collection = FakeCollection()
        owner = ObjectId()
        other = ObjectId()
        with (
            mock.patch("services.conversation_service.conversations_collection", collection),
            mock.patch("services.conversation_service.get_chat_reply", return_value="I am here."),
        ):
            saved = start_conversation(owner, "I feel lonely today")
            self.assertEqual(saved["messages"][0]["content"], "I feel lonely today")
            self.assertEqual(saved["messages"][1]["role"], "ai")
            with self.assertRaises(ConversationNotFound):
                add_message(other, saved["id"], "hello")
            delete_conversation(owner, saved["id"])
            with self.assertRaises(ConversationNotFound):
                delete_conversation(owner, saved["id"])

    def test_regeneration_replaces_the_latest_assistant_reply_using_prior_context(self):
        owner = ObjectId()
        oid = ObjectId()
        messages = [
            {"role": "user", "content": "I feel stressed."},
            {"role": "assistant", "content": "That sounds hard."},
            {"role": "user", "content": "What could I do next?"},
            {"role": "assistant", "content": "Start small.", "feedback": "helpful"},
        ]
        doc = {"_id": oid, "user_id": owner, "title": "Stress", "messages": messages, "updated_at": utcnow()}
        legacy_id = _public(doc)["messages"][3]["response_id"]
        collection = mock.Mock()
        collection.find_one.return_value = doc

        def save(filters, update, **options):
            return {**doc, "messages": [*messages[:3], update["$set"]["messages.3"]]}

        collection.find_one_and_update.side_effect = save
        with (
            mock.patch("services.conversation_service.conversations_collection", collection),
            mock.patch("services.conversation_service.get_chat_reply", return_value="Pick one task.") as reply,
        ):
            updated = regenerate_reply(owner, str(oid), 3, legacy_id)
            with self.assertRaises(ResponseChanged):
                regenerate_reply(owner, str(oid), 1, _public(doc)["messages"][1]["response_id"])

        reply.assert_called_once_with(messages[2]["content"], messages[:2])
        query = collection.find_one_and_update.call_args.args[0]
        self.assertEqual(query["user_id"], owner)
        self.assertEqual(query["messages.4"], {"$exists": False})
        self.assertEqual(query["messages.3.response_id"], {"$exists": False})
        self.assertEqual(len(updated["messages"]), 4)
        self.assertEqual(updated["messages"][3]["content"], "Pick one task.")
        self.assertIsNone(updated["messages"][3]["feedback"])
        self.assertNotEqual(updated["messages"][3]["response_id"], legacy_id)

    def test_feedback_is_scoped_to_the_reply_version_and_can_be_cleared(self):
        owner, oid = ObjectId(), ObjectId()
        response_id = str(ObjectId())
        reply = {"role": "assistant", "content": "Start small.", "response_id": response_id, "feedback": "helpful"}
        collection = mock.Mock()
        collection.find_one.return_value = {"_id": oid, "user_id": owner, "messages": [reply]}
        collection.find_one_and_update.return_value = {"messages": [{**reply, "feedback": None}]}
        with mock.patch("services.conversation_service.conversations_collection", collection):
            result = rate_reply(owner, str(oid), 0, response_id, None)
            with self.assertRaises(ResponseChanged):
                rate_reply(owner, str(oid), 0, str(ObjectId()), "unhelpful")
        self.assertIsNone(result["feedback"])
        filters, operation = collection.find_one_and_update.call_args.args
        self.assertEqual(filters["user_id"], owner)
        self.assertEqual(filters["messages.0.response_id"], response_id)
        self.assertEqual(operation["$set"], {"messages.0.feedback": None})
        collection.find_one_and_update.assert_called_once()

    def test_crisis_and_failed_regeneration_leave_original_reply_untouched(self):
        owner, oid = ObjectId(), ObjectId()
        response_id = str(ObjectId())
        doc = {"_id": oid, "user_id": owner, "messages": [
            {"role": "user", "content": "I want to die"},
            {"role": "assistant", "content": "Original answer", "response_id": response_id},
        ]}
        collection = mock.Mock()
        collection.find_one.return_value = doc
        with (
            mock.patch("services.conversation_service.conversations_collection", collection),
            mock.patch("services.conversation_service.get_chat_reply", side_effect=ChatServiceUnavailable) as reply,
        ):
            with self.assertRaises(ResponseChanged):
                regenerate_reply(owner, str(oid), 1, response_id)
            reply.assert_not_called()
            doc["messages"][0]["content"] = "I’m stressed."
            with self.assertRaises(ChatServiceUnavailable):
                regenerate_reply(owner, str(oid), 1, response_id)
        collection.find_one_and_update.assert_not_called()


if __name__ == "__main__":
    unittest.main()
