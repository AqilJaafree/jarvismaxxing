import { NextRequest, NextResponse } from "next/server";
import { getMandate } from "@/lib/session";
import { runPurchase } from "@/lib/orchestrator";
import { parseIntent } from "@/lib/intent";
import { resolveMerchant } from "@/lib/merchants";
import { executePayment, devnetConnection } from "@/lib/payment";
import { AuditLog } from "@/lib/audit";
import { Keypair } from "@solana/web3.js";
import fs from "fs";

const sharedLog = new AuditLog();

export async function POST(req: NextRequest) {
  const mandate = getMandate();
  if (!mandate)
    return NextResponse.json({ ok: false, reason: "no-mandate" }, { status: 401 });

  const { transcript } = await req.json();
  const payerSecret = JSON.parse(
    fs.readFileSync(process.env.PAYER_KEYPAIR ?? "./data/payer.json", "utf8")
  );
  const payer = Keypair.fromSecretKey(Uint8Array.from(payerSecret));
  const connection = devnetConnection();

  const res = await runPurchase({
    mandate,
    transcript,
    log: sharedLog,
    parse: (t) => parseIntent(t),
    resolve: (item) => resolveMerchant(item),
    pay: (recipient, lamports) =>
      executePayment({ connection, payer, recipient, lamports }),
  });

  return NextResponse.json(
    { ...res, audit: sharedLog.all() },
    { status: res.ok ? 200 : 403 }
  );
}
