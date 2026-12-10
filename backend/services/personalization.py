"""Select explicitly saved memories with whole phrase matching."""
import unicodedata

STYLE_GUIDANCE = {
    "brief": "Keep your answer to one or two short sentences.",
    "reflective": "Reflect the person's feelings and ask one gentle open question when appropriate.",
}
LANGUAGES = {"en": "English", "hi": "Hindi", "mr": "Marathi"}


def _words(text: str) -> str:
    # Keep Unicode marks so matching works with languages such as Hindi.
    normalized = unicodedata.normalize("NFKC", text.casefold())
    return " " + " ".join("".join(
        char if char.isalnum() or unicodedata.category(char).startswith("M") else " "
        for char in normalized
    ).split()) + " "


def personalization(message: str, user: dict) -> dict:
    preferences = user.get("chat_preferences", {})
    result = {}
    style = STYLE_GUIDANCE.get(preferences.get("style"))
    if style:
        result["style"] = style
    language = LANGUAGES.get(preferences.get("language"))
    if language:
        result["language"] = language
    if preferences.get("memory_enabled") is True:
        prompt = _words(message)
        matched = [
            entry["text"] for entry in user.get("memories", [])
            if any(_words(phrase) in prompt for phrase in entry["keywords"])
        ]
        if matched:
            result["memories"] = matched[-3:]
    return result
