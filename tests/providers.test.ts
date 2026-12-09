import { describe, expect, it } from "vitest";
import {
  AnthropicProvider,
  OpenAICompatibleProvider,
  OpenCodeProvider,
  ProviderError,
  createProvider,
  resolveProviderSettings,
} from "@antislop/providers";
import { json, sse, startMock } from "./mock-server";

describe("provider adapters", () => {
  it("calls an OpenAI-compatible endpoint and streams tokens", async () => {
    let authorization = "";
    const mock = await startMock((request, response) => {
      authorization = String(request.headers.authorization ?? "");
      const body = JSON.parse(request.body) as { stream?: boolean };
      if (body.stream) {
        sse(response, [
          `data: ${JSON.stringify({ choices: [{ delta: { content: "Hello " } }] })}\n\n`,
          `data: ${JSON.stringify({ choices: [{ delta: { content: "world" } }], usage: { prompt_tokens: 9, completion_tokens: 2, total_tokens: 11 } })}\n\n`,
          "data: [DONE]\n\n",
        ]);
        return;
      }
      json(response, {
        choices: [{ message: { content: "Complete reply" } }],
        usage: { prompt_tokens: 12, completion_tokens: 3, total_tokens: 15 },
      });
    });

    try {
      const provider = createProvider({
        provider: "openai",
        model: "mock-model",
        baseUrl: `${mock.url}/v1`,
        apiKey: "test-key",
      });
      expect(provider).toBeInstanceOf(OpenAICompatibleProvider);

      const complete = await provider.complete({
        system: "system",
        messages: [{ role: "user", content: "Hi" }],
        model: "mock-model",
        temperature: 0.2,
      });
      expect(complete.text).toBe("Complete reply");
      expect(complete.usage?.total).toBe(15);
      expect(authorization).toBe("Bearer test-key");

      const tokens: string[] = [];
      const streamed = await provider.stream!(
        {
          system: "system",
          messages: [{ role: "user", content: "Hi" }],
          model: "mock-model",
        },
        (token) => tokens.push(token),
      );
      expect(tokens.join("")).toBe("Hello world");
      expect(streamed.text).toBe("Hello world");
      expect(streamed.usage?.output).toBe(2);
    } finally {
      await mock.close();
    }
  });

  it("maps auth failures to a ProviderError", async () => {
    const mock = await startMock((_request, response) => {
      json(response, { error: { message: "Incorrect API key provided" } }, 401);
    });
    try {
      const provider = new OpenAICompatibleProvider(
        {
          provider: "openai",
          model: "mock",
          baseUrl: `${mock.url}/v1`,
          apiKey: "bad",
        },
        "OpenAI",
      );
      await expect(
        provider.complete({
          system: "s",
          messages: [{ role: "user", content: "hi" }],
          model: "mock",
        }),
      ).rejects.toMatchObject({ kind: "auth", status: 401 });
    } finally {
      await mock.close();
    }
  });

  it("calls the Anthropic Messages API", async () => {
    let apiKey = "";
    const mock = await startMock((request, response) => {
      apiKey = String(request.headers["x-api-key"] ?? "");
      expect(request.url).toBe("/v1/messages");
      json(response, {
        content: [
          { type: "text", text: "Claude " },
          { type: "text", text: "reply" },
        ],
        usage: { input_tokens: 8, output_tokens: 2 },
      });
    });
    try {
      const provider = new AnthropicProvider({
        provider: "anthropic",
        model: "claude-mock",
        baseUrl: mock.url,
        apiKey: "anthropic-key",
      });
      const result = await provider.complete({
        system: "system",
        messages: [{ role: "user", content: "Hi" }],
        model: "claude-mock",
      });
      expect(result.text).toBe("Claude reply");
      expect(result.usage?.total).toBe(10);
      expect(apiKey).toBe("anthropic-key");
    } finally {
      await mock.close();
    }
  });

  it("calls the Gemini generateContent endpoint with a server-side key", async () => {
    const mock = await startMock((request, response) => {
      expect(request.url).toContain("/v1beta/models/gemini-mock:generateContent");
      expect(request.url).toContain("key=gemini-key");
      json(response, {
        candidates: [{ content: { parts: [{ text: "Gemini reply" }] } }],
        usageMetadata: {
          promptTokenCount: 5,
          candidatesTokenCount: 2,
          totalTokenCount: 7,
        },
      });
    });
    try {
      const provider = createProvider({
        provider: "gemini",
        model: "gemini-mock",
        baseUrl: `${mock.url}/v1beta`,
        apiKey: "gemini-key",
      });
      const result = await provider.complete({
        system: "system",
        messages: [{ role: "user", content: "Hi" }],
        model: "gemini-mock",
      });
      expect(result.text).toBe("Gemini reply");
      expect(result.usage?.total).toBe(7);
    } finally {
      await mock.close();
    }
  });

  it("delegates to an OpenCode server session", async () => {
    let sessionBody: Record<string, unknown> = {};
    let promptBody: Record<string, unknown> = {};
    let deleted = false;
    const mock = await startMock((request, response) => {
      expect(String(request.headers.authorization)).toBe("Bearer opencode-token");
      if (request.method === "POST" && request.url === "/api/session") {
        sessionBody = JSON.parse(request.body) as Record<string, unknown>;
        json(response, { data: { id: "ses_mock" } });
        return;
      }
      if (request.method === "POST" && request.url === "/api/session/ses_mock/prompt") {
        promptBody = JSON.parse(request.body) as Record<string, unknown>;
        json(response, { data: { id: "msg_mock" } });
        return;
      }
      if (
        request.method === "POST" &&
        request.url === "/api/experimental/session/ses_mock/wait"
      ) {
        response.writeHead(204);
        response.end();
        return;
      }
      if (request.method === "GET" && request.url?.startsWith("/api/session/ses_mock/message")) {
        json(response, {
          data: [
            {
              id: "m1",
              type: "assistant",
              content: [{ type: "text", text: "OpenCode reply" }],
            },
          ],
        });
        return;
      }
      if (request.method === "DELETE" && request.url === "/api/session/ses_mock") {
        deleted = true;
        response.writeHead(204);
        response.end();
        return;
      }
      json(response, { error: { message: `unexpected ${request.method} ${request.url}` } }, 404);
    });

    try {
      const provider = new OpenCodeProvider({
        provider: "opencode",
        model: "mock/model",
        apiKey: "opencode-token",
        opencode: { serverUrl: mock.url, directory: "/tmp/project" },
      });
      const result = await provider.complete({
        system: "You are AntiSlop.",
        messages: [{ role: "user", content: "Review this page" }],
        model: "mock/model",
      });
      expect(result.text).toBe("OpenCode reply");
      expect(deleted).toBe(true);
      expect(sessionBody.model).toEqual({ providerID: "mock", id: "model" });
      expect(sessionBody.location).toEqual({ directory: "/tmp/project" });
      expect(String(promptBody.text)).toContain("You are AntiSlop.");
    } finally {
      await mock.close();
    }
  });

  it("falls back to Basic auth for a manually started OpenCode server", async () => {
    const expected = Buffer.from("opencode:server-password").toString("base64");
    const mock = await startMock((request, response) => {
      if (request.headers.authorization !== `Basic ${expected}`) {
        json(response, { error: { message: "Authentication required" } }, 401);
        return;
      }
      if (request.method === "POST" && request.url === "/api/session") {
        json(response, { data: { id: "ses_mock" } });
        return;
      }
      if (request.method === "POST" && request.url === "/api/session/ses_mock/prompt") {
        json(response, { data: { id: "msg_mock" } });
        return;
      }
      if (
        request.method === "POST" &&
        request.url === "/api/experimental/session/ses_mock/wait"
      ) {
        response.writeHead(204);
        response.end();
        return;
      }
      if (request.method === "GET" && request.url?.startsWith("/api/session/ses_mock/message")) {
        json(response, {
          data: [
            {
              id: "m1",
              type: "assistant",
              content: [{ type: "text", text: "Basic auth works" }],
            },
          ],
        });
        return;
      }
      if (request.method === "DELETE" && request.url === "/api/session/ses_mock") {
        response.writeHead(204);
        response.end();
        return;
      }
      json(response, { error: { message: "not found" } }, 404);
    });

    try {
      const provider = new OpenCodeProvider({
        provider: "opencode",
        model: "mock/model",
        apiKey: "server-password",
        opencode: { serverUrl: mock.url, directory: "/tmp/project" },
      });
      // Every request fails with Bearer and succeeds with Basic, so the full
      // session flow only completes when the fallback is applied consistently.
      const result = await provider.complete({
        system: "You are AntiSlop.",
        messages: [{ role: "user", content: "Hello" }],
        model: "mock/model",
      });
      expect(result.text).toBe("Basic auth works");
    } finally {
      await mock.close();
    }
  });

  it("requires a key for key-based providers", () => {
    expect(() =>
      createProvider({ provider: "anthropic", model: "claude-mock" }),
    ).toThrow(ProviderError);
    expect(() => createProvider({ provider: "custom", model: "x", baseUrl: "" })).toThrow(
      /base URL/i,
    );
  });

  it("resolves documented environment variables without a key in code", () => {
    const settings = resolveProviderSettings(
      { provider: "deepseek", model: "deepseek-chat" },
      {
        ANTISLOP_DEEPSEEK_API_KEY: "env-key",
        ANTISLOP_DEEPSEEK_BASE_URL: "https://example.test/v1",
      } as NodeJS.ProcessEnv,
    );
    expect(settings.apiKey).toBe("env-key");
    expect(settings.baseUrl).toBe("https://example.test/v1");
  });
});
