import { NextRequest, NextResponse } from "next/server";
import { mintMandate } from "@/lib/mandate";
import { setMandate } from "@/lib/session";

const VOICE_URL = process.env.VOICE_URL ?? "http://localhost:8000";

export async function POST(req: NextRequest) {
  const form = await req.formData();
  const proxied = new FormData();
  proxied.append("audio", form.get("audio") as Blob);

  const r = await fetch(`${VOICE_URL}/verify`, { method: "POST", body: proxied });
  const v = await r.json();
  if (!v.verified)
    return NextResponse.json({ verified: false, score: v.score }, { status: 401 });

  const mandate = mintMandate({
    budgetUsd: 5,
    categories: ["water", "bus", "coffee", "parking"],
    ttlMs: 600_000,
    voiceScore: v.score,
  });
  setMandate(mandate);
  return NextResponse.json({ verified: true, mandate });
}
