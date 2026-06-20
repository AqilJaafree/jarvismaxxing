import { encodeURL } from "@solana/pay";
import { PublicKey } from "@solana/web3.js";
import { LAMPORTS_PER_SOL } from "@solana/web3.js";

export interface PaymentRequestParams {
  recipient: string | PublicKey;
  amount: number; // in lamports
  reference?: string | PublicKey;
  label?: string;
  message?: string;
  memo?: string;
}

export function getPaymentRequestUrl(params: PaymentRequestParams): string {
  const recipientStr = typeof params.recipient === "string"
    ? params.recipient
    : params.recipient.toBase58();

  const referenceStr = params.reference
    ? (typeof params.reference === "string"
        ? params.reference
        : params.reference.toBase58())
    : undefined;

  const amountInSol = params.amount / LAMPORTS_PER_SOL;

  const url = encodeURL({
    recipient: recipientStr,
    amount: amountInSol,
    reference: referenceStr ? [referenceStr] : undefined,
    label: params.label,
    message: params.message,
    memo: params.memo,
  } as any); // Use any to bypass strict typing from @solana/pay

  return url.toString();
}
