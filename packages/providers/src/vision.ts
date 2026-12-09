import { joinUrl, requestJson } from "./http.js";
import { ProviderError, type ProviderSettings } from "./types.js";

export interface VisionRequest {
  /** Raw base64 data, without the data: prefix. */
  imageBase64: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  prompt: string;
  system?: string;
  model?: string;
  maxTokens?: number;
}

export interface VisionResult {
  text: string;
  provider: string;
  model: string;
}

function dataUrl(request: VisionRequest): string {
  return `data:${request.mimeType};base64,${request.imageBase64}`;
}

/**
 * Optional vision pass. Only providers with native image input are supported:
 * OpenAI-compatible, Anthropic and Gemini. OpenCode is deliberately excluded
 * because its session API would need a competing image pipeline.
 */
export async function analyzeImage(
  settings: ProviderSettings,
  request: VisionRequest,
): Promise<VisionResult> {
  const model = request.model ?? settings.model;
  if (!model) {
    throw new ProviderError("A vision model id is required.", {
      provider: settings.provider,
      kind: "config",
    });
  }

  if (settings.provider === "anthropic") {
    if (!settings.apiKey) {
      throw new ProviderError("Anthropic vision requires a server-side API key.", {
        provider: settings.provider,
        kind: "config",
      });
    }
    const base = (settings.baseUrl ?? "https://api.anthropic.com").replace(/\/+$/, "");
    const url = /\/v1$/.test(base) ? joinUrl(base, "messages") : joinUrl(base, "v1/messages");
    const json = await requestJson<{ content?: Array<{ type?: string; text?: string }> }>(
      url,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": settings.apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model,
          max_tokens: request.maxTokens ?? 1200,
          system: request.system ?? "You are a senior design critic. Be specific and concise.",
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "image",
                  source: {
                    type: "base64",
                    media_type: request.mimeType,
                    data: request.imageBase64,
                  },
                },
                { type: "text", text: request.prompt },
              ],
            },
          ],
        }),
      },
      settings.provider,
      "Anthropic vision",
    );
    return {
      text: (json.content ?? [])
        .filter((part) => part.type === "text")
        .map((part) => part.text ?? "")
        .join(""),
      provider: settings.provider,
      model,
    };
  }

  if (settings.provider === "gemini") {
    if (!settings.apiKey) {
      throw new ProviderError("Gemini vision requires a server-side API key.", {
        provider: settings.provider,
        kind: "config",
      });
    }
    const base = (
      settings.baseUrl ?? "https://generativelanguage.googleapis.com/v1beta"
    ).replace(/\/+$/, "");
    const url = `${joinUrl(base, `models/${encodeURIComponent(model)}:generateContent`)}?key=${encodeURIComponent(settings.apiKey)}`;
    const json = await requestJson<{
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    }>(
      url,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          systemInstruction: {
            parts: [
              {
                text:
                  request.system ??
                  "You are a senior design critic. Be specific and concise.",
              },
            ],
          },
          contents: [
            {
              role: "user",
              parts: [
                { text: request.prompt },
                { inlineData: { mimeType: request.mimeType, data: request.imageBase64 } },
              ],
            },
          ],
          generationConfig: { maxOutputTokens: request.maxTokens ?? 1200 },
        }),
      },
      settings.provider,
      "Gemini vision",
    );
    return {
      text: (json.candidates?.[0]?.content?.parts ?? [])
        .map((part) => part.text ?? "")
        .join(""),
      provider: settings.provider,
      model,
    };
  }

  // OpenAI-compatible providers, including DeepSeek when it exposes vision.
  const base = (settings.baseUrl ?? "https://api.openai.com/v1").replace(/\/+$/, "");
  const url = /\/chat\/completions$/.test(base)
    ? base
    : joinUrl(base, "chat/completions");

  const headers: Record<string, string> = {
    "content-type": "application/json",
    ...(settings.headers ?? {}),
  };
  if (settings.apiKey) headers.authorization = `Bearer ${settings.apiKey}`;

  const json = await requestJson<{
    choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }>;
  }>(
    url,
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        model,
        max_tokens: request.maxTokens ?? 1200,
        messages: [
          {
            role: "system",
            content:
              request.system ??
              "You are a senior design critic. Be specific and concise.",
          },
          {
            role: "user",
            content: [
              { type: "text", text: request.prompt },
              { type: "image_url", image_url: { url: dataUrl(request) } },
            ],
          },
        ],
      }),
    },
    settings.provider,
    "Vision",
  );

  const content = json.choices?.[0]?.message?.content;
  const text =
    typeof content === "string"
      ? content
      : (content ?? []).map((part) => part.text ?? "").join("");

  return { text, provider: settings.provider, model };
}
