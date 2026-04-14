"use client";

import { useState, useEffect } from "react";
import Sidebar from "@/components/Sidebar";
import Overview from "@/components/Overview";
import VideosSection from "@/components/VideosSection";
import { getChannels, getStats, connectProgress, type ProgressState } from "@/lib/api";
import type { Channel, Stats } from "@/lib/api";
import styles from "./page.module.css";

type View = "overview" | "videos";

export default function Home() {
  const [view, setView] = useState<View>("overview");
  const [channels, setChannels] = useState<Channel[]>([]);
  const [currentChannel, setCurrentChannel] = useState<string>("ai-dot-engineer");
  const [stats, setStats] = useState<Stats | null>(null);
  const [progress, setProgress] = useState<ProgressState | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, [currentChannel]);

  useEffect(() => {
    const es = connectProgress((data) => {
      setProgress(data);
      if (!data.active && progress?.active) {
        loadData();
      }
    });

    return () => es.close();
  }, [progress?.active]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [channelsRes, statsRes] = await Promise.all([
        getChannels(),
        getStats(currentChannel),
      ]);
      setChannels(channelsRes.channels);
      setStats(statsRes);
    } catch (error) {
      console.error("Failed to load data:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.app}>
      <Sidebar currentView={view} onViewChange={setView} />
      
      <main className={styles.main}>
        <div className={styles.content}>
          {view === "overview" && (
            <Overview
              stats={stats}
              progress={progress}
              loading={loading}
              onRefresh={loadData}
              channelSlug={currentChannel}
              onChannelChange={setCurrentChannel}
            />
          )}

          {view === "videos" && (
            <VideosSection
              channelSlug={currentChannel}
              onRefresh={loadData}
            />
          )}
        </div>
      </main>
    </div>
  );
}
