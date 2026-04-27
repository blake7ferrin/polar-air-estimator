"""
Telegram bot handler.

Thin layer between Telegram and the ChatEngine. Handles:
- Incoming text messages
- Incoming photos/images (via Claude vision)
- Incoming voice notes (transcribed via Whisper, then routed as text)
- Per-user conversation state (in-memory for v1; moves to DB in a later commit)
- Basic commands: /start, /newjob, /help
- Access control (allowed_user_ids)
"""

from __future__ import annotations

import base64
import logging
from collections import defaultdict
from typing import Any, Final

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
from .transcription import AudioTooLargeError, TranscriptionError, Transcriber

logger = logging.getLogger(__name__)


# Message shown on /start and for unknown commands.
WELCOME_MESSAGE: Final = (
    "Rob here. Text me, send a photo, or drop a voice note. "
    "Pricebook and PDFs still coming."
)

HELP_MESSAGE: Final = (
    "Commands:\n"
    "/newjob — reset the conversation (start fresh)\n"
    "/help — this message\n"
    "\n"
    "Otherwise type, send a job photo, or hold the mic and talk. "
    "I'll respond like you're talking to a real person, because that's the idea."
)

NOT_WIRED_UP: Final = (
    "Can't handle that yet. Tools are still being added. "
    "Text, photos, and voice notes work though, send me what you've got."
)

# Reply when a voice note is too long for the Whisper API to accept.
VOICE_TOO_LONG: Final = (
    "That voice note is too long — keep it under about 25 minutes. "
    "Send it in chunks or just type it."
)

# Reply when transcription returns nothing usable (silence, noise, etc).
VOICE_EMPTY: Final = (
    "Couldn't make out anything in that voice note. "
    "Try again or type it out."
)

# Reply when the Whisper API itself errors out.
VOICE_FAILED: Final = (
    "Voice transcription dropped on my end. Try that again, "
    "or type it if it's important."
)

ACCESS_DENIED: Final = (
    "Rob isn't set up to talk to you yet. "
    "If you should have access, tell Blake to add your Telegram ID."
)

SUPPORTED_IMAGE_MEDIA_TYPES: Final = frozenset(
    {"image/jpeg", "image/png", "image/gif", "image/webp"}
)

PHOTO_PROMPT: Final = (
    "Look at this job photo. Read any labels you can, call out what matters, "
    "and ask one pointed question if you need it."
)


class Bot:
    """Encapsulates the Telegram application and per-user conversation state."""

    def __init__(
        self,
        config: Config,
        engine: ChatEngine,
        transcriber: Transcriber,
    ) -> None:
        self._config = config
        self._engine = engine
        self._transcriber = transcriber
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
            logger.info("Received /start from user_id=%s", user_id)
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
        logger.info("Received text from user_id=%s length=%d", user_id, len(text))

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
        if update.message is None or update.effective_user is None or not update.message.photo:
            return

        user_id = update.effective_user.id
        photo_count = len(update.message.photo)
        logger.info("Received photo from user_id=%s variants=%d", user_id, photo_count)

        photo = update.message.photo[-1]
        caption = update.message.caption or PHOTO_PROMPT
        file = await photo.get_file()
        image_bytes = await file.download_as_bytearray()
        logger.info("Downloaded photo from user_id=%s bytes=%d", user_id, len(image_bytes))

        await self._respond_with_image(
            update=update,
            user_id=user_id,
            media_type="image/jpeg",
            image_bytes=bytes(image_bytes),
            prompt=caption,
        )

    async def _on_voice(self, update: Update, _: ContextTypes.DEFAULT_TYPE) -> None:
        """Handle a voice note: download, transcribe, route as text.

        We deliberately do NOT echo the transcript back to the user — the
        system prompt tells Rob to treat transcripts as INTENT, not literal
        text. Echoing makes Rob feel parrot-y. The tech sees Rob's response
        and infers what was heard from how he reacts.
        """
        if not await self._check_access(update):
            return
        if update.message is None or update.effective_user is None or update.message.voice is None:
            return

        user_id = update.effective_user.id
        voice = update.message.voice
        duration = voice.duration  # seconds, may be None
        logger.info(
            "Received voice from user_id=%s duration=%s file_size=%s",
            user_id,
            duration,
            voice.file_size,
        )

        # Show typing indicator immediately — transcription + Claude can take
        # several seconds, and silence makes the bot feel broken.
        await update.message.chat.send_action(ChatAction.TYPING)

        try:
            file = await voice.get_file()
            audio_bytes = await file.download_as_bytearray()
        except Exception:
            logger.exception("Failed to download voice file user_id=%s", user_id)
            await update.message.reply_text(VOICE_FAILED)
            return

        logger.info("Downloaded voice from user_id=%s bytes=%d", user_id, len(audio_bytes))

        try:
            transcript = await self._transcriber.transcribe(
                bytes(audio_bytes),
                filename="voice.ogg",
            )
        except AudioTooLargeError:
            logger.warning("Voice too large user_id=%s bytes=%d", user_id, len(audio_bytes))
            await update.message.reply_text(VOICE_TOO_LONG)
            return
        except TranscriptionError:
            await update.message.reply_text(VOICE_FAILED)
            return

        if not transcript:
            await update.message.reply_text(VOICE_EMPTY)
            return

        # Feed the transcript into the conversation just like a typed message.
        # The system prompt already handles voice-transcript register.
        conversation = self._conversations[user_id]
        conversation.append("user", transcript)

        await update.message.chat.send_action(ChatAction.TYPING)
        try:
            reply = await self._engine.respond(conversation)
        except Exception:
            logger.exception("Engine failed for voice from user_id=%s", user_id)
            conversation.messages.pop()
            await update.message.reply_text(
                "Got the transcript but my brain hiccuped. Try that again."
            )
            return

        conversation.append("assistant", reply)
        await update.message.reply_text(reply)

    async def _on_document(self, update: Update, _: ContextTypes.DEFAULT_TYPE) -> None:
        if not await self._check_access(update):
            return
        if update.message is None or update.effective_user is None or update.message.document is None:
            return

        user_id = update.effective_user.id
        document = update.message.document
        document_name = document.file_name
        media_type = document.mime_type or "application/octet-stream"
        logger.info(
            "Received document from user_id=%s file_name=%r mime_type=%s",
            user_id,
            document_name,
            media_type,
        )

        if media_type not in SUPPORTED_IMAGE_MEDIA_TYPES:
            if media_type.startswith("image/"):
                await update.message.reply_text(
                    "Telegram sent that as an image file I can't read yet. "
                    "Send it as a normal photo or as JPG/PNG/WebP."
                )
            else:
                await update.message.reply_text(NOT_WIRED_UP)
            return

        caption = update.message.caption or PHOTO_PROMPT
        file = await document.get_file()
        image_bytes = await file.download_as_bytearray()
        logger.info("Downloaded image document from user_id=%s bytes=%d", user_id, len(image_bytes))

        await self._respond_with_image(
            update=update,
            user_id=user_id,
            media_type=media_type,
            image_bytes=bytes(image_bytes),
            prompt=caption,
        )

    async def _respond_with_image(
        self,
        *,
        update: Update,
        user_id: int,
        media_type: str,
        image_bytes: bytes,
        prompt: str,
    ) -> None:
        if update.message is None:
            return

        content = self._image_message_content(
            media_type=media_type,
            image_bytes=image_bytes,
            prompt=prompt,
        )
        conversation = self._conversations[user_id]
        conversation.append("user", content)

        await update.message.chat.send_action(ChatAction.TYPING)
        try:
            reply = await self._engine.respond(conversation)
        except Exception:
            logger.exception("Engine failed for image from user_id=%s", user_id)
            conversation.messages.pop()
            await update.message.reply_text(
                "That photo didn't make it through clean. Send it again as a regular photo."
            )
            return

        conversation.messages[-1].content = f"[Photo sent: {prompt}]"
        conversation.append("assistant", reply)
        await update.message.reply_text(reply)

    @staticmethod
    def _image_message_content(
        *,
        media_type: str,
        image_bytes: bytes,
        prompt: str,
    ) -> list[dict[str, Any]]:
        encoded = base64.b64encode(image_bytes).decode("ascii")
        return [
            {
                "type": "image",
                "source": {
                    "type": "base64",
                    "media_type": media_type,
                    "data": encoded,
                },
            },
            {"type": "text", "text": prompt},
        ]

    # ---------- Lifecycle ----------

    def run(self) -> None:
        """Start the bot. Blocks until shutdown."""
        if self._config.telegram_mode == "polling":
            logger.info("Starting Rob in polling mode")
            self._app.run_polling()
        else:
            assert self._config.telegram_webhook_url is not None
            logger.info(
                "Starting Rob in webhook mode: %s", self._config.telegram_webhook_url
            )
            self._app.run_webhook(
                listen="0.0.0.0",
                port=8080,
                webhook_url=self._config.telegram_webhook_url,
            )
