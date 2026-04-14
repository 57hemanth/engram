"""
JSON-based state tracker for processed videos.
Uses video_id as the unique key to avoid reprocessing.
"""

import json
import logging
from datetime import datetime
from pathlib import Path
from typing import Optional

from backend.config import STATE_FILE

logger = logging.getLogger(__name__)

# Valid statuses
STATUS_PENDING = "pending"
STATUS_CAPTIONED = "captioned"
STATUS_COMPLETED = "completed"
STATUS_FAILED = "failed"


class StateTracker:
    """Track processing state for all channels and videos."""

    def __init__(self, state_file: Optional[Path] = None):
        self.state_file = state_file or STATE_FILE
        self._state = self._load()

    def _load(self) -> dict:
        """Load state from disk."""
        if self.state_file.exists():
            try:
                with open(self.state_file, "r", encoding="utf-8") as f:
                    return json.load(f)
            except (json.JSONDecodeError, IOError) as e:
                logger.error(f"Failed to load state file: {e}")
                return {"channels": {}}
        return {"channels": {}}

    def _save(self) -> None:
        """Persist state to disk."""
        self.state_file.parent.mkdir(parents=True, exist_ok=True)
        with open(self.state_file, "w", encoding="utf-8") as f:
            json.dump(self._state, f, indent=2, ensure_ascii=False)

    def _ensure_channel(self, channel_slug: str) -> dict:
        """Ensure a channel entry exists in state."""
        if "channels" not in self._state:
            self._state["channels"] = {}
        if channel_slug not in self._state["channels"]:
            self._state["channels"][channel_slug] = {
                "last_fetched": None,
                "videos": {},
            }
        return self._state["channels"][channel_slug]

    # --- Video Registration ---

    def register_videos(self, channel_slug: str, videos: list[dict]) -> int:
        """
        Register videos from a fetch. Only adds new videos (doesn't overwrite existing).
        Returns number of newly registered videos.
        """
        channel = self._ensure_channel(channel_slug)
        channel["last_fetched"] = datetime.utcnow().isoformat() + "Z"
        new_count = 0

        for video in videos:
            video_id = video["video_id"]
            if video_id not in channel["videos"]:
                channel["videos"][video_id] = {
                    "title": video.get("title", "Untitled"),
                    "status": STATUS_PENDING,
                    "registered_at": datetime.utcnow().isoformat() + "Z",
                    "captioned_at": None,
                    "completed_at": None,
                    "error": None,
                }
                new_count += 1

        self._save()
        logger.info(
            f"Registered {new_count} new videos for {channel_slug} "
            f"(total: {len(channel['videos'])})"
        )
        return new_count

    # --- Status Updates ---

    def mark_captioned(self, channel_slug: str, video_id: str) -> None:
        """Mark a video as having its transcript extracted."""
        channel = self._ensure_channel(channel_slug)
        if video_id in channel["videos"]:
            channel["videos"][video_id]["status"] = STATUS_CAPTIONED
            channel["videos"][video_id]["captioned_at"] = (
                datetime.utcnow().isoformat() + "Z"
            )
            self._save()

    def mark_completed(self, channel_slug: str, video_id: str) -> None:
        """Mark a video as fully processed (article generated)."""
        channel = self._ensure_channel(channel_slug)
        if video_id in channel["videos"]:
            channel["videos"][video_id]["status"] = STATUS_COMPLETED
            channel["videos"][video_id]["completed_at"] = (
                datetime.utcnow().isoformat() + "Z"
            )
            channel["videos"][video_id]["error"] = None
            self._save()

    def mark_failed(self, channel_slug: str, video_id: str, error: str) -> None:
        """Mark a video as failed."""
        channel = self._ensure_channel(channel_slug)
        if video_id in channel["videos"]:
            channel["videos"][video_id]["status"] = STATUS_FAILED
            channel["videos"][video_id]["error"] = error
            self._save()

    # --- Queries ---

    def is_processed(self, channel_slug: str, video_id: str) -> bool:
        """Check if a video has been fully processed."""
        channel = self._ensure_channel(channel_slug)
        video = channel["videos"].get(video_id, {})
        return video.get("status") == STATUS_COMPLETED

    def is_captioned(self, channel_slug: str, video_id: str) -> bool:
        """Check if a video has its transcript extracted."""
        channel = self._ensure_channel(channel_slug)
        video = channel["videos"].get(video_id, {})
        return video.get("status") in (STATUS_CAPTIONED, STATUS_COMPLETED)

    def get_pending_videos(self, channel_slug: str) -> list[str]:
        """Get video IDs that haven't been transcribed yet."""
        channel = self._ensure_channel(channel_slug)
        return [
            vid
            for vid, data in channel["videos"].items()
            if data.get("status") == STATUS_PENDING
        ]

    def get_captioned_videos(self, channel_slug: str) -> list[str]:
        """Get video IDs that have transcripts but no article yet."""
        channel = self._ensure_channel(channel_slug)
        return [
            vid
            for vid, data in channel["videos"].items()
            if data.get("status") == STATUS_CAPTIONED
        ]

    def get_video_status(self, channel_slug: str, video_id: str) -> Optional[dict]:
        """Get full status info for a single video."""
        channel = self._ensure_channel(channel_slug)
        return channel["videos"].get(video_id)

    def get_all_video_statuses(self, channel_slug: str) -> dict:
        """Get status info for all videos in a channel."""
        channel = self._ensure_channel(channel_slug)
        return channel["videos"]

    def get_stats(self, channel_slug: str) -> dict:
        """Get processing statistics for a channel."""
        channel = self._ensure_channel(channel_slug)
        videos = channel["videos"]

        total = len(videos)
        pending = sum(1 for v in videos.values() if v["status"] == STATUS_PENDING)
        captioned = sum(1 for v in videos.values() if v["status"] == STATUS_CAPTIONED)
        completed = sum(1 for v in videos.values() if v["status"] == STATUS_COMPLETED)
        failed = sum(1 for v in videos.values() if v["status"] == STATUS_FAILED)

        return {
            "total": total,
            "pending": pending,
            "captioned": captioned,
            "completed": completed,
            "failed": failed,
            "last_fetched": channel.get("last_fetched"),
        }

    def get_global_stats(self) -> dict:
        """Get stats across all channels."""
        result = {}
        for slug in self._state.get("channels", {}):
            result[slug] = self.get_stats(slug)
        return result


# Singleton instance
tracker = StateTracker()
