import { NextRequest, NextResponse } from "next/server";
import { getMandate } from "@/lib/session";
import { runPurchase } from "@/lib/orchestrator";
import { parseIntent } from "@/lib/intent";
import { resolveMerchant } from "@/lib/merchants";
import { AuditLog } from "@/lib/audit";

export const sharedAuditLog = new AuditLog();

export async function POST(req: NextRequest) {
  const mandate = getMandate();
  if (!mandate)
    return NextResponse.json({ ok: false, reason: "no-mandate" }, { status: 401 });

  const { transcript } = await req.json();

  try {
    const res = await runPurchase({
      mandate,
      transcript,
      log: sharedAuditLog,
      parse: (t) => parseIntent(t),
      resolve: (item) => resolveMerchant(item),
    });

    return NextResponse.json(
      { ...res, audit: sharedAuditLog.all() },
      { status: res.ok ? 200 : 403 }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, reason: "internal-error", message: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
