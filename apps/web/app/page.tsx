"use client";
import { useState } from "react";
import { MicButton } from "@/components/MicButton";
import { SessionPanel } from "@/components/SessionPanel";
import { AuditLog } from "@/components/AuditLog";

export default function Home() {
  const [mandate, setMandate] = useState<any>(null);
  const [audit, setAudit] = useState<any[]>([]);
  const [status, setStatus] = useState("");

  async function verify(audio: Blob) {
    setStatus("Verifying voice…");
    const fd = new FormData();
    fd.append("audio", audio, "v.wav");
    const r = await fetch("/api/verify", { method: "POST", body: fd });
    const j = await r.json();
    if (!j.verified) return setStatus(`❌ Voice not verified (score ${j.score?.toFixed?.(2)})`);
    setMandate(j.mandate);
    setStatus("✅ Verified — session open");
    const t = new FormData();
    t.append("audio", audio, "v.wav");
    const tr = await fetch("/api/transcribe", { method: "POST", body: t }).catch(() => null);
    const transcript = tr ? (await tr.json()).text : "buy some water";
    await purchase(transcript, j.mandate);
  }

  async function purchase(transcript: string, m: any) {
    setStatus(`Purchasing: "${transcript}"…`);
    const r = await fetch("/api/purchase", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transcript }),
    });
    const j = await r.json();
    if (!j.ok) return setStatus(`❌ ${j.reason}`);
    setMandate({ ...m, spentUsd: (m.spentUsd ?? 0) + j.amountUsd });
    setAudit(j.audit ?? []);
    setStatus(`✅ Bought ${j.merchant} for $${j.amountUsd} — no wallet popup`);
  }

  return (
    <main style={{ maxWidth: 640, margin: "3rem auto", fontFamily: "system-ui" }}>
      <h1>jarvismaxxing</h1>
      <p>Voice-authorized agentic payments on Solana devnet.</p>
      <MicButton label="Speak to Jarvis" onAudio={verify} />
      <p>{status}</p>
      <SessionPanel mandate={mandate} />
      <AuditLog entries={audit} />
    </main>
  );
}
