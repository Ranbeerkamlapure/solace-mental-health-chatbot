"""Saved chats. Every query is limited to the signed-in user."""
from hashlib import sha256

from bson import ObjectId
from bson.errors import InvalidId
from pymongo import ReturnDocument

from database import conversations_collection
from models.user import utcnow
from services.chat_service import CRISIS_RESPONSE, contains_crisis_phrase, get_chat_reply
from services.personalization import personalization


class ConversationNotFound(Exception):
    """No conversation with this id belongs to this user."""


class ResponseChanged(Exception):
    """An action targeted a reply that changed or is no longer eligible."""


def _title(message: str) -> str:
    text = " ".join(message.split())
    if len(text) <= 40:
        return text
    return text[:40] + "…"


def _response_id(message: dict) -> str:
    if "response_id" in message:
        return message["response_id"]
    # Older conversations predate stored response IDs.
    text = f"{message.get('created_at', '')}:{message['content']}"
    return sha256(text.encode()).hexdigest()[:24]


def _public_message(message: dict) -> dict:
    role = "ai" if message["role"] == "assistant" else "user"
    data = {"role": role, "content": message["content"]}
    if role == "ai":
        data.update(
            response_id=_response_id(message),
            can_regenerate=message["content"] != CRISIS_RESPONSE,
            feedback=message.get("feedback"),
        )
    return data


def _public(doc: dict) -> dict:
    return {
        "id": str(doc["_id"]),
        "title": doc["title"],
        "messages": [_public_message(message) for message in doc.get("messages", [])],
        "updated_at": doc["updated_at"],
    }


def list_conversations(user_id: ObjectId) -> list[dict]:
    cursor = conversations_collection.find({"user_id": user_id}).sort("updated_at", -1)
    return [_public(doc) for doc in cursor]


def _owned(user_id: ObjectId, conversation_id: str) -> dict:
    try:
        oid = ObjectId(conversation_id)
    except InvalidId:
        raise ConversationNotFound from None
    doc = conversations_collection.find_one({"_id": oid, "user_id": user_id})
    if doc is None:
        raise ConversationNotFound
    return doc


def delete_conversation(user_id: ObjectId, conversation_id: str) -> None:
    doc = _owned(user_id, conversation_id)
    conversations_collection.delete_one({"_id": doc["_id"], "user_id": user_id})


def clear_conversations(user_id: ObjectId) -> None:
    conversations_collection.delete_many({"user_id": user_id})


def _assistant_message(message: str, previous: list[dict], user: dict | None = None) -> dict:
    history = [
        {"role": item["role"], "content": item["content"]}
        for item in previous if item.get("role") in ("user", "assistant")
    ][-8:]
    reply = get_chat_reply(message, history, **personalization(message, user or {}))
    return {
        "role": "assistant", "content": reply, "created_at": utcnow(),
        "response_id": str(ObjectId()),
    }


def _store_exchange(doc: dict, message: str, user: dict | None = None) -> dict:
    assistant = _assistant_message(message, doc.get("messages", []), user)
    now = utcnow()
    stored = [
        {"role": "user", "content": message, "created_at": now},
        assistant,
    ]
    updated = conversations_collection.find_one_and_update(
        {"_id": doc["_id"], "user_id": doc["user_id"]},
        {"$push": {"messages": {"$each": stored}}, "$set": {"updated_at": now}},
        return_document=ReturnDocument.AFTER,
    )
    if updated is None:
        raise ConversationNotFound
    return updated


def start_conversation(user_id: ObjectId, message: str, *, user: dict | None = None) -> dict:
    assistant = _assistant_message(message, [], user)
    now = utcnow()
    doc = {
        "user_id": user_id,
        "title": _title(message),
        "messages": [{"role": "user", "content": message, "created_at": now}, assistant],
        "created_at": now,
        "updated_at": now,
    }
    doc["_id"] = conversations_collection.insert_one(doc).inserted_id
    return _public(doc)


def add_message(user_id: ObjectId, conversation_id: str, message: str, *, user: dict | None = None) -> dict:
    doc = _owned(user_id, conversation_id)
    return _public(_store_exchange(doc, message, user))


def _target(doc: dict, index: int, response_id: str) -> tuple[dict, str]:
    messages = doc.get("messages", [])
    if not 0 <= index < len(messages):
        raise ResponseChanged
    message = messages[index]
    if message["role"] != "assistant" or _response_id(message) != response_id:
        raise ResponseChanged
    position = f"messages.{index}"
    filters = {
        "_id": doc["_id"], "user_id": doc["user_id"],
        f"{position}.role": "assistant",
        f"{position}.response_id": message.get("response_id", {"$exists": False}),
    }
    return filters, position


def regenerate_reply(user_id: ObjectId, conversation_id: str, index: int, response_id: str, *, user: dict | None = None) -> dict:
    doc = _owned(user_id, conversation_id)
    filters, position = _target(doc, index, response_id)
    messages = doc["messages"]
    if index < 1 or index != len(messages) - 1 or messages[index - 1]["role"] != "user":
        raise ResponseChanged
    prompt = messages[index - 1]["content"]
    if messages[index]["content"] == CRISIS_RESPONSE or contains_crisis_phrase(prompt):
        raise ResponseChanged

    replacement = _assistant_message(prompt, messages[:index - 1], user)
    filters[f"messages.{index + 1}"] = {"$exists": False}
    updated = conversations_collection.find_one_and_update(
        filters, {"$set": {position: replacement, "updated_at": utcnow()}},
        return_document=ReturnDocument.AFTER,
    )
    if updated is None:
        raise ResponseChanged
    return _public(updated)


def rate_reply(user_id: ObjectId, conversation_id: str, index: int, response_id: str, feedback: str | None) -> dict:
    doc = _owned(user_id, conversation_id)
    filters, position = _target(doc, index, response_id)
    updated = conversations_collection.find_one_and_update(
        filters, {"$set": {f"{position}.feedback": feedback}},
        return_document=ReturnDocument.AFTER,
    )
    if updated is None:
        raise ResponseChanged
    return _public_message(updated["messages"][index])
