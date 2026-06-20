"use client";
export function AuditLog({ entries }: { entries: any[] }) {
  return (
    <div>
      <strong>📜 Audit log</strong>
      <ul>
        {entries.map((e, i) => (
          <li key={i}>{e.at}: {e.item} ${e.amountUsd} → {e.txSig.slice(0, 8)}…</li>
        ))}
      </ul>
    </div>
  );
}
