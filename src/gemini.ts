import type { AppConfig } from "./config.js";

const INTERACTIONS_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions";
const FALLBACK_MODEL = "gemini-4-hydrogen";

interface InteractionResponse {
  output_text?: string;
  steps?: Array<{
    type?: string;
    content?: Array<{ type?: string; text?: string }>;
  }>;
  error?: { message?: string };
}

function extractText(data: InteractionResponse): string {
  if (data.output_text) return data.output_text.trim();
  const steps = data.steps ?? [];
  for (let i = steps.length - 1; i >= 0; i -= 1) {
    const step = steps[i];
    if (step.type !== "model_output") continue;
    const text = (step.content ?? [])
      .filter((c) => c.type === "text" && c.text)
      .map((c) => c.text)
      .join("");
    if (text) return text.trim();
  }
  return "";
}

async function callModel(
  apiKey: string,
  model: string,
  systemInstruction: string,
  input: string,
  maxOutputTokens: number
): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60000);
  try {
    const res = await fetch(INTERACTIONS_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
        "Api-Revision": "2026-05-20",
      },
      body: JSON.stringify({
        model,
        system_instruction: systemInstruction,
        input,
        store: false,
        generation_config: { max_output_tokens: maxOutputTokens },
      }),
      signal: controller.signal,
    });

    const data = (await res.json().catch(() => ({}))) as InteractionResponse;
    if (!res.ok) {
      throw new Error(`Gemini HTTP ${res.status}: ${data.error?.message ?? "unknown error"}`);
    }
    const text = extractText(data);
    if (!text) throw new Error("Gemini returned empty output");
    return text;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Text generation via the Gemini Interactions API (REST, no SDK so it works on Node 18+).
 * Falls back to a lighter model if the primary one is unavailable / rate-limited.
 */
export async function generateText(
  config: AppConfig,
  systemInstruction: string,
  input: string,
  maxOutputTokens = 1500
): Promise<string> {
  if (!config.geminiApiKey) throw new Error("GEMINI_API_KEY is not set");

  try {
    return await callModel(config.geminiApiKey, config.geminiModel, systemInstruction, input, maxOutputTokens);
  } catch (err) {
    if (config.geminiModel === FALLBACK_MODEL) throw err;
    console.warn(
      `[gemini] ${config.geminiModel} failed (${(err as Error).message}), retrying with ${FALLBACK_MODEL}`
    );
    return await callModel(config.geminiApiKey, FALLBACK_MODEL, systemInstruction, input, maxOutputTokens);
  }
}
