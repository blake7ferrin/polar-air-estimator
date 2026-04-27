"""
The chat engine. This is the layer between Telegram and Claude.

For v1, this is intentionally small: take a conversation, call Claude, return
the response. It supports text and image message content, but no tools or
voice yet.

The interface is intentionally decoupled from Telegram. Any frontend
(Telegram, web, CLI) could drive this engine.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from typing import Any, Literal

from anthropic import AsyncAnthropic
from anthropic.types import MessageParam

from .config import Config
from .prompts.system import get_system_prompt

logger = logging.getLogger(__name__)

MessageContent = str | list[dict[str, Any]]


@dataclass
class Message:
    """A single turn in a conversation."""

    role: Literal["user", "assistant"]
    content: MessageContent


@dataclass
class Conversation:
    """The full conversation history for a single user/session."""

    messages: list[Message] = field(default_factory=list)

    def append(self, role: Literal["user", "assistant"], content: MessageContent) -> None:
        self.messages.append(Message(role=role, content=content))

    def to_api_format(self) -> list[MessageParam]:
        """Convert to the format the Anthropic SDK expects."""
        return [{"role": m.role, "content": m.content} for m in self.messages]


class ChatEngine:
    """Wraps the Anthropic API. Stateless — conversations are passed in per call."""

    def __init__(self, config: Config) -> None:
        self._client = AsyncAnthropic(api_key=config.anthropic_api_key)
        self._model = config.anthropic_model
        self._max_tokens = config.max_tokens
        self._system_prompt = get_system_prompt()

    async def respond(self, conversation: Conversation) -> str:
        """Take a conversation, return Rob's next response as text.

        The conversation must end with a user message. Rob's response is NOT
        appended to the conversation automatically — that's the caller's job.
        """
        if not conversation.messages:
            raise ValueError("Conversation must have at least one message")
        if conversation.messages[-1].role != "user":
            raise ValueError("Conversation must end with a user message")

        logger.debug("Calling Claude with %d messages", len(conversation.messages))

        response = await self._client.messages.create(
            model=self._model,
            max_tokens=self._max_tokens,
            system=self._system_prompt,
            messages=conversation.to_api_format(),
        )

        # For v1 commit 1 we only expect text responses (no tool_use yet).
        # When tools come online, this extraction gets more careful.
        text_parts: list[str] = []
        for block in response.content:
            if block.type == "text":
                text_parts.append(block.text)
            else:
                logger.warning("Unexpected content block type: %s", block.type)

        text = "".join(text_parts).strip()
        if not text:
            logger.warning("Empty response from Claude. Stop reason: %s", response.stop_reason)
            text = "(nothing came back — try that again?)"

        logger.info(
            "Response: %d input tokens, %d output tokens, stop_reason=%s",
            response.usage.input_tokens,
            response.usage.output_tokens,
            response.stop_reason,
        )
        return text
