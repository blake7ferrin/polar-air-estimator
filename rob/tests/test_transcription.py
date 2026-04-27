"""
Smoke tests for the Whisper transcriber.

These never hit the real OpenAI API — they verify wiring, error mapping,
and the size guard. Integration tests that hit the real API can come later
(if at all; Whisper is so simple the surface area is small).
"""

from __future__ import annotations

from unittest.mock import AsyncMock, MagicMock

import pytest

from rob.transcription import (
    AudioTooLargeError,
    HVAC_BIAS_PROMPT,
    MAX_AUDIO_BYTES,
    TranscriptionError,
    Transcriber,
)


def _make_transcriber_with_mock(
    *,
    return_value: str | None = None,
    raise_exc: Exception | None = None,
) -> tuple[Transcriber, MagicMock]:
    """Build a Transcriber whose underlying client is mocked."""
    transcriber = Transcriber(api_key="sk-test", model="whisper-1")
    create_mock = AsyncMock()
    if raise_exc is not None:
        create_mock.side_effect = raise_exc
    else:
        create_mock.return_value = return_value
    transcriber._client = MagicMock()  # type: ignore[attr-defined]
    transcriber._client.audio.transcriptions.create = create_mock  # type: ignore[attr-defined]
    return transcriber, create_mock


async def test_transcribe_returns_text() -> None:
    transcriber, create_mock = _make_transcriber_with_mock(
        return_value="hey rob this thing is dead"
    )
    text = await transcriber.transcribe(b"fake audio bytes")
    assert text == "hey rob this thing is dead"
    create_mock.assert_awaited_once()
    kwargs = create_mock.await_args.kwargs
    assert kwargs["model"] == "whisper-1"
    assert kwargs["response_format"] == "text"
    assert kwargs["prompt"] == HVAC_BIAS_PROMPT


async def test_transcribe_strips_whitespace() -> None:
    transcriber, _ = _make_transcriber_with_mock(return_value="   shorted to ground   \n")
    text = await transcriber.transcribe(b"audio")
    assert text == "shorted to ground"


async def test_transcribe_too_large_raises() -> None:
    transcriber, create_mock = _make_transcriber_with_mock(return_value="ignored")
    oversize = b"x" * (MAX_AUDIO_BYTES + 1)
    with pytest.raises(AudioTooLargeError):
        await transcriber.transcribe(oversize)
    # Should NOT have hit the API.
    create_mock.assert_not_awaited()


async def test_transcribe_api_error_wrapped() -> None:
    transcriber, _ = _make_transcriber_with_mock(raise_exc=RuntimeError("boom"))
    with pytest.raises(TranscriptionError):
        await transcriber.transcribe(b"audio")


async def test_transcribe_custom_prompt_overrides_default() -> None:
    transcriber, create_mock = _make_transcriber_with_mock(return_value="ok")
    await transcriber.transcribe(b"audio", prompt="custom bias")
    kwargs = create_mock.await_args.kwargs
    assert kwargs["prompt"] == "custom bias"


async def test_transcribe_filename_passed_to_buffer() -> None:
    """Whisper sniffs format from filename — make sure the BytesIO carries it."""
    transcriber, create_mock = _make_transcriber_with_mock(return_value="ok")
    await transcriber.transcribe(b"audio", filename="custom.mp3")
    kwargs = create_mock.await_args.kwargs
    buffer = kwargs["file"]
    assert buffer.name == "custom.mp3"
