import type {
  AnalysisEvent,
  AppConfig,
  BrowserReview,
  DirectionResponse,
  DoneEvent,
  InspectResponse,
  IntegrationsResponse,
  MetaEvent,
  Review,
  Session,
} from "./types";

const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? "";

export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly detail?: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, {
      ...init,
      headers: {
        ...(init.body ? { "content-type": "application/json" } : {}),
        ...(init.headers ?? {}),
      },
    });
  } catch {
    throw new ApiError(
      "network_error",
      "Cannot reach the AntiSlop API. Is the backend running on port 4319?",
    );
  }

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = { raw: text };
    }
  }

  if (!response.ok) {
    const error = (payload as { error?: { code?: string; message?: string; detail?: string } })
      ?.error;
    throw new ApiError(
      error?.code ?? "request_failed",
      error?.message ?? `Request failed with ${response.status}.`,
      error?.detail,
      response.status,
    );
  }

  return payload as T;
}

export const api = {
  health: () =>
    request<{
      ok: boolean;
      version: string;
      demoMode: boolean;
      browser: { available: boolean; detail: string };
      allowedRoots: string[];
      node: string;
    }>("/api/health"),

  config: () => request<AppConfig>("/api/config"),

  saveConfig: (body: Record<string, unknown>) =>
    request<AppConfig>("/api/config", { method: "PUT", body: JSON.stringify(body) }),

  deleteCredential: (provider: string) =>
    request<AppConfig>(`/api/config/credentials/${encodeURIComponent(provider)}`, {
      method: "DELETE",
    }),

  inspect: (projectPath: string, review = false) =>
    request<InspectResponse>("/api/projects/inspect", {
      method: "POST",
      body: JSON.stringify({ path: projectPath, review }),
    }),

  initProject: (body: {
    path: string;
    name?: string;
    brief?: string;
    industry?: string;
    directionId?: string;
    force?: boolean;
    approved: boolean;
  }) =>
    request<{
      created: boolean;
      config: unknown;
      rules: string;
      direction: DirectionResponse["direction"];
      markdown: string;
    }>("/api/projects/init", { method: "POST", body: JSON.stringify(body) }),

  updateProjectConfig: (body: {
    path: string;
    approved: boolean;
    agent?: Record<string, unknown>;
    design?: Record<string, unknown>;
    review?: Record<string, unknown>;
  }) =>
    request<{ config: unknown; rules: string }>("/api/projects/config", {
      method: "PUT",
      body: JSON.stringify(body),
    }),

  validateProject: (projectPath: string) =>
    request<{ validation: InspectResponse["validation"]; markdown: string }>(
      "/api/projects/validate",
      { method: "POST", body: JSON.stringify({ path: projectPath }) },
    ),

  direction: (body: {
    brief: string;
    industry?: string;
    audience?: string;
    personality?: string[];
    requirements?: string[];
    avoidDirections?: string[];
    path?: string;
    apply?: boolean;
    approved?: boolean;
    count?: number;
  }) =>
    request<DirectionResponse>("/api/direction", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  directions: () =>
    request<{ directions: Array<{ id: string; name: string }> }>("/api/directions"),

  review: (body: {
    path: string;
    url?: string;
    includeScreenshots?: boolean;
    fullPage?: boolean;
  }) =>
    request<{
      review: Review;
      browser: BrowserReview | null;
      browserError?: string;
      markdown: string;
    }>("/api/review", { method: "POST", body: JSON.stringify(body) }),

  responsive: (body: { url: string; path?: string }) =>
    request<{
      url: string;
      viewports: Array<{
        name: string;
        width: number;
        height: number;
        overflow: boolean;
        scrollWidth: number;
        overflowOffenders: Array<{ selector: string; width: number; right: number }>;
        tapTargetCount: number;
        screenshot?: { dataUrl: string; path?: string };
      }>;
      findings: Review["findings"];
      notes: string[];
    }>("/api/responsive", { method: "POST", body: JSON.stringify(body) }),

  vision: (body: {
    url: string;
    path?: string;
    provider?: string;
    model?: string;
    prompt?: string;
  }) =>
    request<{
      text: string;
      provider: string;
      model: string;
      screenshot: { dataUrl: string; path?: string };
    }>("/api/vision", { method: "POST", body: JSON.stringify(body) }),

  integrations: () => request<IntegrationsResponse>("/api/integrations"),

  recent: () => request<{ projects: string[] }>("/api/projects/recent"),
};

export interface ChatCallbacks {
  onMeta?: (meta: MetaEvent) => void;
  onAnalysis?: (analysis: AnalysisEvent) => void;
  onToken?: (text: string) => void;
  onDone?: (done: DoneEvent) => void;
  onError?: (error: { code: string; message: string; hint?: string }) => void;
}

export interface StreamResult {
  error?: { code: string; message: string; hint?: string };
  done?: DoneEvent;
}

function parseSseBlock(block: string): { event: string; data: string } | null {
  let event = "message";
  const data: string[] = [];
  for (const line of block.split(/\r?\n/)) {
    if (line.startsWith("event:")) event = line.slice(6).trim();
    else if (line.startsWith("data:")) data.push(line.slice(5).trimStart());
  }
  if (data.length === 0) return null;
  return { event, data: data.join("\n") };
}

export async function streamChat(
  body: {
    message: string;
    history: Array<{ role: string; content: string }>;
    projectPath?: string;
    provider?: string;
    model?: string;
    forceDemo?: boolean;
    temperature?: number;
    maxTokens?: number;
  },
  callbacks: ChatCallbacks,
  signal?: AbortSignal,
): Promise<StreamResult> {
  let response: Response;
  try {
    response = await fetch(`${BASE}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if ((error as Error).name === "AbortError") return {};
    const message =
      "Cannot reach the AntiSlop API. Start the backend with `npm run dev` and try again.";
    callbacks.onError?.({ code: "network_error", message });
    return { error: { code: "network_error", message } };
  }

  if (!response.ok) {
    let payload: { error?: { code?: string; message?: string; detail?: string } } = {};
    try {
      payload = (await response.json()) as typeof payload;
    } catch {
      // Keep the fallback.
    }
    const error = {
      code: payload.error?.code ?? "request_failed",
      message:
        payload.error?.message ??
        `The API returned ${response.status}. Check the backend logs.`,
      hint: payload.error?.detail,
    };
    callbacks.onError?.(error);
    return { error };
  }

  if (!response.body) {
    const error = { code: "no_stream", message: "The API returned no stream." };
    callbacks.onError?.(error);
    return { error };
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let done: DoneEvent | undefined;
  let streamError: StreamResult["error"];

  try {
    while (true) {
      const { value, done: finished } = await reader.read();
      if (finished) break;
      buffer += decoder.decode(value, { stream: true });

      let boundary = buffer.search(/\r?\n\r?\n/);
      while (boundary !== -1) {
        const block = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + (buffer[boundary] === "\r" ? 4 : 2));
        const parsed = parseSseBlock(block);
        if (parsed) {
          let data: unknown;
          try {
            data = JSON.parse(parsed.data);
          } catch {
            data = null;
          }
          if (data) {
            switch (parsed.event) {
              case "meta":
                callbacks.onMeta?.(data as MetaEvent);
                break;
              case "analysis":
                callbacks.onAnalysis?.(data as AnalysisEvent);
                break;
              case "token":
                callbacks.onToken?.((data as { text: string }).text);
                break;
              case "done":
                done = data as DoneEvent;
                callbacks.onDone?.(done);
                break;
              case "error": {
                const parsedError = data as StreamResult["error"];
                if (parsedError) {
                  streamError = parsedError;
                  callbacks.onError?.(parsedError);
                }
                break;
              }
              default:
                break;
            }
          }
        }
        boundary = buffer.search(/\r?\n\r?\n/);
      }
    }
  } catch (error) {
    if ((error as Error).name !== "AbortError") {
      const message = (error as Error).message;
      callbacks.onError?.({ code: "stream_error", message });
      return { error: { code: "stream_error", message }, done };
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }

  return { done, error: streamError };
}

export function sessionTitle(messages: Session["messages"]): string {
  const first = messages.find((message) => message.role === "user");
  if (!first) return "Untitled session";
  return first.content.replace(/\s+/g, " ").trim().slice(0, 64) || "Untitled session";
}
