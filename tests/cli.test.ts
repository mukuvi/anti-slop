import { execFileSync } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cleanup, tempDir, writeFiles } from "./helpers";

const cli = path.join(process.cwd(), "packages", "cli", "dist", "index.js");
const available = await fs
  .access(cli)
  .then(() => true)
  .catch(() => false);

function run(args: string[], cwd?: string): { stdout: string; status: number } {
  try {
    const stdout = execFileSync(process.execPath, [cli, ...args], {
      cwd: cwd ?? process.cwd(),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, NO_COLOR: "1" },
    });
    return { stdout, status: 0 };
  } catch (error) {
    const failure = error as { stdout?: string; status?: number };
    return { stdout: failure.stdout ?? "", status: failure.status ?? 1 };
  }
}

describe.skipIf(!available)("CLI integration", () => {
  let root: string;

  beforeAll(async () => {
    root = await tempDir("antislop-cli-");
    await writeFiles(root, {
      "package.json": JSON.stringify({
        name: "cli-fixture",
        dependencies: { react: "19.0.0" },
      }),
      "index.html": `<!doctype html><html><body class="bg-gradient-to-r from-purple-500 to-blue-500">
        <h1>Unlock the power of AI</h1>
        <p>Seamlessly supercharge your workflow.</p>
        <div class="grid grid-cols-3"><div class="rounded-3xl"><h3>A</h3></div><div class="rounded-3xl"><h3>B</h3></div><div class="rounded-3xl"><h3>C</h3></div></div>
        <div class="grid grid-cols-3"><div class="rounded-3xl"><h3>D</h3></div><div class="rounded-3xl"><h3>E</h3></div><div class="rounded-3xl"><h3>F</h3></div></div>
      </body></html>`,
    });
  });

  afterAll(async () => {
    await cleanup(root);
  });

  it("lists directions as JSON", () => {
    const result = run(["directions", "--json"]);
    expect(result.status).toBe(0);
    const parsed = JSON.parse(result.stdout) as { directions: Array<{ id: string }> };
    expect(parsed.directions.length).toBeGreaterThanOrEqual(10);
    expect(parsed.directions.some((entry) => entry.id === "editorial-ledger")).toBe(true);
  });

  it("analyzes a project as JSON", () => {
    const result = run(["analyze", root, "--json"]);
    expect(result.status).toBe(0);
    const parsed = JSON.parse(result.stdout) as {
      project: { framework: string; hasAntiSlop: boolean };
    };
    expect(parsed.project.framework).toBe("react");
    expect(parsed.project.hasAntiSlop).toBe(false);
  });

  it("initialises a project with approval and is idempotent", async () => {
    const first = run([
      "init",
      root,
      "--yes",
      "--brief",
      "A specific product page for a coffee roaster.",
      "--json",
    ]);
    expect(first.status).toBe(0);
    const firstPayload = JSON.parse(first.stdout) as { created: boolean };
    expect(firstPayload.created).toBe(true);
    await fs.access(path.join(root, ".antislop", "config.json"));
    await fs.access(path.join(root, ".antislop", "rules.md"));

    const second = run(["init", root, "--yes", "--json"]);
    expect(second.status).toBe(0);
    const secondPayload = JSON.parse(second.stdout) as { created: boolean; reason?: string };
    expect(secondPayload.created).toBe(false);
    expect(secondPayload.reason).toBe("already-configured");
  });

  it("reviews and returns a machine-readable report", () => {
    const result = run(["review", root, "--json"]);
    expect(result.status).toBe(0);
    const parsed = JSON.parse(result.stdout) as {
      review: { score: number; findings: Array<{ ruleId: string }> };
    };
    expect(parsed.review.score).toBeLessThan(90);
    expect(parsed.review.findings.length).toBeGreaterThan(0);
  });

  it("does not write an improvement plan without --yes", () => {
    const result = run(["improve", root, "--json"]);
    expect(result.status).toBe(0);
    const parsed = JSON.parse(result.stdout) as { written: string | null; markdown: string };
    expect(parsed.written).toBeNull();
    expect(parsed.markdown).toContain("Improvement plan");
  });
});
