import { useEffect, useState } from "react";
import { fetchChannelVideos, getQueueStatus, clearQueue, cancelQueue, addChannel, deleteChannel, getChannels } from "@/lib/api";
import type { Stats, QueueStatus, Channel } from "@/lib/api";
import { PlayCircle, FileText, CheckCircle2, Clock, AlertCircle, Loader2, RefreshCw, Plus, Trash2, TrendingUp } from "lucide-react";
import styles from "./Overview.module.css";

interface OverviewProps {
  stats: Stats | null;
  progress: any | null;
  loading: boolean;
  onRefresh: () => void;
  channelSlug: string;
  onChannelChange: (slug: string) => void;
}

export default function Overview({
  stats,
  progress,
  loading,
  onRefresh,
  channelSlug,
  onChannelChange,
}: OverviewProps) {
  const [queueStatus, setQueueStatus] = useState<QueueStatus | null>(null);
  const [fetching, setFetching] = useState(false);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [showAddChannel, setShowAddChannel] = useState(false);
  const [newChannel, setNewChannel] = useState({ slug: "", url: "", handle: "" });

  useEffect(() => {
    loadQueueStatus();
    loadChannels();
    const interval = setInterval(loadQueueStatus, 2000);
    return () => clearInterval(interval);
  }, []);

  const loadQueueStatus = async () => {
    try {
      const status = await getQueueStatus();
      setQueueStatus(status);
    } catch (error) {
      console.error("Failed to load queue status:", error);
    }
  };

  const loadChannels = async () => {
    try {
      const response = await getChannels();
      setChannels(response.channels);
    } catch (error) {
      console.error("Failed to load channels:", error);
    }
  };

  const handleFetch = async () => {
    try {
      setFetching(true);
      await fetchChannelVideos(channelSlug);
      setTimeout(onRefresh, 2000);
    } catch (error) {
      console.error("Fetch failed:", error);
      alert(`Failed to fetch videos: ${error}`);
    } finally {
      setFetching(false);
    }
  };

  const handleClearQueue = async () => {
    try {
      await clearQueue();
      await loadQueueStatus();
    } catch (error) {
      alert(`Failed to clear queue: ${error}`);
    }
  };

  const handleCancelQueue = async () => {
    if (!confirm("Cancel all queued jobs?")) return;
    try {
      await cancelQueue();
      await loadQueueStatus();
    } catch (error) {
      alert(`Failed to cancel queue: ${error}`);
    }
  };

  const handleAddChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addChannel(newChannel.slug, newChannel.url, newChannel.handle);
      setNewChannel({ slug: "", url: "", handle: "" });
      setShowAddChannel(false);
      await loadChannels();
      onRefresh();
    } catch (error) {
      alert(`Failed to add channel: ${error}`);
    }
  };

  const handleDeleteChannel = async (slug: string) => {
    if (!confirm(`Delete channel "${slug}"?`)) return;
    try {
      await deleteChannel(slug);
      await loadChannels();
      if (channelSlug === slug) {
        onChannelChange("ai-dot-engineer");
      }
      onRefresh();
    } catch (error) {
      alert(`Failed to delete channel: ${error}`);
    }
  };

  if (loading) {
    return (
      <div className={styles.loading}>
        <Loader2 className={styles.spinner} size={40} />
        <p>Loading overview...</p>
      </div>
    );
  }

  const completionRate = stats?.total ? ((stats.completed / stats.total) * 100).toFixed(1) : "0";

  return (
    <div className={styles.overview}>
      {/* Header */}
      <div className={styles.header}>
        <div>
          <h1>Overview</h1>
          <p>Monitor your YouTube knowledge base</p>
        </div>
        <button onClick={onRefresh} className={styles.refreshButton}>
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Channel Selector */}
      <div className={styles.channelSection}>
        <div className={styles.channelHeader}>
          <h2>Channels</h2>
          <button onClick={() => setShowAddChannel(!showAddChannel)} className={styles.btnAdd}>
            <Plus size={16} />
            Add Channel
          </button>
        </div>

        {showAddChannel && (
          <form onSubmit={handleAddChannel} className={styles.addChannelForm}>
            <input
              type="text"
              placeholder="Slug (e.g., my-channel)"
              value={newChannel.slug}
              onChange={(e) => setNewChannel({ ...newChannel, slug: e.target.value })}
              required
              className={styles.input}
            />
            <input
              type="url"
              placeholder="URL (e.g., https://www.youtube.com/@channel)"
              value={newChannel.url}
              onChange={(e) => setNewChannel({ ...newChannel, url: e.target.value })}
              required
              className={styles.input}
            />
            <input
              type="text"
              placeholder="Handle (e.g., @channel)"
              value={newChannel.handle}
              onChange={(e) => setNewChannel({ ...newChannel, handle: e.target.value })}
              required
              className={styles.input}
            />
            <div className={styles.formActions}>
              <button type="submit" className={styles.btnPrimary}>Add</button>
              <button type="button" onClick={() => setShowAddChannel(false)} className={styles.btnSecondary}>
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className={styles.channelGrid}>
          {channels.map((channel) => (
            <div
              key={channel.slug}
              className={`${styles.channelCard} ${channelSlug === channel.slug ? styles.channelCardActive : ""}`}
              onClick={() => onChannelChange(channel.slug)}
            >
              <div className={styles.channelInfo}>
                <h3>{channel.handle}</h3>
                <p>{channel.stats.total} videos</p>
                <div className={styles.channelStats}>
                  <span className={styles.statBadge}>
                    <CheckCircle2 size={14} />
                    {channel.stats.completed}
                  </span>
                  <span className={styles.statBadge}>
                    <FileText size={14} />
                    {channel.stats.captioned}
                  </span>
                  <span className={styles.statBadge}>
                    <Clock size={14} />
                    {channel.stats.pending}
                  </span>
                </div>
              </div>
              {channel.slug !== "ai-dot-engineer" && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteChannel(channel.slug);
                  }}
                  className={styles.btnDelete}
                  title="Delete channel"
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Stats Overview */}
      <div className={styles.statsSection}>
        <h2>Current Channel: {channels.find(c => c.slug === channelSlug)?.handle || channelSlug}</h2>
        
        <div className={styles.statsGrid}>
          <div className={styles.statCard}>
            <div className={styles.statIcon} style={{ color: "hsl(var(--primary))" }}>
              <PlayCircle size={28} />
            </div>
            <div className={styles.statContent}>
              <div className={styles.statValue}>{stats?.total || 0}</div>
              <div className={styles.statLabel}>Total Videos</div>
            </div>
          </div>

          <div className={styles.statCard}>
            <div className={styles.statIcon} style={{ color: "hsl(var(--warning))" }}>
              <Clock size={28} />
            </div>
            <div className={styles.statContent}>
              <div className={styles.statValue}>{stats?.pending || 0}</div>
              <div className={styles.statLabel}>Pending</div>
            </div>
          </div>

          <div className={styles.statCard}>
            <div className={styles.statIcon} style={{ color: "hsl(var(--info))" }}>
              <FileText size={28} />
            </div>
            <div className={styles.statContent}>
              <div className={styles.statValue}>{stats?.captioned || 0}</div>
              <div className={styles.statLabel}>Transcribed</div>
            </div>
          </div>

          <div className={styles.statCard}>
            <div className={styles.statIcon} style={{ color: "hsl(var(--success))" }}>
              <CheckCircle2 size={28} />
            </div>
            <div className={styles.statContent}>
              <div className={styles.statValue}>{stats?.completed || 0}</div>
              <div className={styles.statLabel}>Completed</div>
            </div>
          </div>

          <div className={styles.statCard}>
            <div className={styles.statIcon} style={{ color: "hsl(var(--primary))" }}>
              <TrendingUp size={28} />
            </div>
            <div className={styles.statContent}>
              <div className={styles.statValue}>{completionRate}%</div>
              <div className={styles.statLabel}>Completion Rate</div>
            </div>
          </div>

          {(stats?.failed || 0) > 0 && (
            <div className={styles.statCard}>
              <div className={styles.statIcon} style={{ color: "hsl(var(--destructive))" }}>
                <AlertCircle size={28} />
              </div>
              <div className={styles.statContent}>
                <div className={styles.statValue}>{stats?.failed || 0}</div>
                <div className={styles.statLabel}>Failed</div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Queue Status */}
      {queueStatus && queueStatus.total > 0 && (
        <div className={styles.queueSection}>
          <div className={styles.queueHeader}>
            <h2>Article Generation Queue</h2>
            <div className={styles.queueActions}>
              <button onClick={handleClearQueue} className={styles.btnSecondary}>
                Clear Completed
              </button>
              {queueStatus.queued > 0 && (
                <button onClick={handleCancelQueue} className={styles.btnDestructive}>
                  Cancel All
                </button>
              )}
            </div>
          </div>

          <div className={styles.queueStats}>
            <div className={styles.queueStat}>
              <span className={styles.queueStatLabel}>Queued</span>
              <span className={styles.queueStatValue}>{queueStatus.queued}</span>
            </div>
            <div className={styles.queueStat}>
              <span className={styles.queueStatLabel}>Processing</span>
              <span className={styles.queueStatValue}>{queueStatus.processing}</span>
            </div>
            <div className={styles.queueStat}>
              <span className={styles.queueStatLabel}>Completed</span>
              <span className={styles.queueStatValue}>{queueStatus.completed}</span>
            </div>
            <div className={styles.queueStat}>
              <span className={styles.queueStatLabel}>Failed</span>
              <span className={styles.queueStatValue}>{queueStatus.failed}</span>
            </div>
          </div>

          {queueStatus.current_job && (
            <div className={styles.currentJob}>
              <Loader2 className={styles.jobSpinner} size={16} />
              <span>Processing: {queueStatus.current_job.title}</span>
            </div>
          )}

          {queueStatus.total > 0 && (
            <div className={styles.progressBar}>
              <div
                className={styles.progressFill}
                style={{
                  width: `${((queueStatus.completed + queueStatus.failed) / queueStatus.total) * 100}%`,
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* Quick Action */}
      <div className={styles.actionSection}>
        <h2>Quick Actions</h2>
        <button
          className={styles.fetchButton}
          onClick={handleFetch}
          disabled={fetching}
        >
          {fetching ? (
            <>
              <Loader2 className={styles.spinner} size={20} />
              Fetching...
            </>
          ) : (
            <>
              <PlayCircle size={20} />
              Fetch Latest Videos
            </>
          )}
        </button>
        <p className={styles.actionHint}>
          Go to Videos section to transcribe and generate articles
        </p>
      </div>

      {stats?.last_fetched && (
        <div className={styles.lastUpdated}>
          Last fetched: {new Date(stats.last_fetched).toLocaleString()}
        </div>
      )}
    </div>
  );
}
