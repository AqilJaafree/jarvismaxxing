"use client";
import { useRecorder } from "@/lib/useRecorder";
import { playBootOnce, playListenStart, playListenStop } from "@/lib/sound";
import styles from "@/styles/jarvis.module.css";

export function MicButton({ onAudio, label }: { onAudio: (b: Blob) => void; label: string }) {
  const { recording, start, stop } = useRecorder();

  async function handleClick() {
    playBootOnce();
    if (recording) {
      playListenStop();
      onAudio(await stop());
    } else {
      playListenStart();
      start();
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.75rem" }}>
      <div className={styles.core}>
        <div className={`${styles.ring} ${styles.ringOuter}`} />
        <div className={`${styles.ring} ${styles.ringMid}`} />
        <div className={`${styles.pulse} ${recording ? styles.pulseActive : ""}`} />
        <button
          onClick={handleClick}
          className={`${styles.micButton} ${recording ? styles.micButtonActive : ""}`}
          aria-label={label}
        >
          {recording ? "●" : "🎤"}
        </button>
      </div>
      <div className={styles.micLabel}>{recording ? "Listening… tap to stop" : label}</div>
    </div>
  );
}
