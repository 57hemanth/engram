"""
LangGraph node functions for the blog generation pipeline.
Each node transforms the state and passes it forward.
"""

import logging
from typing import Optional

from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.messages import HumanMessage, SystemMessage

from backend.config import GEMINI_API_KEY, GEMINI_MODEL, GEMINI_TEMPERATURE, get_articles_dir
from backend.agent.prompts import ANALYSIS_PROMPT, ARTICLE_PROMPT
from backend.youtube.transcriber import load_transcript

logger = logging.getLogger(__name__)


def get_llm() -> ChatGoogleGenerativeAI:
    """Create a configured Gemini LLM instance."""
    return ChatGoogleGenerativeAI(
        model=GEMINI_MODEL,
        google_api_key=GEMINI_API_KEY,
        temperature=GEMINI_TEMPERATURE,
        max_output_tokens=8192,
    )


def load_transcript_node(state: dict) -> dict:
    """
    Node: Load the transcript from disk.
    """
    video_id = state["video_id"]
    channel_slug = state["channel_slug"]

    transcript = load_transcript(video_id, channel_slug)
    if not transcript:
        logger.error(f"No transcript found for {video_id}")
        return {**state, "transcript": None, "status": "error", "error": "No transcript found"}

    logger.info(f"Loaded transcript for {video_id} ({len(transcript)} chars)")

    # Truncate very long transcripts to avoid token limits
    max_chars = 100_000  # ~25k tokens
    if len(transcript) > max_chars:
        transcript = transcript[:max_chars] + "\n\n[Transcript truncated due to length]"
        logger.warning(f"Transcript truncated for {video_id}")

    return {**state, "transcript": transcript, "status": "transcript_loaded"}


def analyze_content_node(state: dict) -> dict:
    """
    Node: Analyze the transcript to extract key concepts, structure, and metadata.
    """
    if state.get("status") == "error":
        return state

    video_id = state["video_id"]
    title = state["title"]
    transcript = state["transcript"]

    logger.info(f"Analyzing content for: {title}")

    llm = get_llm()

    prompt = ANALYSIS_PROMPT.format(title=title, transcript=transcript)

    try:
        response = llm.invoke([HumanMessage(content=prompt)])
        
        # Handle different response types
        if hasattr(response, 'content'):
            analysis = response.content
        elif isinstance(response, dict):
            analysis = response.get('content', str(response))
        else:
            analysis = str(response)
        
        # If analysis is a list, extract text from each item
        if isinstance(analysis, list):
            text_parts = []
            for item in analysis:
                if isinstance(item, dict) and 'text' in item:
                    text_parts.append(item['text'])
                elif isinstance(item, str):
                    text_parts.append(item)
                else:
                    text_parts.append(str(item))
            analysis = "\n".join(text_parts)
        # If it's a dict with 'text' key, extract it
        elif isinstance(analysis, dict) and 'text' in analysis:
            analysis = analysis['text']
        
        # Ensure it's a string
        analysis = str(analysis)
        
        logger.info(f"Analysis complete for {video_id} ({len(analysis)} chars)")
        return {**state, "analysis": analysis, "status": "analyzed"}
    except Exception as e:
        logger.error(f"Analysis failed for {video_id}: {e}")
        return {**state, "analysis": None, "status": "error", "error": str(e)}


def generate_article_node(state: dict) -> dict:
    """
    Node: Generate a comprehensive blog-style article from the analysis and transcript.
    """
    if state.get("status") == "error":
        return state

    video_id = state["video_id"]
    title = state["title"]
    transcript = state["transcript"]
    analysis = state["analysis"]
    url = state.get("url", f"https://www.youtube.com/watch?v={video_id}")

    logger.info(f"Generating article for: {title}")

    llm = get_llm()

    prompt = ARTICLE_PROMPT.format(
        title=title, url=url, analysis=analysis, transcript=transcript
    )

    try:
        response = llm.invoke([HumanMessage(content=prompt)])
        
        # Handle different response types
        if hasattr(response, 'content'):
            article = response.content
        elif isinstance(response, dict):
            article = response.get('content', str(response))
        else:
            article = str(response)
        
        # If article is a list, extract text from each item
        if isinstance(article, list):
            text_parts = []
            for item in article:
                if isinstance(item, dict) and 'text' in item:
                    text_parts.append(item['text'])
                elif isinstance(item, str):
                    text_parts.append(item)
                else:
                    text_parts.append(str(item))
            article = "\n".join(text_parts)
        # If it's a dict with 'text' key, extract it
        elif isinstance(article, dict) and 'text' in article:
            article = article['text']
        
        # Ensure it's a string
        article = str(article)
        
        logger.info(f"Article generated for {video_id} ({len(article)} chars)")
        return {**state, "article": article, "status": "generated"}
    except Exception as e:
        logger.error(f"Article generation failed for {video_id}: {e}")
        return {**state, "article": None, "status": "error", "error": str(e)}


def save_output_node(state: dict) -> dict:
    """
    Node: Save the final article as a markdown file.
    """
    if state.get("status") == "error" or not state.get("article"):
        return state

    video_id = state["video_id"]
    channel_slug = state["channel_slug"]
    article = state["article"]

    articles_dir = get_articles_dir(channel_slug)
    filepath = articles_dir / f"{video_id}.md"

    try:
        with open(filepath, "w", encoding="utf-8") as f:
            f.write(article)
        logger.info(f"Saved article to {filepath}")
        return {**state, "status": "completed", "output_path": str(filepath)}
    except Exception as e:
        logger.error(f"Failed to save article for {video_id}: {e}")
        return {**state, "status": "error", "error": str(e)}
