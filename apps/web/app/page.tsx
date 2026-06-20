"use client";
import { useRef, useState } from "react";
import { MicButton } from "@/components/MicButton";
import { SessionPanel } from "@/components/SessionPanel";
import { AuditLog } from "@/components/AuditLog";
import styles from "@/styles/jarvis.module.css";

export default function Home() {
  const [enrolled, setEnrolled] = useState(false);
  const [enrollCount, setEnrollCount] = useState(0);
  const [mandate, setMandate] = useState<any>(null);
  const [audit, setAudit] = useState<any[]>([]);
  const [status, setStatus] = useState("");
  const enrollSamples = useRef<Blob[]>([]);

  async function enroll(audio: Blob) {
    const newCount = enrollCount + 1;
    enrollSamples.current.push(audio);
    setEnrollCount(newCount);

    if (newCount < 3) {
      setStatus(`Sample ${newCount}/3 recorded. Record ${4 - newCount} more.`);
      return;
    }

    setStatus("Finalizing enrollment...");
    const fd = new FormData();
    enrollSamples.current.forEach((blob, i) => fd.append("samples", blob, `sample-${i + 1}.wav`));
    const r = await fetch("/api/enroll", { method: "POST", body: fd });
    const j = await r.json();
    if (!j.enrolled) return setStatus("❌ Enrollment failed");
    setEnrolled(true);
    enrollSamples.current = [];
    setEnrollCount(0);
    setStatus("✅ Voice enrolled! Now say 'buy some water'");
  }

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
    setStatus(`Preparing payment: "${transcript}"…`);
    const r = await fetch("/api/purchase", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transcript }),
    });
    const j = await r.json();
    if (!j.ok) return setStatus(`❌ ${j.reason}${j.message ? `: ${j.message}` : ""}`);

    setMandate({ ...m, spentUsd: (m.spentUsd ?? 0) + j.amountUsd });
    setAudit(j.audit ?? []);
    setStatus(`✅ Bought ${j.merchant} for $${j.amountUsd} — confirmed (${j.txSig.slice(0, 8)}…)`);
  }

  return (
    <main className={styles.shell}>
      <div className={styles.header}>
        <span className={styles.title}>J.A.R.V.I.S.</span>
      </div>
      <span className={styles.subtitle}>Voice-authorized agentic payments · x402 sandbox</span>

      {!enrolled ? (
        <MicButton label={`Enroll voice (${enrollCount}/3)`} onAudio={enroll} />
      ) : (
        <MicButton label="Speak to Jarvis" onAudio={verify} />
      )}

      <div className={styles.statusLine}>{status}</div>

      <div className={styles.grid}>
        <SessionPanel mandate={mandate} />
        <AuditLog entries={audit} />
      </div>
    </main>
  );
}
