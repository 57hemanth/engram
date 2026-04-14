"use client";

import { useState, useEffect } from "react";
import { 
  getVideos, 
  getVideoDetail, 
  transcribeSingle, 
  generateSingle,
  generateArticles,
  type Video, 
  type VideoListResponse, 
  type VideoDetail 
} from "@/lib/api";
import { 
  Search, 
  Filter, 
  CheckSquare, 
  Square, 
  FileText, 
  Sparkles, 
  Eye,
  RefreshCw,
  Loader2,
  X,
  ExternalLink,
  PlayCircle
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import rehypeRaw from "rehype-raw";
import styles from "./VideosSection.module.css";
import "highlight.js/styles/github-dark.css";

interface VideosSectionProps {
  channelSlug: string;
  onRefresh: () => void;
}

type ViewMode = "transcript" | "article";

export default function VideosSection({ channelSlug, onRefresh }: VideosSectionProps) {
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [selectedVideos, setSelectedVideos] = useState<Set<string>>(new Set());
  const [processingTranscript, setProcessingTranscript] = useState<Set<string>>(new Set());
  const [processingArticle, setProcessingArticle] = useState<Set<string>>(new Set());
  const [selectedVideo, setSelectedVideo] = useState<VideoDetail | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("article");
  const [loadingDetail, setLoadingDetail] = useState(false);

  useEffect(() => {
    loadVideos();
  }, [page, statusFilter, channelSlug]);

  const loadVideos = async () => {
    try {
      setLoading(true);
      const response: VideoListResponse = await getVideos(
        channelSlug,
        page,
        24,
        statusFilter || undefined,
        search || undefined
      );
      setVideos(response.videos);
      setTotalPages(response.total_pages);
    } catch (error) {
      console.error("Failed to load videos:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    loadVideos();
  };

  const toggleVideo = (videoId: string) => {
    const newSelected = new Set(selectedVideos);
    if (newSelected.has(videoId)) {
      newSelected.delete(videoId);
    } else {
      newSelected.add(videoId);
    }
    setSelectedVideos(newSelected);
  };

  const selectAll = () => {
    setSelectedVideos(new Set(videos.map(v => v.video_id)));
  };

  const clearSelection = () => {
    setSelectedVideos(new Set());
  };

  const handleViewDetail = async (videoId: string, mode: ViewMode) => {
    try {
      setLoadingDetail(true);
      setViewMode(mode);
      const detail = await getVideoDetail(videoId, channelSlug);
      setSelectedVideo(detail);
    } catch (error) {
      console.error("Failed to load detail:", error);
      alert("Failed to load video details");
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleViewTranscript = async (video: Video) => {
    if (!video.has_transcript) {
      // No transcript - start transcription
      if (confirm("This video hasn't been transcribed yet. Transcribe now?")) {
        await handleTranscribeSingle(video.video_id);
      }
    } else {
      // Has transcript - open modal
      await handleViewDetail(video.video_id, "transcript");
    }
  };

  const handleViewArticle = async (video: Video) => {
    if (!video.has_article) {
      // No article - check if has transcript first
      if (!video.has_transcript) {
        alert("Please transcribe this video first before generating an article.");
        return;
      }
      // Has transcript but no article - start generation
      if (confirm("This video hasn't been processed yet. Generate article now?")) {
        await handleGenerateSingle(video.video_id);
      }
    } else {
      // Has article - open modal
      await handleViewDetail(video.video_id, "article");
    }
  };

  const closeDetail = () => {
    setSelectedVideo(null);
  };

  const handleTranscribeSingle = async (videoId: string) => {
    try {
      setProcessingTranscript(prev => new Set(prev).add(videoId));
      await transcribeSingle(videoId, channelSlug);
      await loadVideos();
      onRefresh();
    } catch (error) {
      alert(`Failed to transcribe: ${error}`);
    } finally {
      setProcessingTranscript(prev => {
        const next = new Set(prev);
        next.delete(videoId);
        return next;
      });
    }
  };

  const handleGenerateSingle = async (videoId: string) => {
    try {
      setProcessingArticle(prev => new Set(prev).add(videoId));
      await generateSingle(videoId, channelSlug);
      await loadVideos();
      onRefresh();
    } catch (error) {
      alert(`Failed to generate: ${error}`);
    } finally {
      setProcessingArticle(prev => {
        const next = new Set(prev);
        next.delete(videoId);
        return next;
      });
    }
  };

  const handleBatchTranscribe = async () => {
    if (selectedVideos.size === 0) return;
    
    try {
      const selectedArray = Array.from(selectedVideos);
      let successCount = 0;
      
      for (const videoId of selectedArray) {
        try {
          setProcessingTranscript(prev => new Set(prev).add(videoId));
          await transcribeSingle(videoId, channelSlug);
          successCount++;
        } catch (error) {
          console.error(`Failed to transcribe ${videoId}:`, error);
        } finally {
          setProcessingTranscript(prev => {
            const next = new Set(prev);
            next.delete(videoId);
            return next;
          });
        }
      }
      
      alert(`Transcribed ${successCount} of ${selectedArray.length} videos`);
      clearSelection();
      await loadVideos();
      onRefresh();
    } catch (error) {
      alert(`Failed to transcribe: ${error}`);
    }
  };

  const handleBatchGenerate = async () => {
    if (selectedVideos.size === 0) return;
    
    try {
      await generateArticles(channelSlug, Array.from(selectedVideos));
      alert(`Added ${selectedVideos.size} videos to generation queue`);
      clearSelection();
      setTimeout(() => {
        loadVideos();
        onRefresh();
      }, 1000);
    } catch (error) {
      alert(`Failed to queue generation: ${error}`);
    }
  };

  const getStatusBadge = (status: string) => {
    const badges = {
      pending: { label: "Pending", color: "var(--warning)" },
      captioned: { label: "Transcribed", color: "var(--info)" },
      completed: { label: "Completed", color: "var(--success)" },
      failed: { label: "Failed", color: "var(--destructive)" },
    };
    const badge = badges[status as keyof typeof badges] || badges.pending;
    return (
      <span className={styles.badge} style={{ borderColor: `hsl(${badge.color})`, color: `hsl(${badge.color})` }}>
        {badge.label}
      </span>
    );
  };

  if (loading && videos.length === 0) {
    return (
      <div className={styles.loading}>
        <Loader2 className={styles.spinner} size={40} />
        <p>Loading videos...</p>
      </div>
    );
  }

  const canTranscribe = Array.from(selectedVideos).some(id => {
    const video = videos.find(v => v.video_id === id);
    return video && (video.status === "pending" || video.status === "failed");
  });

  const canGenerate = Array.from(selectedVideos).some(id => {
    const video = videos.find(v => v.video_id === id);
    return video && (video.status === "captioned" || video.status === "failed");
  });

  return (
    <div className={styles.videos}>
      <div className={styles.header}>
        <div>
          <h1>Videos</h1>
          <p>Manage videos, transcripts, and articles in one place</p>
        </div>
      </div>

      {/* Action Bar */}
      {selectedVideos.size > 0 && (
        <div className={styles.actionBar}>
          <div className={styles.actionInfo}>
            <CheckSquare size={20} />
            <span>{selectedVideos.size} selected</span>
          </div>
          <div className={styles.actionButtons}>
            {canTranscribe && (
              <button
                className={styles.btnPrimary}
                onClick={handleBatchTranscribe}
              >
                <FileText size={18} />
                Transcribe Selected
              </button>
            )}
            {canGenerate && (
              <button
                className={styles.btnSuccess}
                onClick={handleBatchGenerate}
              >
                <Sparkles size={18} />
                Generate Selected
              </button>
            )}
            <button
              className={styles.btnSecondary}
              onClick={clearSelection}
            >
              Clear Selection
            </button>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className={styles.filters}>
        <form onSubmit={handleSearch} className={styles.searchForm}>
          <Search size={18} className={styles.searchIcon} />
          <input
            type="text"
            placeholder="Search videos..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={styles.searchInput}
          />
          <button type="submit" className={styles.searchButton}>
            Search
          </button>
        </form>

        <div className={styles.filterGroup}>
          <Filter size={18} />
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className={styles.filterSelect}
          >
            <option value="">All Status</option>
            <option value="pending">Pending</option>
            <option value="captioned">Transcribed</option>
            <option value="completed">Completed</option>
            <option value="failed">Failed</option>
          </select>
        </div>

        <div className={styles.selectionActions}>
          <button onClick={selectAll} className={styles.btnSmall}>
            Select All ({videos.length})
          </button>
          {selectedVideos.size > 0 && (
            <button onClick={clearSelection} className={styles.btnSmall}>
              Clear ({selectedVideos.size})
            </button>
          )}
        </div>
      </div>

      {/* Video Grid */}
      {videos.length === 0 ? (
        <div className={styles.empty}>
          <p>No videos found. Fetch videos from the Overview section.</p>
        </div>
      ) : (
        <>
          <div className={styles.grid}>
            {videos.map((video) => {
              const isSelected = selectedVideos.has(video.video_id);
              const isProcessingTranscript = processingTranscript.has(video.video_id);
              const isProcessingArticle = processingArticle.has(video.video_id);
              
              return (
                <div
                  key={video.video_id}
                  className={`${styles.card} ${isSelected ? styles.cardSelected : ""}`}
                >
                  <button
                    className={styles.selectButton}
                    onClick={() => toggleVideo(video.video_id)}
                  >
                    {isSelected ? <CheckSquare size={20} /> : <Square size={20} />}
                  </button>
                  
                  <div className={styles.cardContent}>
                    <div className={styles.thumbnail}>
                      <img src={video.thumbnail_url} alt={video.title} />
                      <div className={styles.duration}>{video.duration_text}</div>
                    </div>
                    
                    <div className={styles.content}>
                      <h3 className={styles.title}>{video.title}</h3>
                      <div className={styles.meta}>
                        <span>{video.published_text}</span>
                        <span>{video.view_count_text}</span>
                      </div>
                      <div className={styles.status}>{getStatusBadge(video.status)}</div>
                      
                      {/* Action Buttons */}
                      <div className={styles.cardActions}>
                        <button
                          className={styles.btnCardAction}
                          onClick={() => handleViewTranscript(video)}
                          disabled={isProcessingTranscript}
                          title={video.has_transcript ? "View Transcript" : "Transcribe Video"}
                        >
                          {isProcessingTranscript ? <Loader2 size={16} className={styles.spinner} /> : <FileText size={16} />}
                          <span>Transcript</span>
                        </button>
                        <button
                          className={styles.btnCardAction}
                          onClick={() => handleViewArticle(video)}
                          disabled={isProcessingArticle}
                          title={video.has_article ? "Read Article" : "Generate Article"}
                        >
                          {isProcessingArticle ? <Loader2 size={16} className={styles.spinner} /> : <Eye size={16} />}
                          <span>Article</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className={styles.pagination}>
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className={styles.pageButton}
              >
                ← Previous
              </button>
              <span className={styles.pageInfo}>
                Page {page} of {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className={styles.pageButton}
              >
                Next →
              </button>
            </div>
          )}
        </>
      )}

      {/* Detail Modal */}
      {selectedVideo && (
        <div className={styles.modal} onClick={closeDetail}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2>{selectedVideo.title}</h2>
              <div className={styles.modalActions}>
                {viewMode === "article" && selectedVideo.transcript && (
                  <button
                    onClick={() => setViewMode("transcript")}
                    className={styles.btnSwitch}
                  >
                    <FileText size={18} />
                    View Transcript
                  </button>
                )}
                {viewMode === "transcript" && selectedVideo.article && (
                  <button
                    onClick={() => setViewMode("article")}
                    className={styles.btnSwitch}
                  >
                    <Eye size={18} />
                    View Article
                  </button>
                )}
                {/* Single Retry button based on current view */}
                {viewMode === "transcript" && selectedVideo.transcript && (
                  <button
                    onClick={async () => {
                      if (confirm("Retry transcription for this video?")) {
                        await handleTranscribeSingle(selectedVideo.video_id);
                      }
                    }}
                    className={styles.btnRetry}
                    title="Retry Transcription"
                    disabled={processingTranscript.has(selectedVideo.video_id)}
                  >
                    {processingTranscript.has(selectedVideo.video_id) ? (
                      <Loader2 size={18} className={styles.spinner} />
                    ) : (
                      <RefreshCw size={18} />
                    )}
                    Retry
                  </button>
                )}
                {viewMode === "article" && selectedVideo.article && (
                  <button
                    onClick={async () => {
                      if (confirm("Regenerate article for this video?")) {
                        await handleGenerateSingle(selectedVideo.video_id);
                      }
                    }}
                    className={styles.btnRetry}
                    title="Retry Article Generation"
                    disabled={processingArticle.has(selectedVideo.video_id)}
                  >
                    {processingArticle.has(selectedVideo.video_id) ? (
                      <Loader2 size={18} className={styles.spinner} />
                    ) : (
                      <RefreshCw size={18} />
                    )}
                    Retry
                  </button>
                )}
                <a
                  href={selectedVideo.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.btnLink}
                >
                  <ExternalLink size={18} />
                  Watch
                </a>
                <button onClick={closeDetail} className={styles.btnClose}>
                  <X size={20} />
                </button>
              </div>
            </div>
            
            <div className={styles.modalBody}>
              {loadingDetail ? (
                <div className={styles.modalLoading}>
                  <Loader2 className={styles.spinner} size={32} />
                  <p>Loading...</p>
                </div>
              ) : viewMode === "transcript" ? (
                <div className={styles.transcript}>
                  {selectedVideo.transcript ? (
                    <pre>{selectedVideo.transcript}</pre>
                  ) : (
                    <div className={styles.noContent}>
                      <p>No transcript available</p>
                    </div>
                  )}
                </div>
              ) : (
                <div className={styles.article}>
                  {selectedVideo.article ? (
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      rehypePlugins={[rehypeHighlight, rehypeRaw]}
                    >
                      {selectedVideo.article}
                    </ReactMarkdown>
                  ) : (
                    <div className={styles.noContent}>
                      <p>No article available</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
