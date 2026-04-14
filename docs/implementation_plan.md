# Engram — Implementation Plan

> AI-powered YouTube channel → structured knowledge base

## Background

We need to build a system that takes a YouTube channel (starting with [@aiDotEngineer](https://www.youtube.com/@aiDotEngineer), 600+ videos), extracts transcripts, and uses a LangGraph/LangChain agent with Gemini to generate in-depth blog-style markdown files. The user reads these instead of watching every video. The system tracks processed videos by `video_id` to avoid reprocessing.

---

## Architecture Overview

```
engram/
├── backend/                    # Python FastAPI + LangGraph
│   ├── main.py                 # FastAPI app, API routes
│   ├── config.py               # Settings, API keys, paths
│   ├── youtube/
│   │   ├── fetcher.py          # Get video list from channel (scrapetube)
│   │   └── transcriber.py      # Get captions (youtube-transcript-api)
│   ├── agent/
│   │   ├── graph.py            # LangGraph agent definition
│   │   ├── prompts.py          # System prompts for blog generation
│   │   └── nodes.py            # Graph nodes (analyze, write, refine)
│   ├── state/
│   │   └── tracker.py          # JSON-based video ID tracking
│   └── requirements.txt
├── frontend/                   # Static HTML/CSS/JS served by FastAPI
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── data/
│   ├── channels/               # Per-channel data
│   │   └── ai-dot-engineer/
│   │       ├── videos.json     # Cached video list metadata
│   │       ├── captions/       # Raw cleaned transcripts (.txt)
│   │       └── articles/       # Generated blog-style markdown (.md)
│   └── state.json              # Global processed video ID tracker
└── product_details.md
```

---

## User Review Required

> [!IMPORTANT]
> **No YouTube API key needed.** We'll use `scrapetube` to list channel videos (no quota limits, no API key). For transcripts, we use `youtube-transcript-api` (also no API key). The only API key you need is the **Gemini API key** for the LangGraph agent.

> [!IMPORTANT]
> **UI Approach:** I'll build a premium dark-mode single-page dashboard using vanilla HTML/CSS/JS served directly by FastAPI (no separate Node.js server needed). This keeps things simple — one `python` process runs everything locally.

> [!WARNING]
> **600+ videos will take time.** Transcript fetching is fast (~1-2 sec/video), but Gemini article generation will be the bottleneck. I'll implement batch processing with progress tracking so you can see real-time status in the UI. Expect ~20-30 seconds per article with Gemini. Full channel may take a few hours on first run.

---

## Proposed Changes

### Part 1 — Video Listing & Transcript Extraction

---

#### [NEW] [config.py](file:///Users/hemanth/Projects/engram/backend/config.py)
- Base paths for `data/`, `captions/`, `articles/`
- Gemini API key from environment variable
- Channel configuration (URL → channel ID mapping)
- Model settings (model name, temperature, max tokens)

#### [NEW] [fetcher.py](file:///Users/hemanth/Projects/engram/backend/youtube/fetcher.py)
- Uses `scrapetube` library to get all videos from a channel
- Extracts: `video_id`, `title`, `published_date`, `thumbnail_url`, `duration`, `view_count`
- Saves full video list to `data/channels/<channel>/videos.json`
- Supports filtering by date (for future incremental runs)
- No API key needed — scrapes YouTube's public data

#### [NEW] [transcriber.py](file:///Users/hemanth/Projects/engram/backend/youtube/transcriber.py)
- Uses `youtube-transcript-api` to fetch captions per video ID
- Prefers manually-created captions, falls back to auto-generated
- Cleans transcript: merges segments, removes timestamps, deduplicates
- Saves cleaned text to `data/channels/<channel>/captions/<video_id>.txt`
- Handles errors gracefully (some videos have no captions at all)

#### [NEW] [tracker.py](file:///Users/hemanth/Projects/engram/backend/state/tracker.py)
- JSON-based state file (`data/state.json`)
- Structure:
  ```json
  {
    "channels": {
      "ai-dot-engineer": {
        "channel_url": "https://www.youtube.com/@aiDotEngineer",
        "last_fetched": "2026-04-13T14:50:00Z",
        "videos": {
          "abc123": {
            "title": "...",
            "status": "completed",  // pending | captioned | completed | failed
            "captioned_at": "...",
            "completed_at": "..."
          }
        }
      }
    }
  }
  ```
- Methods: `is_processed(video_id)`, `mark_captioned(video_id)`, `mark_completed(video_id)`, `get_pending_videos()`, `get_stats()`

---

### Part 2 — LangGraph Agent for Blog Generation

---

#### [NEW] [graph.py](file:///Users/hemanth/Projects/engram/backend/agent/graph.py)
- LangGraph `StateGraph` with the following flow:
  ```
  [load_transcript] → [analyze_content] → [generate_article] → [save_output]
  ```
- **State**: `video_id`, `title`, `transcript`, `analysis`, `article`, `status`
- Uses `langchain-google-genai` with `ChatGoogleGenerativeAI` (Gemini)
- Processes one video at a time, callable in a loop for batch processing

#### [NEW] [nodes.py](file:///Users/hemanth/Projects/engram/backend/agent/nodes.py)
- **`load_transcript`**: Reads the caption file from disk
- **`analyze_content`**: Sends transcript to Gemini to extract key concepts, tools, techniques, and structure
- **`generate_article`**: Uses analysis + transcript to generate a comprehensive, well-structured markdown article
- **`save_output`**: Writes the final `.md` file to `data/channels/<channel>/articles/<video_id>.md`

#### [NEW] [prompts.py](file:///Users/hemanth/Projects/engram/backend/agent/prompts.py)
- System prompt for the agent that produces articles with:
  - **Title & metadata** (original video title, date, link)
  - **TL;DR** — 2-3 sentence summary
  - **Key Concepts** — bulleted list of main ideas
  - **Deep Dive** — full blog-style explanation with sections/subsections
  - **Tools & Technologies** mentioned
  - **Key Takeaways** — actionable insights
  - **Related Topics** — for cross-referencing
- Prompt engineered to produce thorough, educational content (not just summaries)

---

### Part 3 — FastAPI Backend & API

---

#### [NEW] [main.py](file:///Users/hemanth/Projects/engram/backend/main.py)
- FastAPI application serving both API and static frontend

**API Endpoints:**

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/channels` | List all configured channels with stats |
| `POST` | `/api/channels/fetch` | Trigger video list fetch for a channel |
| `POST` | `/api/channels/transcribe` | Start transcript extraction (batch) |
| `POST` | `/api/channels/generate` | Start article generation (batch) |
| `GET` | `/api/videos` | List all videos with status (paginated) |
| `GET` | `/api/videos/{video_id}` | Get video details, transcript, and article |
| `GET` | `/api/videos/{video_id}/transcript` | Get raw transcript text |
| `GET` | `/api/videos/{video_id}/article` | Get generated article markdown |
| `GET` | `/api/stats` | Processing statistics |
| `GET` | `/api/progress` | SSE endpoint for real-time progress |

- Static files served from `frontend/` directory
- SSE (Server-Sent Events) for real-time processing progress in the UI
- Background tasks using FastAPI `BackgroundTasks` for long-running operations

#### [NEW] [requirements.txt](file:///Users/hemanth/Projects/engram/backend/requirements.txt)
```
fastapi
uvicorn[standard]
scrapetube
youtube-transcript-api
langchain
langchain-google-genai
langgraph
python-dotenv
```

---

### Part 4 — Premium Dark-Mode UI

---

#### [NEW] [index.html](file:///Users/hemanth/Projects/engram/frontend/index.html)
Single-page dashboard with three main views:
1. **Dashboard** — Channel overview, stats cards (total videos, transcribed, generated), action buttons
2. **Video Browser** — Grid/list of all videos with status badges, search/filter
3. **Video Detail** — Three-panel view: embedded YouTube player, transcript panel, generated article panel (rendered markdown)

#### [NEW] [styles.css](file:///Users/hemanth/Projects/engram/frontend/styles.css)
Premium dark-mode design:
- **Color palette**: Deep navy/charcoal background (`#0f0f1a`), electric purple/cyan accents (`#7c3aed`, `#06b6d4`)
- **Typography**: Inter from Google Fonts
- **Glassmorphism** cards with `backdrop-filter: blur()` and subtle borders
- **Smooth animations**: Fade-in on load, hover scale transforms, status pulse animations
- **Responsive**: Works on desktop and tablet
- Status badges: 🟡 Pending → 🔵 Captioned → 🟢 Completed → 🔴 Failed
- Markdown rendering in the article panel with proper code blocks, headings, lists
- Progress bars with gradient fills

#### [NEW] [app.js](file:///Users/hemanth/Projects/engram/frontend/app.js)
- SPA routing (hash-based: `#dashboard`, `#videos`, `#video/<id>`)
- Fetch API calls to backend endpoints
- SSE listener for real-time progress updates
- Markdown rendering (using `marked.js` from CDN)
- Search and filter functionality for video list
- Auto-refresh stats during processing

---

## Open Questions

> [!IMPORTANT]
> **Gemini Model**: Which Gemini model should I use? Options:
> - `gemini-2.0-flash` — Fast, cost-effective, good for bulk processing (recommended for 600+ videos)
> - `gemini-2.5-pro` — Higher quality output, slower, more expensive
> 
> I'd recommend **`gemini-2.0-flash`** for the initial bulk run, with an option to re-generate specific articles with a higher-tier model later. What do you prefer?

> [!NOTE]
> **Channel ID**: For `@aiDotEngineer`, `scrapetube` needs the channel handle or ID. I'll auto-resolve `@aiDotEngineer` to the actual channel ID at runtime.

---

## Verification Plan

### Automated Tests
1. Run `python -m pytest` for unit tests on tracker, fetcher, and transcriber
2. Test with a small channel first (5-10 videos) before running on the full 600+
3. Verify state tracking: run twice, confirm second run skips already-processed videos

### Manual Verification
1. Start the server with `uvicorn backend.main:app --reload`
2. Open `http://localhost:8000` — verify the UI loads with the dark-mode dashboard
3. Click "Fetch Videos" — verify video list populates
4. Click "Transcribe" — verify transcripts appear in `data/channels/ai-dot-engineer/captions/`
5. Click "Generate Articles" — verify articles appear in `data/channels/ai-dot-engineer/articles/`
6. Open a video detail view — verify embedded player, transcript, and article all display correctly
7. Re-run processing — verify it skips already-completed videos
