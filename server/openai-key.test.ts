import { describe, expect, it } from "vitest";

describe("OpenAI API Key", () => {
  it("OPENAI_API_KEY environment variable is set and has correct format", () => {
    const key = process.env.OPENAI_API_KEY;
    expect(key).toBeDefined();
    expect(typeof key).toBe("string");
    expect(key!.length).toBeGreaterThan(20);
    expect(key!.startsWith("sk-")).toBe(true);
  });
});
