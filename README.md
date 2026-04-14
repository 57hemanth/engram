# 🧠 Engram

AI-powered YouTube channel knowledge base builder. Transform YouTube channels into structured, searchable knowledge repositories.

## Features

- 📺 **Channel Processing**: Fetch all videos from any YouTube channel (no API key needed)
- 📝 **Transcript Extraction**: Automatic caption/transcript extraction
- ✨ **AI Article Generation**: Generate comprehensive blog-style articles using Gemini AI
- 🎯 **Incremental Processing**: Smart state tracking to avoid reprocessing
- 🔄 **Batch Processing**: Efficient bulk processing with progress monitoring

## Architecture

```
engram/
├── backend/          # FastAPI + LangGraph + Gemini
│   ├── main.py       # API routes
│   ├── config.py     # Configuration
│   ├── youtube/      # Video fetching & transcription
│   ├── agent/        # LangGraph article generation
│   └── state/        # State tracking
├── frontend/         # Next.js React UI
└── data/             # Generated content (auto-created)
    ├── channels/
    │   └── ai-dot-engineer/
    │       ├── videos.json
    │       ├── captions/
    │       └── articles/
    └── state.json
```

## Quick Start

### Prerequisites

- Python 3.10+
- Node.js 18+
- Gemini API key ([Get one here](https://aistudio.google.com/app/apikey))

### 1. Backend Setup

```bash
# Create and activate virtual environment
python3 -m venv .venv
source .venv/bin/activate  # On macOS/Linux
# or
.venv\Scripts\activate     # On Windows

# Install Python dependencies
pip install -r backend/requirements.txt

# Configure your Gemini API key
# Edit backend/.env and add your key:
GEMINI_API_KEY="your-actual-api-key-here"
GEMINI_MODEL="gemini-2.0-flash"
GEMINI_TEMPERATURE="0.3"

# Start the backend server (from project root)
uvicorn backend.main:app --reload
```

The backend will run at `http://localhost:8000`

### 2. Frontend Setup

```bash
# Install Node dependencies
cd frontend
npm install

# Start the development server
npm run dev
```

The frontend will run at `http://localhost:3000`

## Usage

1. **Open the Dashboard** at `http://localhost:3000`
2. **Fetch Videos**: Click "Fetch Videos" to get all videos from the configured channel
3. **Transcribe**: Click "Transcribe" to extract captions from all pending videos
4. **Generate Articles**: Click "Generate Articles" to create AI-powered blog posts
5. **Browse & Read**: Navigate to the Videos tab to explore generated articles

## Configuration

### Change Target Channel

Edit `backend/config.py`:

```python
DEFAULT_CHANNELS = {
    "my-channel": {
        "url": "https://www.youtube.com/@YourChannel",
        "handle": "@YourChannel",
    }
}
```

### Adjust AI Model

Edit `backend/.env`:

```env
# Fast & cost-effective (recommended for bulk processing)
GEMINI_MODEL="gemini-2.0-flash"

# Higher quality (slower, more expensive)
GEMINI_MODEL="gemini-2.5-pro"
```

## API Endpoints


| Method | Endpoint                   | Description                  |
| ------ | -------------------------- | ---------------------------- |
| `GET`  | `/api/channels`            | List all channels with stats |
| `POST` | `/api/channels/fetch`      | Fetch video list             |
| `POST` | `/api/channels/transcribe` | Start transcript extraction  |
| `POST` | `/api/channels/generate`   | Start article generation     |
| `GET`  | `/api/videos`              | List videos (paginated)      |
| `GET`  | `/api/videos/{id}`         | Get video details            |
| `GET`  | `/api/stats`               | Processing statistics        |
| `GET`  | `/api/progress`            | Real-time progress (SSE)     |


## Tech Stack

### Backend

- **FastAPI**: Modern Python web framework
- **LangGraph**: Agent orchestration
- **LangChain**: LLM integration
- **Gemini AI**: Article generation
- **scrapetube**: YouTube video fetching (no API key)
- **youtube-transcript-api**: Caption extraction

### Frontend

- **Next.js 16**: React framework
- **TypeScript**: Type safety
- **React Markdown**: Article rendering
- **CSS Modules**: Scoped styling

## Performance Notes

- **Transcript extraction**: ~1-2 seconds per video
- **Article generation**: ~20-30 seconds per video (with Gemini)
- **Full channel (600+ videos)**: 2-4 hours for complete processing
- **Incremental updates**: Only processes new videos on subsequent runs

## Troubleshooting

### "No transcript available"

Some videos don't have captions. These will be marked as "failed" and skipped.

### "GEMINI_API_KEY not configured"

Make sure you've set your API key in `backend/.env`

### CORS errors

Ensure the backend is running on port 8000 and frontend on port 3000

### Rate limiting

Add delays between requests if you encounter YouTube rate limits

## License

MIT

