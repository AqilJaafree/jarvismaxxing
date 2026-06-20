import catalog from "../../data/merchants.json";

export interface Merchant {
  name: string;
  category: string;
  item: string;
  priceUsd: number;
  devnetWallet: string;
}

export interface ResolveOpts {
  registryLookup?: (item: string) => Promise<Merchant | null>;
}

export async function resolveMerchant(item: string, opts: ResolveOpts = {}): Promise<Merchant | null> {
  if (opts.registryLookup) {
    const hit = await opts.registryLookup(item).catch(() => null);
    if (hit) return hit;
  }
  const local = (catalog as Merchant[]).find((m) => m.item === item);
  return local ?? null;
}
