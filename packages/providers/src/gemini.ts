import type {
  ChatProvider,
  ModelRequest,
  ModelResult,
  TokenUsage,
} from "@antislop/core";
import { consumeSse, joinUrl, request as httpRequest, requestJson } from "./http.js";
import { ProviderError, type ProviderSettings } from "./types.js";

interface GeminiResponse {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
    finishReason?: string;
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    totalTokenCount?: number;
  };
  error?: { message?: string; status?: string };
}

function textFrom(json: GeminiResponse): string {
  const parts = json.candidates?.[0]?.content?.parts ?? [];
  return parts.map((part) => part.text ?? "").join("");
}

function usageFrom(meta: GeminiResponse["usageMetadata"]): TokenUsage | undefined {
  if (!meta) return undefined;
  return {
    input: meta.promptTokenCount,
    output: meta.candidatesTokenCount,
    total: meta.totalTokenCount,
  };
}

export class GeminiProvider implements ChatProvider {
  readonly id = "gemini";
  readonly model: string;
  private readonly settings: ProviderSettings;
  private readonly baseUrl: string;

  constructor(settings: ProviderSettings) {
    if (!settings.model) {
      throw new ProviderError("Gemini requires a model id.", {
        provider: "gemini",
        kind: "config",
      });
    }
    if (!settings.apiKey) {
      throw new ProviderError(
        "Gemini requires an API key on the server (ANTISLOP_GEMINI_API_KEY).",
        { provider: "gemini", kind: "config" },
      );
    }
    this.settings = settings;
    this.model = settings.model.replace(/^models\//, "");
    this.baseUrl = (
      settings.baseUrl ?? "https://generativelanguage.googleapis.com/v1beta"
    ).replace(/\/+$/, "");
  }

  private endpoint(stream: boolean): string {
    const method = stream ? "streamGenerateContent?alt=sse" : "generateContent";
    const url = joinUrl(
      this.baseUrl,
      `models/${encodeURIComponent(this.model)}:${method}`,
    );
    return `${url}${url.includes("?") ? "&" : "?"}key=${encodeURIComponent(this.settings.apiKey ?? "")}`;
  }

  private body(request: ModelRequest): string {
    return JSON.stringify({
      ...(this.settings.extraBody ?? {}),
      systemInstruction: { parts: [{ text: request.system }] },
      contents: request.messages
        .filter((message) => message.role !== "system")
        .map((message) => ({
          role: message.role === "assistant" ? "model" : "user",
          parts: [{ text: message.content }],
        })),
      generationConfig: {
        temperature: request.temperature ?? this.settings.temperature ?? 0.65,
        maxOutputTokens: request.maxTokens ?? this.settings.maxTokens ?? 2600,
      },
    });
  }

  async complete(request: ModelRequest): Promise<ModelResult> {
    const json = await requestJson<GeminiResponse>(
      this.endpoint(false),
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(this.settings.headers ?? {}),
        },
        body: this.body(request),
        signal: request.signal,
      },
      this.id,
      "Gemini",
    );
    return { text: textFrom(json), usage: usageFrom(json.usageMetadata), raw: json };
  }

  async stream(
    request: ModelRequest,
    onToken: (token: string) => void,
  ): Promise<ModelResult> {
    const response = await httpRequest(
      this.endpoint(true),
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "text/event-stream",
          ...(this.settings.headers ?? {}),
        },
        body: this.body(request),
        signal: request.signal,
      },
      this.id,
      "Gemini",
    );

    let text = "";
    let usage: TokenUsage | undefined;

    await consumeSse(response, (event) => {
      let parsed: GeminiResponse;
      try {
        parsed = JSON.parse(event.data) as GeminiResponse;
      } catch {
        return;
      }
      if (parsed.error?.message) {
        throw new ProviderError(`Gemini: ${parsed.error.message}`, {
          provider: this.id,
          kind: "server",
        });
      }
      const delta = textFrom(parsed);
      if (delta) {
        text += delta;
        onToken(delta);
      }
      if (parsed.usageMetadata) usage = usageFrom(parsed.usageMetadata);
    });

    if (!text) {
      throw new ProviderError("Gemini returned an empty stream.", {
        provider: this.id,
        kind: "server",
      });
    }
    return { text, usage };
  }

  async listModels(): Promise<string[]> {
    const json = await requestJson<{
      models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
    }>(
      `${this.baseUrl}/models?key=${encodeURIComponent(this.settings.apiKey ?? "")}`,
      { method: "GET", headers: this.settings.headers ?? {} },
      this.id,
      "Gemini",
      30_000,
    );
    return (json.models ?? [])
      .filter(
        (model) =>
          !model.supportedGenerationMethods ||
          model.supportedGenerationMethods.includes("generateContent"),
      )
      .map((model) => (model.name ?? "").replace(/^models\//, ""))
      .filter(Boolean)
      .slice(0, 200);
  }
}
