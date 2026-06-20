"use client";
import styles from "@/styles/jarvis.module.css";

export function AuditLog({ entries }: { entries: any[] }) {
  return (
    <div className={styles.panel}>
      <span className={styles.panelTitle}>Audit Log</span>
      {entries.length === 0 ? (
        <div className={styles.panelEmpty}>No transactions yet.</div>
      ) : (
        <ul className={styles.logList}>
          {entries.map((e, i) => (
            <li key={i} className={styles.logEntry}>
              <span className={styles.logTime}>{new Date(e.at).toLocaleTimeString()}</span>
              {e.item} · ${e.amountUsd} → {e.txSig.slice(0, 8)}…
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
