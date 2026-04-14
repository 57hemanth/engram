"""
Job queue system for article generation.
"""

import asyncio
import logging
from typing import Optional, List
from datetime import datetime
from enum import Enum

logger = logging.getLogger(__name__)


class JobStatus(str, Enum):
    QUEUED = "queued"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"


class Job:
    def __init__(self, video_id: str, channel_slug: str, title: str, url: str):
        self.video_id = video_id
        self.channel_slug = channel_slug
        self.title = title
        self.url = url
        self.status = JobStatus.QUEUED
        self.created_at = datetime.utcnow()
        self.started_at: Optional[datetime] = None
        self.completed_at: Optional[datetime] = None
        self.error: Optional[str] = None


class ArticleQueue:
    """Queue system for article generation jobs."""

    def __init__(self):
        self.jobs: List[Job] = []
        self.current_job: Optional[Job] = None
        self.is_processing = False
        self._lock = asyncio.Lock()

    def add_jobs(self, jobs: List[Job]) -> int:
        """Add multiple jobs to the queue."""
        self.jobs.extend(jobs)
        logger.info(f"Added {len(jobs)} jobs to queue. Total: {len(self.jobs)}")
        return len(jobs)

    def get_queue_status(self) -> dict:
        """Get current queue status."""
        return {
            "is_processing": self.is_processing,
            "current_job": {
                "video_id": self.current_job.video_id,
                "title": self.current_job.title,
                "status": self.current_job.status,
            } if self.current_job else None,
            "queued": len([j for j in self.jobs if j.status == JobStatus.QUEUED]),
            "processing": 1 if self.current_job and self.current_job.status == JobStatus.PROCESSING else 0,
            "completed": len([j for j in self.jobs if j.status == JobStatus.COMPLETED]),
            "failed": len([j for j in self.jobs if j.status == JobStatus.FAILED]),
            "total": len(self.jobs),
            "jobs": [
                {
                    "video_id": j.video_id,
                    "title": j.title,
                    "status": j.status,
                    "error": j.error,
                }
                for j in self.jobs
            ],
        }

    def clear_completed(self):
        """Remove completed and failed jobs from the queue."""
        before = len(self.jobs)
        self.jobs = [j for j in self.jobs if j.status == JobStatus.QUEUED]
        removed = before - len(self.jobs)
        logger.info(f"Cleared {removed} completed/failed jobs")
        return removed

    def cancel_all(self):
        """Cancel all queued jobs."""
        cancelled = len([j for j in self.jobs if j.status == JobStatus.QUEUED])
        self.jobs = []
        self.current_job = None
        logger.info(f"Cancelled {cancelled} queued jobs")
        return cancelled


# Global queue instance
article_queue = ArticleQueue()
