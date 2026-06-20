"use client";
import { useRef, useState } from "react";
import { MicButton } from "@/components/MicButton";
import { SessionPanel } from "@/components/SessionPanel";
import { AuditLog } from "@/components/AuditLog";
import { playConfirm, playError, playArbitrage } from "@/lib/sound";
import styles from "@/styles/jarvis.module.css";

function getBrowserLocation(): Promise<GeolocationCoordinates | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(pos.coords),
      () => resolve(null),
      { timeout: 3000 }
    );
  });
}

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
    if (!j.enrolled) {
      playError();
      return setStatus("Voice enrollment failed. Try again.");
    }
    setEnrolled(true);
    enrollSamples.current = [];
    setEnrollCount(0);
    playConfirm();
    setStatus("Voice enrolled. Say 'buy some water' or 'get me a coffee'.");
  }

  async function verify(audio: Blob) {
    setStatus("Verifying voice…");
    const fd = new FormData();
    fd.append("audio", audio, "v.wav");
    const r = await fetch("/api/verify", { method: "POST", body: fd });
    const j = await r.json();
    if (!j.verified) {
      playError();
      return setStatus(`Voice not verified (score ${j.score?.toFixed?.(2)}). Try again.`);
    }
    setMandate(j.mandate);
    setStatus("Voice verified — session open. Processing…");
    const t = new FormData();
    t.append("audio", audio, "v.wav");
    const tr = await fetch("/api/transcribe", { method: "POST", body: t }).catch(() => null);
    const transcript = tr ? (await tr.json()).text : "buy some water";
    await purchase(transcript, j.mandate);
  }

  async function purchase(transcript: string, m: any) {
    setStatus(`Processing: "${transcript}"…`);

    // Grab browser location for geo-arbitrage (best-effort, non-blocking)
    const coords = await getBrowserLocation();
    const body: any = { transcript };
    if (coords) {
      body.lat = coords.latitude;
      body.lng = coords.longitude;
    }

    const r = await fetch("/api/purchase", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const j = await r.json();
    if (!j.ok) {
      playError();
      return setStatus(`${j.reason}${j.message ? `: ${j.message}` : ""}`);
    }

    setMandate({ ...m, spentUsd: (m.spentUsd ?? 0) + j.amountUsd });
    setAudit(j.audit ?? []);

    if (j.arbitrageSaved && j.arbitrageSaved > 0) {
      playArbitrage();
      setStatus(`Bought ${j.merchant} for $${j.amountUsd} — saved $${j.arbitrageSaved.toFixed(2)} vs next-cheapest (${j.txSig.slice(0, 8)}…)`);
    } else {
      playConfirm();
      setStatus(`Bought ${j.merchant} for $${j.amountUsd} — confirmed (${j.txSig.slice(0, 8)}…)`);
    }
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
