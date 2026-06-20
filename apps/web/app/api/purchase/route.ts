import { NextRequest, NextResponse } from "next/server";
import { getMandate } from "@/lib/session";
import { runPurchase } from "@/lib/orchestrator";
import { parseIntent } from "@/lib/intent";
import { resolveMerchant } from "@/lib/merchants";
import { AuditLog } from "@/lib/audit";

const sharedLog = new AuditLog();

export async function POST(req: NextRequest) {
  const mandate = getMandate();
  if (!mandate)
    return NextResponse.json({ ok: false, reason: "no-mandate" }, { status: 401 });

  const { transcript } = await req.json();

  const res = await runPurchase({
    mandate,
    transcript,
    log: sharedLog,
    parse: (t) => parseIntent(t),
    resolve: (item) => resolveMerchant(item),
    // Solana Pay: orchestrator returns paymentUrl instead of executing payment
  });

  return NextResponse.json(
    { ...res, audit: sharedLog.all() },
    { status: res.ok ? 200 : 403 }
  );
}
