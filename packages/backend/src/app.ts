import fs from "node:fs";
import path from "node:path";
import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import { z } from "zod";
import {
  ARCHETYPES,
  ConfigError,
  applyDirection,
  classifyIntent,
  directionToMarkdown,
  generateAlternatives,
  generateDesignDirection,
  initProject,
  inspectProject,
  listKnownDirections,
  loadProjectConfig,
  projectToMarkdown,
  renderRulesMarkdown,
  resolveProjectPath,
  reviewToMarkdown,
  runAgent,
  saveConfig,
  scanProject,
  validateDesignSystem,
  validationToMarkdown,
  writeRules,
  type AntiSlopConfig,
  type ChatMessage,
} from "@antislop/core";
import {
  PROVIDERS,
  ProviderError,
  analyzeImage,
  providerStatus,
} from "@antislop/providers";
import {
  browserReviewToMarkdown,
  capturePage,
  checkBrowser,
  inspectResponsiveness,
  reviewRendered,
  type Viewport,
} from "@antislop/browser-qa";
import { env, isLoopbackOrigin } from "./env.js";
import { buildIntegrations, cliPath, mcpServerPath } from "./integrations.js";
import { resolveProvider, resolveVisionProvider } from "./runtime.js";
import {
  clearCredential,
  credentialStatus,
  envWithStoredCredentials,
  loadCredentials,
  loadSettings,
  saveCredential,
  saveSettings,
  storePaths,
} from "./store.js";

class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly detail?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const pathSchema = z.string().trim().min(1).max(4096);

const chatSchema = z.object({
  message: z.string().trim().min(1).max(24_000),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant", "system"]),
        content: z.string().max(24_000),
      }),
    )
    .max(40)
    .optional(),
  projectPath: pathSchema.optional(),
  provider: z.string().max(40).optional(),
  model: z.string().max(200).optional(),
  forceDemo: z.boolean().optional(),
  temperature: z.number().min(0).max(1.5).optional(),
  maxTokens: z.number().int().min(128).max(32_000).optional(),
});

const inspectSchema = z.object({
  path: pathSchema,
  review: z.boolean().optional(),
});

const initSchema = z.object({
  path: pathSchema,
  name: z.string().max(120).optional(),
  brief: z.string().max(4000).optional(),
  industry: z.string().max(80).optional(),
  directionId: z.string().max(80).optional(),
  force: z.boolean().optional(),
  approved: z.boolean(),
});

const directionSchema = z.object({
  brief: z.string().trim().min(3).max(4000),
  industry: z.string().max(80).optional(),
  audience: z.string().max(200).optional(),
  personality: z.array(z.string().max(40)).max(12).optional(),
  requirements: z.array(z.string().max(300)).max(20).optional(),
  avoidDirections: z.array(z.string().max(80)).max(30).optional(),
  path: pathSchema.optional(),
  apply: z.boolean().optional(),
  approved: z.boolean().optional(),
  count: z.number().int().min(0).max(3).optional(),
});

const reviewSchema = z.object({
  path: pathSchema,
  url: z.string().max(2048).optional(),
  includeScreenshots: z.boolean().optional(),
  fullPage: z.boolean().optional(),
});

const responsiveSchema = z.object({
  url: z.string().max(2048),
  path: pathSchema.optional(),
  viewports: z
    .array(
      z.object({
        name: z.string().max(40),
        width: z.number().int().min(240).max(3840),
        height: z.number().int().min(320).max(2160),
        isMobile: z.boolean().optional(),
        deviceScaleFactor: z.number().min(1).max(3).optional(),
      }),
    )
    .max(6)
    .optional(),
});

const visionSchema = z.object({
  url: z.string().max(2048),
  path: pathSchema.optional(),
  provider: z.string().max(40).optional(),
  model: z.string().max(200).optional(),
  prompt: z.string().max(4000).optional(),
  viewport: z
    .object({
      name: z.string().max(40),
      width: z.number().int().min(240).max(3840),
      height: z.number().int().min(320).max(2160),
    })
    .optional(),
});

const configUpdateSchema = z.object({
  provider: z.string().max(40).optional(),
  model: z.string().max(200).optional(),
  temperature: z.number().min(0).max(1.5).optional(),
  maxTokens: z.number().int().min(128).max(32_000).optional(),
  apiKey: z.string().max(500).nullable().optional(),
  baseUrl: z.string().max(500).nullable().optional(),
  opencode: z
    .object({
      serverUrl: z.string().max(500).optional(),
      directory: z.string().max(4096).optional(),
      providerID: z.string().max(80).optional(),
    })
    .optional(),
  vision: z
    .object({
      provider: z.string().max(40).optional(),
      model: z.string().max(200).optional(),
    })
    .optional(),
});

const projectConfigUpdateSchema = z.object({
  path: pathSchema,
  approved: z.boolean(),
  agent: z
    .object({
      strictness: z.enum(["balanced", "strict", "advisory"]).optional(),
      preserveExistingDesign: z.boolean().optional(),
      allowFileModification: z.boolean().optional(),
      requireApproval: z.boolean().optional(),
    })
    .optional(),
  design: z
    .object({
      industry: z.string().max(80).optional(),
      audience: z.string().max(200).optional(),
      personality: z.array(z.string().max(40)).max(12).optional(),
      avoid: z.array(z.string().max(200)).max(30).optional(),
    })
    .optional(),
  review: z
    .object({
      ignore: z.array(z.string().max(200)).max(100).optional(),
      include: z.array(z.string().max(200)).max(100).optional(),
      maxFiles: z.number().int().min(10).max(2000).optional(),
    })
    .optional(),
});

const rulesUpdateSchema = z.object({
  path: pathSchema,
  approved: z.boolean(),
  content: z.string().max(60_000).optional(),
});

function validate<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new ApiError(
      400,
      "validation_error",
      "The request contains invalid fields.",
      result.error.issues
        .slice(0, 8)
        .map((issue) => `${issue.path.join(".") || "body"}: ${issue.message}`)
        .join("; "),
    );
  }
  return result.data;
}

function resolvePath(input: string | undefined): string {
  try {
    return resolveProjectPath(input, env.allowedRoots);
  } catch (error) {
    throw new ApiError(
      403,
      "path_not_allowed",
      (error as Error).message,
      `Allowed roots: ${env.allowedRoots.join(", ")}`,
    );
  }
}

function sendSse(res: Response, event: string, data: unknown): void {
  if (res.writableEnded) return;
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function providerErrorPayload(error: unknown): {
  code: string;
  message: string;
  hint?: string;
} {
  if (error instanceof ProviderError) {
    const hint =
      error.kind === "auth"
        ? "Check the API key in Settings. Keys are stored on the server, never sent to the browser."
        : error.kind === "rate_limit"
          ? "The provider is rate limiting requests. Wait and retry, or switch model."
          : error.kind === "network"
            ? "Check the endpoint URL and network access from the backend."
            : undefined;
    return { code: `provider_${error.kind}`, message: error.message, hint };
  }
  const message = (error as Error).message ?? "Unknown error";
  if (/API key|requires a key|requires an API key/i.test(message)) {
    return {
      code: "provider_config",
      message,
      hint: "Open Settings and add a server-side key for this provider, or switch to demo mode.",
    };
  }
  return { code: "agent_error", message };
}

async function rememberProject(projectPath: string): Promise<void> {
  const settings = await loadSettings();
  const recent = [
    projectPath,
    ...settings.recentProjects.filter((entry) => entry !== projectPath),
  ].slice(0, 12);
  await saveSettings({ recentProjects: recent });
}

async function configPayload() {
  const [settings, credentials, browser] = await Promise.all([
    loadSettings(),
    loadCredentials(),
    checkBrowser(),
  ]);
  const recentProjects = settings.recentProjects.filter((entry) =>
    env.allowedRoots.some(
      (root) => entry === root || entry.startsWith(`${root}/`),
    ),
  );
  return {
    settings: {
      provider: settings.provider,
      model: settings.model,
      temperature: settings.temperature,
      maxTokens: settings.maxTokens,
      vision: settings.vision,
      recentProjects,
    },
    credentials: credentialStatus(credentials),
    providers: PROVIDERS,
    providerStatus: providerStatus(envWithStoredCredentials(credentials)),
    browser,
    allowedRoots: env.allowedRoots,
    home: storePaths().home,
    mcpCommand: env.mcpCommand,
    cliCommand: env.cliCommand,
    mcpServerPath: mcpServerPath(),
    cliPath: cliPath(),
    version: env.version,
  };
}

export function createApp(): express.Express {
  const app = express();
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader(
      "Permissions-Policy",
      "camera=(), microphone=(), geolocation=(), payment=()",
    );
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    next();
  });

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (isLoopbackOrigin(origin)) return callback(null, true);
        if (env.corsOrigins.includes(origin)) return callback(null, true);
        return callback(null, false);
      },
      credentials: false,
    }),
  );
  app.use(express.json({ limit: "300kb" }));

  const requests = new Map<string, { count: number; reset: number }>();
  app.use((req, res, next) => {
    if (!req.path.startsWith("/api")) return next();
    const key = req.ip ?? "local";
    const now = Date.now();
    const entry = requests.get(key);
    const limit = req.path === "/api/chat" ? 30 : 180;
    if (!entry || entry.reset < now) {
      requests.set(key, { count: 1, reset: now + 60_000 });
      return next();
    }
    entry.count += 1;
    if (entry.count > limit) {
      res.status(429).json({
        error: { code: "rate_limited", message: "Too many requests. Wait a minute." },
      });
      return;
    }
    next();
  });

  app.get("/api/health", async (_req, res) => {
    const browser = await checkBrowser();
    res.json({
      ok: true,
      version: env.version,
      demoMode: (await loadSettings()).provider === "demo",
      browser,
      allowedRoots: env.allowedRoots,
      node: process.version,
    });
  });

  app.get("/api/providers", async (_req, res) => {
    const [settings, credentials, browser] = await Promise.all([
      loadSettings(),
      loadCredentials(),
      checkBrowser(),
    ]);
    const merged = envWithStoredCredentials(credentials);
    res.json({
      providers: providerStatus(merged),
      defaultProvider: settings.provider,
      defaultModel: settings.model,
      browser,
      version: env.version,
    });
  });

  app.get("/api/config", async (_req, res) => {
    res.json(await configPayload());
  });

  app.put("/api/config", async (req, res) => {
    const body = validate(configUpdateSchema, req.body);
    const settings = await loadSettings();
    const provider = (body.provider ?? settings.provider).toLowerCase();

    if (body.provider) {
      if (!PROVIDERS.some((entry) => entry.id === body.provider!.toLowerCase())) {
        throw new ApiError(400, "unknown_provider", `Unknown provider: ${body.provider}`);
      }
    }

    if (body.apiKey !== undefined) {
      await saveCredential(provider, { apiKey: body.apiKey ?? "" });
    }
    if (body.baseUrl !== undefined) {
      await saveCredential(provider, { baseUrl: body.baseUrl ?? "" });
    }
    if (body.opencode) {
      await saveCredential("opencode", { opencode: body.opencode });
    }
    if (body.provider === "opencode" && body.baseUrl !== undefined) {
      await saveCredential("opencode", {
        opencode: { serverUrl: body.baseUrl ?? undefined },
      });
    }

    await saveSettings({
      provider: body.provider ? provider : settings.provider,
      model: body.model ?? settings.model,
      temperature: body.temperature ?? settings.temperature,
      maxTokens: body.maxTokens ?? settings.maxTokens,
      vision: {
        provider: body.vision?.provider ?? settings.vision.provider,
        model: body.vision?.model ?? settings.vision.model,
      },
    });

    res.json(await configPayload());
  });

  app.delete("/api/config/credentials/:provider", async (req, res) => {
    const provider = String(req.params.provider ?? "");
    if (!PROVIDERS.some((entry) => entry.id === provider)) {
      throw new ApiError(400, "unknown_provider", "Unknown provider.");
    }
    await clearCredential(provider);
    res.json(await configPayload());
  });

  app.get("/api/directions", async (_req, res) => {
    res.json({ directions: await listKnownDirections() });
  });

  app.post("/api/direction", async (req, res) => {
    const body = validate(directionSchema, req.body);
    const direction = generateDesignDirection({
      brief: body.brief,
      industry: body.industry,
      audience: body.audience,
      personality: body.personality,
      requirements: body.requirements,
      avoidDirections: body.avoidDirections,
    });
    const alternatives = generateAlternatives(
      {
        brief: body.brief,
        industry: body.industry,
        audience: body.audience,
        personality: body.personality,
        requirements: body.requirements,
        avoidDirections: body.avoidDirections,
      },
      body.count ?? 2,
    );

    let applied = false;
    if (body.apply) {
      if (!body.path) {
        throw new ApiError(400, "missing_path", "Applying a direction requires a project path.");
      }
      if (!body.approved) {
        throw new ApiError(
          403,
          "approval_required",
          "Writing a design system requires approval.",
        );
      }
      const root = resolvePath(body.path);
      await applyDirection(root, direction);
      applied = true;
      await rememberProject(root);
    }

    res.json({
      direction,
      alternatives,
      markdown: directionToMarkdown(direction),
      applied,
    });
  });

  app.post("/api/classify", async (req, res) => {
    const body = validate(z.object({ message: z.string().min(1).max(24_000) }), req.body);
    res.json(classifyIntent(body.message));
  });

  app.get("/api/projects/recent", async (_req, res) => {
    const settings = await loadSettings();
    res.json({ projects: settings.recentProjects });
  });

  app.post("/api/projects/inspect", async (req, res) => {
    const body = validate(inspectSchema, req.body);
    const root = resolvePath(body.path);
    const project = await inspectProject(root, { allowedRoots: env.allowedRoots });

    let config = null;
    let configError: string | undefined;
    try {
      config = await loadProjectConfig(root);
    } catch (error) {
      configError = (error as Error).message;
    }

    const validation =
      config?.config.designSystem
        ? validateDesignSystem(config.config.designSystem)
        : undefined;

    let review;
    if (body.review) {
      review = await scanProject(root, {
        allowedRoots: env.allowedRoots,
        maxFiles: config?.config.review.maxFiles ?? 400,
        ignore: config?.config.review.ignore ?? [],
      });
    }

    await rememberProject(root);

    res.json({
      project,
      projectMarkdown: projectToMarkdown(project),
      config: config
        ? {
            project: config.config.project,
            agent: config.config.agent,
            design: config.config.design,
            designSystem: config.config.designSystem,
            rules: config.rules,
          }
        : null,
      configError,
      validation,
      validationMarkdown: validation ? validationToMarkdown(validation) : null,
      review,
    });
  });

  app.post("/api/projects/init", async (req, res) => {
    const body = validate(initSchema, req.body);
    if (!body.approved) {
      throw new ApiError(
        403,
        "approval_required",
        "Initialising AntiSlop writes .antislop/config.json and .antislop/rules.md. Send approved: true to continue.",
      );
    }
    const root = resolvePath(body.path);
    const project = await inspectProject(root, { allowedRoots: env.allowedRoots });

    const brief =
      body.brief ??
      `${project.name}. A ${project.framework} project that needs a deliberate, non-generic design direction.`;

    let direction;
    if (body.directionId) {
      const archetype = ARCHETYPES.find((entry) => entry.id === body.directionId);
      if (!archetype) {
        throw new ApiError(400, "unknown_direction", `Unknown direction: ${body.directionId}`);
      }
      direction = generateDesignDirection({
        brief,
        industry: body.industry ?? archetype.industries[0],
        avoidDirections: ARCHETYPES.filter((entry) => entry.id !== archetype.id).map(
          (entry) => entry.id,
        ),
      });
    } else {
      direction = generateDesignDirection({
        brief,
        industry: body.industry,
      });
    }

    const result = await initProject(root, {
      name: body.name,
      framework: project.framework,
      brief,
      industry: body.industry,
      direction,
      force: body.force,
    });
    await rememberProject(root);

    res.json({
      created: result.created,
      config: result.config,
      rules: result.rules,
      direction,
      markdown: directionToMarkdown(direction),
    });
  });

  app.get("/api/projects/config", async (req, res) => {
    const root = resolvePath(String(req.query.path ?? ""));
    const loaded = await loadProjectConfig(root);
    if (!loaded) throw new ApiError(404, "no_config", "No .antislop/config.json in this project.");
    res.json(loaded);
  });

  app.put("/api/projects/config", async (req, res) => {
    const body = validate(projectConfigUpdateSchema, req.body);
    if (!body.approved) {
      throw new ApiError(403, "approval_required", "Editing project configuration requires approval.");
    }
    const root = resolvePath(body.path);
    const loaded = await loadProjectConfig(root);
    if (!loaded) throw new ApiError(404, "no_config", "No .antislop/config.json in this project.");

    const next: AntiSlopConfig = {
      ...loaded.config,
      agent: { ...loaded.config.agent, ...(body.agent ?? {}) },
      design: { ...loaded.config.design, ...(body.design ?? {}) },
      review: { ...loaded.config.review, ...(body.review ?? {}) },
    };
    await saveConfig(root, next);
    const rules = renderRulesMarkdown(next);
    await writeRules(root, rules);
    res.json({ config: next, rules });
  });

  app.put("/api/projects/rules", async (req, res) => {
    const body = validate(rulesUpdateSchema, req.body);
    if (!body.approved) {
      throw new ApiError(403, "approval_required", "Writing rules.md requires approval.");
    }
    const root = resolvePath(body.path);
    let content = body.content;
    if (!content) {
      const loaded = await loadProjectConfig(root);
      if (!loaded) throw new ApiError(404, "no_config", "No config to generate rules from.");
      content = renderRulesMarkdown(loaded.config);
    }
    await writeRules(root, content);
    res.json({ ok: true, path: path.join(root, ".antislop", "rules.md") });
  });

  app.post("/api/projects/validate", async (req, res) => {
    const body = validate(z.object({ path: pathSchema }), req.body);
    const root = resolvePath(body.path);
    const loaded = await loadProjectConfig(root);
    if (!loaded) throw new ApiError(404, "no_config", "No .antislop/config.json in this project.");
    const validation = validateDesignSystem(loaded.config.designSystem);
    res.json({ validation, markdown: validationToMarkdown(validation) });
  });

  app.post("/api/review", async (req, res) => {
    const body = validate(reviewSchema, req.body);
    const root = resolvePath(body.path);
    let config = null;
    try {
      config = await loadProjectConfig(root);
    } catch {
      config = null;
    }

    const review = await scanProject(root, {
      allowedRoots: env.allowedRoots,
      maxFiles: config?.config.review.maxFiles ?? 400,
      ignore: config?.config.review.ignore ?? [],
    });

    let browser;
    let browserError: string | undefined;
    if (body.url) {
      if (!env.browserQaEnabled) {
        browserError = "Browser QA is disabled by ANTISLOP_BROWSER_QA=0.";
      } else {
        const availability = await checkBrowser();
        if (!availability.available) {
          browserError = availability.detail;
        } else {
          try {
            browser = await reviewRendered({
              url: body.url,
              projectPath: root,
              includeScreenshots: body.includeScreenshots ?? true,
              fullPage: body.fullPage,
            });
          } catch (error) {
            browserError = (error as Error).message;
          }
        }
      }
    }

    const markdown = [reviewToMarkdown(review), browser ? browserReviewToMarkdown(browser) : ""]
      .filter(Boolean)
      .join("\n\n---\n\n");

    await rememberProject(root);

    res.json({ review, browser: browser ?? null, browserError, markdown });
  });

  app.post("/api/responsive", async (req, res) => {
    const body = validate(responsiveSchema, req.body);
    if (!env.browserQaEnabled) {
      throw new ApiError(400, "browser_disabled", "Browser QA is disabled by ANTISLOP_BROWSER_QA=0.");
    }
    const availability = await checkBrowser();
    if (!availability.available) {
      throw new ApiError(503, "browser_unavailable", availability.detail);
    }
    const root = body.path ? resolvePath(body.path) : undefined;
    const report = await inspectResponsiveness({
      url: body.url,
      projectPath: root,
      viewports: body.viewports as Viewport[] | undefined,
    });
    res.json(report);
  });

  app.post("/api/vision", async (req, res) => {
    const body = validate(visionSchema, req.body);
    if (!env.browserQaEnabled) {
      throw new ApiError(400, "browser_disabled", "Browser QA is disabled.");
    }
    const availability = await checkBrowser();
    if (!availability.available) {
      throw new ApiError(503, "browser_unavailable", availability.detail);
    }

    const vision = await resolveVisionProvider(body.provider, body.model);
    if (!vision.settings) {
      throw new ApiError(400, "vision_not_configured", vision.error ?? "Vision is not configured.");
    }

    const root = body.path ? resolvePath(body.path) : undefined;
    const capture = await capturePage({
      url: body.url,
      projectPath: root,
      viewports: [
        body.viewport ?? { name: "desktop", width: 1440, height: 900 },
      ],
      includeScreenshots: true,
    });
    const shot = capture.results[0]?.screenshot;
    if (!shot) {
      throw new ApiError(502, "capture_failed", "No screenshot was captured from the URL.");
    }
    const base64 = shot.dataUrl.split(",")[1] ?? "";

    const result = await analyzeImage(vision.settings, {
      imageBase64: base64,
      mimeType: "image/jpeg",
      prompt:
        body.prompt ??
        `Review this interface as a senior design critic. Identify what looks generic or machine-generated, what is intentional, and the three highest-impact visual fixes. Be specific about type, colour, spacing, hierarchy and background. Do not invent facts about the product.`,
    });

    res.json({
      ...result,
      screenshot: shot,
      viewports: capture.results.map((entry) => entry.viewport),
    });
  });

  app.post("/api/chat", async (req: Request, res: Response) => {
    const body = validate(chatSchema, req.body);
    let projectPath: string | undefined;
    if (body.projectPath) {
      projectPath = resolvePath(body.projectPath);
    }

    const resolved = await resolveProvider(body.provider, body.model, projectPath);

    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    res.flushHeaders?.();

    if (resolved.error) {
      sendSse(res, "error", {
        code: resolved.error.code,
        message: resolved.error.message,
        provider: resolved.providerId,
      });
      res.end();
      return;
    }

    const controller = new AbortController();
    res.on("close", () => {
      if (!res.writableEnded) controller.abort();
    });

    try {
      const result = await runAgent(
        {
          message: body.message,
          history: body.history as ChatMessage[] | undefined,
          projectPath,
          provider: resolved.provider,
          providerLabel: resolved.label,
          modelLabel: resolved.model,
          forceDemo: body.forceDemo,
          temperature: body.temperature,
          maxTokens: body.maxTokens,
          signal: controller.signal,
        },
        {
          onMeta: (meta) => sendSse(res, "meta", meta),
          onToken: (token) => sendSse(res, "token", { text: token }),
          onAnalysis: (analysis) =>
            sendSse(res, "analysis", {
              project: analysis.project
                ? {
                    name: analysis.project.name,
                    root: analysis.project.root,
                    framework: analysis.project.framework,
                    frameworkVersion: analysis.project.frameworkVersion,
                    styling: analysis.project.styling,
                    typescript: analysis.project.typescript,
                    components: analysis.project.components.length,
                    pages: analysis.project.pages,
                    hasAntiSlop: analysis.project.hasAntiSlop,
                    signals: analysis.project.signals,
                    warnings: analysis.project.warnings,
                  }
                : null,
              direction: analysis.direction
                ? {
                    id: analysis.direction.id,
                    name: analysis.direction.name,
                    summary: analysis.direction.summary,
                    industry: analysis.direction.industry,
                    palette: analysis.direction.palette,
                    fonts: {
                      display: analysis.direction.typography.display.family,
                      body: analysis.direction.typography.body.family,
                      mono: analysis.direction.typography.mono.family,
                    },
                    background: analysis.direction.background.type,
                    motion: analysis.direction.motion.level,
                    radius: analysis.direction.layout.cornerRadius,
                  }
                : null,
              review: analysis.review
                ? {
                    score: analysis.review.score,
                    grade: analysis.review.grade,
                    counts: analysis.review.counts,
                    findings: analysis.review.findings,
                    summary: analysis.review.summary,
                    filesScanned: analysis.review.filesScanned,
                  }
                : null,
            }),
        },
      );

      if (projectPath) await rememberProject(projectPath);

      sendSse(res, "done", {
        mode: result.mode,
        intent: result.intent,
        plan: result.plan,
        provider: result.provider,
        model: result.model,
        usage: result.usage,
        directionId: result.direction?.id,
        directionName: result.direction?.name,
        review: result.review
          ? {
              score: result.review.score,
              grade: result.review.grade,
              counts: result.review.counts,
            }
          : null,
      });
    } catch (error) {
      sendSse(res, "error", providerErrorPayload(error));
    } finally {
      res.end();
    }
  });

  app.get("/api/integrations", (_req, res) => {
    res.json({
      integrations: buildIntegrations(),
      mcpServerPath: mcpServerPath(),
      cliPath: cliPath(),
      mcpCommand: env.mcpCommand,
      tools: [
        "analyze_design",
        "generate_design_direction",
        "inspect_project",
        "review_ui",
        "detect_design_slop",
        "recommend_improvements",
        "validate_design_system",
        "inspect_responsiveness",
      ],
    });
  });

  const frontendIndex = path.join(env.frontendDist, "index.html");
  if (fs.existsSync(frontendIndex)) {
    app.use(express.static(env.frontendDist, { index: false, maxAge: "1h" }));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(frontendIndex);
    });
  }

  app.use("/api", (_req, res) => {
    res.status(404).json({
      error: { code: "not_found", message: "This API route does not exist." },
    });
  });

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (res.headersSent) return;

    if (error instanceof ApiError) {
      res.status(error.status).json({
        error: { code: error.code, message: error.message, detail: error.detail },
      });
      return;
    }
    if (error instanceof ConfigError) {
      res.status(400).json({
        error: { code: "config_error", message: error.message, detail: error.file },
      });
      return;
    }
    if (error instanceof ProviderError) {
      const status = error.kind === "config" ? 400 : error.kind === "auth" ? 401 : 502;
      res.status(status).json({
        error: {
          code: `provider_${error.kind}`,
          message: error.message,
          detail:
            error.kind === "auth"
              ? "Check the server-side key in Settings."
              : error.kind === "config"
                ? "Check the provider, model and endpoint in Settings."
                : undefined,
        },
      });
      return;
    }
    if (error instanceof SyntaxError && "type" in error && (error as { type?: string }).type === "entity.parse.failed") {
      res.status(400).json({
        error: { code: "invalid_json", message: "The request body is not valid JSON." },
      });
      return;
    }
    if (error instanceof z.ZodError) {
      res.status(400).json({
        error: {
          code: "validation_error",
          message: "The request contains invalid fields.",
          detail: error.issues.map((issue) => issue.message).join("; "),
        },
      });
      return;
    }

    const message = (error as Error).message ?? "Unexpected server error";
    const status = /not found|does not exist|ENOENT/i.test(message)
      ? 404
      : /outside the allowed roots|Refusing/i.test(message)
        ? 403
        : 500;
    res.status(status).json({
      error: {
        code: status === 404 ? "not_found" : status === 403 ? "forbidden" : "server_error",
        message,
      },
    });
  });

  return app;
}
