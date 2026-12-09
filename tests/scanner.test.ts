import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { scanProject, reviewToMarkdown } from "@antislop/core";
import { CLEAN_HTML, SLOP_HTML, cleanup, tempDir, writeFiles } from "./helpers";

describe("anti-slop scanner", () => {
  let slopRoot: string;
  let cleanRoot: string;
  let emptyRoot: string;

  beforeAll(async () => {
    slopRoot = await tempDir("antislop-slop-");
    cleanRoot = await tempDir("antislop-clean-");
    emptyRoot = await tempDir("antislop-empty-");
    await writeFiles(slopRoot, { "index.html": SLOP_HTML });
    await writeFiles(cleanRoot, {
      "index.html": CLEAN_HTML,
      "styles.css": `:root { --paper: #fbf3e9; --ink: #241a14; }
body { background: var(--paper); color: var(--ink); font-family: "DM Sans", sans-serif; }
h1 { font-family: "Fraunces", serif; }
@media (prefers-reduced-motion: reduce) { * { transition: none; } }`,
    });
  });

  afterAll(async () => {
    await cleanup(slopRoot);
    await cleanup(cleanRoot);
    await cleanup(emptyRoot);
  });

  it("finds the intentional generic patterns", async () => {
    const report = await scanProject(slopRoot);
    const rules = new Set(report.findings.map((finding) => finding.ruleId));
    expect(rules.has("purple-blue-gradient")).toBe(true);
    expect(rules.has("gradient-text")).toBe(true);
    expect(rules.has("rounded-card-overload")).toBe(true);
    expect(rules.has("three-column-feature-grid")).toBe(true);
    expect(rules.has("generic-saas-layout")).toBe(true);
    expect(rules.has("generated-hero-copy")).toBe(true);
    expect(rules.has("filler-content")).toBe(true);
    expect(rules.has("centered-hero-cliche")).toBe(true);
    expect(report.score).toBeLessThan(50);
    expect(report.filesScanned).toBe(1);
    expect(report.findings.every((finding) => finding.why && finding.suggestion)).toBe(true);
  });

  it("does not flag a specific, well-set page", async () => {
    const report = await scanProject(cleanRoot);
    expect(report.findings).toHaveLength(0);
    expect(report.score).toBe(100);
    expect(report.grade).toBe("A");
  });

  it("returns an unscored report instead of a false A when no source exists", async () => {
    const report = await scanProject(emptyRoot);
    expect(report.filesScanned).toBe(0);
    expect(report.score).toBe(0);
    expect(report.summary).toMatch(/no front-end source/i);
  });

  it("renders a markdown report with evidence and fixes", async () => {
    const report = await scanProject(slopRoot);
    const markdown = reviewToMarkdown(report);
    expect(markdown).toContain("# Design slop review");
    expect(markdown).toContain("Why it matters");
    expect(markdown).toContain("Fix");
    expect(markdown).toContain("purple");
  });
});
