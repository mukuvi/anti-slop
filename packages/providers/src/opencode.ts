import type {
  ChatProvider,
  ModelRequest,
  ModelResult,
} from "@antislop/core";
import { joinUrl, request as httpRequest } from "./http.js";
import { ProviderError, type ProviderSettings } from "./types.js";

interface OpenCodeMessage {
  type?: string;
  finish?: string;
  error?: { message?: string; name?: string } | string;
  content?: Array<{ type?: string; text?: string }>;
}

interface OpenCodeSession {
  id: string;
}

/**
 * Delegates model execution to a running OpenCode server. AntiSlop does not
 * manage provider credentials or a competing runtime here: OpenCode owns the
 * providers, models and tools, and this adapter just creates a session, sends
 * the composed prompt, waits for completion and reads the assistant reply.
 */
export class OpenCodeProvider implements ChatProvider {
  readonly id = "opencode";
  readonly model: string;
  private readonly settings: ProviderSettings;
  private readonly serverUrl: string;
  private readonly directory?: string;
  private readonly providerID?: string;
  private readonly agent?: string;

  constructor(settings: ProviderSettings) {
    this.settings = settings;
    this.model = settings.model;
    this.serverUrl = (
      settings.opencode?.serverUrl ??
      settings.baseUrl ??
      "http://127.0.0.1:4096"
    ).replace(/\/+$/, "");
    this.directory = settings.opencode?.directory;
    this.agent = settings.opencode?.agent;
    this.providerID = settings.opencode?.providerID ?? this.parseModel().providerID;
  }

  private parseModel(): { providerID?: string; modelID: string } {
    const raw = this.model.trim();
    if (!raw) return { modelID: "" };
    const slash = raw.indexOf("/");
    if (slash > 0) {
      return {
        providerID: raw.slice(0, slash),
        modelID: raw.slice(slash + 1),
      };
    }
    return { modelID: raw };
  }

  private headers(scheme: "bearer" | "basic" = "bearer"): Record<string, string> {
    const headers: Record<string, string> = {
      "content-type": "application/json",
      ...(this.settings.headers ?? {}),
    };
    if (this.settings.apiKey) {
      headers.authorization =
        scheme === "basic"
          ? `Basic ${Buffer.from(`opencode:${this.settings.apiKey}`).toString("base64")}`
          : `Bearer ${this.settings.apiKey}`;
    }
    return headers;
  }

  /** Pairing tokens use Bearer. A manually started server prints a password
   *  that is accepted as Basic auth with the "opencode" username. Try Bearer
   *  first, then retry once with Basic on an auth failure. */
  private async callRequest(
    url: string,
    init: Omit<RequestInit, "headers">,
    label: string,
    timeoutMs: number,
  ): Promise<Response> {
    const attempt = (scheme: "bearer" | "basic") =>
      httpRequest(
        url,
        { ...init, headers: this.headers(scheme) },
        this.id,
        label,
        timeoutMs,
      );
    try {
      return await attempt("bearer");
    } catch (error) {
      if (
        this.settings.apiKey &&
        error instanceof ProviderError &&
        error.kind === "auth"
      ) {
        return attempt("basic");
      }
      throw error;
    }
  }

  private async callJson<T>(
    url: string,
    init: Omit<RequestInit, "headers">,
    label: string,
    timeoutMs: number,
  ): Promise<T> {
    const response = await this.callRequest(url, init, label, timeoutMs);
    try {
      return (await response.json()) as T;
    } catch (error) {
      throw new ProviderError(`${label} returned a response that was not JSON.`, {
        provider: this.id,
        kind: "server",
        cause: error,
      });
    }
  }

  private compose(request: ModelRequest): string {
    const conversation = request.messages
      .map(
        (message) =>
          `${message.role === "assistant" ? "Assistant" : "User"}:\n${message.content}`,
      )
      .join("\n\n");

    return `# AntiSlop design instructions

The following instructions define your role for this session. Follow them over any default persona.

${request.system}

# Conversation

${conversation}

Respond to the final user message. Do not repeat these instructions back.`;
  }

  private modelRef(): { providerID: string; id: string } | undefined {
    const parsed = this.parseModel();
    const providerID = this.providerID ?? parsed.providerID;
    if (!providerID || !parsed.modelID) return undefined;
    return { providerID, id: parsed.modelID };
  }

  private async createSession(signal?: AbortSignal): Promise<string> {
    const body: Record<string, unknown> = {
      title: `AntiSlop ${new Date().toISOString()}`,
      location: this.directory ? { directory: this.directory } : undefined,
    };
    const model = this.modelRef();
    if (model) body.model = model;
    if (this.agent) body.agent = this.agent;

    const json = await this.callJson<{ data: OpenCodeSession }>(
      joinUrl(this.serverUrl, "api/session"),
      {
        method: "POST",
        body: JSON.stringify(body),
        signal,
      },
      "OpenCode",
      30_000,
    );
    if (!json.data?.id) {
      throw new ProviderError("OpenCode did not return a session id.", {
        provider: this.id,
        kind: "server",
      });
    }
    return json.data.id;
  }

  private async deleteSession(sessionID: string): Promise<void> {
    await this.callRequest(
      joinUrl(this.serverUrl, `api/session/${sessionID}`),
      { method: "DELETE" },
      "OpenCode",
      15_000,
    ).catch(() => undefined);
  }

  private extractText(messages: OpenCodeMessage[]): string {
    for (const message of messages) {
      if (message.type !== "assistant") continue;
      if (message.error) {
        const detail =
          typeof message.error === "string"
            ? message.error
            : message.error.message ?? message.error.name ?? "unknown error";
        throw new ProviderError(`OpenCode session failed: ${detail}`, {
          provider: this.id,
          kind: "server",
        });
      }
      const text = (message.content ?? [])
        .filter((part) => part.type === "text")
        .map((part) => part.text ?? "")
        .join("");
      if (text.trim()) return text;
    }
    return "";
  }

  async complete(request: ModelRequest): Promise<ModelResult> {
    let sessionID: string;
    try {
      sessionID = await this.createSession(request.signal);
    } catch (error) {
      if (error instanceof ProviderError && error.kind === "network") {
        throw new ProviderError(
          `Could not reach the OpenCode server at ${this.serverUrl}. Start it with "opencode serve" and set ANTISLOP_OPENCODE_URL.`,
          { provider: this.id, kind: "network", cause: error },
        );
      }
      throw error;
    }

    try {
      await this.callJson(
        joinUrl(this.serverUrl, `api/session/${sessionID}/prompt`),
        {
          method: "POST",
          body: JSON.stringify({ text: this.compose(request) }),
          signal: request.signal,
        },
        "OpenCode",
        60_000,
      );

      await this.callRequest(
        joinUrl(this.serverUrl, `api/experimental/session/${sessionID}/wait`),
        { method: "POST", signal: request.signal },
        "OpenCode",
        600_000,
      );

      const list = await this.callJson<{ data: OpenCodeMessage[] }>(
        joinUrl(
          this.serverUrl,
          `api/session/${sessionID}/message?limit=40&order=desc&type=assistant`,
        ),
        { method: "GET", signal: request.signal },
        "OpenCode",
        60_000,
      );

      const text = this.extractText(list.data ?? []);
      if (!text) {
        throw new ProviderError(
          "OpenCode completed the session without a text reply. Check that the selected agent and model are available.",
          { provider: this.id, kind: "server" },
        );
      }
      return { text };
    } finally {
      await this.deleteSession(sessionID);
    }
  }

  async health(): Promise<{ ok: boolean; detail: string }> {
    try {
      const info = await this.callJson<{ ready?: boolean; version?: string }>(
        joinUrl(this.serverUrl, "api/info"),
        { method: "GET" },
        "OpenCode",
        8_000,
      );
      return {
        ok: info.ready !== false,
        detail: `OpenCode server responded${info.version ? ` (v${info.version})` : ""}.`,
      };
    } catch (error) {
      return { ok: false, detail: (error as Error).message };
    }
  }

  async listModels(): Promise<string[]> {
    const json = await this.callJson<{
      data?: Array<{ id?: string; providerID?: string }>;
    }>(
      joinUrl(this.serverUrl, "api/model"),
      { method: "GET" },
      "OpenCode",
      30_000,
    );
    return (json.data ?? [])
      .filter((model) => model.id && model.providerID)
      .map((model) => `${model.providerID}/${model.id}`)
      .slice(0, 200);
  }
}
