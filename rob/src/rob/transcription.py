"""
Voice transcription via OpenAI Whisper.

For v1 commit 2, this is a thin wrapper around the Whisper API. We chose
Whisper over local STT or other providers because:

- Cheap (~$0.006/minute, ~$0.36/hour of audio)
- No GPU required, deploys to Railway as-is
- Strong on technical/domain vocabulary when biased with a prompt
- Simple HTTP API, swap-out friendly if we move providers later

The interface is intentionally narrow: take audio bytes, return text. No
streaming, no segmentation, no speaker diarization. Field techs send short
voice notes — that's the whole shape.
"""

from __future__ import annotations

import io
import logging
from typing import Final

from openai import AsyncOpenAI

logger = logging.getLogger(__name__)


# Bias the transcription toward HVAC vocabulary. Whisper uses this prompt
# as a hint for spelling and disambiguation — model numbers, refrigerant
# names, and brand spellings come back cleaner.
#
# Keep this under ~200 tokens. Whisper truncates long prompts and giving
# it a wall of text doesn't help.
HVAC_BIAS_PROMPT: Final = (
    "HVAC service call notes. Common terms: compressor, condenser, "
    "evaporator, capacitor, contactor, plenum, duct, refrigerant, R-22, "
    "R-410A, R-454B, microfarad, ohms, kilowatt, BTU, SEER, line set, "
    "TXV, condensate, plenum. Brand names: Lennox, Trane, Carrier, "
    "Goodman, Rheem, York, Bryant, Copeland, Mars. Compressor models "
    "like ZR54KA, ZR42K. Tech speaks casually, may curse, may correct "
    "themselves mid-sentence."
)

# Whisper API caps uploads at 25MB. We add a small buffer so we don't
# round-trip a request that's guaranteed to fail.
MAX_AUDIO_BYTES: Final = 24 * 1024 * 1024  # 24 MiB


class AudioTooLargeError(Exception):
    """Raised when audio exceeds the Whisper API limit."""


class TranscriptionError(Exception):
    """Wraps any underlying transcription failure for the caller."""


class Transcriber:
    """Wraps the OpenAI Whisper API. Stateless."""

    def __init__(self, api_key: str, model: str = "whisper-1") -> None:
        self._client = AsyncOpenAI(api_key=api_key)
        self._model = model

    async def transcribe(
        self,
        audio_bytes: bytes,
        *,
        filename: str = "audio.ogg",
        prompt: str = HVAC_BIAS_PROMPT,
    ) -> str:
        """Transcribe raw audio bytes to text.

        `filename` matters: Whisper sniffs the format from the extension. For
        Telegram voice notes, the underlying format is OGG/Opus, so default
        to ``audio.ogg``. Callers passing other formats (mp3, wav, m4a) should
        override.

        Raises ``AudioTooLargeError`` if the file exceeds the API cap, or
        ``TranscriptionError`` for any other failure.
        """
        if len(audio_bytes) > MAX_AUDIO_BYTES:
            raise AudioTooLargeError(
                f"Audio is {len(audio_bytes)} bytes, max is {MAX_AUDIO_BYTES}"
            )

        # The OpenAI SDK wants a file-like object. BytesIO with a name set
        # is the cleanest way to avoid touching disk.
        buffer = io.BytesIO(audio_bytes)
        buffer.name = filename

        logger.debug(
            "Transcribing %d bytes via Whisper model=%s", len(audio_bytes), self._model
        )

        try:
            result = await self._client.audio.transcriptions.create(
                model=self._model,
                file=buffer,
                prompt=prompt,
                # Plain text response — we don't need timestamps or segments.
                response_format="text",
            )
        except Exception as exc:
            logger.exception("Whisper API call failed")
            raise TranscriptionError(str(exc)) from exc

        # response_format="text" returns a string directly; SDK preserves it.
        text = (result if isinstance(result, str) else str(result)).strip()
        logger.info("Transcribed %d bytes -> %d chars", len(audio_bytes), len(text))
        return text
