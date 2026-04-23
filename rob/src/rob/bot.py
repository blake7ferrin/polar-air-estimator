"""
Telegram bot handler.

Thin layer between Telegram and the ChatEngine. Handles:
- Incoming text messages
- Per-user conversation state (in-memory for v1; moves to DB in a later commit)
- Basic commands: /start, /newjob, /help
- Access control (allowed_user_ids)

Photos and voice are stubbed — they'll respond with "not wired up yet" until
the relevant commits land.
"""

from __future__ import annotations

import logging
from collections import defaultdict
from typing import Final

from telegram import Update
from telegram.constants import ChatAction
from telegram.ext import (
    Application,
    CommandHandler,
    ContextTypes,
    MessageHandler,
    filters,
)

from .config import Config
from .engine import ChatEngine, Conversation

logger = logging.getLogger(__name__)


# Message shown on /start and for unknown commands.
WELCOME_MESSAGE: Final = (
    "Rob here. Text me or drop a voice note. "
    "I'm still being wired up — right now I can just talk. "
    "Photos, pricebook, PDFs, all that's coming."
)

HELP_MESSAGE: Final = (
    "Commands:\n"
    "/newjob — reset the conversation (start fresh)\n"
    "/help — this message\n"
    "\n"
    "Otherwise just type or send a voice note. "
    "I'll respond like you're talking to a real person, because that's the idea."
)

NOT_WIRED_UP: Final = (
    "Can't handle that yet. Photos, voice, and tools are still being added. "
    "Text works though, send me a message."
)

ACCESS_DENIED: Final = (
    "Rob isn't set up to talk to you yet. "
    "If you should have access, tell Blake to add your Telegram ID."
)


class Bot:
    """Encapsulates the Telegram application and per-user conversation state."""

    def __init__(self, config: Config, engine: ChatEngine) -> None:
        self._config = config
        self._engine = engine
        # Per-user conversation state. Keyed by Telegram user_id.
        # In-memory for v1 — gets replaced by DB-backed storage in a later commit.
        self._conversations: dict[int, Conversation] = defaultdict(Conversation)

        self._app = Application.builder().token(config.telegram_bot_token).build()
        self._register_handlers()

    def _register_handlers(self) -> None:
        self._app.add_handler(CommandHandler("start", self._on_start))
        self._app.add_handler(CommandHandler("help", self._on_help))
        self._app.add_handler(CommandHandler("newjob", self._on_newjob))
        self._app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, self._on_text))
        self._app.add_handler(MessageHandler(filters.PHOTO, self._on_photo))
        self._app.add_handler(MessageHandler(filters.VOICE, self._on_voice))
        self._app.add_handler(MessageHandler(filters.Document.ALL, self._on_document))

    # ---------- Access control ----------

    def _is_allowed(self, user_id: int) -> bool:
        """If no allowlist is configured, anyone can use the bot (dev only).
        If an allowlist is configured, only listed users can."""
        if not self._config.allowed_user_ids:
            return True
        return user_id in self._config.allowed_user_ids

    async def _check_access(self, update: Update) -> bool:
        """Return True if user is allowed, otherwise reply with denial and return False."""
        user = update.effective_user
        if user is None:
            return False
        if not self._is_allowed(user.id):
            logger.warning("Access denied for user_id=%s username=%s", user.id, user.username)
            if update.message:
                await update.message.reply_text(ACCESS_DENIED)
            return False
        return True

    # ---------- Command handlers ----------

    async def _on_start(self, update: Update, _: ContextTypes.DEFAULT_TYPE) -> None:
        if not await self._check_access(update):
            return
        user_id = update.effective_user.id if update.effective_user else None
        if user_id is not None:
            # Fresh conversation on /start.
            self._conversations[user_id] = Conversation()
        if update.message:
            await update.message.reply_text(WELCOME_MESSAGE)

    async def _on_help(self, update: Update, _: ContextTypes.DEFAULT_TYPE) -> None:
        if not await self._check_access(update):
            return
        if update.message:
            await update.message.reply_text(HELP_MESSAGE)

    async def _on_newjob(self, update: Update, _: ContextTypes.DEFAULT_TYPE) -> None:
        if not await self._check_access(update):
            return
        user_id = update.effective_user.id if update.effective_user else None
        if user_id is not None:
            self._conversations[user_id] = Conversation()
        if update.message:
            await update.message.reply_text("Fresh start. What are we on?")

    # ---------- Message handlers ----------

    async def _on_text(self, update: Update, _: ContextTypes.DEFAULT_TYPE) -> None:
        if not await self._check_access(update):
            return
        if update.message is None or update.effective_user is None:
            return

        user_id = update.effective_user.id
        text = update.message.text or ""
        if not text.strip():
            return

        conversation = self._conversations[user_id]
        conversation.append("user", text)

        # Show the typing indicator while we wait for Claude.
        await update.message.chat.send_action(ChatAction.TYPING)

        try:
            reply = await self._engine.respond(conversation)
        except Exception:
            logger.exception("Engine failed for user_id=%s", user_id)
            # Pop the user message so they can retry without duplicating.
            conversation.messages.pop()
            await update.message.reply_text(
                "Something broke on my end. Try that again in a sec."
            )
            return

        conversation.append("assistant", reply)
        await update.message.reply_text(reply)

    async def _on_photo(self, update: Update, _: ContextTypes.DEFAULT_TYPE) -> None:
        if not await self._check_access(update):
            return
        if update.message:
            await update.message.reply_text(NOT_WIRED_UP)

    async def _on_voice(self, update: Update, _: ContextTypes.DEFAULT_TYPE) -> None:
        if not await self._check_access(update):
            return
        if update.message:
            await update.message.reply_text(NOT_WIRED_UP)

    async def _on_document(self, update: Update, _: ContextTypes.DEFAULT_TYPE) -> None:
        if not await self._check_access(update):
            return
        if update.message:
            await update.message.reply_text(NOT_WIRED_UP)

    # ---------- Lifecycle ----------

    def run(self) -> None:
        """Start the bot. Blocks until shutdown."""
        if self._config.telegram_mode == "polling":
            logger.info("Starting Rob in polling mode")
            self._app.run_polling(allowed_updates=Update.ALL_TYPES)
        else:
            assert self._config.telegram_webhook_url is not None
            logger.info(
                "Starting Rob in webhook mode: %s", self._config.telegram_webhook_url
            )
            self._app.run_webhook(
                listen="0.0.0.0",
                port=8080,
                webhook_url=self._config.telegram_webhook_url,
                allowed_updates=Update.ALL_TYPES,
            )
