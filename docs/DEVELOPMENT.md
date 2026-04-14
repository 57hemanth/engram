# 🛠️ Development Guide

Guide for developers who want to modify or extend Engram.

## Development Setup

### Prerequisites
- Python 3.10+ (you have 3.14.3 ✅)
- Node.js 18+ (you have 25.1.0 ✅)
- Git
- Code editor (VS Code recommended)

### Initial Setup

```bash
# Clone the repository
git clone <your-repo-url>
cd engram

# Install backend dependencies
cd backend
pip install -r requirements.txt
cd ..

# Install frontend dependencies
cd frontend
npm install
cd ..

# Configure environment
cp backend/.env.example backend/.env
# Edit backend/.env with your Gemini API key
```

## Project Structure

### Backend (`backend/`)

```
backend/
├── main.py              # FastAPI app, routes, SSE
├── config.py            # Configuration, paths, env vars
├── requirements.txt     # Python dependencies
├── youtube/
│   ├── fetcher.py       # scrapetube integration
│   └── transcriber.py   # youtube-transcript-api integration
├── agent/
│   ├── graph.py         # LangGraph pipeline
│   ├── nodes.py         # Pipeline nodes
│   └── prompts.py       # AI prompts
└── state/
    └── tracker.py       # JSON state management
```

### Frontend (`frontend/`)

```
frontend/
├── src/
│   ├── app/
│   │   ├── page.tsx           # Main app component
│   │   ├── layout.tsx         # Root layout
│   │   ├── globals.css        # Global styles
│   │   └── page.module.css    # App-level styles
│   ├── components/
│   │   ├── Dashboard.tsx      # Dashboard view
│   │   ├── VideoList.tsx      # Video grid/list
│   │   └── VideoDetail.tsx    # Video detail page
│   └── lib/
│       └── api.ts             # API client
├── package.json
└── tsconfig.json
```

## Running in Development Mode

### Backend (with auto-reload)
```bash
uvicorn backend.main:app --reload --log-level debug
```

### Frontend (with hot reload)
```bash
cd frontend
npm run dev
```

### Both at once
```bash
./start.sh
```

## Making Changes

### Adding a New API Endpoint

1. **Define the route** in `backend/main.py`:
```python
@app.get("/api/my-endpoint")
async def my_endpoint():
    return {"message": "Hello"}
```

2. **Add TypeScript types** in `frontend/src/lib/api.ts`:
```typescript
export interface MyResponse {
  message: string;
}
```

3. **Create API function** in `frontend/src/lib/api.ts`:
```typescript
export async function getMyData(): Promise<MyResponse> {
  return fetchJSON("/my-endpoint");
}
```

4. **Use in component**:
```typescript
import { getMyData } from "@/lib/api";

const data = await getMyData();
```

### Modifying AI Prompts

Edit `backend/agent/prompts.py`:

```python
ARTICLE_PROMPT = """
Your custom prompt here...
{title}
{transcript}
"""
```

### Changing the UI Theme

Edit color variables in component CSS files:

```css
/* Primary gradient */
background: linear-gradient(135deg, #7c3aed 0%, #06b6d4 100%);

/* Background */
background: linear-gradient(135deg, #0f0f1a 0%, #1a1a2e 100%);

/* Borders */
border: 1px solid rgba(124, 58, 237, 0.2);
```

### Adding a New Component

1. Create `frontend/src/components/MyComponent.tsx`:
```typescript
import styles from "./MyComponent.module.css";

export default function MyComponent() {
  return <div className={styles.container}>Hello</div>;
}
```

2. Create `frontend/src/components/MyComponent.module.css`:
```css
.container {
  padding: 1rem;
}
```

3. Import and use:
```typescript
import MyComponent from "@/components/MyComponent";
```

## Testing

### Backend Testing

```bash
# Test a single endpoint
curl http://localhost:8000/api/health

# Test video fetching (limit to 5 for testing)
curl -X POST http://localhost:8000/api/channels/fetch \
  -H "Content-Type: application/json" \
  -d '{"channel_slug": "ai-dot-engineer", "limit": 5}'

# Check stats
curl http://localhost:8000/api/stats?channel_slug=ai-dot-engineer
```

### Frontend Testing

```bash
# Build for production
cd frontend
npm run build

# Start production server
npm start
```

## Debugging

### Backend Debugging

Add logging:
```python
import logging
logger = logging.getLogger(__name__)

logger.info("Processing video: %s", video_id)
logger.error("Failed: %s", error)
```

View logs in terminal where uvicorn is running.

### Frontend Debugging

Use browser DevTools:
- Console: `console.log(data)`
- Network tab: Check API calls
- React DevTools: Inspect component state

## Common Development Tasks

### Change Target Channel

Edit `backend/config.py`:
```python
DEFAULT_CHANNELS = {
    "new-channel": {
        "url": "https://www.youtube.com/@NewChannel",
        "handle": "@NewChannel",
    }
}
```

### Adjust Batch Size

Edit `backend/.env`:
```env
BATCH_SIZE=20
```

### Change AI Model

Edit `backend/.env`:
```env
GEMINI_MODEL="gemini-2.0-flash"  # Fast
# or
GEMINI_MODEL="gemini-2.5-pro"    # Better quality
```

### Reset State

Delete the state file:
```bash
rm data/state.json
```

### Clear All Data

```bash
rm -rf data/
```

## Code Style

### Python
- Follow PEP 8
- Use type hints
- Add docstrings to functions
- Keep functions focused and small

### TypeScript/React
- Use functional components
- Prefer `const` over `let`
- Use TypeScript types (no `any`)
- CSS Modules for styling

## Performance Tips

### Backend
- Use async/await for I/O operations
- Batch process videos
- Add delays to avoid rate limits
- Cache video metadata

### Frontend
- Lazy load images
- Paginate large lists
- Debounce search inputs
- Use React.memo for expensive components

## Deployment

### Backend Deployment

```bash
# Install production dependencies
pip install -r requirements.txt

# Run with gunicorn
gunicorn backend.main:app -w 4 -k uvicorn.workers.UvicornWorker
```

### Frontend Deployment

```bash
cd frontend
npm run build
npm start
```

Or deploy to Vercel:
```bash
vercel deploy
```

## Environment Variables

### Backend (`backend/.env`)
```env
GEMINI_API_KEY=your-key-here
GEMINI_MODEL=gemini-2.0-flash
GEMINI_TEMPERATURE=0.3
BATCH_SIZE=10
```

### Frontend
No environment variables needed for local development.

## Troubleshooting Development Issues

### Port Already in Use
```bash
# Kill process on port 8000
lsof -ti:8000 | xargs kill -9

# Kill process on port 3000
lsof -ti:3000 | xargs kill -9
```

### Module Not Found
```bash
# Backend
pip install -r backend/requirements.txt

# Frontend
cd frontend && npm install
```

### CORS Errors
Check that:
- Backend is on port 8000
- Frontend is on port 3000
- CORS middleware is configured in `backend/main.py`

### State File Corruption
```bash
# Backup and reset
mv data/state.json data/state.json.backup
# Restart backend - new state file will be created
```

## Contributing

1. Create a feature branch
2. Make your changes
3. Test thoroughly
4. Submit a pull request

## Resources

- [FastAPI Docs](https://fastapi.tiangolo.com/)
- [Next.js Docs](https://nextjs.org/docs)
- [LangGraph Docs](https://langchain-ai.github.io/langgraph/)
- [Gemini API Docs](https://ai.google.dev/docs)

## Getting Help

- Check the [README.md](README.md) for general info
- See [QUICKSTART.md](QUICKSTART.md) for setup help
- Review [PROJECT_STATUS.md](PROJECT_STATUS.md) for feature status
