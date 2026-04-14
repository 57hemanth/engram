"use client";

import { useState, useEffect } from "react";
import { getVideos, getVideoDetail, type Video, type VideoListResponse, type VideoDetail } from "@/lib/api";
import { Search, Filter, BookOpen, X, ExternalLink, Loader2 } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import rehypeRaw from "rehype-raw";
import styles from "./LibrarySection.module.css";
import "highlight.js/styles/github-dark.css";

interface LibrarySectionProps {
  channelSlug: string;
}

export default function LibrarySection({ channelSlug }: LibrarySectionProps) {
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [selectedVideo, setSelectedVideo] = useState<VideoDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  useEffect(() => {
    loadVideos();
  }, [page, channelSlug]);

  const loadVideos = async () => {
    try {
      setLoading(true);
      const response: VideoListResponse = await getVideos(
        channelSlug,
        page,
        24,
        "completed",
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

  const handleViewArticle = async (videoId: string) => {
    try {
      setLoadingDetail(true);
      const detail = await getVideoDetail(videoId, channelSlug);
      setSelectedVideo(detail);
    } catch (error) {
      console.error("Failed to load article:", error);
      alert("Failed to load article");
    } finally {
      setLoadingDetail(false);
    }
  };

  const closeArticle = () => {
    setSelectedVideo(null);
  };

  if (loading && videos.length === 0) {
    return (
      <div className={styles.loading}>
        <Loader2 className={styles.spinner} size={40} />
        <p>Loading library...</p>
      </div>
    );
  }

  return (
    <div className={styles.library}>
      <div className={styles.header}>
        <div>
          <h1>Library</h1>
          <p>Browse and read generated articles</p>
        </div>
      </div>

      {/* Search */}
      <div className={styles.filters}>
        <form onSubmit={handleSearch} className={styles.searchForm}>
          <Search size={18} className={styles.searchIcon} />
          <input
            type="text"
            placeholder="Search articles..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={styles.searchInput}
          />
          <button type="submit" className={styles.searchButton}>
            Search
          </button>
        </form>
      </div>

      {/* Article Grid */}
      {videos.length === 0 ? (
        <div className={styles.empty}>
          <BookOpen size={48} />
          <p>No articles yet. Generate articles from the Processing section.</p>
        </div>
      ) : (
        <>
          <div className={styles.grid}>
            {videos.map((video) => (
              <div
                key={video.video_id}
                className={styles.card}
                onClick={() => handleViewArticle(video.video_id)}
              >
                <div className={styles.thumbnail}>
                  <img src={video.thumbnail_url} alt={video.title} />
                  <div className={styles.overlay}>
                    <BookOpen size={32} />
                  </div>
                </div>
                <div className={styles.content}>
                  <h3 className={styles.title}>{video.title}</h3>
                  <div className={styles.meta}>
                    <span>{video.published_text}</span>
                    <span>{video.view_count_text}</span>
                  </div>
                </div>
              </div>
            ))}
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

      {/* Article Modal */}
      {selectedVideo && (
        <div className={styles.modal} onClick={closeArticle}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2>{selectedVideo.title}</h2>
              <div className={styles.modalActions}>
                <a
                  href={selectedVideo.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.btnLink}
                >
                  <ExternalLink size={18} />
                  Watch Video
                </a>
                <button onClick={closeArticle} className={styles.btnClose}>
                  <X size={20} />
                </button>
              </div>
            </div>
            
            <div className={styles.modalBody}>
              {loadingDetail ? (
                <div className={styles.modalLoading}>
                  <Loader2 className={styles.spinner} size={32} />
                  <p>Loading article...</p>
                </div>
              ) : selectedVideo.article ? (
                <div className={styles.article}>
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    rehypePlugins={[rehypeHighlight, rehypeRaw]}
                  >
                    {selectedVideo.article}
                  </ReactMarkdown>
                </div>
              ) : (
                <div className={styles.noArticle}>
                  <p>No article available</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
