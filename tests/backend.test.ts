import { promises as fs } from "node:fs";
import path from "node:path";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, tempDir, writeFiles } from "./helpers";

let root: string;
let home: string;
let server: Server;
let base: string;

async function call(
  route: string,
  init: RequestInit = {},
): Promise<{ status: number; json: Record<string, unknown>; text: string }> {
  const response = await fetch(`${base}${route}`, {
    ...init,
    headers: {
      ...(init.body ? { "content-type": "application/json" } : {}),
      ...(init.headers ?? {}),
    },
  });
  const text = await response.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(text) as Record<string, unknown>;
  } catch {
    parsed = {};
  }
  return { status: response.status, json: parsed, text };
}

beforeAll(async () => {
  root = await tempDir("antislop-api-");
  home = await tempDir("antislop-home-");
  await writeFiles(root, {
    "package.json": JSON.stringify({
      name: "api-fixture",
      dependencies: { react: "19.0.0" },
    }),
    "index.html": `<!doctype html><html><body class="bg-gradient-to-r from-purple-500 to-blue-500">
      <main class="min-h-screen flex flex-col items-center justify-center text-center py-32">
        <h1 class="text-6xl">Unlock the power of AI</h1>
        <p>Seamlessly supercharge your workflow.</p>
        <a href="#">Get Started</a><a href="#">Book a Demo</a>
        <div class="grid grid-cols-3 gap-8 py-24">
          <div class="rounded-3xl shadow-xl"><h3>One</h3><p>Lorem ipsum</p></div>
          <div class="rounded-3xl shadow-xl"><h3>Two</h3><p>Lorem ipsum</p></div>
          <div class="rounded-3xl shadow-xl"><h3>Three</h3><p>Lorem ipsum</p></div>
        </div>
      </main></body></html>`,
  });

  process.env.ANTISLOP_HOME = home;
  process.env.ANTISLOP_ALLOWED_ROOTS = root;
  process.env.ANTISLOP_PROVIDER = "demo";
  vi.resetModules();
  const { createApp } = await import("../packages/backend/src/app.ts");
  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No server address");
  base = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
  await cleanup(root);
  await cleanup(home);
});

describe("backend API", () => {
  it("reports health and allowed roots", async () => {
    const result = await call("/api/health");
    expect(result.status).toBe(200);
    expect(result.json.ok).toBe(true);
    expect(result.json.allowedRoots).toEqual([root]);
  });

  it("inspects a project without writing to it", async () => {
    const result = await call("/api/projects/inspect", {
      method: "POST",
      body: JSON.stringify({ path: root }),
    });
    expect(result.status).toBe(200);
    const project = result.json.project as Record<string, unknown>;
    expect(project.framework).toBe("react");
    expect(project.hasAntiSlop).toBe(false);
    const configPath = path.join(root, ".antislop", "config.json");
    await expect(fs.access(configPath)).rejects.toThrow();
  });

  it("rejects paths outside the allowed roots", async () => {
    const result = await call("/api/projects/inspect", {
      method: "POST",
      body: JSON.stringify({ path: "/etc" }),
    });
    expect(result.status).toBe(403);
    expect((result.json.error as Record<string, unknown>).code).toBe("path_not_allowed");
  });

  it("runs a static review and returns findings", async () => {
    const result = await call("/api/review", {
      method: "POST",
      body: JSON.stringify({ path: root }),
    });
    expect(result.status).toBe(200);
    const review = result.json.review as Record<string, unknown>;
    expect(Number(review.score)).toBeLessThan(70);
    expect(Array.isArray(review.findings)).toBe(true);
    expect(String(result.json.markdown)).toContain("Design slop review");
  });

  it("stores provider keys only on the server", async () => {
    const save = await call("/api/config", {
      method: "PUT",
      body: JSON.stringify({
        provider: "openai",
        model: "gpt-test",
        apiKey: "super-secret-test-key",
        temperature: 0.4,
      }),
    });
    expect(save.status).toBe(200);
    expect(save.text).not.toContain("super-secret-test-key");

    const config = await call("/api/config");
    expect(config.status).toBe(200);
    expect(config.text).not.toContain("super-secret-test-key");
    const credentials = JSON.parse(
      await fs.readFile(path.join(home, "credentials.json"), "utf8"),
    ) as { providers: Record<string, { apiKey?: string }> };
    expect(credentials.providers.openai?.apiKey).toBe("super-secret-test-key");
    const mode = (await fs.stat(path.join(home, "credentials.json"))).mode & 0o777;
    expect(mode).toBe(0o600);

    // Return to demo so later chat tests do not attempt a network call.
    await call("/api/config", {
      method: "PUT",
      body: JSON.stringify({ provider: "demo", model: "" }),
    });
  });

  it("generates a direction", async () => {
    const result = await call("/api/direction", {
      method: "POST",
      body: JSON.stringify({
        brief: "A treasury dashboard for finance teams evaluating risk.",
        count: 1,
      }),
    });
    expect(result.status).toBe(200);
    const direction = result.json.direction as Record<string, unknown>;
    expect(direction.industry).toBe("fintech");
    expect(String(result.json.markdown)).toContain("Design direction");
  });

  it("requires approval before writing project files", async () => {
    const denied = await call("/api/projects/init", {
      method: "POST",
      body: JSON.stringify({ path: root, approved: false }),
    });
    expect(denied.status).toBe(403);

    const allowed = await call("/api/projects/init", {
      method: "POST",
      body: JSON.stringify({
        path: root,
        approved: true,
        brief: "A specific product page for a coffee roaster.",
      }),
    });
    expect(allowed.status).toBe(200);
    expect(allowed.json.created).toBe(true);
    await fs.access(path.join(root, ".antislop", "config.json"));
    await fs.access(path.join(root, ".antislop", "rules.md"));

    const validation = await call("/api/projects/validate", {
      method: "POST",
      body: JSON.stringify({ path: root }),
    });
    expect(validation.status).toBe(200);
    expect((validation.json.validation as Record<string, unknown>).valid).toBe(true);
  });

  it("streams a clearly labelled demo response over SSE", async () => {
    const response = await fetch(`${base}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        message: "Review this project and identify everything that looks AI-generated.",
        projectPath: root,
        provider: "demo",
      }),
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    const text = await response.text();
    expect(text).toContain("event: meta");
    expect(text).toContain("event: token");
    expect(text).toContain("Demo mode");
    expect(text).toContain("event: done");
    expect(text).not.toContain("super-secret-test-key");
  });

  it("returns a validation error for a bad body", async () => {
    const result = await call("/api/chat", {
      method: "POST",
      body: JSON.stringify({ message: "" }),
    });
    expect(result.status).toBe(400);
    expect((result.json.error as Record<string, unknown>).code).toBe("validation_error");
  });
});
