/** Shared types for AntiSlop. Kept dependency-free so every package can import them. */

export type Intent =
  | "advice"
  | "code"
  | "inspection"
  | "modification"
  | "review"
  | "unknown";

export interface IntentResult {
  intent: Intent;
  confidence: number;
  signals: string[];
  requiresProject: boolean;
  requiresBrowser: boolean;
  rationale: string;
}

export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface TokenUsage {
  input?: number;
  output?: number;
  total?: number;
}

export interface ModelRequest {
  system: string;
  messages: ChatMessage[];
  model: string;
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
}

export interface ModelResult {
  text: string;
  usage?: TokenUsage;
  raw?: unknown;
}

/** Implemented by every provider adapter. */
export interface ChatProvider {
  readonly id: string;
  readonly model: string;
  complete(request: ModelRequest): Promise<ModelResult>;
  stream?(
    request: ModelRequest,
    onToken: (token: string) => void,
  ): Promise<ModelResult>;
}

/* -------------------------------------------------------------------------- */
/* Project inspection                                                          */
/* -------------------------------------------------------------------------- */

export type Framework =
  | "nextjs"
  | "react"
  | "vue"
  | "nuxt"
  | "svelte"
  | "sveltekit"
  | "astro"
  | "html"
  | "unknown";

export interface ComponentInfo {
  path: string;
  name: string;
  kind: "component" | "page" | "layout" | "style";
}

export interface ProjectTokens {
  cssVariables: Record<string, string>;
  tailwindColors: string[];
  tailwindFonts: string[];
  tailwindRadii: string[];
  tailwindShadows: string[];
  fontFamilies: string[];
}

export interface ProjectProfile {
  root: string;
  name: string;
  framework: Framework;
  frameworkVersion?: string;
  styling: string[];
  typescript: boolean;
  packageManager: "npm" | "pnpm" | "yarn" | "bun" | "unknown";
  scripts: Record<string, string>;
  components: ComponentInfo[];
  pages: string[];
  stylesheets: string[];
  tokens: ProjectTokens;
  fileCount: number;
  scannedFiles: number;
  hasAntiSlop: boolean;
  designSystem?: DesignSystem;
  signals: string[];
  warnings: string[];
}

/* -------------------------------------------------------------------------- */
/* Design direction                                                            */
/* -------------------------------------------------------------------------- */

export type BackgroundType =
  | "solid"
  | "video"
  | "photography"
  | "texture"
  | "gradient"
  | "abstract"
  | "layered";

export interface BackgroundDecision {
  type: BackgroundType;
  layers: string[];
  rationale: string;
  performanceNotes: string;
  avoid: string[];
  css?: string;
  videoGuidance?: string;
}

export interface TypeChoice {
  role: "display" | "body" | "mono";
  family: string;
  fallback: string;
  weights: number[];
  rationale: string;
}

export interface TypeStep {
  level: string;
  size: string;
  lineHeight: string;
  weight: number;
  tracking: string;
}

export interface Palette {
  background: string;
  surface: string;
  ink: string;
  muted: string;
  accent: string;
  accentInk: string;
  border: string;
  support: string[];
  rationale: string;
  contrastNotes: string[];
}

export interface DesignDirection {
  id: string;
  name: string;
  archetype: string;
  summary: string;
  industry: string;
  audience: string;
  personality: string[];
  keywords: string[];
  palette: Palette;
  typography: {
    display: TypeChoice;
    body: TypeChoice;
    mono: TypeChoice;
    scaleRatio: number;
    baseSize: string;
    hierarchy: TypeStep[];
    rationale: string;
    googleFontsUrl: string;
  };
  layout: {
    structure: string;
    grid: string;
    density: "spacious" | "balanced" | "compact";
    cornerRadius: string;
    maxWidth: string;
    principles: string[];
    sectionRhythm: string[];
  };
  background: BackgroundDecision;
  motion: {
    level: "restrained" | "purposeful" | "expressive";
    principles: string[];
    durations: string[];
    easing: string;
    avoid: string[];
  };
  imagery: {
    strategy: string;
    treatment: string;
    rationale: string;
  };
  copy: {
    voice: string;
    headlineExamples: string[];
    avoid: string[];
  };
  antiSlop: string[];
  avoid: string[];
  generatedBy: "heuristic" | "model";
}

export interface DirectionRequest {
  brief: string;
  industry?: string;
  audience?: string;
  personality?: string[];
  requirements?: string[];
  /** Previously used direction ids, used to avoid repeating the same system. */
  avoidDirections?: string[];
  seed?: number;
}

/* -------------------------------------------------------------------------- */
/* Anti-slop rules                                                             */
/* -------------------------------------------------------------------------- */

export type Severity = "critical" | "high" | "medium" | "low";

export type SlopCategory =
  | "color"
  | "layout"
  | "typography"
  | "motion"
  | "copy"
  | "content"
  | "consistency"
  | "a11y"
  | "structure";

export interface SlopFinding {
  id: string;
  ruleId: string;
  title: string;
  category: SlopCategory;
  severity: Severity;
  confidence: number;
  file?: string;
  line?: number;
  evidence: string;
  why: string;
  suggestion: string;
  occurrences?: number;
}

export interface ReviewReport {
  generatedAt: string;
  projectPath: string;
  score: number;
  grade: "A" | "B" | "C" | "D" | "F";
  summary: string;
  findings: SlopFinding[];
  counts: Record<Severity, number>;
  filesScanned: number;
  mode: "static" | "browser";
  demo: boolean;
  notes: string[];
}

/* -------------------------------------------------------------------------- */
/* Design system                                                               */
/* -------------------------------------------------------------------------- */

export interface DesignSystem {
  version: 1;
  project: {
    name: string;
    framework: string;
    directionId?: string;
    directionName?: string;
  };
  colors: Record<string, string>;
  typography: {
    display: string;
    body: string;
    mono: string;
    scaleRatio: number;
    sizes: Record<string, string>;
    weights: Record<string, number>;
    lineHeights: Record<string, number>;
  };
  spacing: { base: number; scale: number[] };
  radii: Record<string, string>;
  shadows: Record<string, string>;
  components: Record<string, Record<string, string | number>>;
  motion: {
    durations: Record<string, string>;
    easing: Record<string, string>;
    reducedMotion: string;
  };
  backgrounds: {
    default: string;
    rules: string[];
    allowed: string[];
  };
  breakpoints: Record<string, number>;
  history: Array<{ directionId: string; at: string }>;
  updatedAt: string;
}

export interface ValidationIssue {
  level: "error" | "warning" | "info";
  path: string;
  message: string;
  fix?: string;
}

export interface DesignSystemValidation {
  valid: boolean;
  issues: ValidationIssue[];
  stats: {
    colors: number;
    contrastPairs: number;
    contrastFailures: number;
    sizes: number;
    spacingSteps: number;
  };
}

/* -------------------------------------------------------------------------- */
/* Agent                                                                       */
/* -------------------------------------------------------------------------- */

export interface AgentPlan {
  intent: Intent;
  steps: string[];
  tools: string[];
  needsProject: boolean;
  needsBrowser: boolean;
}

export interface AgentRequest {
  message: string;
  history?: ChatMessage[];
  projectPath?: string;
  directionRequest?: Partial<DirectionRequest>;
  provider?: ChatProvider;
  providerLabel?: string;
  modelLabel?: string;
  /** Force deterministic local analysis even when a provider exists. */
  forceDemo?: boolean;
  /** Allow the agent to read project files. Defaults to true when a path is given. */
  allowProjectRead?: boolean;
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
}

export interface AgentResult {
  markdown: string;
  mode: "live" | "demo";
  intent: IntentResult;
  plan: AgentPlan;
  direction?: DesignDirection;
  review?: ReviewReport;
  project?: ProjectProfile;
  usage?: TokenUsage;
  provider?: string;
  model?: string;
}

export interface AgentCallbacks {
  onMeta?: (meta: {
    mode: "live" | "demo";
    intent: IntentResult;
    plan: AgentPlan;
    provider?: string;
    model?: string;
  }) => void;
  onToken?: (token: string) => void;
  onAnalysis?: (data: {
    direction?: DesignDirection;
    review?: ReviewReport;
    project?: ProjectProfile;
  }) => void;
}

export interface AntiSlopConfig {
  version: 1;
  project: {
    name: string;
    framework: string;
    createdAt: string;
  };
  agent: {
    strictness: "balanced" | "strict" | "advisory";
    preserveExistingDesign: boolean;
    allowFileModification: boolean;
    requireApproval: boolean;
  };
  design: {
    directionId?: string;
    directionName?: string;
    industry?: string;
    audience?: string;
    personality: string[];
    avoid: string[];
  };
  review: {
    ignore: string[];
    include: string[];
    maxFiles: number;
  };
  provider: {
    provider: string;
    model: string;
  };
  designSystem: DesignSystem;
  history: Array<{ directionId: string; at: string }>;
}
