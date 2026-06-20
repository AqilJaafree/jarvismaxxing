import { NextRequest, NextResponse } from "next/server";

const VOICE_URL = process.env.VOICE_URL ?? "http://localhost:8000";

export async function POST(req: NextRequest) {
  const form = await req.formData();
  const proxied = new FormData();
  for (const sample of form.getAll("samples")) proxied.append("samples", sample as Blob);
  const r = await fetch(`${VOICE_URL}/enroll`, { method: "POST", body: proxied });
  return NextResponse.json(await r.json(), { status: r.status });
}
