import type {
  ChatProvider,
  ModelRequest,
  ModelResult,
  TokenUsage,
} from "@antislop/core";
import { consumeSse, joinUrl, request as httpRequest, requestJson } from "./http.js";
import { ProviderError, type ProviderSettings } from "./types.js";

interface AnthropicContent {
  type: string;
  text?: string;
}

interface AnthropicResponse {
  content?: AnthropicContent[];
  usage?: { input_tokens?: number; output_tokens?: number };
  error?: { message?: string; type?: string };
}

const ANTHROPIC_VERSION = "2023-06-01";

export class AnthropicProvider implements ChatProvider {
  readonly id: string;
  readonly model: string;
  private readonly settings: ProviderSettings;
  private readonly baseUrl: string;

  constructor(settings: ProviderSettings) {
    if (!settings.model) {
      throw new ProviderError("Anthropic requires a model id.", {
        provider: "anthropic",
        kind: "config",
      });
    }
    if (!settings.apiKey) {
      throw new ProviderError(
        "Anthropic requires an API key on the server (ANTISLOP_ANTHROPIC_API_KEY).",
        { provider: "anthropic", kind: "config" },
      );
    }
    this.settings = settings;
    this.id = "anthropic";
    this.model = settings.model;
    this.baseUrl = (settings.baseUrl ?? "https://api.anthropic.com").replace(/\/+$/, "");
  }

  private endpoint(): string {
    if (/\/v1\/messages$/.test(this.baseUrl)) return this.baseUrl;
    if (/\/v1$/.test(this.baseUrl)) return joinUrl(this.baseUrl, "messages");
    return joinUrl(this.baseUrl, "v1/messages");
  }

  private headers(): Record<string, string> {
    return {
      "content-type": "application/json",
      "x-api-key": this.settings.apiKey ?? "",
      "anthropic-version": ANTHROPIC_VERSION,
      ...(this.settings.headers ?? {}),
    };
  }

  private body(request: ModelRequest, stream: boolean): string {
    return JSON.stringify({
      ...(this.settings.extraBody ?? {}),
      model: this.model,
      system: request.system,
      messages: request.messages
        .filter((message) => message.role !== "system")
        .map((message) => ({
          role: message.role === "assistant" ? "assistant" : "user",
          content: message.content,
        })),
      max_tokens: request.maxTokens ?? this.settings.maxTokens ?? 2600,
      temperature: request.temperature ?? this.settings.temperature ?? 0.65,
      stream,
    });
  }

  async complete(request: ModelRequest): Promise<ModelResult> {
    const json = await requestJson<AnthropicResponse>(
      this.endpoint(),
      {
        method: "POST",
        headers: this.headers(),
        body: this.body(request, false),
        signal: request.signal,
      },
      this.id,
      "Anthropic",
    );

    const text = (json.content ?? [])
      .filter((part) => part.type === "text")
      .map((part) => part.text ?? "")
      .join("");

    return {
      text,
      usage: json.usage
        ? {
            input: json.usage.input_tokens,
            output: json.usage.output_tokens,
            total:
              (json.usage.input_tokens ?? 0) + (json.usage.output_tokens ?? 0),
          }
        : undefined,
      raw: json,
    };
  }

  async stream(
    request: ModelRequest,
    onToken: (token: string) => void,
  ): Promise<ModelResult> {
    const response = await httpRequest(
      this.endpoint(),
      {
        method: "POST",
        headers: { ...this.headers(), accept: "text/event-stream" },
        body: this.body(request, true),
        signal: request.signal,
      },
      this.id,
      "Anthropic",
    );

    let text = "";
    const usage: TokenUsage = {};

    await consumeSse(response, (event) => {
      let parsed: {
        type?: string;
        delta?: { type?: string; text?: string };
        message?: { usage?: { input_tokens?: number } };
        usage?: { output_tokens?: number; input_tokens?: number };
        error?: { message?: string };
      };
      try {
        parsed = JSON.parse(event.data) as typeof parsed;
      } catch {
        return;
      }

      if (parsed.type === "error" && parsed.error?.message) {
        throw new ProviderError(`Anthropic: ${parsed.error.message}`, {
          provider: this.id,
          kind: "server",
        });
      }
      if (parsed.type === "message_start" && parsed.message?.usage?.input_tokens) {
        usage.input = parsed.message.usage.input_tokens;
      }
      if (parsed.type === "content_block_delta" && parsed.delta?.type === "text_delta") {
        const delta = parsed.delta.text ?? "";
        if (delta) {
          text += delta;
          onToken(delta);
        }
      }
      if (parsed.type === "message_delta" && parsed.usage?.output_tokens) {
        usage.output = parsed.usage.output_tokens;
      }
    });

    usage.total = (usage.input ?? 0) + (usage.output ?? 0);
    if (!text) {
      throw new ProviderError("Anthropic returned an empty stream.", {
        provider: this.id,
        kind: "server",
      });
    }
    return { text, usage };
  }

  async listModels(): Promise<string[]> {
    return [];
  }
}
