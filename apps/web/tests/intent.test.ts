import { describe, it, expect } from "vitest";
import { parseIntent } from "@/lib/intent";

describe("parseIntent", () => {
  it("maps a transcript to a structured purchase action", async () => {
    const fakeClient = {
      messages: {
        create: async () => ({
          content: [{ type: "text", text: '{"item":"water","qty":1,"maxPriceUsd":1}' }],
        }),
      },
    } as any;

    const action = await parseIntent("Jarvis, buy some water", fakeClient);
    expect(action).toEqual({ item: "water", qty: 1, maxPriceUsd: 1 });
  });
});
