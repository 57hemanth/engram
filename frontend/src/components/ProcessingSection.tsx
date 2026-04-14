"use client";

import { useState, useEffect } from "react";
import { getVideos, transcribeVideos, generateArticles, transcribeSingle, type Video, type VideoListResponse } from "@/lib/api";
import { Search, Filter, CheckSquare, Square, Sparkles, FileText, Loader2 } from "lucide-react";
import styles from "./ProcessingSection.module.css";

interface ProcessingSectionProps {
  channelSlug: string;
  onRefresh: () => void;
}

export default function ProcessingSection({ channelSlug, onRefresh }: ProcessingSectionProps) {
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("pending,captioned");
  const [selectedVideos, setSelectedVideos] = useState<Set<string>>(new Set());
  const [processing, setProcessing] = useState(false);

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

  const selectAllPending = () => {
    const pendingVideos = videos.filter(v => v.status === "pending");
    setSelectedVideos(new Set(pendingVideos.map(v => v.video_id)));
  };

  const selectAllCaptioned = () => {
    const captionedVideos = videos.filter(v => v.status === "captioned");
    setSelectedVideos(new Set(captionedVideos.map(v => v.video_id)));
  };

  const clearSelection = () => {
    setSelectedVideos(new Set());
  };

  const handleTranscribeAll = async () => {
    try {
      setProcessing(true);
      await transcribeVideos(channelSlug);
      alert("Transcription started for all pending videos");
      setTimeout(() => {
        loadVideos();
        onRefresh();
      }, 2000);
    } catch (error) {
      alert(`Failed to start transcription: ${error}`);
    } finally {
      setProcessing(false);
    }
  };

  const handleTranscribeSelected = async () => {
    if (selectedVideos.size === 0) return;
    
    try {
      setProcessing(true);
      const selectedArray = Array.from(selectedVideos);
      
      for (const videoId of selectedArray) {
        try {
          await transcribeSingle(videoId, channelSlug);
        } catch (error) {
          console.error(`Failed to transcribe ${videoId}:`, error);
        }
      }
      
      alert(`Transcribed ${selectedVideos.size} videos`);
      clearSelection();
      setTimeout(() => {
        loadVideos();
        onRefresh();
      }, 1000);
    } catch (error) {
      alert(`Failed to transcribe: ${error}`);
    } finally {
      setProcessing(false);
    }
  };

  const handleGenerate = async () => {
    if (selectedVideos.size === 0) return;
    
    try {
      setProcessing(true);
      await generateArticles(channelSlug, Array.from(selectedVideos));
      alert(`Added ${selectedVideos.size} videos to generation queue`);
      clearSelection();
      setTimeout(() => {
        loadVideos();
        onRefresh();
      }, 1000);
    } catch (error) {
      alert(`Failed to queue generation: ${error}`);
    } finally {
      setProcessing(false);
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

  const pendingVideos = videos.filter(v => v.status === "pending");
  const captionedVideos = videos.filter(v => v.status === "captioned");
  const selectedPending = Array.from(selectedVideos).filter(id => 
    videos.find(v => v.video_id === id)?.status === "pending"
  );
  const selectedCaptioned = Array.from(selectedVideos).filter(id => 
    videos.find(v => v.video_id === id)?.status === "captioned"
  );

  return (
    <div className={styles.processing}>
      <div className={styles.header}>
        <div>
          <h1>Processing</h1>
          <p>Transcribe videos and generate articles</p>
        </div>
      </div>

      {/* Action Bar */}
      <div className={styles.actionBar}>
        <div className={styles.actionButtons}>
          {pendingVideos.length > 0 && (
            <button
              className={styles.btnPrimary}
              onClick={handleTranscribeAll}
              disabled={processing}
            >
              <FileText size={18} />
              Transcribe All Pending ({pendingVideos.length})
            </button>
          )}
          
          {selectedPending.length > 0 && (
            <button
              className={styles.btnSecondary}
              onClick={handleTranscribeSelected}
              disabled={processing}
            >
              <FileText size={18} />
              Transcribe Selected ({selectedPending.length})
            </button>
          )}
          
          {selectedCaptioned.length > 0 && (
            <button
              className={styles.btnSuccess}
              onClick={handleGenerate}
              disabled={processing}
            >
              <Sparkles size={18} />
              Generate Selected ({selectedCaptioned.length})
            </button>
          )}
        </div>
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
            <option value="pending,captioned">Pending & Transcribed</option>
            <option value="pending">Pending Only</option>
            <option value="captioned">Transcribed Only</option>
            <option value="">All Status</option>
          </select>
        </div>

        <div className={styles.selectionActions}>
          {pendingVideos.length > 0 && (
            <button onClick={selectAllPending} className={styles.btnSmall}>
              Select Pending ({pendingVideos.length})
            </button>
          )}
          {captionedVideos.length > 0 && (
            <button onClick={selectAllCaptioned} className={styles.btnSmall}>
              Select Transcribed ({captionedVideos.length})
            </button>
          )}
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
          <p>No videos to process. Fetch videos from the Overview section.</p>
        </div>
      ) : (
        <>
          <div className={styles.grid}>
            {videos.map((video) => {
              const isSelected = selectedVideos.has(video.video_id);
              const canSelect = video.status === "pending" || video.status === "captioned";
              
              return (
                <div
                  key={video.video_id}
                  className={`${styles.card} ${isSelected ? styles.cardSelected : ""}`}
                >
                  {canSelect && (
                    <button
                      className={styles.selectButton}
                      onClick={() => toggleVideo(video.video_id)}
                    >
                      {isSelected ? <CheckSquare size={20} /> : <Square size={20} />}
                    </button>
                  )}
                  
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
