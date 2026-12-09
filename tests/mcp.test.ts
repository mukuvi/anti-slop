import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, tempDir, writeFiles } from "./helpers";

let root: string;
let client: Client;

beforeAll(async () => {
  root = await tempDir("antislop-mcp-");
  await writeFiles(root, {
    "index.html": `<!doctype html><html><body class="bg-gradient-to-r from-purple-500 to-blue-500">
      <section class="min-h-screen flex flex-col items-center justify-center text-center py-32">
        <h1>Unlock the power of AI</h1>
        <p>Seamlessly supercharge your workflow.</p>
        <a href="#">Get Started</a><a href="#">Book a Demo</a>
      </section>
      <div class="grid grid-cols-3"><div class="rounded-3xl"><h3>A</h3></div><div class="rounded-3xl"><h3>B</h3></div><div class="rounded-3xl"><h3>C</h3></div></div>
      <div class="grid grid-cols-3"><div class="rounded-3xl"><h3>D</h3></div><div class="rounded-3xl"><h3>E</h3></div><div class="rounded-3xl"><h3>F</h3></div></div>
    </body></html>`,
  });

  process.env.ANTISLOP_ALLOWED_ROOTS = root;
  vi.resetModules();
  const { createMcpServer } = await import("@antislop/mcp");
  const server = createMcpServer();
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);

  client = new Client({ name: "antislop-test", version: "1.0.0" });
  await client.connect(clientTransport);
});

afterAll(async () => {
  await client.close();
  await cleanup(root);
});

function textOf(result: Awaited<ReturnType<Client["callTool"]>>): string {
  const content = result.content as Array<{ type: string; text?: string }>;
  return content
    .filter((part) => part.type === "text")
    .map((part) => part.text ?? "")
    .join("\n");
}

describe("MCP server", () => {
  it("exposes the eight documented tools", async () => {
    const tools = await client.listTools();
    const names = tools.tools.map((tool) => tool.name).sort();
    expect(names).toEqual(
      [
        "analyze_design",
        "detect_design_slop",
        "generate_design_direction",
        "inspect_project",
        "inspect_responsiveness",
        "recommend_improvements",
        "review_ui",
        "validate_design_system",
      ].sort(),
    );
  });

  it("generates a direction over MCP", async () => {
    const result = await client.callTool({
      name: "generate_design_direction",
      arguments: {
        brief: "A luxurious but quiet hotel in the Dolomites.",
        alternatives: 1,
      },
    });
    expect(result.isError).not.toBe(true);
    const payload = JSON.parse(textOf(result)) as {
      direction: { id: string; palette: { background: string } };
      markdown: string;
      alternatives: unknown[];
    };
    expect(payload.direction.id).toBeTruthy();
    expect(payload.direction.palette.background).toMatch(/^#/);
    expect(payload.markdown).toContain("Design direction");
    expect(payload.alternatives.length).toBe(1);
  });

  it("inspects a project read-only", async () => {
    const result = await client.callTool({
      name: "inspect_project",
      arguments: { path: root },
    });
    expect(result.isError).not.toBe(true);
    const payload = JSON.parse(textOf(result)) as {
      project: { framework: string; hasAntiSlop: boolean };
      config: unknown;
    };
    expect(payload.project.framework).toBe("html");
    expect(payload.project.hasAntiSlop).toBe(false);
    expect(payload.config).toBeNull();
  });

  it("detects slop and returns targeted fixes", async () => {
    const result = await client.callTool({
      name: "detect_design_slop",
      arguments: { path: root, minSeverity: "medium" },
    });
    expect(result.isError).not.toBe(true);
    const payload = JSON.parse(textOf(result)) as {
      score: number;
      findings: Array<{ ruleId: string; suggestion: string }>;
    };
    expect(payload.score).toBeLessThan(90);
    expect(payload.findings.length).toBeGreaterThan(0);
    expect(payload.findings.every((finding) => finding.suggestion.length > 0)).toBe(true);
    expect(payload.findings.some((finding) => finding.ruleId === "purple-blue-gradient")).toBe(
      true,
    );
    expect(payload.findings.some((finding) => finding.ruleId === "generated-hero-copy")).toBe(
      true,
    );
  });

  it("returns a clear error for a project without a config", async () => {
    const result = await client.callTool({
      name: "validate_design_system",
      arguments: { path: root },
    });
    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain("antislop init");
  });

  it("refuses a path outside the MCP allowed roots", async () => {
    const result = await client.callTool({
      name: "inspect_project",
      arguments: { path: "/etc" },
    });
    expect(result.isError).toBe(true);
    expect(textOf(result)).toMatch(/allowed roots/i);
  });
});
