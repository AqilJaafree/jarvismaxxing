import Anthropic from "@anthropic-ai/sdk";

export interface PurchaseAction { item: string; qty: number; maxPriceUsd: number; }

const SYSTEM = `You convert a user's spoken request into a JSON purchase action.
Respond with ONLY minified JSON: {"item": string, "qty": number, "maxPriceUsd": number}.
Known items: "water", "bus", "coffee", "parking". If unclear, choose the closest known item.`;

type APIProvider = "anthropic" | "litellm-remote" | "litellm-local";

function getClient(): Anthropic {
  const provider = (process.env.API_PROVIDER || "anthropic") as APIProvider;

  if (provider === "litellm-local") {
    return new Anthropic({
      apiKey: process.env.LITELLM_LOCAL_API_KEY || "local-key",
      baseURL: process.env.LITELLM_LOCAL_BASE_URL || "http://localhost:4000/v1",
    });
  }

  if (provider === "litellm-remote") {
    return new Anthropic({
      apiKey: process.env.LITELLM_REMOTE_API_KEY || "",
      baseURL: process.env.LITELLM_REMOTE_BASE_URL || "https://litellm.rapidscreen.io/v1",
    });
  }

  // Default: Direct Anthropic API
  return new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY,
  });
}

function getModel(): string {
  const provider = (process.env.API_PROVIDER || "anthropic") as APIProvider;

  switch (provider) {
    case "litellm-local":
      return process.env.LITELLM_LOCAL_MODEL || "claude-3-5-sonnet-20241022";
    case "litellm-remote":
      return process.env.LITELLM_REMOTE_MODEL || "claude-opus-4-6";
    default:
      return "claude-opus-4-8";
  }
}

export async function parseIntent(
  transcript: string,
  client: Pick<Anthropic, "messages"> = getClient(),
): Promise<PurchaseAction> {
  const model = getModel();

  const res = await client.messages.create({
    model,
    max_tokens: 200,
    system: SYSTEM,
    messages: [{ role: "user", content: transcript }],
  });
  const block = res.content.find((c: any) => c.type === "text");
  const text = (block as any)?.text ?? "{}";
  return JSON.parse(stripCodeFence(text)) as PurchaseAction;
}

// Some providers (esp. via LiteLLM proxying other models) wrap JSON in a
// markdown code fence despite the system prompt asking for raw JSON.
function stripCodeFence(text: string): string {
  const match = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  return match ? match[1] : text.trim();
}
