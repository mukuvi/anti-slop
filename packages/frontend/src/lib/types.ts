export type View = "workspace" | "review" | "project" | "integrations" | "settings";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  mode?: "live" | "demo";
  intent?: string;
  plan?: AgentPlan;
  analysis?: AnalysisEvent;
  error?: boolean;
}

export interface AgentPlan {
  intent: string;
  steps: string[];
  tools: string[];
  needsProject: boolean;
  needsBrowser: boolean;
}

export interface Session {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  projectPath?: string;
  messages: ChatMessage[];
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

export interface TypeStep {
  level: string;
  size: string;
  lineHeight: string;
  weight: number;
  tracking: string;
}

export interface Direction {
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
    display: { family: string; weights: number[]; rationale: string };
    body: { family: string; weights: number[]; rationale: string };
    mono: { family: string; weights: number[]; rationale: string };
    scaleRatio: number;
    baseSize: string;
    hierarchy: TypeStep[];
    rationale: string;
    googleFontsUrl: string;
  };
  layout: {
    structure: string;
    grid: string;
    density: string;
    cornerRadius: string;
    maxWidth: string;
    principles: string[];
    sectionRhythm: string[];
  };
  background: {
    type: string;
    layers: string[];
    rationale: string;
    performanceNotes: string;
    avoid: string[];
    css?: string;
    videoGuidance?: string;
  };
  motion: {
    level: string;
    principles: string[];
    durations: string[];
    easing: string;
    avoid: string[];
  };
  imagery: { strategy: string; treatment: string; rationale: string };
  copy: { voice: string; headlineExamples: string[]; avoid: string[] };
  antiSlop: string[];
  avoid: string[];
}

export interface Finding {
  id: string;
  ruleId: string;
  title: string;
  category: string;
  severity: "critical" | "high" | "medium" | "low";
  confidence: number;
  file?: string;
  line?: number;
  evidence: string;
  why: string;
  suggestion: string;
  occurrences?: number;
}

export interface Review {
  generatedAt: string;
  projectPath: string;
  score: number;
  grade: string;
  summary: string;
  findings: Finding[];
  counts: { critical: number; high: number; medium: number; low: number };
  filesScanned: number;
  mode: string;
  demo: boolean;
  notes: string[];
}

export interface Screenshot {
  viewport: string;
  mimeType: string;
  dataUrl: string;
  path?: string;
}

export interface BrowserReview {
  url: string;
  generatedAt: string;
  mode: string;
  viewports: Array<{
    name: string;
    width: number;
    height: number;
    overflow: boolean;
    scrollWidth: number;
    screenshot?: Screenshot;
  }>;
  findings: Finding[];
  notes: string[];
}

export interface ProjectTokens {
  cssVariables: Record<string, string>;
  tailwindColors: string[];
  tailwindFonts: string[];
  tailwindRadii: string[];
  tailwindShadows: string[];
  fontFamilies: string[];
}

export interface Project {
  root: string;
  name: string;
  framework: string;
  frameworkVersion?: string;
  styling: string[];
  typescript: boolean;
  packageManager: string;
  scripts: Record<string, string>;
  components: Array<{ path: string; name: string; kind: string }>;
  pages: string[];
  stylesheets: string[];
  tokens: ProjectTokens;
  fileCount: number;
  scannedFiles: number;
  hasAntiSlop: boolean;
  signals: string[];
  warnings: string[];
}

export interface ValidationIssue {
  level: "error" | "warning" | "info";
  path: string;
  message: string;
  fix?: string;
}

export interface Validation {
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

export interface ProjectConfigPayload {
  project: { name: string; framework: string };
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
  designSystem?: {
    colors: Record<string, string>;
    typography: {
      display: string;
      body: string;
      mono: string;
      scaleRatio: number;
      sizes: Record<string, string>;
    };
    radii: Record<string, string>;
    spacing: { base: number; scale: number[] };
    updatedAt: string;
  };
  rules?: string;
}

export interface InspectResponse {
  project: Project;
  projectMarkdown: string;
  config: ProjectConfigPayload | null;
  configError?: string;
  validation: Validation | null;
  validationMarkdown: string | null;
}

export interface ProviderInfo {
  id: string;
  label: string;
  description: string;
  requiresKey: boolean;
  requiresBaseUrl: boolean;
  supportsStreaming: boolean;
  modelExamples: string[];
  docsUrl?: string;
}

export interface CredentialStatus {
  provider: string;
  hasKey: boolean;
  baseUrl?: string;
  source: "stored" | "environment" | "none";
}

export interface AppConfig {
  settings: {
    provider: string;
    model: string;
    temperature: number;
    maxTokens: number;
    vision: { provider: string; model: string };
    recentProjects: string[];
  };
  credentials: CredentialStatus[];
  providers: ProviderInfo[];
  providerStatus: Array<ProviderInfo & { configured: boolean; detail: string }>;
  browser: { available: boolean; detail: string };
  allowedRoots: string[];
  home: string;
  mcpCommand: string;
  cliCommand: string;
  mcpServerPath: string;
  cliPath: string;
  version: string;
}

export interface AnalysisEvent {
  project: {
    name: string;
    root: string;
    framework: string;
    frameworkVersion?: string;
    styling: string[];
    typescript: boolean;
    components: number;
    pages: string[];
    hasAntiSlop: boolean;
    signals: string[];
    warnings: string[];
  } | null;
  direction: {
    id: string;
    name: string;
    summary: string;
    industry: string;
    palette: Palette;
    fonts: { display: string; body: string; mono: string };
    background: string;
    motion: string;
    radius: string;
  } | null;
  review: {
    score: number;
    grade: string;
    counts: Review["counts"];
    findings: Finding[];
    summary: string;
    filesScanned: number;
  } | null;
}

export interface MetaEvent {
  mode: "live" | "demo";
  intent: {
    intent: string;
    confidence: number;
    signals: string[];
    requiresProject: boolean;
    requiresBrowser: boolean;
    rationale: string;
  };
  plan: AgentPlan;
  provider?: string;
  model?: string;
}

export interface DoneEvent {
  mode: "live" | "demo";
  intent: MetaEvent["intent"];
  plan: AgentPlan;
  provider?: string;
  model?: string;
  usage?: { input?: number; output?: number; total?: number };
  directionId?: string;
  directionName?: string;
  review?: { score: number; grade: string; counts: Review["counts"] } | null;
}

export interface IntegrationFile {
  path: string;
  language: string;
  content: string;
}

export interface Integration {
  id: string;
  name: string;
  mechanism: "mcp" | "instructions" | "both";
  status: "implemented" | "documented";
  summary: string;
  files: IntegrationFile[];
  steps: string[];
}

export interface IntegrationsResponse {
  integrations: Integration[];
  mcpServerPath: string;
  cliPath: string;
  mcpCommand: string;
  tools: string[];
}

export interface DirectionResponse {
  direction: Direction;
  alternatives: Direction[];
  markdown: string;
  applied?: boolean;
}
