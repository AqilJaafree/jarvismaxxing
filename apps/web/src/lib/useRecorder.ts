"use client";
import { useRef, useState } from "react";

export function useRecorder() {
  const [recording, setRecording] = useState(false);
  const chunks = useRef<Blob[]>([]);
  const rec = useRef<MediaRecorder | null>(null);

  async function start() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    chunks.current = [];
    rec.current = new MediaRecorder(stream);
    rec.current.ondataavailable = (e) => chunks.current.push(e.data);
    rec.current.start();
    setRecording(true);
  }

  function stop(): Promise<Blob> {
    return new Promise((resolve) => {
      const r = rec.current!;
      r.onstop = () => resolve(new Blob(chunks.current, { type: "audio/wav" }));
      r.stop();
      setRecording(false);
    });
  }

  return { recording, start, stop };
}
