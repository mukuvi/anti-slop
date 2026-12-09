import path from "node:path";
import { auditCopy } from "../content/copy.js";
import type {
  ReviewReport,
  Severity,
  SlopFinding,
} from "../types.js";
import {
  isInside,
  isPurpleOrBlue,
  lineOf,
  normalizeHex,
  readTextFile,
  relativeTo,
  resolveProjectPath,
  truncate,
  walkFiles,
} from "../utils.js";
import { RULE_MAP, SEVERITY_WEIGHT } from "./definitions.js";

export interface ScanOptions {
  ignore?: string[];
  include?: string[];
  maxFiles?: number;
  maxFileBytes?: number;
}

interface ScannedFile {
  abs: string;
  rel: string;
  ext: string;
  content: string;
}

interface Hit {
  file: string;
  line: number;
  evidence: string;
}

interface DetectorResult {
  ruleId: string;
  count: number;
  hits: Hit[];
  severity?: Severity;
  notes?: string[];
}

const WEB_EXTENSIONS = [
  ".html",
  ".htm",
  ".tsx",
  ".jsx",
  ".vue",
  ".svelte",
  ".astro",
  ".css",
  ".scss",
  ".sass",
  ".less",
  ".mdx",
];

function findAll(
  content: string,
  pattern: RegExp,
): Array<{ index: number; match: string }> {
  const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
  const re = new RegExp(pattern.source, flags);
  const results: Array<{ index: number; match: string }> = [];
  let match: RegExpExecArray | null;
  let guard = 0;
  while ((match = re.exec(content)) !== null) {
    results.push({ index: match.index, match: match[0] });
    if (match[0].length === 0) re.lastIndex += 1;
    guard += 1;
    if (guard > 5000) break;
  }
  return results;
}

function makeHit(file: ScannedFile, content: string, index: number, evidence?: string): Hit {
  return {
    file: file.rel,
    line: lineOf(content, index),
    evidence: truncate(evidence ?? content.slice(Math.max(0, index - 40), index + 100), 140),
  };
}

function pushUnique(hits: Hit[], hit: Hit, limit = 5): void {
  if (hits.length >= limit) return;
  if (hits.some((existing) => existing.file === hit.file && existing.evidence === hit.evidence)) return;
  hits.push(hit);
}

/* -------------------------------------------------------------------------- */
/* Individual detectors                                                        */
/* -------------------------------------------------------------------------- */

function detectPurpleBlue(files: ScannedFile[]): DetectorResult {
  const hits: Hit[] = [];
  let count = 0;
  const purpleToken =
    /(?:from|via|to)-(?:purple|violet|indigo|blue|fuchsia)-\d{2,3}/;

  for (const file of files) {
    const classAttrs = findAll(file.content, /(?:className|class)\s*=\s*["'`]([^"'`]*)["'`]/);
    for (const attribute of classAttrs) {
      const value = attribute.match;
      if (!/\b(?:bg-gradient-to|from-|via-|to-)/.test(value)) continue;
      const tokens = findAll(value, purpleToken);
      if (tokens.length >= 2) {
        count += 1;
        pushUnique(hits, makeHit(file, file.content, attribute.index));
      }
    }

    const gradients = findAll(file.content, /(?:linear|radial|conic)-gradient\(([^;)]{0,400})\)/g);
    for (const gradient of gradients) {
      const hexes = findAll(gradient.match, /#[0-9a-fA-F]{3,8}/g);
      const purple = hexes.filter((hex) => isPurpleOrBlue(hex.match));
      if (purple.length >= 2) {
        count += 1;
        pushUnique(hits, makeHit(file, file.content, gradient.index, gradient.match));
      }
    }
  }

  return {
    ruleId: "purple-blue-gradient",
    count,
    hits,
    severity: count >= 3 ? "high" : count > 0 ? "medium" : undefined,
  };
}

function detectGradientText(files: ScannedFile[]): DetectorResult {
  const hits: Hit[] = [];
  let count = 0;
  for (const file of files) {
    const tw = findAll(
      file.content,
      /(?:className|class)\s*=\s*["'`]([^"'`]*bg-clip-text[^"'`]*text-transparent[^"'`]*)["'`]/g,
    );
    for (const match of tw) {
      count += 1;
      pushUnique(hits, makeHit(file, file.content, match.index));
    }
    const css = findAll(
      file.content,
      /(?:-webkit-)?background-clip\s*:\s*text/gi,
    );
    for (const match of css) {
      count += 1;
      pushUnique(hits, makeHit(file, file.content, match.index));
    }
  }
  return { ruleId: "gradient-text", count, hits };
}

function detectGlass(files: ScannedFile[]): DetectorResult {
  const hits: Hit[] = [];
  let count = 0;
  for (const file of files) {
    for (const match of findAll(
      file.content,
      /backdrop-blur(?!-none\b)(?:-[a-z0-9]+)?\b|backdrop-filter\s*:\s*blur\([^)]*\)/gi,
    )) {
      const window = file.content.slice(Math.max(0, match.index - 200), match.index + 200);
      const translucent = /\b(?:bg-(?:white|black|slate|gray|neutral)\/\d{1,2}|rgba?\([^)]*,\s*0?\.\d+\))/.test(window);
      count += 1;
      pushUnique(
        hits,
        makeHit(file, file.content, match.index, translucent ? window : match.match),
      );
    }
  }
  return {
    ruleId: "glassmorphism",
    count: count >= 2 ? count : 0,
    hits,
    severity: count >= 3 ? "medium" : count >= 2 ? "low" : undefined,
  };
}

function detectRounded(files: ScannedFile[]): DetectorResult {
  const hits: Hit[] = [];
  let count = 0;
  let large = 0;
  const radii = new Set<string>();

  for (const file of files) {
    for (const match of findAll(file.content, /\brounded-(?:xl|2xl|3xl|full)\b/g)) {
      count += 1;
      if (/2xl|3xl/.test(match.match)) large += 1;
      radii.add(match.match);
      pushUnique(hits, makeHit(file, file.content, match.index));
    }
    for (const match of findAll(file.content, /border-radius\s*:\s*([^;]+);/gi)) {
      const value = match.match.replace(/border-radius\s*:\s*/i, "").replace(";", "").trim();
      const px = /^(\d+(?:\.\d+)?)px/.exec(value);
      if (px && Number(px[1]) >= 12) {
        count += 1;
        radii.add(value);
        pushUnique(hits, makeHit(file, file.content, match.index));
      }
    }
  }

  const fileLimit = Math.max(8, files.length * 2);
  const meaningful = count > fileLimit;
  const severity: Severity | undefined = !meaningful
    ? undefined
    : count > fileLimit * 2
      ? "high"
      : "medium";

  return {
    ruleId: "rounded-card-overload",
    count: meaningful ? count : 0,
    hits: meaningful ? hits : [],
    severity,
    notes:
      meaningful && large > 0
        ? [`${large} of ${count} uses are 2xl or 3xl, the most generic card shape.`]
        : undefined,
  };
}

function detectRadiusDrift(files: ScannedFile[]): DetectorResult {
  const values = new Map<string, Hit>();
  for (const file of files) {
    for (const match of findAll(file.content, /border-radius\s*:\s*([^;]+);|\brounded-(?:sm|md|lg|xl|2xl|3xl)\b/gi)) {
      const key = match.match.trim().toLowerCase();
      if (!values.has(key)) {
        values.set(key, makeHit(file, file.content, match.index));
      }
    }
  }
  const distinct = Array.from(values.keys()).filter((key) => !/rounded-full|9999px/.test(key));
  const count = distinct.length;
  return {
    ruleId: "radius-inconsistency",
    count: count >= 4 ? count : 0,
    hits: count >= 4 ? Array.from(values.values()).slice(0, 5) : [],
    severity: count >= 6 ? "medium" : "low",
  };
}

function detectGlow(files: ScannedFile[]): DetectorResult {
  const hits: Hit[] = [];
  let count = 0;
  for (const file of files) {
    const patterns = [
      /shadow-\[0_0_[^\]]+\]/g,
      /\bblur-(?:2xl|3xl)\b/g,
      /drop-shadow-\[[^\]]+\]/g,
      /filter\s*:\s*blur\((?:[2-9]\d|[1-9]\d{2})px\)/gi,
      /box-shadow\s*:\s*[^;]*rgba\([^;]{0,60}\b[1-9]\dpx[^;]*;/gi,
    ];
    for (const pattern of patterns) {
      for (const match of findAll(file.content, pattern)) {
        const window = file.content.slice(Math.max(0, match.index - 160), match.index + 160);
        if (/\b(?:absolute|fixed)\b/.test(window) || /shadow|blur|drop-shadow|box-shadow/i.test(match.match)) {
          count += 1;
          pushUnique(hits, makeHit(file, file.content, match.index));
        }
      }
    }
  }
  return {
    ruleId: "glow-effects",
    count: count >= 2 ? count : 0,
    hits: count >= 2 ? hits : [],
    severity: count >= 6 ? "high" : count >= 2 ? "medium" : undefined,
  };
}

function detectCenteredHero(files: ScannedFile[]): DetectorResult {
  const hits: Hit[] = [];
  let count = 0;
  for (const file of files) {
    const h1s = findAll(file.content, /<h1[\s>]/gi);
    for (const h1 of h1s) {
      const window = file.content.slice(Math.max(0, h1.index - 1200), h1.index + 2200);
      const isMarkupPage = /\.html?$/.test(file.rel) || /(^|\/)(page|home|landing|hero|index)\./i.test(file.rel);
      if (!isMarkupPage && !/<section[\s>]/i.test(window)) continue;

      const h1Tag = file.content.slice(h1.index, h1.index + 400).match(/<h1[^>]*>/i)?.[0] ?? "";
      const before = file.content.slice(Math.max(0, h1.index - 360), h1.index);
      const centered =
        /\b(?:text-center|place-items-center)\b/.test(h1Tag) ||
        /\btext-center\b/.test(before.slice(-240));
      const layoutClues =
        /\b(?:min-h-screen|h-screen|py-2[4-9]|py-3\d|pt-3\d)\b/.test(window) &&
        /<h1[\s\S]{0,1600}?(?:<a|<button)/i.test(window);
      if (centered && layoutClues) {
        count += 1;
        pushUnique(hits, makeHit(file, file.content, h1.index, window.slice(0, 180)));
      }
    }
    for (const match of findAll(file.content, /\.hero\s*\{[^}]*text-align\s*:\s*center/gi)) {
      count += 1;
      pushUnique(hits, makeHit(file, file.content, match.index));
    }
  }
  return {
    ruleId: "centered-hero-cliche",
    count,
    hits,
    severity: count > 0 ? "medium" : undefined,
  };
}

function detectThreeCol(files: ScannedFile[]): DetectorResult {
  const hits: Hit[] = [];
  let count = 0;
  for (const file of files) {
    for (const match of findAll(file.content, /\b(?:sm:|md:|lg:|xl:)?grid-cols-3\b/g)) {
      count += 1;
      pushUnique(hits, makeHit(file, file.content, match.index), 6);
    }
    for (const match of findAll(file.content, /grid-template-columns\s*:\s*repeat\(\s*3\s*,/gi)) {
      count += 1;
      pushUnique(hits, makeHit(file, file.content, match.index), 6);
    }
  }
  return {
    ruleId: "three-column-feature-grid",
    count: count >= 2 ? count : 0,
    hits: count >= 2 ? hits : [],
    severity: count >= 4 ? "high" : count >= 2 ? "medium" : undefined,
  };
}

function detectSaasLayout(files: ScannedFile[]): DetectorResult {
  const hits: Hit[] = [];
  let count = 0;
  for (const file of files) {
    const content = file.content;
    const signals = [
      /<span[^>]*rounded-full[^>]*>[\s\S]{0,120}(?:new|beta|introducing|announcing)/i.test(content),
      /<h1[^>]*>[\s\S]{0,400}?(?:welcome|future|unlock|transform|elevate|supercharge)/i.test(content),
      /\b(?:text-center)\b[\s\S]{0,600}<h1</i.test(content) || /<h1[^>]*text-center/i.test(content),
      (findAll(content, /<a[^>]+href[^>]*>[\s\S]{0,80}<\/a>/gi).length >= 2 &&
        /<h1[\s\S]{0,2400}/i.test(content) &&
        /\b(?:get started|start free|book a demo|request access|try it free)\b/i.test(content)),
      /\btrusted by\b|\blogo(?:s)?\b[\s\S]{0,200}?(?:companies|brands|teams)/i.test(content),
      findAll(content, /\bgrid-cols-3\b/g).length >= 1 &&
        findAll(content, /<h[23][^>]*>/gi).length >= 3,
      /\b(?:pricing|per month|\/mo\b|free plan|pro plan)\b/i.test(content),
      /\b(?:testimonial|what our customers say|loved by)\b/i.test(content),
      /bg-gradient-to-[a-z]+\s+from-[a-z]+-\d+/i.test(content),
      /<(?:section|div)[^>]*className=["'][^"']*\bpy-2[4-9]\b/i.test(content),
    ];
    const matched = signals.filter(Boolean).length;
    if (matched >= 4) {
      count += 1;
      const evidence = signals
        .map((value, index) => (value ? `signal ${index + 1}` : null))
        .filter(Boolean)
        .join(", ");
      pushUnique(hits, makeHit(file, content, 0, `Generic SaaS pattern: ${evidence}`));
    }
  }
  return {
    ruleId: "generic-saas-layout",
    count,
    hits,
    severity: count > 0 ? "high" : undefined,
  };
}

function detectIcons(files: ScannedFile[]): DetectorResult {
  const hits: Hit[] = [];
  let count = 0;
  for (const file of files) {
    for (const match of findAll(file.content, /<([A-Z][A-Za-z0-9]+)\s[^>]*\/>/g)) {
      const window = file.content.slice(Math.max(0, match.index - 500), match.index + 500);
      const oversized = /\b(?:h|w)-(?:10|12|14|16)\b/.test(match.match);
      const inTile =
        /\bgrid-cols-[23]\b|\brounded-(?:2xl|3xl)\b/.test(window) &&
        /<h[23][\s>]/.test(window);
      if (oversized || inTile) {
        count += 1;
        pushUnique(hits, makeHit(file, file.content, match.index, match.match), 6);
      }
    }
    for (const match of findAll(file.content, /(?:✨|🚀|🔥|⚡|🎉|💡)/g)) {
      count += 1;
      pushUnique(hits, makeHit(file, file.content, match.index, match.match));
    }
  }
  return {
    ruleId: "decorative-icon-density",
    count: count >= 4 ? count : 0,
    hits: count >= 4 ? hits : [],
    severity: count > 12 ? "medium" : count >= 4 ? "low" : undefined,
  };
}

function detectBadges(files: ScannedFile[]): DetectorResult {
  const hits: Hit[] = [];
  let count = 0;
  for (const file of files) {
    for (const match of findAll(
      file.content,
      /(?:className|class)\s*=\s*["'`]([^"'`]*rounded-full[^"'`]*(?:text-xs|text-\[1[01]px\])[^"'`]*(?:px-2|px-3|px-4)[^"'`]*)["'`]/g,
    )) {
      count += 1;
      pushUnique(hits, makeHit(file, file.content, match.index));
    }
    for (const match of findAll(file.content, /\b(?:badge|pill|chip)\b/gi)) {
      count += 1;
      pushUnique(hits, makeHit(file, file.content, match.index), 4);
    }
  }
  return {
    ruleId: "badge-pill-overload",
    count,
    hits,
    severity: count >= 6 ? "medium" : count >= 3 ? "low" : undefined,
  };
}

function detectAnimation(files: ScannedFile[]): DetectorResult {
  const hits: Hit[] = [];
  let count = 0;
  let infinite = 0;
  let durationAbuse = 0;
  for (const file of files) {
    for (const match of findAll(file.content, /\banimate-(?:pulse|bounce|ping|wiggle|float)\b/g)) {
      count += 1;
      if (/pulse|bounce|ping/.test(match.match)) infinite += 1;
      pushUnique(hits, makeHit(file, file.content, match.index), 6);
    }
    for (const match of findAll(file.content, /\bduration-(?:[5-9]\d{2}|[1-9]\d{3})\b|\binfinite\b/g)) {
      count += 1;
      if (/infinite/.test(match.match)) infinite += 1;
      else durationAbuse += 1;
      pushUnique(hits, makeHit(file, file.content, match.index), 6);
    }
    for (const match of findAll(file.content, /\bwhileInView\b[\s\S]{0,80}?\brepeat\s*:\s*Infinity/g)) {
      count += 1;
      infinite += 1;
      pushUnique(hits, makeHit(file, file.content, match.index), 6);
    }
    for (const match of findAll(file.content, /\btransition-all\b/g)) {
      count += 1;
      pushUnique(hits, makeHit(file, file.content, match.index), 6);
    }
  }
  const meaningful = count >= 4 || infinite > 0;
  return {
    ruleId: "animation-excess",
    count: meaningful ? count : 0,
    hits: meaningful ? hits : [],
    severity:
      infinite > 0 || count >= 12
        ? "medium"
        : count >= 4
          ? "low"
          : undefined,
    notes: meaningful
      ? [
          infinite > 0
            ? `${infinite} looping or attention-seeking animations found.`
            : `${durationAbuse} very slow transitions found.`,
        ]
      : undefined,
  };
}

function detectReducedMotion(files: ScannedFile[], animationCount: number): DetectorResult {
  if (animationCount === 0) {
    return { ruleId: "missing-reduced-motion", count: 0, hits: [] };
  }
  const hasReduced = files.some((file) =>
    /prefers-reduced-motion/i.test(file.content) ||
    /useReducedMotion/.test(file.content),
  );
  return {
    ruleId: "missing-reduced-motion",
    count: hasReduced ? 0 : 1,
    hits: hasReduced ? [] : [],
    severity: hasReduced ? undefined : "low",
  };
}

function collectFontFamilies(files: ScannedFile[]): {
  families: string[];
  hasInter: boolean;
  hasDisplay: boolean;
  hasGoogleFonts: boolean;
} {
  const families = new Set<string>();
  let hasInter = false;
  let hasGoogleFonts = false;
  const displayClues =
    /(?:font-display|--font-display|display\s*:\s*["'][^"']+["'])|fontFamily\s*:\s*\{[\s\S]{0,400}?\bdisplay\b/i;

  for (const file of files) {
    for (const match of findAll(file.content, /font-family\s*:\s*([^;}{]+)/gi)) {
      const value = match.match.replace(/font-family\s*:\s*/i, "").trim();
      const first = value.split(",")[0]?.replace(/["']/g, "").trim() ?? "";
      if (!first) continue;
      if (/^(inherit|initial|unset|sans-serif|serif|monospace|system-ui|ui-|var\()/i.test(first)) continue;
      families.add(first);
      if (/^inter$/i.test(first)) hasInter = true;
    }
    for (const match of findAll(file.content, /fonts\.googleapis\.com\/css2\?([^"'\s]+)/gi)) {
      hasGoogleFonts = true;
      const query = match.match.replace(/^.*css2\?/, "").replace(/&amp;/g, "&");
      for (const part of query.split("&")) {
        if (!part.startsWith("family=")) continue;
        const family = decodeURIComponent(part.slice(7).split(":")[0]?.replace(/\+/g, " ") ?? "");
        if (family) {
          families.add(family);
          if (/^inter$/i.test(family)) hasInter = true;
        }
      }
    }
    if (/\bInter\b/.test(file.content) && /font|typeface|family/i.test(file.content)) {
      hasInter = true;
    }
    if (/fonts\.googleapis\.com/.test(file.content)) hasGoogleFonts = true;
    if (/@font-face/.test(file.content) && !hasGoogleFonts) hasGoogleFonts = true;
  }

  const list = Array.from(families);
  const hasDisplay =
    displayClues.test(files.map((file) => file.content).join("\n")) ||
    list.length >= 2;
  return { families: list, hasInter, hasDisplay, hasGoogleFonts };
}

function detectFonts(files: ScannedFile[]): DetectorResult {
  const { families, hasInter, hasDisplay } = collectFontFamilies(files);
  const hits: Hit[] = [];
  let count = 0;
  let severity: Severity | undefined;

  if (hasInter && families.filter((family) => !/mono/i.test(family)).length <= 1) {
    count += 1;
    severity = "medium";
    const file = files.find((entry) => /\bInter\b/.test(entry.content));
    if (file) {
      const index = file.content.search(/\bInter\b/);
      pushUnique(hits, makeHit(file, file.content, Math.max(0, index), "Inter as the only family"));
    }
  }

  if (families.length > 4) {
    count += 1;
    severity = severity ?? "medium";
    const file = files.find((entry) => /font-family/i.test(entry.content));
    if (file) {
      const index = file.content.search(/font-family/i);
      pushUnique(hits, makeHit(file, file.content, Math.max(0, index), `${families.length} type families`));
    }
  }

  if (!hasDisplay && families.length === 1 && !hasInter) {
    count += 1;
    severity = severity ?? "low";
  }

  return {
    ruleId: hasInter && families.length <= 1 ? "default-font" : "weak-font-pairing",
    count,
    hits,
    severity,
    notes: families.length > 0 ? [`Families in use: ${families.slice(0, 8).join(", ")}`] : undefined,
  };
}

function detectSpacing(files: ScannedFile[]): DetectorResult {
  const hits: Hit[] = [];
  let count = 0;
  const arbitrary = new Set<string>();
  for (const file of files) {
    for (const match of findAll(
      file.content,
      /\b(?:p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|gap|space-[xy]|inset|top|left|right|bottom)-\[[^\]]+\]/g,
    )) {
      count += 1;
      arbitrary.add(match.match);
      pushUnique(hits, makeHit(file, file.content, match.index), 6);
    }
    for (const match of findAll(file.content, /\b(?:padding|margin)\s*:\s*\d{1,3}px\s+\d{1,3}px\s+\d{1,3}px\s+\d{1,3}px/gi)) {
      count += 1;
      pushUnique(hits, makeHit(file, file.content, match.index), 6);
    }
  }
  return {
    ruleId: "spacing-inconsistency",
    count: count >= 3 ? count : 0,
    hits: count >= 3 ? hits : [],
    severity: count >= 12 ? "high" : count >= 6 ? "medium" : count >= 3 ? "low" : undefined,
    notes:
      arbitrary.size > 0
        ? [`${arbitrary.size} distinct arbitrary spacing values: ${Array.from(arbitrary).slice(0, 6).join(", ")}`]
        : undefined,
  };
}

function detectRepeated(files: ScannedFile[]): DetectorResult {
  const hits: Hit[] = [];
  let count = 0;
  for (const file of files) {
    const seen = new Map<string, Hit>();
    for (const match of findAll(file.content, /<section[^>]*className="([^"]{20,})"/g)) {
      const key = match.match;
      const existing = seen.get(key);
      if (existing) {
        count += 1;
        pushUnique(hits, makeHit(file, file.content, match.index), 4);
      } else {
        seen.set(key, makeHit(file, file.content, match.index));
      }
    }
  }
  return {
    ruleId: "repeated-section-structure",
    count: count >= 2 ? count : 0,
    hits: count >= 2 ? hits : [],
    severity: count >= 5 ? "medium" : count >= 2 ? "low" : undefined,
  };
}

function detectCopy(files: ScannedFile[]): DetectorResult[] {
  const markup = files
    .filter((file) => [".html", ".htm", ".tsx", ".jsx", ".vue", ".svelte", ".astro", ".mdx"].includes(file.ext))
    .map((file) => file.content)
    .join("\n")
    .slice(0, 400_000);

  const audit = auditCopy(markup);
  const results: DetectorResult[] = [];

  const genericHits: Hit[] = [];
  const genericIssues = audit.issues.filter((issue) => issue.kind === "generic-phrase");
  for (const issue of genericIssues.slice(0, 5)) {
    const needle = issue.phrase;
    const file = files.find((entry) => entry.content.toLowerCase().includes(needle.toLowerCase()));
    if (file) {
      const index = file.content.toLowerCase().indexOf(needle.toLowerCase());
      pushUnique(genericHits, makeHit(file, file.content, index, needle));
    }
  }
  results.push({
    ruleId: "generated-hero-copy",
    count: genericIssues.length,
    hits: genericHits,
    severity: genericIssues.length >= 4 ? "high" : genericIssues.length >= 2 ? "medium" : genericIssues.length > 0 ? "low" : undefined,
    notes: genericIssues.slice(0, 4).map((issue) => `"${issue.phrase}": ${issue.suggestion}`),
  });

  const statIssues = audit.issues.filter((issue) => issue.kind === "unverified-stat");
  const testimonialIssues = audit.issues.filter((issue) => issue.kind === "placeholder-testimonial");
  const proofHits: Hit[] = [];
  for (const issue of [...testimonialIssues, ...statIssues].slice(0, 5)) {
    const needle = issue.phrase;
    const file = files.find((entry) => entry.content.includes(needle));
    if (file) {
      const index = file.content.indexOf(needle);
      pushUnique(proofHits, makeHit(file, file.content, index, needle));
    }
  }
  results.push({
    ruleId: testimonialIssues.length > 0 ? "fabricated-social-proof" : "unverified-stat",
    count: testimonialIssues.length + statIssues.length,
    hits: proofHits,
    severity:
      testimonialIssues.length > 0
        ? "critical"
        : statIssues.length >= 2
          ? "medium"
          : statIssues.length > 0
            ? "low"
            : undefined,
    notes: [...testimonialIssues, ...statIssues].slice(0, 4).map((issue) => `"${issue.phrase}": ${issue.suggestion}`),
  });

  const fillerIssues = audit.issues.filter((issue) => issue.kind === "filler");
  results.push({
    ruleId: "filler-content",
    count: fillerIssues.length,
    hits: [],
    severity: fillerIssues.length > 0 ? "high" : undefined,
    notes: fillerIssues.slice(0, 3).map((issue) => issue.phrase),
  });

  const emIssues = audit.issues.filter((issue) => issue.kind === "em-dash");
  results.push({
    ruleId: "em-dash-overuse",
    count: emIssues.length,
    hits: [],
    severity: emIssues.length > 0 ? (audit.emDashes > 8 ? "medium" : "low") : undefined,
    notes: emIssues.map((issue) => issue.suggestion),
  });

  return results;
}

/* -------------------------------------------------------------------------- */
/* Orchestration                                                              */
/* -------------------------------------------------------------------------- */

function toFinding(result: DetectorResult): SlopFinding | null {
  const definition = RULE_MAP[result.ruleId];
  if (!definition || result.count <= 0) return null;
  const first = result.hits[0];
  const severity = result.severity ?? definition.severity;
  const notes = result.notes?.filter(Boolean) ?? [];

  return {
    id: `${result.ruleId}-${first?.file ?? "project"}-${first?.line ?? 0}`.replace(/[^a-zA-Z0-9-_]/g, "-"),
    ruleId: result.ruleId,
    title: definition.title,
    category: definition.category,
    severity,
    confidence: result.hits.length > 0 ? 0.9 : 0.65,
    file: first?.file,
    line: first?.line,
    evidence: first?.evidence ?? notes[0] ?? `${result.count} occurrences`,
    why: definition.why,
    suggestion: [definition.fix, ...notes].join(" "),
    occurrences: result.count,
  };
}

export async function scanProject(
  projectPath: string,
  options: ScanOptions & { allowedRoots?: string[] } = {},
): Promise<ReviewReport> {
  const root = resolveProjectPath(projectPath, options.allowedRoots ?? []);
  const files = await walkFiles(root, {
    extensions: WEB_EXTENSIONS,
    maxFiles: options.maxFiles ?? 400,
    ignore: options.ignore ?? [],
  });

  const scanned: ScannedFile[] = [];
  const warnings: string[] = [];
  for (const abs of files) {
    if (!isInside(root, abs)) continue;
    try {
      const content = await readTextFile(abs, options.maxFileBytes ?? 220_000);
      scanned.push({
        abs,
        rel: relativeTo(root, abs),
        ext: path.extname(abs).toLowerCase(),
        content,
      });
    } catch {
      warnings.push(`Could not read ${relativeTo(root, abs)}`);
    }
  }

  const detectors: DetectorResult[] = [
    detectPurpleBlue(scanned),
    detectGradientText(scanned),
    detectGlass(scanned),
    detectRounded(scanned),
    detectRadiusDrift(scanned),
    detectGlow(scanned),
    detectCenteredHero(scanned),
    detectThreeCol(scanned),
    detectSaasLayout(scanned),
    detectIcons(scanned),
    detectBadges(scanned),
    detectAnimation(scanned),
    detectFonts(scanned),
    detectSpacing(scanned),
    detectRepeated(scanned),
    ...detectCopy(scanned),
  ];

  const animationTotal = detectors.find((result) => result.ruleId === "animation-excess")?.count ?? 0;
  detectors.push(detectReducedMotion(scanned, animationTotal));

  // Keep only the strongest canonical rule when two detectors describe the same
  // issue (default font vs weak pairing, stat vs fabricated proof).
  const deduped = new Map<string, DetectorResult>();
  for (const result of detectors) {
    const key =
      result.ruleId === "unverified-stat" && deduped.has("fabricated-social-proof")
        ? "fabricated-social-proof"
        : result.ruleId;
    const existing = deduped.get(key);
    if (!existing || result.count > existing.count) deduped.set(key, result);
  }

  const findings = Array.from(deduped.values())
    .map(toFinding)
    .filter((finding): finding is SlopFinding => Boolean(finding))
    .sort((a, b) => {
      const order: Record<Severity, number> = { critical: 0, high: 1, medium: 2, low: 3 };
      return order[a.severity] - order[b.severity] || (b.occurrences ?? 1) - (a.occurrences ?? 1);
    });

  let penalty = 0;
  for (const finding of findings) {
    const density = 1 + Math.min((finding.occurrences ?? 1) - 1, 4) * 0.25;
    penalty += SEVERITY_WEIGHT[finding.severity] * density;
  }
  const score =
    scanned.length === 0
      ? 0
      : Math.max(0, Math.min(100, Math.round(100 - penalty)));
  const grade: ReviewReport["grade"] =
    score >= 90 ? "A" : score >= 80 ? "B" : score >= 70 ? "C" : score >= 60 ? "D" : "F";

  const counts: ReviewReport["counts"] = { critical: 0, high: 0, medium: 0, low: 0 };
  for (const finding of findings) counts[finding.severity] += 1;

  const top = findings.slice(0, 3).map((finding) => finding.title);
  const highCount = counts.critical + counts.high;
  const fileLabel = `${scanned.length} file${scanned.length === 1 ? "" : "s"}`;
  const summary =
    scanned.length === 0
      ? "No front-end source files were found. Point AntiSlop at the directory that contains the components or HTML."
      : findings.length === 0
        ? `No anti-slop findings in ${fileLabel}. The interface is not free of problems, but it avoids the tracked generic patterns.`
        : highCount > 0
          ? `${highCount} high-impact issue${highCount === 1 ? "" : "s"} across ${fileLabel}. Start with: ${top.join("; ")}.`
          : `No critical or high-impact findings across ${fileLabel}. The next gains are in: ${top.join("; ")}.`;

  return {
    generatedAt: new Date().toISOString(),
    projectPath: root,
    score,
    grade,
    summary,
    findings,
    counts,
    filesScanned: scanned.length,
    mode: "static",
    demo: false,
    notes: [
      ...warnings,
      `Static analysis is heuristic. Confirm each finding against the rendered page before changing code.`,
      `Patterns are only flagged when repeated, decorative or contrary to the project direction.`,
    ],
  };
}

export function reviewToMarkdown(report: ReviewReport): string {
  const findings = report.findings
    .map((finding, index) => {
      const location = finding.file ? `\`${finding.file}${finding.line ? `:${finding.line}` : ""}\`` : "project-wide";
      return `### ${index + 1}. ${finding.title} (${finding.severity})

- Rule: \`${finding.ruleId}\`
- Location: ${location}${finding.occurrences ? ` · ${finding.occurrences} occurrence${finding.occurrences === 1 ? "" : "s"}` : ""}
- Evidence: \`${finding.evidence}\`
- Why it matters: ${finding.why}
- Fix: ${finding.suggestion}`;
    })
    .join("\n\n");

  return `# Design slop review

**Score:** ${report.score}/100 (${report.grade}) · **Files scanned:** ${report.filesScanned} · **Mode:** ${report.mode}

${report.summary}

| Severity | Count |
| --- | --- |
| Critical | ${report.counts.critical} |
| High | ${report.counts.high} |
| Medium | ${report.counts.medium} |
| Low | ${report.counts.low} |

${findings || "No findings."}

${report.notes.map((note) => `> ${note}`).join("\n>\n")}
`;
}
