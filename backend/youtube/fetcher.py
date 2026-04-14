"""
Fetch all videos from a YouTube channel using scrapetube.
No API key required.
"""

import json
import logging
from datetime import datetime
from pathlib import Path
from typing import Optional

import scrapetube

from backend.config import get_channel_dir, get_videos_file

logger = logging.getLogger(__name__)


def fetch_channel_videos(
    channel_url: str,
    channel_slug: str,
    limit: Optional[int] = None,
) -> list[dict]:
    """
    Fetch all videos from a YouTube channel.

    Args:
        channel_url: YouTube channel URL (e.g., https://www.youtube.com/@aiDotEngineer)
        channel_slug: Slug for the channel directory (e.g., ai-dot-engineer)
        limit: Optional limit on number of videos to fetch

    Returns:
        List of video metadata dicts
    """
    logger.info(f"Fetching videos from channel: {channel_url}")

    # Extract handle from URL
    handle = channel_url.rstrip("/").split("/")[-1]

    # Use scrapetube to get all videos
    try:
        if handle.startswith("@"):
            # Channel handle (e.g., @aiDotEngineer)
            raw_videos = scrapetube.get_channel(
                channel_url=channel_url,
                limit=limit,
                sleep=1,
            )
        else:
            # Channel ID
            raw_videos = scrapetube.get_channel(
                channel_id=handle,
                limit=limit,
                sleep=1,
            )
    except Exception as e:
        logger.error(f"Failed to fetch channel videos: {e}")
        raise

    videos = []
    for video in raw_videos:
        video_data = _parse_video(video)
        if video_data:
            videos.append(video_data)
            if len(videos) % 50 == 0:
                logger.info(f"Fetched {len(videos)} videos so far...")

    logger.info(f"Total videos fetched: {len(videos)}")

    # Save to disk
    _save_videos(videos, channel_slug)

    return videos


def _parse_video(raw: dict) -> Optional[dict]:
    """Parse a raw scrapetube video dict into our format."""
    try:
        video_id = raw.get("videoId", "")
        if not video_id:
            return None

        # Extract title
        title_runs = raw.get("title", {}).get("runs", [])
        title = title_runs[0].get("text", "Untitled") if title_runs else "Untitled"

        # Extract published time text (e.g., "2 months ago")
        published_text = raw.get("publishedTimeText", {}).get("simpleText", "")

        # Extract view count
        view_count_text = raw.get("viewCountText", {}).get("simpleText", "0 views")

        # Extract duration
        duration_text = raw.get("lengthText", {}).get("simpleText", "0:00")

        # Extract thumbnail
        thumbnails = raw.get("thumbnail", {}).get("thumbnails", [])
        thumbnail_url = thumbnails[-1]["url"] if thumbnails else ""

        # Extract description snippet
        desc_runs = raw.get("descriptionSnippet", {}).get("runs", [])
        description = " ".join(r.get("text", "") for r in desc_runs) if desc_runs else ""

        return {
            "video_id": video_id,
            "title": title,
            "published_text": published_text,
            "view_count_text": view_count_text,
            "duration_text": duration_text,
            "thumbnail_url": thumbnail_url,
            "description": description,
            "url": f"https://www.youtube.com/watch?v={video_id}",
        }
    except Exception as e:
        logger.warning(f"Failed to parse video: {e}")
        return None


def _save_videos(videos: list[dict], channel_slug: str) -> None:
    """Save video metadata to a JSON file."""
    videos_file = get_videos_file(channel_slug)
    data = {
        "channel_slug": channel_slug,
        "fetched_at": datetime.utcnow().isoformat() + "Z",
        "total_videos": len(videos),
        "videos": videos,
    }

    videos_file.parent.mkdir(parents=True, exist_ok=True)
    with open(videos_file, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)

    logger.info(f"Saved {len(videos)} videos to {videos_file}")


def load_cached_videos(channel_slug: str) -> list[dict]:
    """Load previously fetched video metadata from disk."""
    videos_file = get_videos_file(channel_slug)
    if not videos_file.exists():
        return []

    with open(videos_file, "r", encoding="utf-8") as f:
        data = json.load(f)

    return data.get("videos", [])
