import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { inspectProject } from "@antislop/core";
import { cleanup, tempDir, writeFiles } from "./helpers";

describe("project inspection", () => {
  const roots: string[] = [];
  let nextRoot: string;
  let monorepoRoot: string;

  beforeAll(async () => {
    nextRoot = await tempDir("antislop-next-");
    monorepoRoot = await tempDir("antislop-mono-");
    roots.push(nextRoot, monorepoRoot);

    await writeFiles(nextRoot, {
      "package.json": JSON.stringify({
        name: "@example/web",
        dependencies: { next: "15.0.0", react: "19.0.0" },
        devDependencies: { tailwindcss: "3.4.0", typescript: "5.9.0" },
        scripts: { dev: "next dev" },
      }),
      "tsconfig.json": "{}",
      "tailwind.config.ts": `export default {
        theme: { extend: { colors: { ink: "#111111", accent: "#C2410C" }, fontFamily: { display: ["Fraunces"] }, borderRadius: { card: "4px" } } }
      };`,
      "app/page.tsx": `export default function Page() { return <section><h1>Home</h1></section>; }`,
      "app/layout.tsx": `export default function Layout({ children }: { children: React.ReactNode }) { return <html><body>{children}</body></html>; }`,
      "components/Button.tsx": `export function Button() { return <button className="rounded">Go</button>; }`,
      "styles/globals.css": `:root { --color-ink: #111111; --color-accent: #C2410C; }\nbody { font-family: "Instrument Sans", sans-serif; }`,
    });

    await writeFiles(monorepoRoot, {
      "package.json": JSON.stringify({
        name: "workspace",
        private: true,
        workspaces: ["packages/*"],
      }),
      "packages/web/package.json": JSON.stringify({
        name: "@example/web",
        dependencies: { react: "19.0.0", tailwindcss: "3.4.0" },
      }),
      "packages/web/index.html": "<!doctype html><html><body><h1>Web</h1></body></html>",
    });
  });

  afterAll(async () => {
    for (const root of roots) await cleanup(root);
  });

  it("detects Next.js, Tailwind, routes, components and tokens", async () => {
    const profile = await inspectProject(nextRoot);
    expect(profile.framework).toBe("nextjs");
    expect(profile.frameworkVersion).toBe("15.0.0");
    expect(profile.typescript).toBe(true);
    expect(profile.styling).toContain("Tailwind CSS");
    expect(profile.pages).toContain("/");
    expect(profile.components.some((component) => component.kind === "page")).toBe(true);
    expect(profile.components.some((component) => component.kind === "layout")).toBe(true);
    expect(profile.components.some((component) => component.path === "components/Button.tsx")).toBe(true);
    expect(profile.tokens.tailwindColors).toContain("ink");
    expect(profile.tokens.tailwindColors).toContain("accent");
    expect(profile.tokens.cssVariables["--color-ink"]).toBe("#111111");
    expect(profile.tokens.fontFamilies).toContain("Instrument Sans");
    expect(profile.hasAntiSlop).toBe(false);
    expect(profile.packageManager).toBe("unknown");
  });

  it("merges workspace dependencies in a monorepo root", async () => {
    const profile = await inspectProject(monorepoRoot);
    expect(profile.framework).toBe("react");
    expect(profile.styling).toContain("Tailwind CSS");
    expect(profile.signals.some((signal) => /Monorepo/.test(signal))).toBe(true);
  });

  it("rejects a path that is not a directory", async () => {
    await expect(inspectProject("/definitely/not/a/project")).rejects.toThrow();
  });

  it("enforces allowed roots when supplied", async () => {
    await expect(
      inspectProject(nextRoot, { allowedRoots: ["/tmp/another-root"] }),
    ).rejects.toThrow(/outside the allowed roots/i);
  });
});
