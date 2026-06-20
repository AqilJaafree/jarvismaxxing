import {
  Connection, Keypair, PublicKey, SystemProgram,
  Transaction, clusterApiUrl,
} from "@solana/web3.js";

export interface PayArgs {
  connection: Pick<Connection, "getLatestBlockhash" | "sendRawTransaction" | "confirmTransaction">;
  payer: Keypair;
  recipient: string;
  lamports: number;
}

export function devnetConnection(): Connection {
  return new Connection(clusterApiUrl("devnet"), "confirmed");
}

export async function executePayment(args: PayArgs): Promise<string> {
  const { blockhash, lastValidBlockHeight } = await args.connection.getLatestBlockhash();
  const tx = new Transaction({ feePayer: args.payer.publicKey, blockhash, lastValidBlockHeight });
  tx.add(SystemProgram.transfer({
    fromPubkey: args.payer.publicKey,
    toPubkey: new PublicKey(args.recipient),
    lamports: args.lamports,
  }));
  tx.sign(args.payer);
  const sig = await args.connection.sendRawTransaction(tx.serialize());
  await args.connection.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight });
  return sig;
}
