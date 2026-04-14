"""
LangGraph StateGraph for the blog generation pipeline.

Pipeline:
  load_transcript → analyze_content → generate_article → save_output
"""

import logging
from typing import TypedDict, Optional

from langgraph.graph import StateGraph, END

from backend.agent.nodes import (
    load_transcript_node,
    analyze_content_node,
    generate_article_node,
    save_output_node,
)

logger = logging.getLogger(__name__)


class ArticleState(TypedDict):
    """State that flows through the article generation graph."""
    video_id: str
    channel_slug: str
    title: str
    url: str
    transcript: Optional[str]
    analysis: Optional[str]
    article: Optional[str]
    status: str
    error: Optional[str]
    output_path: Optional[str]


def should_continue(state: ArticleState) -> str:
    """Conditional edge: stop if there's an error, otherwise continue."""
    if state.get("status") == "error":
        return "end"
    return "continue"


def build_graph() -> StateGraph:
    """Build the LangGraph pipeline for article generation."""

    graph = StateGraph(ArticleState)

    # Add nodes
    graph.add_node("load_transcript", load_transcript_node)
    graph.add_node("analyze_content", analyze_content_node)
    graph.add_node("generate_article", generate_article_node)
    graph.add_node("save_output", save_output_node)

    # Set entry point
    graph.set_entry_point("load_transcript")

    # Add edges with error checking
    graph.add_conditional_edges(
        "load_transcript",
        should_continue,
        {"continue": "analyze_content", "end": END},
    )
    graph.add_conditional_edges(
        "analyze_content",
        should_continue,
        {"continue": "generate_article", "end": END},
    )
    graph.add_conditional_edges(
        "generate_article",
        should_continue,
        {"continue": "save_output", "end": END},
    )
    graph.add_edge("save_output", END)

    return graph.compile()


# Pre-built graph instance
article_graph = build_graph()


def generate_article(
    video_id: str,
    channel_slug: str,
    title: str,
    url: str = "",
) -> dict:
    """
    Run the full article generation pipeline for a single video.

    Args:
        video_id: YouTube video ID
        channel_slug: Channel slug
        title: Video title
        url: Video URL

    Returns:
        Final state dict with status and results
    """
    if not url:
        url = f"https://www.youtube.com/watch?v={video_id}"

    initial_state: ArticleState = {
        "video_id": video_id,
        "channel_slug": channel_slug,
        "title": title,
        "url": url,
        "transcript": None,
        "analysis": None,
        "article": None,
        "status": "starting",
        "error": None,
        "output_path": None,
    }

    logger.info(f"Starting article generation for: {title} ({video_id})")

    try:
        result = article_graph.invoke(initial_state)
        logger.info(f"Pipeline finished for {video_id} with status: {result['status']}")
        return result
    except Exception as e:
        logger.error(f"Pipeline failed for {video_id}: {e}")
        return {**initial_state, "status": "error", "error": str(e)}
