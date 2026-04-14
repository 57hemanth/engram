"""
Extract and clean transcripts/captions from YouTube videos.
Uses youtube-transcript-api — no API key required.
"""

import logging
import re
from pathlib import Path
from typing import Optional

try:
    from youtube_transcript_api import YouTubeTranscriptApi
    from youtube_transcript_api._errors import (
        NoTranscriptFound,
        TranscriptsDisabled,
        VideoUnavailable,
    )
except ImportError:
    # Fallback if package structure is different
    import youtube_transcript_api as yta
    YouTubeTranscriptApi = yta.YouTubeTranscriptApi
    NoTranscriptFound = Exception
    TranscriptsDisabled = Exception
    VideoUnavailable = Exception

from backend.config import get_captions_dir, TRANSCRIPT_LANGUAGES

logger = logging.getLogger(__name__)


def fetch_transcript(video_id: str, channel_slug: str) -> Optional[str]:
    """
    Fetch and clean the transcript for a single video.

    Args:
        video_id: YouTube video ID
        channel_slug: Channel slug for saving the file

    Returns:
        Cleaned transcript text, or None if unavailable
    """
    try:
        # For youtube-transcript-api, use the fetch method
        # This is an instance method, so we need to create an instance
        api = YouTubeTranscriptApi()
        
        # Try to fetch with language preference
        try:
            transcript_data = api.fetch(video_id, languages=TRANSCRIPT_LANGUAGES)
        except:
            # Try without language specification
            transcript_data = api.fetch(video_id)
        
        if not transcript_data:
            logger.warning(f"No transcript found for video {video_id}")
            return None

        # Clean and merge segments
        cleaned_text = _clean_transcript(transcript_data)

        if cleaned_text:
            # Save to disk
            _save_transcript(cleaned_text, video_id, channel_slug)

        return cleaned_text

    except Exception as e:
        logger.error(f"Error fetching transcript for {video_id}: {e}")
        return None


def _clean_transcript(transcript_data) -> str:
    """
    Clean and merge transcript segments into readable text.

    Removes timestamps, deduplicates, and creates flowing paragraphs.
    """
    if not transcript_data:
        return ""

    segments = []
    for entry in transcript_data:
        # Handle both dict format and FetchedTranscriptSnippet objects
        if hasattr(entry, 'text'):
            # It's a FetchedTranscriptSnippet object
            text = entry.text.strip()
        elif isinstance(entry, dict):
            # It's a dictionary
            text = entry.get("text", "").strip()
        else:
            # Try to convert to string
            text = str(entry).strip()
        
        if text and text != "[Music]" and text != "[Applause]":
            # Remove common noise patterns
            text = re.sub(r"\[.*?\]", "", text)  # Remove [Music], [Applause], etc.
            text = text.strip()
            if text:
                segments.append(text)

    if not segments:
        return ""

    # Merge segments into paragraphs
    # Group every ~5 sentences into a paragraph for readability
    merged = []
    current_paragraph = []

    for segment in segments:
        current_paragraph.append(segment)
        # Check if this segment ends a sentence
        if segment.endswith((".", "!", "?", '."', "!'", '?"')):
            if len(current_paragraph) >= 5:
                merged.append(" ".join(current_paragraph))
                current_paragraph = []

    # Don't forget the last paragraph
    if current_paragraph:
        merged.append(" ".join(current_paragraph))

    return "\n\n".join(merged)


def _save_transcript(text: str, video_id: str, channel_slug: str) -> None:
    """Save cleaned transcript to a text file."""
    captions_dir = get_captions_dir(channel_slug)
    filepath = captions_dir / f"{video_id}.txt"

    with open(filepath, "w", encoding="utf-8") as f:
        f.write(text)

    logger.info(f"Saved transcript for {video_id} ({len(text)} chars)")


def load_transcript(video_id: str, channel_slug: str) -> Optional[str]:
    """Load a previously saved transcript from disk."""
    captions_dir = get_captions_dir(channel_slug)
    filepath = captions_dir / f"{video_id}.txt"

    if not filepath.exists():
        return None

    with open(filepath, "r", encoding="utf-8") as f:
        return f.read()


def has_transcript(video_id: str, channel_slug: str) -> bool:
    """Check if a transcript file exists for a video."""
    captions_dir = get_captions_dir(channel_slug)
    filepath = captions_dir / f"{video_id}.txt"
    return filepath.exists()
