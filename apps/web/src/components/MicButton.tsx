"use client";
import { useRecorder } from "@/lib/useRecorder";

export function MicButton({ onAudio, label }: { onAudio: (b: Blob) => void; label: string }) {
  const { recording, start, stop } = useRecorder();
  return (
    <button
      onClick={async () => (recording ? onAudio(await stop()) : start())}
      style={{ padding: "1rem 2rem", borderRadius: 999, fontSize: 18,
               background: recording ? "#c0392b" : "#2d6cdf", color: "white" }}
    >
      {recording ? "● Listening… (tap to stop)" : `🎤 ${label}`}
    </button>
  );
}
