import { promises as fs } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  AntiSlopConfigSchema,
  generateDesignDirection,
  initProject,
  loadProjectConfig,
  validateDesignSystem,
} from "@antislop/core";
import { cleanup, tempDir, writeFiles } from "./helpers";

describe("design system storage and validation", () => {
  let root: string;

  beforeAll(async () => {
    root = await tempDir("antislop-config-");
    await writeFiles(root, {
      "package.json": JSON.stringify({ name: "fixture", dependencies: { react: "19.0.0" } }),
      "index.html": "<!doctype html><html><body><h1>Fixture</h1></body></html>",
    });
  });

  afterAll(async () => {
    await cleanup(root);
  });

  it("initialises config and rules atomically", async () => {
    const direction = generateDesignDirection({
      brief: "A fintech treasury dashboard for finance teams evaluating risk.",
    });
    const result = await initProject(root, {
      name: "Fixture",
      framework: "react",
      direction,
    });
    expect(result.created).toBe(true);
    expect(result.config.designSystem.colors.background).toBe(
      direction.palette.background,
    );

    const configFile = path.join(root, ".antislop", "config.json");
    const rulesFile = path.join(root, ".antislop", "rules.md");
    const [configRaw, rulesRaw] = await Promise.all([
      fs.readFile(configFile, "utf8"),
      fs.readFile(rulesFile, "utf8"),
    ]);
    expect(() => JSON.parse(configRaw)).not.toThrow();
    expect(rulesRaw).toContain("# AntiSlop rules for Fixture");
    expect(rulesRaw).toContain(direction.palette.accent);
    expect(rulesRaw).toContain("em dash");

    const loaded = await loadProjectConfig(root);
    expect(loaded?.config.design.directionId).toBe(direction.id);
  });

  it("keeps an existing config unless forced", async () => {
    const again = await initProject(root, { name: "Ignored" });
    expect(again.created).toBe(false);
    expect(again.config.project.name).toBe("Fixture");
  });

  it("validates contrast and reports failures", async () => {
    const loaded = await loadProjectConfig(root);
    expect(loaded).toBeTruthy();
    const system = loaded!.config.designSystem;
    const valid = validateDesignSystem(system);
    expect(valid.valid).toBe(true);
    expect(valid.stats.contrastPairs).toBeGreaterThanOrEqual(5);

    const broken = JSON.parse(JSON.stringify(system)) as typeof system;
    broken.colors.ink = "#8A8A8A";
    broken.colors.muted = "#B0AAA0";
    const invalid = validateDesignSystem(broken);
    expect(invalid.valid).toBe(false);
    expect(invalid.stats.contrastFailures).toBeGreaterThan(0);
    expect(invalid.issues.some((issue) => issue.level === "error")).toBe(true);
  });

  it("rejects a malformed config", () => {
    const result = AntiSlopConfigSchema.safeParse({ version: 2 });
    expect(result.success).toBe(false);
  });
});
