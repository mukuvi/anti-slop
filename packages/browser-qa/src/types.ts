import type { SlopFinding } from "@antislop/core";

export interface Viewport {
  name: string;
  width: number;
  height: number;
  deviceScaleFactor?: number;
  isMobile?: boolean;
}

export interface Screenshot {
  viewport: string;
  mimeType: "image/jpeg" | "image/png";
  dataUrl: string;
  path?: string;
  fullPagePath?: string;
}

export interface DomSnapshot {
  url: string;
  title: string;
  description: string;
  lang: string;
  viewportWidth: number;
  scrollWidth: number;
  scrollHeight: number;
  overflow: boolean;
  overflowOffenders: Array<{ selector: string; width: number; right: number }>;
  headings: Array<{ level: number; text: string }>;
  counts: {
    elements: number;
    images: number;
    imagesMissingAlt: number;
    buttons: number;
    links: number;
    inputs: number;
    unlabeledInputs: number;
    svgIcons: number;
    animated: number;
    backdropBlur: number;
    gradients: number;
    shadows: number;
  };
  fonts: string[];
  tinyText: Array<{ selector: string; text: string; size: number }>;
  contrastFailures: Array<{
    selector: string;
    text: string;
    ratio: number;
    foreground: string;
    background: string;
    fontSize: number;
  }>;
  tapTargets: Array<{
    selector: string;
    text: string;
    width: number;
    height: number;
  }>;
  radii: Array<{ value: string; count: number }>;
  shadows: Array<{ value: string; count: number }>;
  colors: {
    bodyBackground: string;
    bodyInk: string;
    h1Ink: string;
    buttonBackground: string;
    buttonInk: string;
    border: string;
  };
  bodyText: string;
}

export interface ViewportResult {
  viewport: Viewport;
  dom: DomSnapshot;
  screenshot?: Screenshot;
}

export interface BrowserQaOptions {
  url: string;
  projectPath?: string;
  viewports?: Viewport[];
  outputDir?: string;
  includeScreenshots?: boolean;
  fullPage?: boolean;
  timeoutMs?: number;
  /** Extra wait after load for client-side rendering. */
  settleMs?: number;
}

export interface BrowserReview {
  url: string;
  generatedAt: string;
  mode: "browser";
  viewports: Array<{
    name: string;
    width: number;
    height: number;
    overflow: boolean;
    scrollWidth: number;
    screenshot?: Screenshot;
    dom: DomSnapshot;
  }>;
  findings: SlopFinding[];
  notes: string[];
  demo: false;
}

export interface ResponsiveReport {
  url: string;
  generatedAt: string;
  viewports: Array<{
    name: string;
    width: number;
    height: number;
    overflow: boolean;
    scrollWidth: number;
    overflowOffenders: DomSnapshot["overflowOffenders"];
    tapTargetCount: number;
    screenshot?: Screenshot;
  }>;
  findings: SlopFinding[];
  notes: string[];
}

export class BrowserQaUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BrowserQaUnavailableError";
  }
}

export const DEFAULT_VIEWPORTS: Viewport[] = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "tablet", width: 834, height: 1112, isMobile: true },
  { name: "mobile", width: 390, height: 844, isMobile: true, deviceScaleFactor: 2 },
];
