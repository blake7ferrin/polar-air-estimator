"""
Entry point for Rob.

Run with: python -m rob.main
"""

from __future__ import annotations

import logging
import sys

from .bot import Bot
from .config import load_config
from .engine import ChatEngine
from .transcription import Transcriber


def _setup_logging(level: str) -> None:
    logging.basicConfig(
        level=getattr(logging, level, logging.INFO),
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
        stream=sys.stdout,
    )
    # Quiet down noisy libraries
    logging.getLogger("httpx").setLevel(logging.WARNING)
    logging.getLogger("httpcore").setLevel(logging.WARNING)
    logging.getLogger("telegram").setLevel(logging.INFO)


def main() -> None:
    try:
        config = load_config()
    except RuntimeError as exc:
        print(f"Config error: {exc}", file=sys.stderr)
        sys.exit(1)

    _setup_logging(config.log_level)

    logger = logging.getLogger("rob")
    logger.info("Rob starting up. Model=%s mode=%s", config.anthropic_model, config.telegram_mode)

    if not config.allowed_user_ids:
        logger.warning(
            "No ALLOWED_USER_IDS configured. Anyone who finds the bot can use it. "
            "This is fine for dev but you should restrict it in prod."
        )

    engine = ChatEngine(config)
    transcriber = Transcriber(
        api_key=config.openai_api_key,
        model=config.whisper_model,
    )
    bot = Bot(config, engine, transcriber)
    bot.run()


if __name__ == "__main__":
    main()
