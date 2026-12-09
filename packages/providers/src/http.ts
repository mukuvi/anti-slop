import { ProviderError, type ProviderErrorKind } from "./types.js";

const USER_AGENT = "AntiSlop/0.1 (+https://github.com/antislop)";

export function combineSignals(
  signal: AbortSignal | undefined,
  timeoutMs = 180_000,
): AbortSignal {
  const timeout = AbortSignal.timeout(timeoutMs);
  if (!signal) return timeout;
  if (typeof AbortSignal.any === "function") {
    return AbortSignal.any([signal, timeout]);
  }
  return signal;
}

export async function request(
  url: string,
  init: RequestInit,
  provider: string,
  label: string,
  timeoutMs = 180_000,
): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        "user-agent": USER_AGENT,
        ...(init.headers ?? {}),
      },
      signal: combineSignals(init.signal ?? undefined, timeoutMs),
    });
  } catch (error) {
    const name = (error as Error).name;
    if (name === "AbortError" || name === "TimeoutError") {
      throw new ProviderError(`${label} request was aborted or timed out.`, {
        provider,
        kind: "aborted",
        cause: error,
      });
    }
    throw new ProviderError(
      `${label} could not be reached. Check the endpoint and network connection.`,
      { provider, kind: "network", cause: error },
    );
  }

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new ProviderError(
      `${label} returned ${response.status}: ${errorDetail(body)}`,
      {
        provider,
        kind: classifyStatus(response.status),
        status: response.status,
      },
    );
  }

  return response;
}

export async function requestJson<T>(
  url: string,
  init: RequestInit,
  provider: string,
  label: string,
  timeoutMs = 180_000,
): Promise<T> {
  const response = await request(url, init, provider, label, timeoutMs);
  try {
    return (await response.json()) as T;
  } catch (error) {
    throw new ProviderError(`${label} returned a response that was not JSON.`, {
      provider,
      kind: "server",
      cause: error,
    });
  }
}

export function classifyStatus(status: number): ProviderErrorKind {
  if (status === 401 || status === 403) return "auth";
  if (status === 429) return "rate_limit";
  if (status === 400 || status === 404 || status === 422) return "config";
  if (status >= 500) return "server";
  return "unknown";
}

export function errorDetail(body: string): string {
  if (!body) return "no response body";
  let detail = body;
  try {
    const parsed = JSON.parse(body) as {
      error?: { message?: string } | string;
      message?: string;
    };
    if (typeof parsed.error === "string") detail = parsed.error;
    else if (parsed.error?.message) detail = parsed.error.message;
    else if (parsed.message) detail = parsed.message;
  } catch {
    // Keep the raw text.
  }
  detail = detail
    .replace(/\bsk-[A-Za-z0-9_-]{8,}\b/g, "[redacted]")
    .replace(/\bAIza[0-9A-Za-z_-]{10,}\b/g, "[redacted]")
    .replace(/api[_-]?key=[^&\s]+/gi, "api_key=[redacted]")
    .replace(/\s+/g, " ")
    .trim();
  return detail.slice(0, 500);
}

export interface SseEvent {
  event?: string;
  data: string;
}

/** Minimal SSE consumer. Works with OpenAI, Anthropic and Gemini streams. */
export async function consumeSse(
  response: Response,
  onEvent: (event: SseEvent) => void | Promise<void>,
): Promise<void> {
  if (!response.body) {
    throw new Error("Streaming response had no body.");
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let boundary = buffer.search(/\r?\n\r?\n/);
      while (boundary !== -1) {
        const block = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + (buffer[boundary] === "\r" ? 4 : 2));
        const lines = block.split(/\r?\n/);
        let event: string | undefined;
        const dataLines: string[] = [];
        for (const rawLine of lines) {
          const line = rawLine.trimStart();
          if (line.startsWith("event:")) event = line.slice(6).trim();
          else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
        }
        if (dataLines.length > 0) {
          await onEvent({ event, data: dataLines.join("\n") });
        }
        boundary = buffer.search(/\r?\n\r?\n/);
      }
    }
    const tail = buffer.trim();
    if (tail.startsWith("data:")) {
      await onEvent({ data: tail.slice(5).trim() });
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}

export function joinUrl(base: string, suffix: string): string {
  return `${base.replace(/\/+$/, "")}/${suffix.replace(/^\/+/, "")}`;
}
