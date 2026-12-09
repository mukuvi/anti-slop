import path from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import {
  analyzeProject,
  directionToMarkdown,
  directionToDesignSystem,
  generateAlternatives,
  generateDesignDirection,
  inspectProject,
  loadProjectConfig,
  projectToMarkdown,
  resolveProjectPath,
  reviewToMarkdown,
  scanProject,
  validateDesignSystem,
  validationToMarkdown,
  directionFromDesignSystem,
  type DesignDirection,
  type ProjectProfile,
  type ReviewReport,
  type SlopFinding,
} from "@antislop/core";
import {
  checkBrowser,
  browserReviewToMarkdown,
  inspectResponsiveness,
  reviewRendered,
  type Viewport,
} from "@antislop/browser-qa";

const INSTRUCTIONS = `AntiSlop is a design intelligence and quality agent. Use it before making visual changes and before declaring a UI change complete.

Rules:
- Call inspect_project before editing an existing interface.
- Call generate_design_direction before creating a new page, section or brand direction.
- Call detect_design_slop or review_ui before finalising a visual change.
- Call validate_design_system when adding or changing design tokens.
- Call inspect_responsiveness before shipping a responsive layout change.

All tools are read-only. None of them modify project files. When you implement changes, follow the returned direction and rules. Do not add generic AI patterns (purple gradients, glassmorphism, glow blobs, three-column icon grids, fabricated proof) unless the returned context explicitly justifies them.`;

function allowedRoots(): string[] {
  const raw = process.env.ANTISLOP_ALLOWED_ROOTS;
  if (!raw) return [process.cwd()];
  const separator = process.platform === "win32" ? "," : ":";
  return raw
    .split(separator)
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => path.resolve(entry));
}

function resolvePath(input: string | undefined): string {
  return resolveProjectPath(input ?? ".", allowedRoots(), process.cwd());
}

function textResult(data: unknown): {
  content: Array<{ type: "text"; text: string }>;
} {
  return {
    content: [
      {
        type: "text",
        text: typeof data === "string" ? data : JSON.stringify(data, null, 2),
      },
    ],
  };
}

function errorResult(error: unknown): {
  content: Array<{ type: "text"; text: string }>;
  isError: true;
} {
  const message = (error as Error).message ?? "Unknown error";
  return {
    isError: true,
    content: [{ type: "text", text: `AntiSlop error: ${message}` }],
  };
}

async function projectContext(projectPath: string): Promise<{
  project: ProjectProfile;
  config: Awaited<ReturnType<typeof loadProjectConfig>>;
  review: ReviewReport;
}> {
  const analysis = await analyzeProject(projectPath, { scan: true });
  if (!analysis.project) throw new Error("Project could not be inspected.");
  if (!analysis.review) throw new Error("Project could not be reviewed.");
  return {
    project: analysis.project,
    config: analysis.config ?? null,
    review: analysis.review,
  };
}

function directionForProject(
  project: ProjectProfile,
  config: Awaited<ReturnType<typeof loadProjectConfig>>,
  brief: string,
): DesignDirection {
  if (config) {
    return directionFromDesignSystem(config.config.designSystem, brief);
  }
  return generateDesignDirection({
    brief: `${brief}. Project: ${project.name} (${project.framework}). Stack: ${project.styling.join(", ")}.`,
  });
}

function recommendationsFrom(
  review: ReviewReport,
  direction: DesignDirection,
  limit: number,
): Array<{
  priority: number;
  ruleId: string;
  title: string;
  severity: string;
  files: string[];
  why: string;
  fix: string;
}> {
  const order = { critical: 0, high: 1, medium: 2, low: 3 } as const;
  return [...review.findings]
    .sort(
      (a, b) =>
        order[a.severity] - order[b.severity] ||
        (b.occurrences ?? 1) - (a.occurrences ?? 1),
    )
    .slice(0, limit)
    .map((finding: SlopFinding, index: number) => ({
      priority: index + 1,
      ruleId: finding.ruleId,
      title: finding.title,
      severity: finding.severity,
      files: finding.file ? [finding.file] : [],
      why: finding.why,
      fix: finding.suggestion,
    }))
    .concat(
      review.findings.length === 0
        ? [
            {
              priority: 1,
              ruleId: "direction",
              title: `Deepen the ${direction.name} direction`,
              severity: "low",
              files: [],
              why: "No tracked generic patterns were found, so the next gain is specificity rather than cleanup.",
              fix: `Make one section prove the product: use the ${direction.background.type} background with the ${direction.typography.display.family} display face, and replace one generic claim with a concrete detail.`,
            },
          ]
        : [],
    );
}

export function createMcpServer(): McpServer {
  const server = new McpServer(
    {
      name: "antislop",
      version: "0.1.0",
    },
    { instructions: INSTRUCTIONS },
  );

  server.registerTool(
    "analyze_design",
    {
      title: "Analyze design",
      description:
        "Analyze a project or URL and return the design context, anti-slop score, findings and a recommended direction. Read-only.",
      inputSchema: {
        path: z.string().optional().describe("Project directory. Defaults to the working directory."),
        brief: z.string().optional().describe("What the site is for, its audience and brand personality."),
        url: z.string().optional().describe("Optional URL for rendered review (requires Playwright)."),
      },
    },
    async ({ path: projectPath, brief, url }) => {
      try {
        const root = resolvePath(projectPath);
        const { project, config, review } = await projectContext(root);
        const direction = directionForProject(
          project,
          config,
          brief ?? `${project.name} ${project.framework} project`,
        );

        let browser = null;
        let browserError: string | undefined;
        if (url) {
          const availability = await checkBrowser();
          if (availability.available) {
            browser = await reviewRendered({ url, projectPath: root });
          } else {
            browserError = availability.detail;
          }
        }

        return textResult({
          project: {
            name: project.name,
            framework: project.framework,
            frameworkVersion: project.frameworkVersion,
            styling: project.styling,
            typescript: project.typescript,
            componentCount: project.components.length,
            routes: project.pages,
            hasAntiSlop: project.hasAntiSlop,
            signals: project.signals,
            warnings: project.warnings,
          },
          designSystem: config?.config.designSystem ?? null,
          direction,
          directionMarkdown: directionToMarkdown(direction),
          review: {
            score: review.score,
            grade: review.grade,
            counts: review.counts,
            summary: review.summary,
            findings: review.findings,
          },
          reviewMarkdown: reviewToMarkdown(review),
          browser,
          browserError,
          constraints: [
            "All tools are read-only.",
            "Never invent testimonials, statistics or customer names.",
            "Ask for approval before modifying project files.",
            "Preserve existing functionality and architecture unless explicitly asked.",
          ],
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "generate_design_direction",
    {
      title: "Generate design direction",
      description:
        "Generate a project-specific visual direction: palette, typography with a modular scale, layout, background strategy, motion, imagery, copy voice and anti-slop guardrails. Optionally returns alternatives.",
      inputSchema: {
        brief: z.string().min(3).describe("What the site is for, who it serves, and the brand personality."),
        industry: z.string().optional(),
        audience: z.string().optional(),
        personality: z.array(z.string()).max(12).optional(),
        requirements: z.array(z.string()).max(20).optional(),
        avoidDirections: z.array(z.string()).max(30).optional(),
        alternatives: z.number().int().min(0).max(3).optional(),
      },
    },
    async (input) => {
      try {
        const direction = generateDesignDirection({
          brief: input.brief,
          industry: input.industry,
          audience: input.audience,
          personality: input.personality,
          requirements: input.requirements,
          avoidDirections: input.avoidDirections,
        });
        const alternatives = generateAlternatives(
          {
            brief: input.brief,
            industry: input.industry,
            audience: input.audience,
            personality: input.personality,
            requirements: input.requirements,
            avoidDirections: input.avoidDirections,
          },
          input.alternatives ?? 0,
        );

        return textResult({
          direction,
          designSystem: directionToDesignSystem(direction, "project"),
          markdown: directionToMarkdown(direction),
          alternatives,
          readOnly: true,
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "inspect_project",
    {
      title: "Inspect project",
      description:
        "Detect framework, styling layer, components, routes and design tokens, and validate the stored design system. Read-only.",
      inputSchema: {
        path: z.string().optional(),
        review: z.boolean().optional().describe("Include the anti-slop scan in the response."),
      },
    },
    async ({ path: projectPath, review: includeReview }) => {
      try {
        const root = resolvePath(projectPath);
        const analysis = await analyzeProject(root, { scan: includeReview ?? false });
        if (!analysis.project) throw new Error("Project could not be inspected.");
        const validation = analysis.config
          ? validateDesignSystem(analysis.config.config.designSystem)
          : null;
        return textResult({
          project: analysis.project,
          markdown: projectToMarkdown(analysis.project),
          config: analysis.config?.config ?? null,
          rules: analysis.config?.rules ?? null,
          validation,
          validationMarkdown: validation ? validationToMarkdown(validation) : null,
          review: analysis.review ?? null,
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "review_ui",
    {
      title: "Review UI",
      description:
        "Run the anti-slop rules against the project, optionally with a rendered browser review at desktop, tablet and mobile widths. Read-only.",
      inputSchema: {
        path: z.string().optional(),
        url: z.string().optional(),
        includeScreenshots: z.boolean().optional(),
      },
    },
    async ({ path: projectPath, url, includeScreenshots }) => {
      try {
        const root = resolvePath(projectPath);
        const config = await loadProjectConfig(root).catch(() => null);
        const review = await scanProject(root, {
          maxFiles: config?.config.review.maxFiles ?? 400,
          ignore: config?.config.review.ignore ?? [],
        });

        let browser = null;
        let browserError: string | undefined;
        if (url) {
          const availability = await checkBrowser();
          if (availability.available) {
            browser = await reviewRendered({
              url,
              projectPath: root,
              includeScreenshots: includeScreenshots ?? true,
            });
          } else {
            browserError = availability.detail;
          }
        }

        return textResult({
          review,
          markdown: [reviewToMarkdown(review), browser ? browserReviewToMarkdown(browser) : ""]
            .filter(Boolean)
            .join("\n\n---\n\n"),
          browser,
          browserError,
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "detect_design_slop",
    {
      title: "Detect design slop",
      description:
        "Return only the detected generic AI patterns with evidence, severity, why each one matters and a targeted fix. Read-only.",
      inputSchema: {
        path: z.string().optional(),
        minSeverity: z.enum(["low", "medium", "high", "critical"]).optional(),
      },
    },
    async ({ path: projectPath, minSeverity }) => {
      try {
        const root = resolvePath(projectPath);
        const review = await scanProject(root);
        const order = { critical: 0, high: 1, medium: 2, low: 3 } as const;
        const minimum = order[minSeverity ?? "low"];
        const findings = review.findings.filter((finding) => order[finding.severity] <= minimum);
        return textResult({
          score: review.score,
          grade: review.grade,
          counts: review.counts,
          summary: review.summary,
          findings,
          note: "Patterns are contextual. Confirm each finding against the rendered page and the project direction before changing code.",
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "recommend_improvements",
    {
      title: "Recommend improvements",
      description:
        "Return a prioritised improvement plan for an existing interface, grounded in the project's tokens and design direction. Read-only.",
      inputSchema: {
        path: z.string().optional(),
        brief: z.string().optional(),
        limit: z.number().int().min(1).max(20).optional(),
      },
    },
    async ({ path: projectPath, brief, limit }) => {
      try {
        const root = resolvePath(projectPath);
        const { project, config, review } = await projectContext(root);
        const direction = directionForProject(
          project,
          config,
          brief ?? `${project.name} ${project.framework} interface`,
        );
        const recommendations = recommendationsFrom(review, direction, limit ?? 8);
        return textResult({
          project: project.name,
          direction: {
            id: direction.id,
            name: direction.name,
            summary: direction.summary,
          },
          recommendations,
          preserved: [
            "Existing routes, data flow and component APIs",
            "Existing design tokens unless a change is explicitly approved",
          ],
          nextStep:
            recommendations.length > 0
              ? `Implement recommendation 1 first: ${recommendations[0]!.title}.`
              : "No tracked slop patterns. Deepen one section with a concrete product proof.",
          approvalRequired: true,
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "validate_design_system",
    {
      title: "Validate design system",
      description:
        "Validate .antislop/config.json tokens: required colours, WCAG contrast pairs, modular type scale, spacing, radii, motion, backgrounds and breakpoints. Read-only.",
      inputSchema: {
        path: z.string().optional(),
      },
    },
    async ({ path: projectPath }) => {
      try {
        const root = resolvePath(projectPath);
        const config = await loadProjectConfig(root);
        if (!config) {
          throw new Error(
            "No .antislop/config.json found. Run `antislop init` in the project first.",
          );
        }
        const validation = validateDesignSystem(config.config.designSystem);
        return textResult({
          valid: validation.valid,
          issues: validation.issues,
          stats: validation.stats,
          markdown: validationToMarkdown(validation),
        });
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  server.registerTool(
    "inspect_responsiveness",
    {
      title: "Inspect responsiveness",
      description:
        "Render a URL with Playwright at desktop, tablet and mobile widths. Detect horizontal overflow, small touch targets and capture screenshots. Read-only.",
      inputSchema: {
        url: z.string().describe("Absolute http or https URL."),
        path: z.string().optional(),
        viewports: z
          .array(
            z.object({
              name: z.string(),
              width: z.number().int().min(240).max(3840),
              height: z.number().int().min(320).max(2160),
            }),
          )
          .max(6)
          .optional(),
      },
    },
    async ({ url, path: projectPath, viewports }) => {
      try {
        const availability = await checkBrowser();
        if (!availability.available) {
          throw new Error(availability.detail);
        }
        const root = projectPath ? resolvePath(projectPath) : undefined;
        const report = await inspectResponsiveness({
          url,
          projectPath: root,
          viewports: viewports as Viewport[] | undefined,
        });
        return textResult(report);
      } catch (error) {
        return errorResult(error);
      }
    },
  );

  return server;
}

export async function startMcpServer(): Promise<void> {
  const server = createMcpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("[antislop] MCP server connected over stdio.");
}
