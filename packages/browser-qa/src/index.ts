import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import type { SlopFinding, Severity } from "@antislop/core";
import { RULE_MAP } from "@antislop/core";
import { collectDom } from "./dom.js";
import {
  BrowserQaUnavailableError,
  DEFAULT_VIEWPORTS,
  type BrowserQaOptions,
  type BrowserReview,
  type DomSnapshot,
  type ResponsiveReport,
  type Screenshot,
  type Viewport,
  type ViewportResult,
} from "./types.js";

type PlaywrightModule = {
  chromium: {
    launch: (options?: Record<string, unknown>) => Promise<BrowserLike>;
    executablePath?: () => string;
  };
};

interface PageLike {
  goto: (url: string, options?: Record<string, unknown>) => Promise<unknown>;
  waitForLoadState: (state: string, options?: Record<string, unknown>) => Promise<void>;
  waitForTimeout: (ms: number) => Promise<void>;
  evaluate: <T>(fn: () => T) => Promise<T>;
  screenshot: (options?: Record<string, unknown>) => Promise<Buffer>;
  close: () => Promise<void>;
}

interface ContextLike {
  newPage: () => Promise<PageLike>;
  close: () => Promise<void>;
}

interface BrowserLike {
  newContext: (options?: Record<string, unknown>) => Promise<ContextLike>;
  close: () => Promise<void>;
}

let modulePromise: Promise<PlaywrightModule> | undefined;

async function loadPlaywright(): Promise<PlaywrightModule> {
  if (!modulePromise) {
    const specifier = "playwright";
    modulePromise = import(specifier).catch(() => {
      throw new BrowserQaUnavailableError(
        "Browser QA needs Playwright. Install it in the project or in AntiSlop: `npm install playwright` then `npx playwright install chromium`.",
      );
    }) as Promise<PlaywrightModule>;
  }
  return modulePromise;
}

export async function checkBrowser(): Promise<{ available: boolean; detail: string }> {
  if (process.env.ANTISLOP_BROWSER_QA === "0") {
    return {
      available: false,
      detail: "Browser QA is disabled by ANTISLOP_BROWSER_QA=0.",
    };
  }
  try {
    const playwright = await loadPlaywright();
    if (playwright.chromium.executablePath) {
      const executable = playwright.chromium.executablePath();
      try {
        await fs.access(executable);
      } catch {
        return {
          available: false,
          detail: `Playwright is installed but Chromium is missing. Run: npx playwright install chromium`,
        };
      }
    }
    return { available: true, detail: "Playwright Chromium is available." };
  } catch (error) {
    return { available: false, detail: (error as Error).message };
  }
}

function validateUrl(url: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("The URL is not valid. Include the protocol, for example http://localhost:3000.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http and https URLs can be reviewed. Local file URLs are not allowed.");
  }
  if (parsed.username || parsed.password) {
    throw new Error("URLs containing credentials are not allowed. Use a local URL without embedded auth.");
  }
  return parsed.toString();
}

function safeName(value: string): string {
  return value.replace(/[^a-zA-Z0-9-_]/g, "-").slice(0, 40);
}

function finding(
  ruleId: string,
  url: string,
  evidence: string,
  options: {
    count?: number;
    viewport?: string;
    severity?: Severity;
    extra?: string;
  } = {},
): SlopFinding {
  const rule = RULE_MAP[ruleId];
  if (!rule) throw new Error(`Unknown browser rule: ${ruleId}`);
  return {
    id: `${ruleId}-${safeName(options.viewport ?? "page")}`,
    ruleId,
    title: rule.title,
    category: rule.category,
    severity: options.severity ?? rule.severity,
    confidence: 0.95,
    file: url,
    evidence,
    why: rule.why,
    suggestion: [rule.fix, options.extra].filter(Boolean).join(" "),
    occurrences: options.count ?? 1,
  };
}

export async function capturePage(options: BrowserQaOptions): Promise<{
  url: string;
  results: ViewportResult[];
  outputDir?: string;
  notes: string[];
}> {
  const url = validateUrl(options.url);
  const viewports = options.viewports ?? DEFAULT_VIEWPORTS;
  const timeout = options.timeoutMs ?? 25_000;
  const playwright = await loadPlaywright();

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outputDir =
    options.outputDir ??
    (options.projectPath
      ? path.join(options.projectPath, ".antislop", "screenshots", timestamp)
      : path.join(os.tmpdir(), "antislop-screenshots", timestamp));
  if (options.includeScreenshots !== false) {
    await fs.mkdir(outputDir, { recursive: true });
  }

  const browser = await playwright.chromium.launch({
    headless: true,
    args:
      process.env.ANTISLOP_CHROMIUM_NO_SANDBOX === "1"
        ? ["--no-sandbox", "--disable-dev-shm-usage"]
        : [],
  });

  const results: ViewportResult[] = [];
  const notes: string[] = [];

  try {
    for (const viewport of viewports) {
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        deviceScaleFactor: viewport.deviceScaleFactor ?? 1,
        isMobile: viewport.isMobile ?? false,
        reducedMotion: "no-preference",
      });
      const page = await context.newPage();
      try {
        await page.goto(url, { waitUntil: "domcontentloaded", timeout });
        await page.waitForTimeout(options.settleMs ?? 600);
        await page
          .waitForLoadState("networkidle", { timeout: Math.min(timeout, 5000) })
          .catch(() => undefined);

        const dom = await page.evaluate(collectDom);
        let screenshot: Screenshot | undefined;

        if (options.includeScreenshots !== false) {
          const buffer = await page.screenshot({
            type: "jpeg",
            quality: 74,
            fullPage: false,
          });
          const file = path.join(outputDir, `${safeName(viewport.name)}.jpg`);
          await fs.writeFile(file, buffer);
          let fullPagePath: string | undefined;
          if (options.fullPage) {
            const full = await page.screenshot({ type: "jpeg", quality: 70, fullPage: true });
            fullPagePath = path.join(outputDir, `${safeName(viewport.name)}-full.jpg`);
            await fs.writeFile(fullPagePath, full);
          }
          screenshot = {
            viewport: viewport.name,
            mimeType: "image/jpeg",
            dataUrl: `data:image/jpeg;base64,${buffer.toString("base64")}`,
            path: file,
            fullPagePath,
          };
        }

        results.push({ viewport, dom, screenshot });
      } catch (error) {
        notes.push(
          `${viewport.name} (${viewport.width}px) failed to load: ${(error as Error).message}`,
        );
      } finally {
        await page.close().catch(() => undefined);
        await context.close().catch(() => undefined);
      }
    }
  } finally {
    await browser.close().catch(() => undefined);
  }

  return {
    url,
    results,
    outputDir: options.includeScreenshots === false ? undefined : outputDir,
    notes,
  };
}

function aggregateFindings(results: ViewportResult[]): {
  findings: SlopFinding[];
  notes: string[];
} {
  const desktop = results.find((result) => result.viewport.name === "desktop") ?? results[0];
  const findings: SlopFinding[] = [];
  const notes: string[] = [];
  if (!desktop) return { findings, notes };

  const url = desktop.dom.url;
  const overflows = results.filter((result) => result.dom.overflow);
  if (overflows.length > 0) {
    const first = overflows[0]!;
    findings.push(
      finding(
        "horizontal-overflow",
        url,
        `${first.viewport.name} (${first.viewport.width}px) scrolls to ${first.dom.scrollWidth}px. Widest: ${first.dom.overflowOffenders[0]?.selector ?? "unknown"}.`,
        {
          count: overflows.length,
          viewport: first.viewport.name,
          extra: `Affected viewports: ${overflows.map((result) => result.viewport.name).join(", ")}.`,
        },
      ),
    );
  }

  const missingAlt = desktop.dom.counts.imagesMissingAlt;
  if (missingAlt > 0) {
    findings.push(
      finding("missing-alt-text", url, `${missingAlt} image element(s) have no alt attribute.`, {
        count: missingAlt,
        extra: "Decorative images should use alt=\"\" rather than omitting the attribute.",
      }),
    );
  }

  const unlabeled = desktop.dom.counts.unlabeledInputs;
  if (unlabeled > 0) {
    findings.push(
      finding("missing-form-label", url, `${unlabeled} form control(s) have no accessible label.`, {
        count: unlabeled,
      }),
    );
  }

  const contrastFailure = results
    .flatMap((result) => result.dom.contrastFailures.map((failure) => ({ result, failure })))
    .sort((a, b) => a.failure.ratio - b.failure.ratio)[0];
  if (contrastFailure) {
    findings.push(
      finding(
        "low-contrast-rendered",
        url,
        `${contrastFailure.failure.selector} "${contrastFailure.failure.text}" measures ${contrastFailure.failure.ratio}:1 at ${contrastFailure.failure.fontSize}px.`,
        {
          viewport: contrastFailure.result.viewport.name,
          count: results.reduce(
            (sum, result) => sum + result.dom.contrastFailures.length,
            0,
          ),
        },
      ),
    );
  }

  const tapTargets = results.flatMap((result) =>
    result.dom.tapTargets.map((target) => ({ result, target })),
  );
  if (tapTargets.length > 0) {
    const first = tapTargets[0]!;
    findings.push(
      finding(
        "small-tap-target",
        url,
        `${first.target.selector} is ${first.target.width}x${first.target.height}px.`,
        {
          count: tapTargets.length,
          viewport: first.result.viewport.name,
          extra: `Other examples: ${tapTargets
            .slice(1, 4)
            .map((entry) => `${entry.target.selector} (${entry.target.width}x${entry.target.height})`)
            .join(", ")}.`,
        },
      ),
    );
  }

  const tiny = desktop.dom.tinyText;
  if (tiny.length > 0) {
    findings.push(
      finding(
        "tiny-text",
        url,
        `${tiny[0]!.selector} renders at ${tiny[0]!.size}px: "${tiny[0]!.text}".`,
        { count: tiny.length, viewport: desktop.viewport.name },
      ),
    );
  }

  const h1Count = desktop.dom.headings.filter((heading) => heading.level === 1).length;
  const levels = desktop.dom.headings.map((heading) => heading.level);
  let skips = false;
  for (let index = 1; index < levels.length; index += 1) {
    if (levels[index]! > levels[index - 1]! + 1) skips = true;
  }
  if (h1Count !== 1 || skips) {
    findings.push(
      finding(
        "heading-structure",
        url,
        `${h1Count} h1 element(s)${skips ? "; heading levels skip" : ""}. Sequence: ${levels.join(" > ")}.`,
        { viewport: desktop.viewport.name },
      ),
    );
  }

  if (desktop.dom.counts.backdropBlur > 0) {
    findings.push(
      finding(
        "rendered-glass",
        url,
        `${desktop.dom.counts.backdropBlur} element(s) apply backdrop blur.`,
        { count: desktop.dom.counts.backdropBlur },
      ),
    );
  }

  const significantRadii = desktop.dom.radii.filter(
    (entry) => entry.count >= 2 && !/50%|9999px/.test(entry.value),
  );
  if (significantRadii.length > 3) {
    findings.push(
      finding(
        "rendered-radius-drift",
        url,
        `${significantRadii.length} radii recur across surfaces: ${significantRadii
          .map((entry) => entry.value)
          .join(", ")}.`,
        { count: significantRadii.length },
      ),
    );
  }

  const fonts = desktop.dom.fonts.filter(
    (font) => !/^(serif|sans-serif|monospace|system-ui|ui-)/i.test(font),
  );
  if (fonts.length > 4) {
    findings.push(
      finding(
        "weak-font-pairing",
        url,
        `${fonts.length} typefaces render: ${fonts.slice(0, 6).join(", ")}.`,
        { count: fonts.length, severity: "medium" },
      ),
    );
  }

  if (desktop.dom.counts.animated > 0) {
    const hasReducedMotion = false;
    if (hasReducedMotion) {
      notes.push("Reduced motion was not emulated in this pass.");
    }
  }

  if (desktop.dom.counts.gradients > 6) {
    notes.push(
      `${desktop.dom.counts.gradients} elements render CSS gradients. Verify each one is intentional rather than atmospheric.`,
    );
  }
  if (desktop.dom.counts.shadows > 10) {
    notes.push(
      `${desktop.dom.counts.shadows} elements render box shadows. Check whether elevation encodes hierarchy or is decoration.`,
    );
  }

  return { findings, notes };
}

export async function reviewRendered(options: BrowserQaOptions): Promise<BrowserReview> {
  const capture = await capturePage(options);
  const { findings, notes } = aggregateFindings(capture.results);

  return {
    url: capture.url,
    generatedAt: new Date().toISOString(),
    mode: "browser",
    viewports: capture.results.map((result) => ({
      name: result.viewport.name,
      width: result.viewport.width,
      height: result.viewport.height,
      overflow: result.dom.overflow,
      scrollWidth: result.dom.scrollWidth,
      screenshot: result.screenshot,
      dom: result.dom,
    })),
    findings,
    notes: [...capture.notes, ...notes],
    demo: false,
  };
}

export async function inspectResponsiveness(
  options: BrowserQaOptions,
): Promise<ResponsiveReport> {
  const capture = await capturePage({
    ...options,
    includeScreenshots: options.includeScreenshots ?? true,
  });
  const findings: SlopFinding[] = [];

  for (const result of capture.results) {
    if (result.dom.overflow) {
      findings.push(
        finding(
          "horizontal-overflow",
          capture.url,
          `${result.viewport.name} (${result.viewport.width}px) overflows to ${result.dom.scrollWidth}px.`,
          { viewport: result.viewport.name },
        ),
      );
    }
    if (result.dom.tapTargets.length > 0) {
      findings.push(
        finding(
          "small-tap-target",
          capture.url,
          `${result.viewport.name}: ${result.dom.tapTargets.length} controls below the minimum touch size.`,
          {
            count: result.dom.tapTargets.length,
            viewport: result.viewport.name,
          },
        ),
      );
    }
  }

  return {
    url: capture.url,
    generatedAt: new Date().toISOString(),
    viewports: capture.results.map((result) => ({
      name: result.viewport.name,
      width: result.viewport.width,
      height: result.viewport.height,
      overflow: result.dom.overflow,
      scrollWidth: result.dom.scrollWidth,
      overflowOffenders: result.dom.overflowOffenders,
      tapTargetCount: result.dom.tapTargets.length,
      screenshot: result.screenshot,
    })),
    findings,
    notes: [
      ...capture.notes,
      "Viewport checks cover layout overflow and touch targets. They do not replace a visual review.",
    ],
  };
}

export function browserReviewToMarkdown(review: BrowserReview): string {
  const screenshots = review.viewports
    .map(
      (viewport) =>
        `- **${viewport.name}** ${viewport.width}×${viewport.height} · scroll width ${viewport.scrollWidth}px · ${viewport.overflow ? "overflow" : "no overflow"}`,
    )
    .join("\n");

  const findings = review.findings
    .map(
      (item, index) =>
        `${index + 1}. **${item.title}** (${item.severity}) · \`${item.evidence}\`\n   ${item.suggestion}`,
    )
    .join("\n\n");

  return `# Rendered review

**URL:** ${review.url}  
**Captured:** ${review.generatedAt}

## Viewports

${screenshots}

## Findings

${findings || "No rendered accessibility or layout findings."}

${review.notes.map((note) => `> ${note}`).join("\n>\n")}
`;
}

export function domSummary(dom: DomSnapshot): string {
  return `${dom.title || "(untitled)"} · ${dom.counts.elements} elements · ${dom.fonts.length} font families · ${dom.counts.gradients} gradients · ${dom.counts.shadows} shadows · ${dom.counts.backdropBlur} blur surfaces · ${dom.headings.length} headings`;
}

export async function listDefaultViewports(): Promise<Viewport[]> {
  return DEFAULT_VIEWPORTS;
}

export { collectDom } from "./dom.js";
export * from "./types.js";
