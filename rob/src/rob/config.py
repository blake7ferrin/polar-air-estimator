"""Configuration loaded from environment variables."""

from __future__ import annotations

import os
from dataclasses import dataclass
from typing import Literal

from dotenv import load_dotenv


@dataclass(frozen=True)
class Config:
    """All runtime configuration in one place."""

    anthropic_api_key: str
    anthropic_model: str
    max_tokens: int

    openai_api_key: str
    whisper_model: str

    telegram_bot_token: str
    telegram_mode: Literal["polling", "webhook"]
    telegram_webhook_url: str | None

    allowed_user_ids: frozenset[int]

    log_level: str


def _require(key: str) -> str:
    """Read a required env var, fail loud if missing."""
    value = os.environ.get(key)
    if not value:
        raise RuntimeError(
            f"Missing required environment variable: {key}. "
            f"See .env.example for what's needed."
        )
    return value


def _parse_user_ids(raw: str | None) -> frozenset[int]:
    """Parse comma-separated user IDs. Empty string or missing = no restriction."""
    if not raw or not raw.strip():
        return frozenset()
    try:
        return frozenset(int(x.strip()) for x in raw.split(",") if x.strip())
    except ValueError as exc:
        raise RuntimeError(
            f"ALLOWED_USER_IDS must be comma-separated integers, got: {raw!r}"
        ) from exc


def load_config() -> Config:
    """Load config from environment. Call once at startup."""
    load_dotenv(override=True)

    mode = os.environ.get("TELEGRAM_MODE", "polling").lower()
    if mode not in ("polling", "webhook"):
        raise RuntimeError(f"TELEGRAM_MODE must be 'polling' or 'webhook', got: {mode!r}")

    webhook_url = os.environ.get("TELEGRAM_WEBHOOK_URL")
    if mode == "webhook" and not webhook_url:
        raise RuntimeError("TELEGRAM_MODE=webhook requires TELEGRAM_WEBHOOK_URL")

    return Config(
        anthropic_api_key=_require("ANTHROPIC_API_KEY"),
        anthropic_model=os.environ.get("ANTHROPIC_MODEL", "claude-sonnet-4-5"),
        max_tokens=int(os.environ.get("MAX_TOKENS", "1024")),
        openai_api_key=_require("OPENAI_API_KEY"),
        whisper_model=os.environ.get("WHISPER_MODEL", "whisper-1"),
        telegram_bot_token=_require("TELEGRAM_BOT_TOKEN"),
        telegram_mode=mode,  # type: ignore[arg-type]
        telegram_webhook_url=webhook_url,
        allowed_user_ids=_parse_user_ids(os.environ.get("ALLOWED_USER_IDS")),
        log_level=os.environ.get("LOG_LEVEL", "INFO").upper(),
    )
