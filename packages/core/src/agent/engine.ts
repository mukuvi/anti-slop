import type {
  AgentCallbacks,
  AgentPlan,
  AgentRequest,
  AgentResult,
  AntiSlopConfig,
  DesignDirection,
  ProjectProfile,
  ReviewReport,
} from "../types.js";
import { classifyIntent } from "../intent.js";
import { buildPlan } from "./plan.js";
import { buildDemoMarkdown } from "./demo.js";
import {
  buildSystemPrompt,
  buildUserPrompt,
  contextToMarkdown,
  type PromptContext,
} from "./prompt.js";
import {
  inspectProject,
  type InspectOptions,
} from "../inspector.js";
import {
  loadProjectConfig,
  type LoadedProjectConfig,
} from "../design-system/store.js";
import {
  directionFromDesignSystem,
  generateDesignDirection,
} from "../design/direction.js";
import { scanProject, type ScanOptions } from "../rules/scanner.js";

export interface ProjectAnalysis {
  project?: ProjectProfile;
  review?: ReviewReport;
  config?: LoadedProjectConfig | null;
  direction?: DesignDirection;
}

export interface AnalyzeOptions extends InspectOptions, ScanOptions {
  scan?: boolean;
  brief?: string;
}

const NEW_DIRECTION = /\b(redesign|rebrand|new (visual )?direction|different (visual )?direction|from scratch|start over|new design language|experimental direction|completely different)\b/i;

export async function analyzeProject(
  projectPath: string,
  options: AnalyzeOptions = {},
): Promise<ProjectAnalysis> {
  const project = await inspectProject(projectPath, options);
  const config = await loadProjectConfig(project.root);
  const review =
    options.scan === false
      ? undefined
      : await scanProject(project.root, {
          maxFiles: options.maxFiles ?? config?.config.review.maxFiles ?? 400,
          ignore: options.ignore ?? config?.config.review.ignore ?? [],
        });

  return { project, review, config };
}

function directionFor(
  analysis: ProjectAnalysis,
  message: string,
  wantsNewDirection: boolean,
): DesignDirection | undefined {
  const config: AntiSlopConfig | undefined = analysis.config?.config;
  const redesign = NEW_DIRECTION.test(message);

  if (config && !redesign) {
    return directionFromDesignSystem(
      config.designSystem,
      `${message} ${analysis.project?.name ?? "the project"}`,
    );
  }

  if (!analysis.project && !config && !wantsNewDirection && !redesign) {
    return undefined;
  }

  return generateDesignDirection({
    brief: `${message}. Project: ${analysis.project?.name ?? "a new site"} (${analysis.project?.framework ?? "unknown"}). Existing stack: ${analysis.project?.styling.join(", ") ?? "not inspected"}.`,
    industry: config?.design.industry,
    audience: config?.design.audience,
    personality: config?.design.personality,
    avoidDirections:
      config?.history.map((entry) => entry.directionId) ??
      [],
  });
}

function chunk(text: string, size = 56): string[] {
  const chunks: string[] = [];
  let index = 0;
  while (index < text.length) {
    let end = Math.min(text.length, index + size);
    const newline = text.indexOf("\n", end);
    if (newline !== -1 && newline - end < 24) end = newline + 1;
    chunks.push(text.slice(index, end));
    index = end;
  }
  return chunks;
}

export function sanitizeProviderError(error: unknown): Error {
  const raw = error instanceof Error ? error.message : String(error);
  const sanitized = raw
    .replace(/\bsk-[A-Za-z0-9_-]{8,}\b/g, "[redacted]")
    .replace(/\bAIza[0-9A-Za-z_-]{10,}\b/g, "[redacted]")
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [redacted]")
    .replace(/api[_-]?key=[^&\s]+/gi, "api_key=[redacted]");
  return new Error(`Provider request failed: ${sanitized}`);
}

export async function runAgent(
  request: AgentRequest,
  callbacks: AgentCallbacks = {},
): Promise<AgentResult> {
  const message = request.message.trim();
  if (!message) throw new Error("The message is empty.");
  if (message.length > 24_000) {
    throw new Error("The message is too long. Keep a single request under 24,000 characters.");
  }

  const intent = classifyIntent(message);
  const analysis: ProjectAnalysis = request.projectPath
    ? await analyzeProject(request.projectPath, {
        scan: intent.intent !== "code" && intent.intent !== "advice",
        brief: message,
      })
    : {};

  const project = analysis.project;
  const config = analysis.config?.config;
  const direction = directionFor(
    analysis,
    message,
    intent.intent === "code" || intent.intent === "advice" || intent.intent === "modification",
  );
  const plan = buildPlan(intent, {
    hasProject: Boolean(project),
    hasDirection: Boolean(direction),
    hasReview: Boolean(analysis.review),
    needsBrowser: intent.requiresBrowser,
  });

  const provider = request.forceDemo ? undefined : request.provider;
  const mode: "live" | "demo" = provider ? "live" : "demo";
  const providerLabel = request.providerLabel ?? provider?.id;
  const modelLabel = request.modelLabel ?? provider?.model;

  callbacks.onMeta?.({
    mode,
    intent,
    plan,
    provider: providerLabel,
    model: modelLabel,
  });
  callbacks.onAnalysis?.({
    direction,
    review: analysis.review,
    project,
  });

  if (!provider) {
    const markdown = buildDemoMarkdown({
      message,
      intent,
      plan,
      project,
      direction,
      designSystem: config?.designSystem,
      review: analysis.review,
      providerConfigured: false,
    });
    for (const part of chunk(markdown)) {
      callbacks.onToken?.(part);
    }
    return {
      markdown,
      mode: "demo",
      intent,
      plan,
      direction,
      review: analysis.review,
      project,
      provider: "demo",
      model: "deterministic",
    };
  }

  const context: PromptContext = {
    project,
    designSystem: config?.designSystem,
    rules: analysis.config?.rules,
    review: analysis.review,
    direction,
    providerLabel,
  };

  const contextMarkdown = contextToMarkdown(context);
  const system = buildSystemPrompt(context);
  const user = buildUserPrompt(request, contextMarkdown);
  const modelRequest = {
    system,
    messages: [{ role: "user" as const, content: user }],
    model: provider.model,
    temperature: request.temperature ?? 0.65,
    maxTokens: request.maxTokens ?? 2600,
    signal: request.signal,
  };

  try {
    let text = "";
    let usage;
    if (provider.stream) {
      const result = await provider.stream(modelRequest, (token) => {
        callbacks.onToken?.(token);
      });
      text = result.text;
      usage = result.usage;
    } else {
      const result = await provider.complete(modelRequest);
      text = result.text;
      usage = result.usage;
      callbacks.onToken?.(text);
    }

    if (!text.trim()) {
      throw new Error("The provider returned an empty response.");
    }

    return {
      markdown: text,
      mode: "live",
      intent,
      plan,
      direction,
      review: analysis.review,
      project,
      usage,
      provider: providerLabel,
      model: modelLabel,
    };
  } catch (error) {
    throw sanitizeProviderError(error);
  }
}
