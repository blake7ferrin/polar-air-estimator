/**
 * Vision-capable LLM helper that calls OpenAI GPT-4o directly.
 * Used for photo analysis where the Forge API may have size or model limitations.
 * Falls back to the Forge API if OPENAI_API_KEY is not set.
 */

export type VisionMessage = {
  role: "system" | "user" | "assistant";
  content: string | Array<
    | { type: "text"; text: string }
    | { type: "image_url"; image_url: { url: string; detail?: "auto" | "low" | "high" } }
  >;
};

export type VisionParams = {
  messages: VisionMessage[];
  response_format?: {
    type: "json_schema";
    json_schema: {
      name: string;
      strict: boolean;
      schema: Record<string, unknown>;
    };
  };
  max_tokens?: number;
};

export type VisionResult = {
  choices: Array<{
    message: {
      content: string | null;
    };
  }>;
};

/**
 * Call OpenAI GPT-4o vision API directly using OPENAI_API_KEY.
 * Falls back to Forge API if OPENAI_API_KEY is not configured.
 */
export async function invokeVisionLLM(params: VisionParams): Promise<VisionResult> {
  const openaiKey = process.env.OPENAI_API_KEY;
  const forgeKey = process.env.BUILT_IN_FORGE_API_KEY;
  const forgeUrl = process.env.BUILT_IN_FORGE_API_URL;

  // Prefer OpenAI directly for vision calls (more reliable with base64 images)
  if (openaiKey) {
    return callOpenAI(openaiKey, params);
  }

  // Fallback: use Forge API
  if (forgeKey && forgeUrl) {
    return callForgeAPI(forgeKey, forgeUrl, params);
  }

  throw new Error("No LLM API key configured. Set OPENAI_API_KEY or BUILT_IN_FORGE_API_KEY.");
}

async function callOpenAI(apiKey: string, params: VisionParams): Promise<VisionResult> {
  const payload: Record<string, unknown> = {
    model: "gpt-4o",
    messages: params.messages,
    max_tokens: params.max_tokens ?? 4096,
  };

  if (params.response_format) {
    payload.response_format = params.response_format;
  }

  console.log("[VisionLLM] Calling OpenAI GPT-4o with", params.messages.length, "messages");

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => response.statusText);
    console.error("[VisionLLM] OpenAI error:", response.status, errorText.substring(0, 500));
    throw new Error(`OpenAI vision call failed: ${response.status} ${response.statusText} – ${errorText.substring(0, 200)}`);
  }

  const result = await response.json() as VisionResult;
  console.log("[VisionLLM] OpenAI success, content length:", result.choices[0]?.message?.content?.length ?? 0);
  return result;
}

async function callForgeAPI(apiKey: string, baseUrl: string, params: VisionParams): Promise<VisionResult> {
  const apiUrl = baseUrl.replace(/\/$/, "") + "/v1/chat/completions";

  const payload: Record<string, unknown> = {
    model: "gemini-2.5-flash",
    messages: params.messages,
    max_tokens: params.max_tokens ?? 4096,
    // NOTE: Do NOT include "thinking" parameter for vision calls — it causes validation errors
  };

  if (params.response_format) {
    payload.response_format = params.response_format;
  }

  console.log("[VisionLLM] Calling Forge API (fallback) at:", apiUrl.substring(0, 60));

  const response = await fetch(apiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => response.statusText);
    console.error("[VisionLLM] Forge API error:", response.status, errorText.substring(0, 500));
    throw new Error(`Forge vision call failed: ${response.status} ${response.statusText} – ${errorText.substring(0, 200)}`);
  }

  const result = await response.json() as VisionResult;
  console.log("[VisionLLM] Forge API success, content length:", result.choices[0]?.message?.content?.length ?? 0);
  return result;
}
