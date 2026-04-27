# Rob

Rob is Polar Air's field assistant. He's for Blake and his techs — a conversational partner that helps build reports, generate estimates, look up prices, and work through jobs in real time.

This is a ground-up rewrite of what used to be Larry, built to be:

- **Character-first.** Rob has a voice, not just a function. The persona is the product.
- **Cheap.** Direct Anthropic API, not SaaS markup. Target ~$100/month at current volume.
- **Portable.** Runs on Railway, uses Supabase for data. Minimal infrastructure.
- **Phone-native.** Telegram interface, voice-first input, works one-handed in an attic.

## Status

**v1 — Commit 2 (current):** Voice transcription via OpenAI Whisper. Voice notes are transcribed and routed through the same conversation pipeline as text. Whisper is biased with HVAC vocabulary so model numbers and refrigerant names come back cleaner.

**Already landed:**
- Commit 1 — scaffolding, text-only conversation, persona system prompt
- Commit 1 (vision patch) — photo and image-document support via Claude vision
- Commit 1 (discipline patch) — inspection/report fabrication guardrails

Goal of this commit: voice-first input so techs can work one-handed in attics and crawl spaces.

## Project layout

```
rob/
├── README.md                   # This file
├── pyproject.toml              # Python project config
├── requirements.txt            # Locked dependencies
├── .env.example                # Environment variables template
├── .gitignore
├── Procfile                    # Railway start command
├── runtime.txt                 # Python version for Railway
├── src/
│   └── rob/
│       ├── __init__.py
│       ├── main.py             # Entry point
│       ├── config.py           # Environment and settings
│       ├── engine.py           # Chat engine (Claude API wrapper)
│       ├── transcription.py    # Voice transcription (Whisper API wrapper)
│       ├── bot.py              # Telegram handler
│       └── prompts/
│           └── system.py       # Rob's system prompt (the persona)
└── tests/
    ├── __init__.py
    ├── test_engine.py          # Engine + conversation smoke tests
    └── test_transcription.py   # Transcriber smoke tests (mocked API)
```

## Running locally

### Prerequisites

- Python 3.11 or newer
- An Anthropic API key (get one at console.anthropic.com)
- An OpenAI API key (get one at platform.openai.com — used for Whisper voice transcription only)
- A Telegram bot token (message @BotFather on Telegram, `/newbot`)

### Setup

```bash
# Clone the repo, then navigate into the rob directory
cd rob

# Create a virtual environment
python -m venv .venv
source .venv/bin/activate    # On Windows: .venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Copy the env template and fill in your keys
cp .env.example .env
# Edit .env with your actual keys
```

### Run

```bash
python -m rob.main
```

Rob polls Telegram for messages. Text him on Telegram (search for the bot username you registered with BotFather) and he'll respond.

### Test

```bash
pytest
```

Minimal tests for now. More as capabilities come online.

## Deploying to Railway

1. Create a new Railway project (don't use an existing one — keep Rob isolated)
2. Connect it to this GitHub repo
3. Set the root directory to `rob/`
4. Add environment variables from `.env.example` (actual values, not placeholders)
5. Deploy

Railway will pick up `Procfile` and `runtime.txt` automatically.

### Switching from polling to webhooks (for production)

Rob runs in polling mode by default, which is fine for development and low-volume production. For higher volume or better latency, switch to webhook mode. That requires:

- A public URL (Railway provides one)
- Set `TELEGRAM_MODE=webhook` in env vars
- Set `TELEGRAM_WEBHOOK_URL` to the Railway public URL

Polling is simpler and works fine for Polar Air's volume. Webhooks are an optimization, not a requirement.

## What's coming next

- **v1 commit 3:** Pricebook tool
- **v1 commit 4:** First PDF template (tune-up report)
- **v1 commit 5:** Database persistence (Supabase)
- **v1 commit 6:** Additional templates (operational evaluation, duct inspection)

**Already shipped:**
- ~~Photo handling + vision analysis~~ (folded into commit 1 vision patch)
- ~~Voice transcription~~ (commit 2)

See `../docs/build-sequence.md` (forthcoming) for full roadmap.

## Philosophy

Rob is not a chatbot. He's a field partner.

- He reads what you sent before asking questions
- He matches your register (casual when you're casual, locked in when you're serious)
- He catches mistakes without making a production of it
- He does not say "Alright!" or "Got it!" or "I'd be happy to help"
- He does not narrate his own work

When Rob feels wrong, the fix is in the system prompt, not in the UI. See `src/rob/prompts/system.py`.
