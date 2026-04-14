"use client";

import { useState, useEffect } from "react";
import { getVideos, generateArticles, type Video, type VideoListResponse } from "@/lib/api";
import { Search, Filter, CheckSquare, Square, Sparkles } from "lucide-react";
import styles from "./VideoList.module.css";

interface VideoListProps {
  channelSlug: string;
  onViewVideo: (videoId: string) => void;
}

export default function VideoList({ channelSlug, onViewVideo }: VideoListProps) {
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [selectedVideos, setSelectedVideos] = useState<Set<string>>(new Set());
  const [generating, setGenerating] = useState(false);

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
    const captionedVideos = videos.filter(v => v.status === "captioned");
    setSelectedVideos(new Set(captionedVideos.map(v => v.video_id)));
  };

  const clearSelection = () => {
    setSelectedVideos(new Set());
  };

  const handleGenerate = async () => {
    if (selectedVideos.size === 0) return;
    
    try {
      setGenerating(true);
      await generateArticles(channelSlug, Array.from(selectedVideos));
      alert(`Added ${selectedVideos.size} videos to generation queue`);
      clearSelection();
      setTimeout(loadVideos, 1000);
    } catch (error) {
      alert(`Failed to queue generation: ${error}`);
    } finally {
      setGenerating(false);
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
        <div className={styles.spinner}></div>
        <p>Loading videos...</p>
      </div>
    );
  }

  const captionedVideos = videos.filter(v => v.status === "captioned");
  const canGenerate = selectedVideos.size > 0;

  return (
    <div className={styles.videoList}>
      <div className={styles.header}>
        <div>
          <h2>Video Library</h2>
          <p>Browse and generate articles from transcribed videos</p>
        </div>
        {selectedVideos.size > 0 && (
          <button
            className={styles.generateButton}
            onClick={handleGenerate}
            disabled={generating}
          >
            <Sparkles size={20} />
            Generate {selectedVideos.size} Article{selectedVideos.size > 1 ? "s" : ""}
          </button>
        )}
      </div>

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

        {captionedVideos.length > 0 && (
          <div className={styles.selectionActions}>
            <button onClick={selectAll} className={styles.btnSecondary}>
              Select All Transcribed ({captionedVideos.length})
            </button>
            {selectedVideos.size > 0 && (
              <button onClick={clearSelection} className={styles.btnSecondary}>
                Clear ({selectedVideos.size})
              </button>
            )}
          </div>
        )}
      </div>

      {/* Video Grid */}
      {videos.length === 0 ? (
        <div className={styles.empty}>
          <p>No videos found. Try fetching videos from the dashboard.</p>
        </div>
      ) : (
        <>
          <div className={styles.grid}>
            {videos.map((video) => {
              const isSelected = selectedVideos.has(video.video_id);
              const canSelect = video.status === "captioned";
              
              return (
                <div
                  key={video.video_id}
                  className={`${styles.card} ${isSelected ? styles.cardSelected : ""}`}
                >
                  {canSelect && (
                    <button
                      className={styles.selectButton}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleVideo(video.video_id);
                      }}
                    >
                      {isSelected ? <CheckSquare size={20} /> : <Square size={20} />}
                    </button>
                  )}
                  
                  <div
                    className={styles.cardContent}
                    onClick={() => onViewVideo(video.video_id)}
                  >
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
    </div>
  );
}
