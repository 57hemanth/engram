import { useEffect, useState } from "react";
import { fetchChannelVideos, transcribeVideos, getQueueStatus, clearQueue, cancelQueue } from "@/lib/api";
import type { Stats, QueueStatus } from "@/lib/api";
import { PlayCircle, FileText, CheckCircle2, Clock, AlertCircle, Loader2 } from "lucide-react";
import styles from "./Dashboard.module.css";

interface DashboardProps {
  stats: Stats | null;
  progress: any | null;
  loading: boolean;
  onRefresh: () => void;
  onViewVideos: () => void;
  channelSlug: string;
}

export default function Dashboard({
  stats,
  progress,
  loading,
  onRefresh,
  onViewVideos,
  channelSlug,
}: DashboardProps) {
  const [queueStatus, setQueueStatus] = useState<QueueStatus | null>(null);

  useEffect(() => {
    loadQueueStatus();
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

  const handleFetch = async () => {
    try {
      await fetchChannelVideos(channelSlug);
      setTimeout(onRefresh, 2000);
    } catch (error) {
      console.error("Fetch failed:", error);
      alert(`Failed to fetch videos: ${error}`);
    }
  };

  const handleTranscribe = async () => {
    try {
      await transcribeVideos(channelSlug);
      setTimeout(onRefresh, 2000);
    } catch (error) {
      console.error("Transcribe failed:", error);
      alert(`Failed to start transcription: ${error}`);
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

  if (loading) {
    return (
      <div className={styles.loading}>
        <Loader2 className={styles.spinner} size={40} />
        <p>Loading dashboard...</p>
      </div>
    );
  }

  const isProcessing = progress?.active || queueStatus?.is_processing || false;

  return (
    <div className={styles.dashboard}>
      <div className={styles.hero}>
        <h2>Dashboard</h2>
        <p>Monitor and manage your YouTube knowledge base</p>
      </div>

      {/* Stats Grid */}
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ color: "hsl(var(--primary))" }}>
            <PlayCircle size={32} />
          </div>
          <div className={styles.statContent}>
            <div className={styles.statValue}>{stats?.total || 0}</div>
            <div className={styles.statLabel}>Total Videos</div>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ color: "hsl(var(--warning))" }}>
            <Clock size={32} />
          </div>
          <div className={styles.statContent}>
            <div className={styles.statValue}>{stats?.pending || 0}</div>
            <div className={styles.statLabel}>Pending</div>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ color: "hsl(var(--info))" }}>
            <FileText size={32} />
          </div>
          <div className={styles.statContent}>
            <div className={styles.statValue}>{stats?.captioned || 0}</div>
            <div className={styles.statLabel}>Transcribed</div>
          </div>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statIcon} style={{ color: "hsl(var(--success))" }}>
            <CheckCircle2 size={32} />
          </div>
          <div className={styles.statContent}>
            <div className={styles.statValue}>{stats?.completed || 0}</div>
            <div className={styles.statLabel}>Completed</div>
          </div>
        </div>

        {(stats?.failed || 0) > 0 && (
          <div className={styles.statCard}>
            <div className={styles.statIcon} style={{ color: "hsl(var(--destructive))" }}>
              <AlertCircle size={32} />
            </div>
            <div className={styles.statContent}>
              <div className={styles.statValue}>{stats?.failed || 0}</div>
              <div className={styles.statLabel}>Failed</div>
            </div>
          </div>
        )}
      </div>

      {/* Queue Status */}
      {queueStatus && queueStatus.total > 0 && (
        <div className={styles.queueSection}>
          <div className={styles.queueHeader}>
            <h3>Article Generation Queue</h3>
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
              <span className={styles.queueStatLabel}>Queued:</span>
              <span className={styles.queueStatValue}>{queueStatus.queued}</span>
            </div>
            <div className={styles.queueStat}>
              <span className={styles.queueStatLabel}>Processing:</span>
              <span className={styles.queueStatValue}>{queueStatus.processing}</span>
            </div>
            <div className={styles.queueStat}>
              <span className={styles.queueStatLabel}>Completed:</span>
              <span className={styles.queueStatValue}>{queueStatus.completed}</span>
            </div>
            <div className={styles.queueStat}>
              <span className={styles.queueStatLabel}>Failed:</span>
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

      {/* Actions */}
      <div className={styles.actions}>
        <h3>Quick Actions</h3>
        <div className={styles.actionGrid}>
          <button
            className={styles.actionButton}
            onClick={handleFetch}
            disabled={isProcessing}
          >
            <PlayCircle size={24} />
            <div>
              <div className={styles.actionTitle}>Fetch Videos</div>
              <div className={styles.actionDesc}>Get latest videos from channel</div>
            </div>
          </button>

          <button
            className={styles.actionButton}
            onClick={handleTranscribe}
            disabled={isProcessing || (stats?.pending || 0) === 0}
          >
            <FileText size={24} />
            <div>
              <div className={styles.actionTitle}>Transcribe</div>
              <div className={styles.actionDesc}>
                Extract transcripts ({stats?.pending || 0} pending)
              </div>
            </div>
          </button>

          <button className={styles.actionButton} onClick={onViewVideos}>
            <CheckCircle2 size={24} />
            <div>
              <div className={styles.actionTitle}>Browse Videos</div>
              <div className={styles.actionDesc}>View and generate articles</div>
            </div>
          </button>
        </div>
      </div>

      {stats?.last_fetched && (
        <div className={styles.lastUpdated}>
          Last fetched: {new Date(stats.last_fetched).toLocaleString()}
        </div>
      )}
    </div>
  );
}
