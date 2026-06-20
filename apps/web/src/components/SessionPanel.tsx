"use client";
import styles from "@/styles/jarvis.module.css";

export function SessionPanel({ mandate }: { mandate: any }) {
  if (!mandate) {
    return (
      <div className={styles.panel}>
        <span className={styles.panelTitle}>Session Mandate</span>
        <div className={styles.panelEmpty}>No active session. Verify your voice to begin.</div>
      </div>
    );
  }

  const pct = Math.min(100, (mandate.spentUsd / mandate.budgetUsd) * 100);

  return (
    <div className={styles.panel}>
      <span className={styles.panelTitle}>Session Mandate</span>
      <div className={styles.statRow}><span>Budget</span><span>${mandate.budgetUsd.toFixed(2)}</span></div>
      <div className={styles.statRow}><span>Spent</span><span>${mandate.spentUsd.toFixed(2)}</span></div>
      <div className={styles.barTrack}>
        <div className={styles.barFill} style={{ width: `${pct}%` }} />
      </div>
      <div className={styles.statRow}><span>Categories</span><span>{mandate.categories.join(", ")}</span></div>
      <div className={styles.statRow}><span>Voice score</span><span>{mandate.voiceScore?.toFixed?.(2)}</span></div>
      <div className={styles.statRow}><span>Expires</span><span>{new Date(mandate.expiresAt).toLocaleTimeString()}</span></div>
    </div>
  );
}
