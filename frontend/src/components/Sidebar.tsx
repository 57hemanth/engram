import { LayoutDashboard, PlayCircle } from "lucide-react";
import Image from "next/image";
import styles from "./Sidebar.module.css";

interface SidebarProps {
  currentView: string;
  onViewChange: (view: "overview" | "videos") => void;
}

export default function Sidebar({ currentView, onViewChange }: SidebarProps) {
  const menuItems = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "videos", label: "Videos", icon: PlayCircle },
  ];

  return (
    <aside className={styles.sidebar}>
      <div className={styles.header}>
        <Image src="/logo.png" alt="Engram Logo" width={40} height={40} className={styles.logo} />
        <h1 className={styles.title}>Engram</h1>
        <p className={styles.subtitle}>Knowledge Base</p>
      </div>

      <nav className={styles.nav}>
        {menuItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              className={`${styles.navItem} ${currentView === item.id ? styles.navItemActive : ""}`}
              onClick={() => onViewChange(item.id as any)}
            >
              <Icon size={20} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className={styles.footer}>
        <p className={styles.footerText}>v2.0.0</p>
      </div>
    </aside>
  );
}
