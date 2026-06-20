"use client";
import { useRef, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { MicButton } from "@/components/MicButton";
import { SessionPanel } from "@/components/SessionPanel";
import { AuditLog } from "@/components/AuditLog";

export default function Home() {
  const wallet = useWallet();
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
    if (!j.ok) return setStatus(`❌ ${j.reason}`);

    // Solana Pay: open payment request URL in new tab
    if (j.paymentUrl) {
      setStatus(`🔌 Waiting for wallet approval... (payment URL opened in new tab)`);
      window.open(j.paymentUrl, "_blank");
    }

    setMandate({ ...m, spentUsd: (m.spentUsd ?? 0) + j.amountUsd });
    setAudit(j.audit ?? []);
    setStatus(`✅ Bought ${j.merchant} for $${j.amountUsd} — approve in your wallet`);
  }

  return (
    <main style={{ maxWidth: 640, margin: "3rem auto", fontFamily: "system-ui" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "2rem" }}>
        <h1>jarvismaxxing</h1>
        <WalletMultiButton />
      </div>
      <p>Voice-authorized agentic payments on Solana devnet.</p>
      {!wallet.connected ? (
        <p style={{ color: "#c0392b", fontWeight: "bold" }}>🔌 Connect your wallet to start</p>
      ) : !enrolled ? (
        <MicButton label={`Enroll voice (${enrollCount}/3)`} onAudio={enroll} />
      ) : (
        <MicButton label="Speak to Jarvis" onAudio={verify} />
      )}
      <p>{status}</p>
      <SessionPanel mandate={mandate} />
      <AuditLog entries={audit} />
    </main>
  );
}
