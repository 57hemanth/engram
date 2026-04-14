# 🚀 Quick Start Guide

Get Engram up and running in 5 minutes!

## Step 1: Get Your Gemini API Key

1. Visit [Google AI Studio](https://aistudio.google.com/app/apikey)
2. Click "Create API Key"
3. Copy your API key

## Step 2: Configure the Backend

Edit `backend/.env` and replace the placeholder:

```env
GEMINI_API_KEY="your-actual-api-key-here"
GEMINI_MODEL="gemini-2.0-flash"
GEMINI_TEMPERATURE="0.3"
```

## Step 3: Install Dependencies

### Backend (Python)
```bash
# Create and activate virtual environment
python3 -m venv .venv
source .venv/bin/activate  # On macOS/Linux

# Install dependencies
pip install -r backend/requirements.txt
```

### Frontend (Node.js)
```bash
cd frontend
npm install
cd ..
```

## Step 4: Start the Servers

### Option A: Use the start script (macOS/Linux)
```bash
./start.sh
```

### Option B: Manual start

**Terminal 1 - Backend:**
```bash
uvicorn backend.main:app --reload
```

**Terminal 2 - Frontend:**
```bash
cd frontend
npm run dev
```

## Step 5: Open the App

Visit [http://localhost:3000](http://localhost:3000)

## Step 6: Process Your First Channel

1. Click **"Fetch Videos"** to get all videos from @aiDotEngineer
2. Wait for the fetch to complete (watch the progress bar)
3. Click **"Transcribe"** to extract captions
4. Click **"Generate Articles"** to create AI-powered articles
5. Navigate to **"Videos"** tab to browse and read articles

## What's Next?

### Change the Target Channel

Edit `backend/config.py`:

```python
DEFAULT_CHANNELS = {
    "my-channel": {
        "url": "https://www.youtube.com/@YourChannel",
        "handle": "@YourChannel",
    }
}
```

### Process a Small Test First

To test with just 10 videos:

```bash
curl -X POST "http://localhost:8000/api/channels/fetch" \
  -H "Content-Type: application/json" \
  -d '{"channel_slug": "ai-dot-engineer", "limit": 10}'
```

### Monitor Progress

The dashboard shows real-time progress. You can also check:
- API docs: [http://localhost:8000/docs](http://localhost:8000/docs)
- Stats endpoint: [http://localhost:8000/api/stats](http://localhost:8000/api/stats)

## Troubleshooting

### Backend won't start
- Check Python version: `python --version` (need 3.10+)
- Install dependencies: `pip install -r backend/requirements.txt`

### Frontend won't start
- Check Node version: `node --version` (need 18+)
- Install dependencies: `cd frontend && npm install`

### "GEMINI_API_KEY not configured"
- Make sure you edited `backend/.env` with your actual API key
- Restart the backend server after editing

### Videos not fetching
- Check your internet connection
- Some channels may have restrictions
- Try a different channel URL

### No transcripts available
- Not all videos have captions
- Videos without captions will be marked as "failed"
- This is normal and expected

## Performance Tips

- **First run**: Processing 600+ videos takes 2-4 hours
- **Subsequent runs**: Only new videos are processed
- **Faster model**: Use `gemini-2.0-flash` for speed
- **Better quality**: Use `gemini-2.5-pro` for higher quality articles

## Need Help?

Check the main [README.md](README.md) for detailed documentation.
