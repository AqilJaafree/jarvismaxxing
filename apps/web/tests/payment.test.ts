import { describe, it, expect, vi } from "vitest";
import { executePayment } from "@/lib/payment";
import { Keypair } from "@solana/web3.js";

describe("executePayment", () => {
  it("sends a transfer and returns the signature", async () => {
    const payer = Keypair.generate();
    const validBlockhash = "11111111111111111111111111111112"; // Valid base58-ish placeholder
    const fakeConn = {
      getLatestBlockhash: vi.fn().mockResolvedValue({ blockhash: validBlockhash, lastValidBlockHeight: 1 }),
      sendRawTransaction: vi.fn().mockResolvedValue("SIGNATURE123"),
      confirmTransaction: vi.fn().mockResolvedValue({ value: { err: null } }),
    } as any;

    const sig = await executePayment({
      connection: fakeConn,
      payer,
      recipient: Keypair.generate().publicKey.toBase58(),
      lamports: 1000,
    });

    expect(sig).toBe("SIGNATURE123");
    expect(fakeConn.sendRawTransaction).toHaveBeenCalledOnce();
  });
});
