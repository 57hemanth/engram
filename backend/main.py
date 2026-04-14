"""
Engram FastAPI Backend — API routes for YouTube channel processing.
"""

import asyncio
import json
import logging
from typing import Optional
from datetime import datetime

from fastapi import FastAPI, BackgroundTasks, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from backend.config import (
    DEFAULT_CHANNELS,
    get_captions_dir,
    get_articles_dir,
    get_videos_file,
    GEMINI_API_KEY,
)
from backend.youtube.fetcher import fetch_channel_videos, load_cached_videos
from backend.youtube.transcriber import fetch_transcript, load_transcript, has_transcript
from backend.state.tracker import StateTracker, STATUS_PENDING, STATUS_CAPTIONED, STATUS_COMPLETED
from backend.agent.graph import generate_article
from backend.job_queue import article_queue, Job, JobStatus

# --- Logging ---
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

# --- App ---
app = FastAPI(
    title="Engram API",
    description="AI-powered YouTube channel knowledge base builder",
    version="1.0.0",
)

# CORS for Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- State ---
tracker = StateTracker()

# Active processing state for SSE
processing_state = {
    "active": False,
    "task": None,  # "fetch" | "transcribe" | "generate"
    "channel_slug": None,
    "current": 0,
    "total": 0,
    "current_video": None,
    "errors": [],
}


# --- Request Models ---
class ChannelRequest(BaseModel):
    channel_slug: str = "ai-dot-engineer"
    limit: Optional[int] = None


class AddChannelRequest(BaseModel):
    slug: str
    url: str
    handle: str


class GenerateRequest(BaseModel):
    channel_slug: str = "ai-dot-engineer"
    video_ids: Optional[list[str]] = None  # If None, process all captioned videos
    batch_size: int = 5


# --- Health ---
@app.get("/api/health")
async def health():
    return {
        "status": "ok",
        "gemini_configured": bool(GEMINI_API_KEY),
    }


# --- Channel Endpoints ---
@app.get("/api/channels")
async def list_channels():
    """List all configured channels with their stats."""
    channels = []
    for slug, config in DEFAULT_CHANNELS.items():
        stats = tracker.get_stats(slug)
        channels.append({
            "slug": slug,
            "url": config["url"],
            "handle": config["handle"],
            "stats": stats,
        })
    return {"channels": channels}


@app.post("/api/channels/add")
async def add_channel(req: AddChannelRequest):
    """Add a new channel to the configuration."""
    if req.slug in DEFAULT_CHANNELS:
        raise HTTPException(400, f"Channel '{req.slug}' already exists")
    
    # Add to in-memory config
    DEFAULT_CHANNELS[req.slug] = {
        "url": req.url,
        "channel_id": None,
        "handle": req.handle,
    }
    
    return {
        "message": f"Channel '{req.slug}' added successfully",
        "channel": {
            "slug": req.slug,
            "url": req.url,
            "handle": req.handle,
        }
    }


@app.delete("/api/channels/{channel_slug}")
async def delete_channel(channel_slug: str):
    """Remove a channel from the configuration."""
    if channel_slug not in DEFAULT_CHANNELS:
        raise HTTPException(404, f"Channel '{channel_slug}' not found")
    
    if channel_slug == "ai-dot-engineer":
        raise HTTPException(400, "Cannot delete the default channel")
    
    del DEFAULT_CHANNELS[channel_slug]
    
    return {"message": f"Channel '{channel_slug}' deleted successfully"}


@app.post("/api/channels/fetch")
async def fetch_videos(req: ChannelRequest, background_tasks: BackgroundTasks):
    """Fetch video list from a YouTube channel."""
    if processing_state["active"]:
        raise HTTPException(400, "A processing task is already running")

    slug = req.channel_slug
    if slug not in DEFAULT_CHANNELS:
        raise HTTPException(404, f"Channel '{slug}' not configured")

    channel_config = DEFAULT_CHANNELS[slug]

    async def _fetch():
        processing_state.update({
            "active": True,
            "task": "fetch",
            "channel_slug": slug,
            "current": 0,
            "total": 0,
            "current_video": None,
            "errors": [],
        })
        try:
            videos = fetch_channel_videos(
                channel_url=channel_config["url"],
                channel_slug=slug,
                limit=req.limit,
            )
            processing_state["total"] = len(videos)
            processing_state["current"] = len(videos)

            # Register in tracker
            new_count = tracker.register_videos(slug, videos)
            logger.info(f"Fetch complete: {len(videos)} total, {new_count} new")
        except Exception as e:
            processing_state["errors"].append(str(e))
            logger.error(f"Fetch failed: {e}")
        finally:
            processing_state["active"] = False

    background_tasks.add_task(asyncio.to_thread, lambda: asyncio.run(_fetch()))
    return {"message": f"Fetching videos for {slug}", "status": "started"}


@app.post("/api/channels/transcribe")
async def transcribe_videos(req: ChannelRequest, background_tasks: BackgroundTasks):
    """Start transcript extraction for pending videos."""
    if processing_state["active"]:
        raise HTTPException(400, "A processing task is already running")

    slug = req.channel_slug
    pending = tracker.get_pending_videos(slug)

    if not pending:
        return {"message": "No pending videos to transcribe", "count": 0}

    async def _transcribe():
        processing_state.update({
            "active": True,
            "task": "transcribe",
            "channel_slug": slug,
            "current": 0,
            "total": len(pending),
            "current_video": None,
            "errors": [],
        })
        try:
            for i, video_id in enumerate(pending):
                processing_state["current"] = i + 1
                processing_state["current_video"] = video_id

                try:
                    transcript = fetch_transcript(video_id, slug)
                    if transcript:
                        tracker.mark_captioned(slug, video_id)
                    else:
                        tracker.mark_failed(slug, video_id, "No transcript available")
                except Exception as e:
                    tracker.mark_failed(slug, video_id, str(e))
                    processing_state["errors"].append(f"{video_id}: {e}")
                    logger.error(f"Transcription failed for {video_id}: {e}")

                # Small delay to avoid rate limiting
                await asyncio.sleep(0.5)
        finally:
            processing_state["active"] = False

    background_tasks.add_task(asyncio.to_thread, lambda: asyncio.run(_transcribe()))
    return {"message": f"Transcribing {len(pending)} videos", "status": "started"}


@app.post("/api/channels/generate")
async def generate_articles(req: GenerateRequest, background_tasks: BackgroundTasks):
    """Add videos to the article generation queue."""
    if not GEMINI_API_KEY:
        raise HTTPException(400, "GEMINI_API_KEY not configured. Set it in .env file.")

    slug = req.channel_slug

    # Determine which videos to process
    if req.video_ids:
        to_process = req.video_ids
    else:
        to_process = tracker.get_captioned_videos(slug)

    if not to_process:
        return {"message": "No captioned videos to generate articles for", "count": 0}

    # Load video metadata for titles
    videos = load_cached_videos(slug)
    video_map = {v["video_id"]: v for v in videos}

    # Create jobs
    jobs = []
    for video_id in to_process:
        video_info = video_map.get(video_id, {})
        job = Job(
            video_id=video_id,
            channel_slug=slug,
            title=video_info.get("title", "Untitled"),
            url=video_info.get("url", f"https://www.youtube.com/watch?v={video_id}"),
        )
        jobs.append(job)

    # Add to queue
    added = article_queue.add_jobs(jobs)

    # Start processing if not already running
    if not article_queue.is_processing:
        background_tasks.add_task(process_article_queue)

    return {
        "message": f"Added {added} videos to generation queue",
        "status": "queued",
        "count": added,
    }


async def process_article_queue():
    """Background task to process the article generation queue."""
    if article_queue.is_processing:
        logger.info("Queue processor already running")
        return

    article_queue.is_processing = True
    logger.info("Starting queue processor")

    try:
        while article_queue.jobs:
            # Get next queued job
            job = next((j for j in article_queue.jobs if j.status == JobStatus.QUEUED), None)
            if not job:
                break

            article_queue.current_job = job
            job.status = JobStatus.PROCESSING
            job.started_at = datetime.utcnow()

            logger.info(f"Processing job: {job.video_id} - {job.title}")

            try:
                result = generate_article(
                    video_id=job.video_id,
                    channel_slug=job.channel_slug,
                    title=job.title,
                    url=job.url,
                )

                if result["status"] == "completed":
                    tracker.mark_completed(job.channel_slug, job.video_id)
                    job.status = JobStatus.COMPLETED
                    job.completed_at = datetime.utcnow()
                else:
                    error = result.get("error", "Unknown error")
                    tracker.mark_failed(job.channel_slug, job.video_id, error)
                    job.status = JobStatus.FAILED
                    job.error = error
                    job.completed_at = datetime.utcnow()

            except Exception as e:
                error_msg = str(e)
                tracker.mark_failed(job.channel_slug, job.video_id, error_msg)
                job.status = JobStatus.FAILED
                job.error = error_msg
                job.completed_at = datetime.utcnow()
                logger.error(f"Job failed for {job.video_id}: {e}")

            # Small delay between jobs
            await asyncio.sleep(1)

    finally:
        article_queue.is_processing = False
        article_queue.current_job = None
        logger.info("Queue processor stopped")


@app.get("/api/queue/status")
async def get_queue_status():
    """Get current queue status."""
    return article_queue.get_queue_status()


@app.post("/api/queue/clear")
async def clear_queue():
    """Clear completed and failed jobs from queue."""
    removed = article_queue.clear_completed()
    return {"message": f"Cleared {removed} jobs", "removed": removed}


@app.post("/api/queue/cancel")
async def cancel_queue():
    """Cancel all queued jobs."""
    cancelled = article_queue.cancel_all()
    return {"message": f"Cancelled {cancelled} jobs", "cancelled": cancelled}


# --- Video Endpoints ---
@app.get("/api/videos")
async def list_videos(
    channel_slug: str = "ai-dot-engineer",
    status: Optional[str] = None,
    search: Optional[str] = None,
    page: int = 1,
    per_page: int = 24,
):
    """List all videos with their processing status."""
    # Load video metadata
    videos = load_cached_videos(channel_slug)
    statuses = tracker.get_all_video_statuses(channel_slug)

    # Enrich videos with status
    enriched = []
    for video in videos:
        vid = video["video_id"]
        video_status = statuses.get(vid, {})
        enriched.append({
            **video,
            "status": video_status.get("status", STATUS_PENDING),
            "has_transcript": has_transcript(vid, channel_slug),
            "has_article": (get_articles_dir(channel_slug) / f"{vid}.md").exists(),
        })

    # Filter by status
    if status:
        enriched = [v for v in enriched if v["status"] == status]

    # Search filter
    if search:
        search_lower = search.lower()
        enriched = [
            v for v in enriched
            if search_lower in v.get("title", "").lower()
            or search_lower in v.get("description", "").lower()
        ]

    # Pagination
    total = len(enriched)
    start = (page - 1) * per_page
    end = start + per_page
    paginated = enriched[start:end]

    return {
        "videos": paginated,
        "total": total,
        "page": page,
        "per_page": per_page,
        "total_pages": (total + per_page - 1) // per_page,
    }


@app.get("/api/videos/{video_id}")
async def get_video(video_id: str, channel_slug: str = "ai-dot-engineer"):
    """Get full details for a single video including transcript and article."""
    videos = load_cached_videos(channel_slug)
    video_info = next((v for v in videos if v["video_id"] == video_id), None)

    if not video_info:
        raise HTTPException(404, f"Video {video_id} not found")

    status_info = tracker.get_video_status(channel_slug, video_id)

    # Load transcript if available
    transcript = load_transcript(video_id, channel_slug)

    # Load article if available
    article = None
    article_path = get_articles_dir(channel_slug) / f"{video_id}.md"
    if article_path.exists():
        with open(article_path, "r", encoding="utf-8") as f:
            article = f.read()

    return {
        **video_info,
        "status": status_info.get("status", STATUS_PENDING) if status_info else STATUS_PENDING,
        "status_info": status_info,
        "transcript": transcript,
        "article": article,
    }


@app.get("/api/videos/{video_id}/transcript")
async def get_transcript(video_id: str, channel_slug: str = "ai-dot-engineer"):
    """Get just the transcript for a video."""
    transcript = load_transcript(video_id, channel_slug)
    if not transcript:
        raise HTTPException(404, f"No transcript for {video_id}")
    return {"video_id": video_id, "transcript": transcript}


@app.get("/api/videos/{video_id}/article")
async def get_article(video_id: str, channel_slug: str = "ai-dot-engineer"):
    """Get just the generated article for a video."""
    article_path = get_articles_dir(channel_slug) / f"{video_id}.md"
    if not article_path.exists():
        raise HTTPException(404, f"No article for {video_id}")

    with open(article_path, "r", encoding="utf-8") as f:
        article = f.read()

    return {"video_id": video_id, "article": article}


# --- Stats ---
@app.get("/api/stats")
async def get_stats(channel_slug: str = "ai-dot-engineer"):
    """Get processing statistics."""
    stats = tracker.get_stats(channel_slug)
    return {"channel_slug": channel_slug, **stats}


# --- Progress SSE ---
@app.get("/api/progress")
async def progress_stream():
    """Server-Sent Events endpoint for real-time progress updates."""

    async def event_generator():
        while True:
            data = json.dumps(processing_state)
            yield f"data: {data}\n\n"

            if not processing_state["active"]:
                # Send one final update then stop
                yield f"data: {json.dumps(processing_state)}\n\n"
                break

            await asyncio.sleep(1)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
        },
    )


# --- Single video generation ---
@app.post("/api/videos/{video_id}/generate")
async def generate_single(video_id: str, channel_slug: str = "ai-dot-engineer"):
    """Generate article for a single video (synchronous)."""
    if not GEMINI_API_KEY:
        raise HTTPException(400, "GEMINI_API_KEY not configured")

    if not has_transcript(video_id, channel_slug):
        raise HTTPException(400, f"No transcript available for {video_id}. Transcribe first.")

    videos = load_cached_videos(channel_slug)
    video_info = next((v for v in videos if v["video_id"] == video_id), None)
    if not video_info:
        raise HTTPException(404, f"Video {video_id} not found")

    result = generate_article(
        video_id=video_id,
        channel_slug=channel_slug,
        title=video_info.get("title", "Untitled"),
        url=video_info.get("url", ""),
    )

    if result["status"] == "completed":
        tracker.mark_completed(channel_slug, video_id)
        return {"status": "completed", "video_id": video_id}
    else:
        tracker.mark_failed(channel_slug, video_id, result.get("error", "Unknown"))
        raise HTTPException(500, f"Generation failed: {result.get('error')}")


# --- Single video transcription ---
@app.post("/api/videos/{video_id}/transcribe")
async def transcribe_single(video_id: str, channel_slug: str = "ai-dot-engineer"):
    """Transcribe a single video (synchronous)."""
    transcript = fetch_transcript(video_id, channel_slug)
    if transcript:
        tracker.mark_captioned(channel_slug, video_id)
        return {"status": "captioned", "video_id": video_id, "length": len(transcript)}
    else:
        tracker.mark_failed(channel_slug, video_id, "No transcript available")
        raise HTTPException(400, "No transcript available for this video")
