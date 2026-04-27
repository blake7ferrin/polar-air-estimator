"""
Minimal smoke tests for the chat engine.

These don't hit the real API — they verify structure and basic wiring.
Integration tests that actually call Claude will come later.
"""

from __future__ import annotations

from rob.engine import Conversation, Message


def test_conversation_append() -> None:
    """Appending messages keeps them in order."""
    conv = Conversation()
    conv.append("user", "hey")
    conv.append("assistant", "hey yourself")
    conv.append("user", "what's up")

    assert len(conv.messages) == 3
    assert conv.messages[0] == Message(role="user", content="hey")
    assert conv.messages[1] == Message(role="assistant", content="hey yourself")
    assert conv.messages[2] == Message(role="user", content="what's up")


def test_conversation_api_format() -> None:
    """to_api_format produces the dict shape the Anthropic SDK expects."""
    conv = Conversation()
    conv.append("user", "hello")
    conv.append("assistant", "hi")

    formatted = conv.to_api_format()
    assert formatted == [
        {"role": "user", "content": "hello"},
        {"role": "assistant", "content": "hi"},
    ]


def test_empty_conversation_api_format() -> None:
    conv = Conversation()
    assert conv.to_api_format() == []


def test_conversation_api_format_with_image_content() -> None:
    """Image content passes through for Claude vision messages."""
    content = [
        {
            "type": "image",
            "source": {
                "type": "base64",
                "media_type": "image/jpeg",
                "data": "abc123",
            },
        },
        {"type": "text", "text": "look at this"},
    ]
    conv = Conversation()
    conv.append("user", content)

    assert conv.to_api_format() == [{"role": "user", "content": content}]


def test_system_prompt_loads() -> None:
    """The system prompt imports and is non-trivial."""
    from rob.prompts.system import get_system_prompt

    prompt = get_system_prompt()
    assert isinstance(prompt, str)
    assert len(prompt) > 1000  # It's a real prompt, not a placeholder
    # Sanity check: Rob's identity is in there
    assert "Rob" in prompt
    assert "Polar Air" in prompt
    # Sanity check: anti-patterns are explicitly called out
    assert "Alright" in prompt  # Listed as a forbidden opener
    assert "I'd be happy to help" in prompt  # Listed as forbidden phrase
