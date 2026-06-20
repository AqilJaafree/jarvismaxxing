import Anthropic from "@anthropic-ai/sdk";

export interface PurchaseAction { item: string; qty: number; maxPriceUsd: number; }

const SYSTEM = `You convert a user's spoken request into a JSON purchase action.
Respond with ONLY minified JSON: {"item": string, "qty": number, "maxPriceUsd": number}.
Known items: "water", "bus". If unclear, choose the closest known item.`;

export async function parseIntent(
  transcript: string,
  client: Pick<Anthropic, "messages"> = new Anthropic(),
): Promise<PurchaseAction> {
  const res = await client.messages.create({
    model: "claude-opus-4-8",
    max_tokens: 200,
    system: SYSTEM,
    messages: [{ role: "user", content: transcript }],
  });
  const block = res.content.find((c: any) => c.type === "text");
  const text = (block as any)?.text ?? "{}";
  return JSON.parse(text) as PurchaseAction;
}
