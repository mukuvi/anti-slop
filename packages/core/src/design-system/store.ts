import { promises as fs } from "node:fs";
import path from "node:path";
import type { AntiSlopConfig, DesignDirection, DesignSystem } from "../types.js";
import {
  CONFIG_FILE,
  RULES_FILE,
  antislopDir,
  atomicWrite,
  ensureDir,
  isInside,
  pathExists,
  readTextFile,
} from "../utils.js";
import { generateDesignDirection, directionToDesignSystem } from "../design/direction.js";
import { ARCHETYPES } from "../design/archetypes.js";
import { assertConfig, AntiSlopConfigSchema } from "./schema.js";

export interface LoadedProjectConfig {
  config: AntiSlopConfig;
  rules: string;
  configPath: string;
  rulesPath: string;
}

export interface InitOptions {
  name?: string;
  framework?: string;
  brief?: string;
  industry?: string;
  direction?: DesignDirection;
  force?: boolean;
}

export class ConfigError extends Error {
  constructor(
    message: string,
    readonly file: string,
  ) {
    super(message);
    this.name = "ConfigError";
  }
}

export function projectConfigPath(projectRoot: string): string {
  return path.join(antislopDir(projectRoot), CONFIG_FILE);
}

export function projectRulesPath(projectRoot: string): string {
  return path.join(antislopDir(projectRoot), RULES_FILE);
}

export async function loadProjectConfig(
  projectRoot: string,
): Promise<LoadedProjectConfig | null> {
  const configPath = projectConfigPath(projectRoot);
  if (!(await pathExists(configPath))) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(await readTextFile(configPath, 512_000));
  } catch (error) {
    throw new ConfigError(
      `Could not parse .antislop/config.json: ${(error as Error).message}`,
      configPath,
    );
  }
  const result = AntiSlopConfigSchema.safeParse(raw);
  if (!result.success) {
    const detail = result.error.issues
      .slice(0, 5)
      .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
      .join("; ");
    throw new ConfigError(`Invalid .antislop/config.json: ${detail}`, configPath);
  }
  const rulesPath = projectRulesPath(projectRoot);
  let rules = "";
  if (await pathExists(rulesPath)) {
    rules = await readTextFile(rulesPath, 512_000);
  }
  return {
    config: result.data as AntiSlopConfig,
    rules,
    configPath,
    rulesPath,
  };
}

export async function loadDesignSystem(
  projectRoot: string,
): Promise<DesignSystem | null> {
  const loaded = await loadProjectConfig(projectRoot);
  return loaded?.config.designSystem ?? null;
}

function projectNameFrom(root: string, explicit?: string): string {
  if (explicit && explicit.trim()) return explicit.trim().slice(0, 120);
  return path.basename(root) || "Untitled project";
}

export function createConfig(
  projectName: string,
  framework: string,
  direction: DesignDirection,
): AntiSlopConfig {
  const designSystem = directionToDesignSystem(direction, projectName);
  designSystem.project.framework = framework;
  const now = new Date().toISOString();
  return {
    version: 1,
    project: { name: projectName, framework, createdAt: now },
    agent: {
      strictness: "balanced",
      preserveExistingDesign: true,
      allowFileModification: false,
      requireApproval: true,
    },
    design: {
      directionId: direction.id,
      directionName: direction.name,
      industry: direction.industry,
      audience: direction.audience,
      personality: direction.personality,
      avoid: direction.avoid.slice(0, 10),
    },
    review: {
      ignore: [],
      include: [],
      maxFiles: 400,
    },
    provider: {
      provider: "demo",
      model: "",
    },
    designSystem,
    history: [{ directionId: direction.id, at: now }],
  };
}

export async function initProject(
  projectRoot: string,
  options: InitOptions = {},
): Promise<{ config: AntiSlopConfig; rules: string; created: boolean }> {
  await ensureDir(antislopDir(projectRoot));
  const existing = await loadProjectConfig(projectRoot);
  if (existing && !options.force) {
    return { config: existing.config, rules: existing.rules, created: false };
  }

  const name = projectNameFrom(projectRoot, options.name ?? existing?.config.project.name);
  const framework = options.framework ?? existing?.config.project.framework ?? "unknown";
  const direction =
    options.direction ??
    generateDesignDirection({
      brief:
        options.brief ??
        `${name}. A ${framework === "unknown" ? "web" : framework} project that needs a deliberate, non-generic design direction.`,
      industry: options.industry,
      avoidDirections: existing?.config.history.map((entry) => entry.directionId) ?? [],
    });

  const config = createConfig(name, framework, direction);
  const rules = renderRulesMarkdown(config);
  await saveConfig(projectRoot, config);
  await writeRules(projectRoot, rules);
  return { config, rules, created: true };
}

export async function saveConfig(
  projectRoot: string,
  config: AntiSlopConfig,
): Promise<void> {
  const parsed = assertConfig(config);
  parsed.designSystem.updatedAt = new Date().toISOString();
  const target = projectConfigPath(projectRoot);
  if (!isInside(projectRoot, target)) {
    throw new Error("Refusing to write a config outside the project directory.");
  }
  await atomicWrite(target, `${JSON.stringify(parsed, null, 2)}\n`);
}

export async function writeRules(projectRoot: string, rules: string): Promise<void> {
  const target = projectRulesPath(projectRoot);
  if (!isInside(projectRoot, target)) {
    throw new Error("Refusing to write rules outside the project directory.");
  }
  await atomicWrite(target, rules);
}

export async function applyDirection(
  projectRoot: string,
  direction: DesignDirection,
  options: { writeRulesFile?: boolean } = {},
): Promise<AntiSlopConfig> {
  const loaded = await loadProjectConfig(projectRoot);
  if (!loaded) {
    const initialized = await initProject(projectRoot, { direction });
    return initialized.config;
  }
  const config = loaded.config;
  config.design = {
    ...config.design,
    directionId: direction.id,
    directionName: direction.name,
    industry: direction.industry,
    audience: direction.audience,
    personality: direction.personality,
    avoid: direction.avoid.slice(0, 10),
  };
  config.designSystem = directionToDesignSystem(direction, config.project.name);
  config.designSystem.project.framework = config.project.framework;
  config.designSystem.history = [
    ...config.history,
    { directionId: direction.id, at: new Date().toISOString() },
  ].slice(-30);
  config.history = [
    ...config.history,
    { directionId: direction.id, at: new Date().toISOString() },
  ].slice(-30);

  await saveConfig(projectRoot, config);
  if (options.writeRulesFile !== false) {
    await writeRules(projectRoot, renderRulesMarkdown(config));
  }
  return config;
}

export function renderRulesMarkdown(config: AntiSlopConfig): string {
  const ds = config.designSystem;
  const colors = Object.entries(ds.colors)
    .map(([name, value]) => `| \`${name}\` | \`${value}\` |`)
    .join("\n");
  const sizes = Object.entries(ds.typography.sizes)
    .map(([name, value]) => `| \`${name}\` | \`${value}\` |`)
    .join("\n");
  const radii = Object.entries(ds.radii)
    .map(([name, value]) => `| \`${name}\` | \`${value}\` |`)
    .join("\n");
  const breakpoints = Object.entries(ds.breakpoints)
    .map(([name, value]) => `| \`${name}\` | ${value}px |`)
    .join("\n");

  const direction = config.design.directionId
    ? ARCHETYPES.find((archetype) => archetype.id === config.design.directionId)
    : undefined;

  return `# AntiSlop rules for ${ds.project.name}

> Generated and maintained by AntiSlop. Read this before changing any UI in this
> project. Last updated ${ds.updatedAt}.

## 1. Design direction

- **Direction:** ${config.design.directionName ?? direction?.name ?? "Not set"}
- **Industry:** ${config.design.industry ?? direction?.industries[0] ?? "unspecified"}
- **Audience:** ${config.design.audience ?? direction?.keywords.join(", ") ?? "unspecified"}
- **Personality:** ${config.design.personality.join(", ") || "not set"}
- **Framework:** ${config.project.framework}

${direction?.summary ?? "Keep changes inside the established design system. Do not introduce a new visual language without explicit approval."}

### Principles

${(direction?.layout.principles ?? [
  "Preserve existing functionality and information architecture.",
  "Use existing tokens before introducing new values.",
  "Prefer hierarchy from type, space and rules over decoration.",
]).map((principle) => `- ${principle}`).join("\n")}

## 2. Tokens are the only source of values

### Colour

| Token | Value |
| --- | --- |
${colors}

- Use semantic tokens, never raw hex, in components.
- The accent is for primary actions and state. Do not use it as decoration.
- Do not introduce a new colour without updating this file and \`.antislop/config.json\`.

### Typography

- Display: **${ds.typography.display}**
- Body: **${ds.typography.body}**
- Mono: **${ds.typography.mono}** (labels, data, code only)
- Scale ratio: ${ds.typography.scaleRatio}

| Step | Size |
| --- | --- |
${sizes}

- Body copy is never smaller than 16px.
- No gradient text. No more than two families on a marketing page.
- Headlines use the display face and negative tracking at large sizes.

### Spacing

Scale: ${ds.spacing.scale.join(", ")} px. Use only these steps. Arbitrary values such as \`p-[13px]\` are rejected.

### Radii

| Token | Value |
| --- | --- |
${radii}

One radius per component role. Do not mix 6, 8, 10 and 12px on sibling elements.

### Breakpoints

| Name | Width |
| --- | --- |
${breakpoints}

## 3. Background rules

- Default: **${ds.backgrounds.default}**
- Allowed: ${ds.backgrounds.allowed.join(", ")}

${ds.backgrounds.rules.map((rule) => `- ${rule}`).join("\n")}

Do not add a video, gradient or texture that is not listed here without asking.

## 4. Motion

${Object.entries(ds.motion.durations)
  .map(([name, value]) => `- ${name}: ${value}`)
  .join("\n")}

- Easing: \`${ds.motion.easing.standard}\`
- ${ds.motion.reducedMotion}
- Animate state and orientation, never ambience behind body copy.

## 5. Copy

- Write about this specific business. No filler and no generic claims.
- Never invent testimonials, customer counts, awards or metrics. Every number needs a source and date.
- Use at most one em dash per 300 words. Prefer commas, colons and full stops.
- Do not add a badge above a headline unless it carries real release information.

## 6. Anti-slop rules (all severities are contextual)

Reject by default, explain every rejection:

- Purple or blue gradients used as atmosphere; gradient-filled text.
- Glassmorphism and \`backdrop-blur\` on content cards.
- Random glow blobs, coloured shadows and blur orbs behind copy.
- A centered hero made of badge + headline + paragraph + two buttons.
- Repeated three-column icon-card feature grids.
- Every surface as \`rounded-2xl\` or \`rounded-3xl\` with a soft shadow.
- Decorative icons and emoji with no informational role.
- Infinite or attention-seeking animation, and \`transition-all\`.
- Default Inter-only typography with no display hierarchy.
- Mixed arbitrary spacing and radius values.
- Generic marketing language ("unlock", "supercharge", "seamless", "the future of").
- Placeholder or fabricated content.
- More than one em dash per 300 words.

A pattern is only a finding when it is inappropriate, repetitive or contrary to
this direction. If a pattern is deliberate, document the reason in the change.

## 7. Change policy

- Preserve existing functionality, architecture and information architecture unless explicitly asked.
- Read the existing components before writing new ones. Reuse tokens and primitives.
- ${config.agent.requireApproval ? "Ask for approval before modifying project files." : "File modification requires an explicit request."}
- Do not run shell commands or install packages without authorization.
- Do not commit secrets, API keys or provider credentials.

## 8. Review checklist

- [ ] Does the page show the product or the work, not a claim about it?
- [ ] Is there one clear primary action per viewport?
- [ ] Are all colours, sizes, spaces and radii from the tokens above?
- [ ] Does it work at 360px, 768px, 1280px?
- [ ] Are focus states visible and contrast measured?
- [ ] Is there any text that could describe any company? Replace it.
- [ ] Is every motion purposeful and reduced-motion safe?
`;
}

/** Validate a raw config object without writing it. */
export function parseConfig(value: unknown): AntiSlopConfig {
  return AntiSlopConfigSchema.parse(value) as AntiSlopConfig;
}

/** Small helper used by CLI output. */
export async function configExists(projectRoot: string): Promise<boolean> {
  return pathExists(projectConfigPath(projectRoot));
}

export async function readRules(projectRoot: string): Promise<string> {
  const loaded = await loadProjectConfig(projectRoot);
  return loaded?.rules ?? "";
}

export async function listKnownDirections(): Promise<Array<{ id: string; name: string }>> {
  return ARCHETYPES.map(({ id, name }) => ({ id, name }));
}

/** Remove a project config. Destructive, so callers must gate it behind approval. */
export async function removeProjectConfig(projectRoot: string): Promise<void> {
  const dir = antislopDir(projectRoot);
  if (!isInside(projectRoot, dir)) throw new Error("Refusing to remove a directory outside the project.");
  await fs.rm(dir, { recursive: true, force: true });
}
