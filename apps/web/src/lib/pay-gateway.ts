import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const PAY_GATEWAY_URL = process.env.PAY_GATEWAY_URL ?? "http://127.0.0.1:1402";
const PAY_SANDBOX = process.env.PAY_SANDBOX !== "false";

export interface PaymentReceipt {
  challengeId: string;
  method: string;
  reference: string;
  status: string;
  timestamp: string;
}

export type PayResult =
  | { ok: true; receipt: PaymentReceipt }
  | { ok: false; message: string };

function parseReceipt(stdout: string): PaymentReceipt | null {
  const match = stdout.match(/^payment-receipt:\s*(\S+)/im);
  if (!match) return null;
  try {
    return JSON.parse(Buffer.from(match[1], "base64").toString("utf8"));
  } catch {
    return null;
  }
}

export async function payEndpoint(path: string): Promise<PayResult> {
  const url = `${PAY_GATEWAY_URL}/${path}`;
  const args = [
    ...(PAY_SANDBOX ? ["--sandbox"] : []),
    "curl",
    "-s",
    "-i",
    "-X",
    "POST",
    url,
  ];
  try {
    const { stdout } = await execFileAsync("pay", args);
    const receipt = parseReceipt(stdout);
    if (!receipt) return { ok: false, message: "no payment-receipt header in response" };
    if (receipt.status !== "success") return { ok: false, message: `payment status: ${receipt.status}` };
    return { ok: true, receipt };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : String(err) };
  }
}
