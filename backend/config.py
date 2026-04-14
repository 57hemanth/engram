import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

# --- Base Paths ---
BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
CHANNELS_DIR = DATA_DIR / "channels"
STATE_FILE = DATA_DIR / "state.json"

# --- Gemini ---
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.0-flash")
GEMINI_TEMPERATURE = float(os.getenv("GEMINI_TEMPERATURE", "0.3"))

# --- Channel Defaults ---
DEFAULT_CHANNELS = {
    "ai-dot-engineer": {
        "url": "https://www.youtube.com/@aiDotEngineer",
        "channel_id": None,  # Auto-resolved at runtime
        "handle": "@aiDotEngineer",
    }
}

# --- Processing ---
BATCH_SIZE = int(os.getenv("BATCH_SIZE", "10"))
TRANSCRIPT_LANGUAGES = ["en"]


def get_channel_dir(channel_slug: str) -> Path:
    """Get the data directory for a specific channel."""
    channel_dir = CHANNELS_DIR / channel_slug
    channel_dir.mkdir(parents=True, exist_ok=True)
    return channel_dir


def get_captions_dir(channel_slug: str) -> Path:
    """Get the captions directory for a channel."""
    captions_dir = get_channel_dir(channel_slug) / "captions"
    captions_dir.mkdir(parents=True, exist_ok=True)
    return captions_dir


def get_articles_dir(channel_slug: str) -> Path:
    """Get the articles directory for a channel."""
    articles_dir = get_channel_dir(channel_slug) / "articles"
    articles_dir.mkdir(parents=True, exist_ok=True)
    return articles_dir


def get_videos_file(channel_slug: str) -> Path:
    """Get the videos metadata JSON file path for a channel."""
    return get_channel_dir(channel_slug) / "videos.json"


# Ensure base directories exist
DATA_DIR.mkdir(parents=True, exist_ok=True)
CHANNELS_DIR.mkdir(parents=True, exist_ok=True)
