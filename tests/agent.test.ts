import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  runAgent,
  type ChatProvider,
  type ModelRequest,
} from "@antislop/core";
import { cleanup, tempDir, writeFiles } from "./helpers";

describe("agent engine", () => {
  let root: string;

  beforeAll(async () => {
    root = await tempDir("antislop-agent-");
    await writeFiles(root, {
      "index.html": `<!doctype html><html><body class="bg-gradient-to-r from-purple-500 to-blue-500">
        <section class="min-h-screen flex flex-col items-center justify-center text-center py-32">
          <h1>Unlock the power of AI</h1>
          <p>Seamlessly supercharge your workflow.</p>
          <a href="#">Get Started</a><a href="#">Book a Demo</a>
        </section>
      </body></html>`,
    });
  });

  afterAll(async () => {
    await cleanup(root);
  });

  it("runs demo analysis and labels it without a provider", async () => {
    const tokens: string[] = [];
    const result = await runAgent(
      {
        message: "Build a modern fintech landing page for finance teams.",
      },
      { onToken: (token) => tokens.push(token) },
    );

    expect(result.mode).toBe("demo");
    expect(result.provider).toBe("demo");
    expect(result.direction).toBeTruthy();
    expect(result.direction?.industry).toBe("fintech");
    expect(result.markdown).toContain("Demo mode");
    expect(result.markdown).toContain(result.direction!.name);
    expect(tokens.join("")).toBe(result.markdown);
  });

  it("reviews a project and returns real findings in demo mode", async () => {
    const result = await runAgent({
      message: "Review this project and identify everything that looks AI-generated.",
      projectPath: root,
    });
    expect(result.mode).toBe("demo");
    expect(result.project?.hasAntiSlop).toBe(false);
    expect(result.review).toBeTruthy();
    expect(result.review!.findings.length).toBeGreaterThan(0);
    expect(result.markdown).toContain("Design slop review");
    expect(result.markdown).toContain("purple-blue-gradient");
  });

  it("does not invent a direction for a review with no project", async () => {
    const result = await runAgent({
      message: "Review this website and identify everything that looks AI-generated.",
    });
    expect(result.direction).toBeUndefined();
    expect(result.markdown).toMatch(/needs a project directory/i);
  });

  it("calls a provider when one is supplied and streams its text", async () => {
    let captured: ModelRequest | undefined;
    const fake: ChatProvider = {
      id: "fake",
      model: "fake-model",
      async complete(request) {
        captured = request;
        return { text: "A provider reply about typography.", usage: { total: 12 } };
      },
      async stream(request, onToken) {
        captured = request;
        onToken("A provider ");
        onToken("reply about typography.");
        return { text: "A provider reply about typography.", usage: { total: 12 } };
      },
    };

    const tokens: string[] = [];
    const result = await runAgent(
      {
        message: "Which typeface should a fintech dashboard use?",
        provider: fake,
        providerLabel: "fake",
        modelLabel: "fake-model",
      },
      { onToken: (token) => tokens.push(token) },
    );

    expect(result.mode).toBe("live");
    expect(result.markdown).toBe("A provider reply about typography.");
    expect(result.usage?.total).toBe(12);
    expect(tokens.join("")).toBe(result.markdown);
    expect(captured?.system).toContain("AntiSlop");
    expect(captured?.system).toContain("purple");
    expect(captured?.messages[0]?.content).toContain("typeface");
  });

  it("forceDemo never calls the provider", async () => {
    let called = false;
    const fake: ChatProvider = {
      id: "fake",
      model: "fake-model",
      async complete() {
        called = true;
        return { text: "should not happen" };
      },
    };
    const result = await runAgent({
      message: "Build a developer portfolio.",
      provider: fake,
      forceDemo: true,
    });
    expect(called).toBe(false);
    expect(result.mode).toBe("demo");
    expect(result.direction).toBeTruthy();
  });
});
