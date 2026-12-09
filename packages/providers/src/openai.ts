import type {
  ChatProvider,
  ModelRequest,
  ModelResult,
  TokenUsage,
} from "@antislop/core";
import { consumeSse, joinUrl, request as httpRequest, requestJson } from "./http.js";
import { ProviderError, type ProviderSettings } from "./types.js";

interface OpenAIMessage {
  role: string;
  content: unknown;
}

interface OpenAIResponse {
  choices?: Array<{
    message?: { content?: string | Array<{ type?: string; text?: string }> };
    delta?: { content?: string | Array<{ type?: string; text?: string }> };
    finish_reason?: string;
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
  error?: { message?: string };
}

function textFrom(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object" && "text" in part) {
          const text = (part as { text?: unknown }).text;
          return typeof text === "string" ? text : "";
        }
        return "";
      })
      .join("");
  }
  return "";
}

function usageFrom(usage: OpenAIResponse["usage"]): TokenUsage | undefined {
  if (!usage) return undefined;
  return {
    input: usage.prompt_tokens,
    output: usage.completion_tokens,
    total: usage.total_tokens,
  };
}

export class OpenAICompatibleProvider implements ChatProvider {
  readonly id: string;
  readonly model: string;
  private readonly settings: ProviderSettings;
  private readonly label: string;
  private readonly baseUrl: string;

  constructor(settings: ProviderSettings, label: string) {
    if (!settings.baseUrl) {
      throw new ProviderError(`${label} requires a base URL.`, {
        provider: settings.provider,
        kind: "config",
      });
    }
    if (!settings.model) {
      throw new ProviderError(`${label} requires a model id.`, {
        provider: settings.provider,
        kind: "config",
      });
    }
    this.settings = settings;
    this.id = settings.provider;
    this.model = settings.model;
    this.label = label;
    this.baseUrl = settings.baseUrl.replace(/\/+$/, "");
  }

  private endpoint(): string {
    if (/\/chat\/completions$/.test(this.baseUrl)) return this.baseUrl;
    return joinUrl(this.baseUrl, "chat/completions");
  }

  private headers(): Record<string, string> {
    const headers: Record<string, string> = {
      "content-type": "application/json",
      ...(this.settings.headers ?? {}),
    };
    if (this.settings.apiKey) headers.authorization = `Bearer ${this.settings.apiKey}`;
    return headers;
  }

  private body(request: ModelRequest, stream: boolean): string {
    return JSON.stringify({
      ...(this.settings.extraBody ?? {}),
      model: this.model,
      messages: [
        { role: "system", content: request.system },
        ...request.messages.map((message) => ({
          role: message.role,
          content: message.content,
        })),
      ],
      temperature: request.temperature ?? this.settings.temperature ?? 0.65,
      max_tokens: request.maxTokens ?? this.settings.maxTokens ?? 2600,
      stream,
      ...(stream && this.id === "openai"
        ? { stream_options: { include_usage: true } }
        : {}),
    });
  }

  async complete(request: ModelRequest): Promise<ModelResult> {
    const json = await requestJson<OpenAIResponse>(
      this.endpoint(),
      {
        method: "POST",
        headers: this.headers(),
        body: this.body(request, false),
        signal: request.signal,
      },
      this.id,
      this.label,
    );

    const choice = json.choices?.[0];
    if (!choice) {
      throw new ProviderError(`${this.label} returned no choices.`, {
        provider: this.id,
        kind: "server",
      });
    }
    const text = textFrom(choice.message?.content);
    return { text, usage: usageFrom(json.usage), raw: json };
  }

  async stream(
    request: ModelRequest,
    onToken: (token: string) => void,
  ): Promise<ModelResult> {
    const response = await httpRequest(
      this.endpoint(),
      {
        method: "POST",
        headers: {
          ...this.headers(),
          accept: "text/event-stream",
        },
        body: this.body(request, true),
        signal: request.signal,
      },
      this.id,
      this.label,
    );

    let text = "";
    let usage: TokenUsage | undefined;
    let finished = false;

    await consumeSse(response, (event) => {
      if (event.data === "[DONE]") {
        finished = true;
        return;
      }
      let parsed: OpenAIResponse;
      try {
        parsed = JSON.parse(event.data) as OpenAIResponse;
      } catch {
        return;
      }
      if (parsed.error?.message) {
        throw new ProviderError(`${this.label}: ${parsed.error.message}`, {
          provider: this.id,
          kind: "server",
        });
      }
      const delta = textFrom(parsed.choices?.[0]?.delta?.content);
      if (delta) {
        text += delta;
        onToken(delta);
      }
      if (parsed.usage) usage = usageFrom(parsed.usage);
    });

    if (!finished && text.length === 0) {
      throw new ProviderError(`${this.label} stream ended without content.`, {
        provider: this.id,
        kind: "server",
      });
    }

    return { text, usage };
  }

  async listModels(): Promise<string[]> {
    const url = /\/v1$/.test(this.baseUrl)
      ? joinUrl(this.baseUrl, "models")
      : joinUrl(this.baseUrl, "v1/models");
    const json = await requestJson<{ data?: Array<{ id?: string }> }>(
      url,
      { method: "GET", headers: this.headers(), signal: undefined },
      this.id,
      this.label,
      30_000,
    );
    return (json.data ?? [])
      .map((model) => model.id)
      .filter((id): id is string => typeof id === "string")
      .slice(0, 200);
  }
}

export type { OpenAIMessage };
