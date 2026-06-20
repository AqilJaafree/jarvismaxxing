"use client";
export function SessionPanel({ mandate }: { mandate: any }) {
  if (!mandate) return <p>No active session. Verify your voice to begin.</p>;
  return (
    <div style={{ border: "1px solid #ddd", borderRadius: 8, padding: 12 }}>
      <strong>Session mandate</strong>
      <div>Budget: ${mandate.budgetUsd} · Spent: ${mandate.spentUsd}</div>
      <div>Categories: {mandate.categories.join(", ")}</div>
      <div>Voice score: {mandate.voiceScore?.toFixed?.(2)}</div>
      <div>Expires: {new Date(mandate.expiresAt).toLocaleTimeString()}</div>
    </div>
  );
}
