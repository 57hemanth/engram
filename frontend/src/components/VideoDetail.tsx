"use client";

import { useState, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import rehypeRaw from "rehype-raw";
import { getVideoDetail, transcribeSingle, generateSingle, type VideoDetail as VideoDetailType } from "@/lib/api";
import styles from "./VideoDetail.module.css";
import "highlight.js/styles/github-dark.css";

interface VideoDetailProps {
  videoId: string;
  channelSlug: string;
  onBack: () => void;
}

export default function VideoDetail({ videoId, channelSlug, onBack }: VideoDetailProps) {
  const [video, setVideo] = useState<VideoDetailType | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"transcript" | "article">("article");
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    loadVideo();
  }, [videoId]);

  const loadVideo = async () => {
    try {
      setLoading(true);
      const data = await getVideoDetail(videoId, channelSlug);
      setVideo(data);
      // Auto-select tab based on what's available
      if (data.article) {
        setActiveTab("article");
      } else if (data.transcript) {
        setActiveTab("transcript");
      }
    } catch (error) {
      console.error("Failed to load video:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleTranscribe = async () => {
    if (!video) return;
    try {
      setProcessing(true);
      await transcribeSingle(videoId, channelSlug);
      await loadVideo();
    } catch (error) {
      alert(`Failed to transcribe: ${error}`);
    } finally {
      setProcessing(false);
    }
  };

  const handleGenerate = async () => {
    if (!video) return;
    try {
      setProcessing(true);
      await generateSingle(videoId, channelSlug);
      await loadVideo();
    } catch (error) {
      alert(`Failed to generate article: ${error}`);
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className={styles.loading}>
        <div className={styles.spinner}></div>
        <p>Loading video...</p>
      </div>
    );
  }

  if (!video) {
    return (
      <div className={styles.error}>
        <p>Video not found</p>
        <button onClick={onBack} className={styles.backButton}>
          ← Back to Videos
        </button>
      </div>
    );
  }

  const getStatusBadge = (status: string) => {
    const badges = {
      pending: { emoji: "⏳", label: "Pending", color: "#f59e0b" },
      captioned: { emoji: "📝", label: "Transcribed", color: "#3b82f6" },
      completed: { emoji: "✅", label: "Completed", color: "#10b981" },
      failed: { emoji: "❌", label: "Failed", color: "#ef4444" },
    };
    const badge = badges[status as keyof typeof badges] || badges.pending;
    return (
      <span className={styles.badge} style={{ borderColor: badge.color, color: badge.color }}>
        {badge.emoji} {badge.label}
      </span>
    );
  };

  return (
    <div className={styles.videoDetail}>
      <button onClick={onBack} className={styles.backButton}>
        ← Back to Videos
      </button>

      <div className={styles.header}>
        <h1>{video.title}</h1>
        <div className={styles.meta}>
          <span>{video.published_text}</span>
          <span>{video.view_count_text}</span>
          <span>{video.duration_text}</span>
          {getStatusBadge(video.status)}
        </div>
      </div>

      <div className={styles.layout}>
        {/* Video Player */}
        <div className={styles.player}>
          <iframe
            src={`https://www.youtube.com/embed/${videoId}`}
            title={video.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          ></iframe>
        </div>

        {/* Content Tabs */}
        <div className={styles.content}>
          <div className={styles.tabs}>
            <button
              className={activeTab === "article" ? styles.tabActive : ""}
              onClick={() => setActiveTab("article")}
            >
              📄 Article
            </button>
            <button
              className={activeTab === "transcript" ? styles.tabActive : ""}
              onClick={() => setActiveTab("transcript")}
            >
              📝 Transcript
            </button>
          </div>

          <div className={styles.tabContent}>
            {activeTab === "article" && (
              <div className={styles.article}>
                {video.article ? (
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    rehypePlugins={[rehypeHighlight, rehypeRaw]}
                  >
                    {video.article}
                  </ReactMarkdown>
                ) : (
                  <div className={styles.empty}>
                    <p>No article generated yet</p>
                    {video.transcript ? (
                      <button
                        onClick={handleGenerate}
                        disabled={processing}
                        className={styles.actionButton}
                      >
                        {processing ? "Generating..." : "✨ Generate Article"}
                      </button>
                    ) : (
                      <p className={styles.hint}>Transcribe the video first</p>
                    )}
                  </div>
                )}
              </div>
            )}

            {activeTab === "transcript" && (
              <div className={styles.transcript}>
                {video.transcript ? (
                  <pre>{video.transcript}</pre>
                ) : (
                  <div className={styles.empty}>
                    <p>No transcript available</p>
                    <button
                      onClick={handleTranscribe}
                      disabled={processing}
                      className={styles.actionButton}
                    >
                      {processing ? "Transcribing..." : "📝 Transcribe Video"}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
