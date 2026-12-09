import type {
  BackgroundDecision,
  BackgroundType,
  DesignDirection,
  DesignSystem,
  DirectionRequest,
  TypeStep,
} from "../types.js";
import { ARCHETYPES, INDUSTRY_LABELS, getArchetype, type Archetype } from "./archetypes.js";
import { googleFontsUrl } from "./fonts.js";
import { hashString, clamp } from "../utils.js";

const INDUSTRY_KEYWORDS: Array<{ industry: string; patterns: RegExp[] }> = [
  { industry: "fintech", patterns: [/\bfintech\b/i, /\bbank/i, /\bpayment/i, /\btreasury\b/i, /\binvoic/i, /\baccounting\b/i, /\binsurance\b/i, /\blending\b/i, /\bcredit\b/i] },
  { industry: "portfolio", patterns: [/\bportfolio\b/i, /\bresum[eé]\b/i, /\bpersonal site\b/i, /\bmy work\b/i, /\bfreelanc/i] },
  { industry: "devtool", patterns: [/\bdeveloper tool/i, /\bdevtool/i, /\bapi\b/i, /\bsdk\b/i, /\bcli\b/i, /\bobservability\b/i, /\binfrastructure\b/i, /\bopen ?source\b/i] },
  { industry: "saas", patterns: [/\bsaas\b/i, /\bb2b\b/i, /\bplatform\b/i, /\bdashboard\b/i, /\bproductivity\b/i, /\bworkflow\b/i, /\banalytics\b/i] },
  { industry: "agency", patterns: [/\bagency\b/i, /\bstudio\b/i, /\bcreative\b/i, /\bbranding\b/i, /\bcampaign\b/i] },
  { industry: "luxury", patterns: [/\bluxur/i, /\bfashion\b/i, /\bjewel/i, /\bcouture\b/i, /\bboutique\b/i, /\bhotel\b/i, /\btravel\b/i, /\bspa\b/i] },
  { industry: "architecture", patterns: [/\barchitect/i, /\binterior\b/i, /\bproperty\b/i, /\breal ?estate\b/i, /\bfurniture\b/i, /\bconstruction\b/i] },
  { industry: "healthcare", patterns: [/\bhealth/i, /\bclinic/i, /\bmedical\b/i, /\btherap/i, /\bpatient\b/i, /\bdoctor\b/i, /\bwellness\b/i, /\bskincare\b/i] },
  { industry: "education", patterns: [/\beducat/i, /\bcourse\b/i, /\blearn/i, /\bschool\b/i, /\buniversity\b/i, /\bstudent\b/i, /\btraining\b/i] },
  { industry: "ecommerce", patterns: [/\becommerce\b/i, /\be-commerce\b/i, /\bshop\b/i, /\bstore\b/i, /\bproduct line\b/i, /\brestaurant\b/i, /\bcaf[eé]\b/i, /\bbakery\b/i, /\bfood\b/i, /\bcoffee\b/i] },
  { industry: "entertainment", patterns: [/\bfilm\b/i, /\bmusic\b/i, /\bevent\b/i, /\bfestival\b/i, /\bgame\b/i, /\bentertain/i, /\bcinema\b/i, /\bnightlife\b/i] },
  { industry: "government", patterns: [/\bgovernment\b/i, /\bpublic sector\b/i, /\bcivic\b/i, /\bnonprofit\b/i, /\bcharity\b/i, /\bpolicy\b/i, /\bcouncil\b/i] },
  { industry: "consulting", patterns: [/\bconsult/i, /\bprofessional services\b/i, /\benterprise\b/i, /\bcorporate\b/i, /\blaw firm\b/i, /\badvisory\b/i] },
  { industry: "ai", patterns: [/\bai\b/i, /\bllm\b/i, /\bmachine learning\b/i, /\bagent\b/i, /\bmodel\b/i] },
  { industry: "publishing", patterns: [/\bmagazine\b/i, /\bjournal\b/i, /\bnews\b/i, /\bpublish/i, /\beditorial\b/i, /\bmuseum\b/i, /\bculture\b/i] },
];

const PERSONALITY_HINTS: Array<{ trait: string; pattern: RegExp }> = [
  { trait: "bold", pattern: /\bbold\b|\bbrutal\b|\bloud\b|\bexpressive\b|\bexperimental\b/i },
  { trait: "minimal", pattern: /\bminimal\b|\bquiet\b|\bsparse\b|\bunderstated\b/i },
  { trait: "premium", pattern: /\bpremium\b|\bluxur|\bsophisticat|\bexclusive\b/i },
  { trait: "technical", pattern: /\btechnical\b|\bengineer|\bdeveloper\b|\bsystematic\b/i },
  { trait: "warm", pattern: /\bwarm\b|\bfriendly\b|\bhuman\b|\bwelcoming\b|\bcaring\b/i },
  { trait: "editorial", pattern: /\beditorial\b|\bmagazine\b|\bprint\b|\bbroadsheet\b/i },
  { trait: "cinematic", pattern: /\bcinematic\b|\bfilm\b|\bdramatic\b|\batmospheric\b/i },
  { trait: "trustworthy", pattern: /\btrust|\bsecure\b|\bcredib|\binstitution/i },
  { trait: "playful", pattern: /\bplayful\b|\bfun\b|\bwitty\b|\bcolourful\b|\bcolorful\b/i },
  { trait: "calm", pattern: /\bcalm\b|\bclinical\b|\bsoothing\b|\bunhurried\b/i },
];

const COLOR_HINTS: Array<{ pattern: RegExp; palette: Partial<DesignDirection["palette"]>; note: string }> = [
  {
    pattern: /\b(monochrome|black and white|black-and-white|grayscale|greyscale)\b/i,
    palette: { accent: "#111111", accentInk: "#FFFFFF", support: ["#B08968", "#4A5A52"] },
    note: "A monochrome palette was requested; colour is limited to one material tone.",
  },
  {
    pattern: /\b(deep green|forest green|emerald|evergreen)\b/i,
    palette: { accent: "#1F5A43", accentInk: "#F7F5EC", support: ["#9A4B1E", "#3D5A73"] },
    note: "Green is used as the primary accent, paired with warm neutral paper.",
  },
  {
    pattern: /\b(terracotta|rust|burnt orange|orange)\b/i,
    palette: { accent: "#C2410C", accentInk: "#FFF8F4", support: ["#0F766E", "#52525B"] },
    note: "A burnt-orange action colour replaces the default blue CTA.",
  },
  {
    pattern: /\b(oxblood|burgundy|maroon|wine)\b/i,
    palette: { accent: "#7A2E1E", accentInk: "#FBF5EA", support: ["#A67C52", "#2F3B33"] },
    note: "Oxblood is confined to small actions and rules so it reads as material, not alarm.",
  },
  {
    pattern: /\b(amber|ochre|gold)\b/i,
    palette: { accent: "#B45309", accentInk: "#FFF9F0", support: ["#1F5A43", "#52525B"] },
    note: "Amber is used as light and action; it is not paired with a dark purple ground.",
  },
  {
    pattern: /\b(purple|violet)\b/i,
    palette: { accent: "#6D28D9", accentInk: "#F8F5FF", support: ["#B45309", "#0F766E"] },
    note: "Purple was explicitly requested. It is used as one deliberate accent on a neutral ground, not as a purple-to-blue gradient.",
  },
];

const BACKGROUND_HINTS: Array<{ type: BackgroundDecision["type"]; pattern: RegExp }> = [
  { type: "video", pattern: /\bvideo\b|\bcinematic\b|\bfilm footage\b|\bmoving image\b/i },
  { type: "photography", pattern: /\bphotograph|\bimage[- ]led\b|\bfull[- ]bleed image\b|\beditorial image\b/i },
  { type: "gradient", pattern: /\bgradient\b/i },
  { type: "texture", pattern: /\btexture\b|\bgrain\b|\bpaper\b|\bnoise\b/i },
  { type: "abstract", pattern: /\babstract\b|\bgeometric\b|\bgraphic shape/i },
  { type: "solid", pattern: /\bsolid\b|\bflat background\b|\bminimal background/i },
  { type: "layered", pattern: /\blayered\b|\bgrid background\b|\bcomposite background/i },
];

export function inferIndustry(brief: string, explicit?: string): string {
  if (explicit && explicit.trim()) return explicit.trim().toLowerCase();
  for (const entry of INDUSTRY_KEYWORDS) {
    if (entry.patterns.some((pattern) => pattern.test(brief))) return entry.industry;
  }
  return "saas";
}

export function inferAudience(brief: string, industry: string, explicit?: string): string {
  if (explicit && explicit.trim()) return explicit.trim();
  const match = /\bfor\s+([a-z][a-z\s-]{2,40}?)(?:[,.]|\s+(?:who|that|with|in|at)\b|$)/i.exec(brief);
  if (match?.[1] && !/^(me|us|a|an|the)$/i.test(match[1].trim())) {
    return match[1].trim();
  }
  const defaults: Record<string, string> = {
    fintech: "finance and operations teams evaluating risk",
    portfolio: "hiring managers and technical peers",
    devtool: "engineers who will evaluate the product in ten minutes",
    saas: "practitioners who need the workflow to work",
    agency: "clients deciding whether the studio understands the problem",
    luxury: "buyers who respond to material and restraint",
    architecture: "clients and peers assessing built work",
    healthcare: "patients and caregivers under stress",
    education: "learners deciding whether to commit time",
    ecommerce: "shoppers deciding whether the product is right",
    entertainment: "an audience choosing how to spend an evening",
    government: "residents who need to complete a task",
    consulting: "buyers comparing credibility and method",
    ai: "builders evaluating capability and cost",
    publishing: "readers deciding what deserves attention",
  };
  return defaults[industry] ?? "the site's primary audience";
}

export function inferPersonality(brief: string, explicit?: string[]): string[] {
  const traits = new Set<string>();
  if (explicit) for (const trait of explicit) traits.add(trait.toLowerCase());
  for (const hint of PERSONALITY_HINTS) {
    if (hint.pattern.test(brief)) traits.add(hint.trait);
  }
  return Array.from(traits);
}

function industryCandidates(industry: string): Archetype[] {
  const direct = ARCHETYPES.filter((archetype) =>
    archetype.industries.includes(industry),
  );
  if (direct.length > 0) return direct;
  // Second pass: map broad industries to a family of archetypes.
  const familyMap: Record<string, string[]> = {
    corporate: ["civic-institution", "product-precision", "editorial-ledger"],
    design: ["architectural-monograph", "bauhaus-index", "studio-brut"],
    research: ["civic-institution", "editorial-ledger", "bauhaus-index"],
    api: ["signal-console", "product-precision", "terminal-atelier"],
    data: ["signal-console", "editorial-ledger", "product-precision"],
    security: ["signal-console", "civic-institution"],
    industrial: ["bauhaus-index", "architectural-monograph"],
    culture: ["bauhaus-index", "quiet-luxury", "architectural-monograph"],
    museum: ["bauhaus-index", "architectural-monograph", "quiet-luxury"],
    music: ["night-shift", "studio-brut"],
    gaming: ["night-shift", "signal-console"],
    fitness: ["clinical-clarity", "product-precision"],
    biotech: ["clinical-clarity", "signal-console"],
    travel: ["quiet-luxury", "market-stall"],
    publishing: ["editorial-ledger", "bauhaus-index", "architectural-monograph"],
    beauty: ["botanical-apothecary", "quiet-luxury"],
    nutrition: ["botanical-apothecary", "market-stall"],
    spa: ["quiet-luxury", "botanical-apothecary"],
    retail: ["market-stall", "product-precision"],
    startup: ["product-precision", "terminal-atelier", "signal-console"],
  };
  const ids = familyMap[industry] ?? [];
  const mapped = ids
    .map((id) => getArchetype(id))
    .filter((item): item is Archetype => Boolean(item));
  return mapped.length > 0 ? mapped : ARCHETYPES;
}

function scoreCandidates(
  candidates: Archetype[],
  brief: string,
  personality: string[],
): Archetype[] {
  const lower = brief.toLowerCase();
  return [...candidates].sort((a, b) => {
    const score = (archetype: Archetype): number => {
      let total = 0;
      for (const trait of personality) {
        if (archetype.personality.includes(trait)) total += 3;
        if (trait === "minimal" && archetype.layout.density === "spacious") total += 1;
        if (trait === "bold" && archetype.motion.level === "expressive") total += 1;
      }
      for (const keyword of archetype.keywords) {
        if (lower.includes(keyword)) total += 1;
      }
      for (const anti of archetype.antiSlop) {
        if (lower.includes(anti.toLowerCase())) total += 0.5;
      }
      return total;
    };
    return score(b) - score(a);
  });
}

function chooseArchetype(
  candidates: Archetype[],
  request: DirectionRequest,
  industry: string,
): Archetype {
  const avoid = new Set(request.avoidDirections ?? []);
  const available = candidates.filter((candidate) => !avoid.has(candidate.id));
  const pool =
    available.length > 0
      ? available
      : ARCHETYPES.filter((candidate) => !avoid.has(candidate.id));
  const usable = pool.length > 0 ? pool : candidates;
  const seed = `${request.brief}|${industry}|${request.seed ?? ""}|${request.audience ?? ""}`;
  return usable[hashString(seed) % usable.length] ?? ARCHETYPES[0]!;
}

function buildHierarchy(base: number, ratio: number): TypeStep[] {
  const r = (n: number): number => Math.max(11, Math.round(n));
  return [
    { level: "display", size: `${r(base * ratio ** 5)}px`, lineHeight: "1.02", weight: 500, tracking: "-0.03em" },
    { level: "h1", size: `${r(base * ratio ** 4)}px`, lineHeight: "1.08", weight: 500, tracking: "-0.02em" },
    { level: "h2", size: `${r(base * ratio ** 3)}px`, lineHeight: "1.14", weight: 500, tracking: "-0.015em" },
    { level: "h3", size: `${r(base * ratio ** 2)}px`, lineHeight: "1.25", weight: 500, tracking: "-0.01em" },
    { level: "body", size: `${base}px`, lineHeight: "1.6", weight: 400, tracking: "0" },
    { level: "small", size: `${r(base / ratio)}px`, lineHeight: "1.5", weight: 400, tracking: "0.01em" },
    { level: "label", size: `${r(base / ratio ** 1.5)}px`, lineHeight: "1.35", weight: 500, tracking: "0.08em" },
  ];
}

function applyBackgroundHint(
  archetype: Archetype,
  brief: string,
): BackgroundDecision {
  const hint = BACKGROUND_HINTS.find((entry) => entry.pattern.test(brief));
  if (!hint || hint.type === archetype.background.type) {
    return { ...archetype.background };
  }

  const base = { ...archetype.background };

  if (hint.type === "video") {
    const risky = ["fintech", "government", "healthcare", "education", "consulting"].some(
      (industry) => archetype.industries.includes(industry),
    );
    return {
      ...base,
      type: "video",
      layers: [
        `Poster frame on ${archetype.palette.background}`,
        "One short loop (8–12s), muted, with a static scrim behind copy",
        "Solid surface for forms and data",
      ],
      rationale: risky
        ? `A video background was requested, but ${archetype.industries[0]} audiences usually need calm and fast loading. If it stays, limit it to one muted loop and keep every readable surface opaque and calm.`
        : "A single muted loop supports the atmosphere the brief asks for. It is paired with a poster frame and a static scrim so copy stays readable.",
      videoGuidance:
        "Provide a 16:9 poster, loop 8–12 seconds, mute by default, use preload=none, and disable autoplay below 768px or when Save-Data is on. Respect prefers-reduced-motion.",
      performanceNotes:
        "Budget under 2.5 Mbps and 3MB total. Never block first paint on the video; the poster must be a complete design on its own.",
      avoid: ["Multiple video panels", "Audio autoplay", "Text over busy footage without a scrim"],
    };
  }

  if (hint.type === "gradient") {
    return {
      ...base,
      type: "gradient",
      layers: [
        "One linear gradient between two adjacent hues from the palette",
        "Solid surface for content and controls",
        "No gradient text and no third hue",
      ],
      rationale:
        "A gradient was requested. It is built from palette-adjacent hues rather than the default purple-blue mesh, and it is kept behind content rather than applied to text.",
      performanceNotes: "CSS gradient only, no animation, no blur layers.",
      avoid: ["Purple-to-blue mesh", "Animated blobs", "Gradient text on headlines"],
      css: `background:linear-gradient(140deg, ${archetype.palette.background} 0%, ${archetype.palette.support[0] ?? archetype.palette.accent} 140%);`,
    };
  }

  const descriptions: Record<BackgroundDecision["type"], string> = {
    solid: "A flat, single palette surface. Fastest to paint and the most neutral choice for content.",
    photography: "One art-directed photograph or a consistent set, with a solid fallback and explicit dimensions.",
    texture: "A low-opacity material texture confined to one band so tables and forms stay clean.",
    abstract: "A flat geometric composition drawn from the brand system, not a decorative light effect.",
    layered: "Two or three deliberate layers: base, structure and one focus element. No glow filters.",
    video: "",
    gradient: "",
  };

  return {
    ...base,
    type: hint.type,
    layers: [
      `Base: ${archetype.palette.background}`,
      descriptions[hint.type],
      "Solid surface behind every form and data table",
    ],
    rationale: `${descriptions[hint.type]} This was chosen because the brief explicitly asks for ${hint.type} treatment; it is still constrained by the ${archetype.name} system.`,
    performanceNotes:
      hint.type === "photography"
        ? "Serve AVIF/WebP at responsive widths with explicit width and height. Lazy load anything below the fold."
        : "CSS only; no additional network request on the critical path.",
    avoid: ["Purple-blue gradient mesh", "Unrequested glowing effects"],
  };
}

function applyColorHint(
  archetype: Archetype,
  brief: string,
): { palette: DesignDirection["palette"]; note?: string } {
  const hint = COLOR_HINTS.find((entry) => entry.pattern.test(brief));
  if (!hint) return { palette: archetype.palette };
  const palette = { ...archetype.palette, ...hint.palette };
  // Keep support colours from overriding the accent when only the accent was hinted.
  if (hint.palette.support) palette.support = hint.palette.support;
  palette.rationale = `${hint.note} ${archetype.palette.rationale}`;
  return { palette, note: hint.note };
}

export function generateDesignDirection(request: DirectionRequest): DesignDirection {
  const brief = [request.brief, request.requirements?.join(" ")].filter(Boolean).join(" ");
  const industry = inferIndustry(brief, request.industry);
  const audience = inferAudience(brief, industry, request.audience);
  const personality = inferPersonality(brief, request.personality);
  const candidates = scoreCandidates(industryCandidates(industry), brief, personality);
  const archetype = chooseArchetype(candidates, request, industry);
  const { palette, note: colorNote } = applyColorHint(archetype, brief);
  const background = applyBackgroundHint(archetype, brief);
  const hierarchy = buildHierarchy(archetype.baseSize, archetype.scaleRatio);

  const displayWeights = Array.from(
    new Set([hierarchy[0]?.weight ?? 400, hierarchy[1]?.weight ?? 400, 600]),
  );
  const googleFonts = googleFontsUrl([
    { family: archetype.displayFont, weights: displayWeights },
    { family: archetype.bodyFont, weights: [400, 500, 600] },
    { family: archetype.monoFont, weights: [400, 500] },
  ]);

  const direction: DesignDirection = {
    id: archetype.id,
    name: archetype.name,
    archetype: archetype.id,
    summary: archetype.summary,
    industry: INDUSTRY_LABELS[industry] ?? industry,
    audience,
    personality: personality.length > 0 ? personality : archetype.personality,
    keywords: archetype.keywords,
    palette,
    typography: {
      display: {
        role: "display",
        family: archetype.displayFont,
        fallback: "Georgia, serif",
        weights: displayWeights,
        rationale: `The display face carries the ${archetype.personality[0]} register; it is set tight and large so hierarchy comes from scale rather than effects.`,
      },
      body: {
        role: "body",
        family: archetype.bodyFont,
        fallback: "'Helvetica Neue', Arial, sans-serif",
        weights: [400, 500, 600],
        rationale: `The body face stays neutral and legible at 16–18px, leaving the display face to do the expressive work.`,
      },
      mono: {
        role: "mono",
        family: archetype.monoFont,
        fallback: "'SFMono-Regular', Consolas, monospace",
        weights: [400, 500],
        rationale:
          "Monospace is a label system for metadata, numbers and code, never body copy.",
      },
      scaleRatio: archetype.scaleRatio,
      baseSize: `${archetype.baseSize}px`,
      hierarchy,
      rationale: `A ${archetype.scaleRatio} modular scale from ${archetype.baseSize}px produces a ${hierarchy.length}-step hierarchy with clear jumps and no near-duplicate sizes.`,
      googleFontsUrl: googleFonts,
    },
    layout: archetype.layout,
    background,
    motion: archetype.motion,
    imagery: archetype.imagery,
    copy: archetype.copy,
    antiSlop: archetype.antiSlop,
    avoid: [
      ...archetype.avoid,
      ...(colorNote ? [colorNote] : []),
    ],
    generatedBy: "heuristic",
  };

  return direction;
}

/** Rebuild a usable direction object from a saved design system, so the agent
 *  continues the project's system instead of inventing a new one. */
export function directionFromDesignSystem(
  system: DesignSystem,
  brief = "",
): DesignDirection {
  const archetype = getArchetype(system.project.directionId ?? "");
  const otherIds = ARCHETYPES.filter((entry) => entry.id !== archetype?.id).map(
    (entry) => entry.id,
  );
  const base = generateDesignDirection({
    brief: brief || system.project.name,
    industry: archetype?.industries[0],
    avoidDirections: otherIds,
  });

  const sizes = system.typography.sizes;
  const hierarchy: TypeStep[] = ["display", "h1", "h2", "h3", "body", "small", "label"]
    .filter((level) => Boolean(sizes[level]))
    .map((level) => {
      const fallback =
        base.typography.hierarchy.find((step) => step.level === level) ??
        base.typography.hierarchy[4]!;
      return {
        level,
        size: sizes[level] ?? fallback.size,
        lineHeight: fallback.lineHeight,
        weight:
          level === "display" || level === "h1"
            ? (system.typography.weights.semibold ?? 600)
            : level === "body"
              ? (system.typography.weights.regular ?? 400)
              : fallback.weight,
        tracking: fallback.tracking,
      };
    });

  const backgrounds = system.backgrounds;
  const validTypes: BackgroundType[] = [
    "solid",
    "video",
    "photography",
    "texture",
    "gradient",
    "abstract",
    "layered",
  ];
  const storedType = validTypes.includes(backgrounds.default as BackgroundType)
    ? (backgrounds.default as BackgroundType)
    : base.background.type;

  return {
    ...base,
    id: system.project.directionId ?? base.id,
    name: system.project.directionName ?? base.name,
    summary: `Continues the stored ${system.project.directionName ?? base.name} system for ${system.project.name}. ${base.summary}`,
    palette: {
      ...base.palette,
      background: system.colors.background ?? base.palette.background,
      surface: system.colors.surface ?? base.palette.surface,
      ink: system.colors.ink ?? base.palette.ink,
      muted: system.colors.muted ?? base.palette.muted,
      accent: system.colors.accent ?? base.palette.accent,
      accentInk: system.colors.accentInk ?? base.palette.accentInk,
      border: system.colors.border ?? base.palette.border,
      support: [
        system.colors.support1 ?? base.palette.support[0] ?? base.palette.accent,
        system.colors.support2 ?? base.palette.support[1] ?? base.palette.muted,
      ],
      rationale: `Loaded from .antislop/config.json. ${base.palette.rationale}`,
    },
    typography: {
      ...base.typography,
      display: {
        ...base.typography.display,
        family: system.typography.display,
        weights: base.typography.display.weights,
      },
      body: {
        ...base.typography.body,
        family: system.typography.body,
      },
      mono: {
        ...base.typography.mono,
        family: system.typography.mono,
      },
      scaleRatio: system.typography.scaleRatio,
      baseSize: system.typography.sizes.body ?? base.typography.baseSize,
      hierarchy: hierarchy.length > 0 ? hierarchy : base.typography.hierarchy,
      googleFontsUrl: googleFontsUrl([
        { family: system.typography.display, weights: [400, 600] },
        { family: system.typography.body, weights: [400, 500, 600] },
        { family: system.typography.mono, weights: [400, 500] },
      ]),
    },
    layout: {
      ...base.layout,
      cornerRadius: system.radii.sm ?? base.layout.cornerRadius,
    },
    background: {
      ...base.background,
      type: storedType,
      rationale: `Configured default is ${backgrounds.default}. ${backgrounds.rules[0] ?? base.background.rationale}`,
      avoid:
        backgrounds.rules
          .filter((rule) => /^avoid/i.test(rule))
          .map((rule) => rule.replace(/^avoid:?\s*/i, "")) ?? base.background.avoid,
    },
    motion: {
      ...base.motion,
      principles: [
        `Durations: ${Object.entries(system.motion.durations)
          .map(([key, value]) => `${key} ${value}`)
          .join(", ")}.`,
        system.motion.reducedMotion,
        ...base.motion.principles,
      ],
      easing: system.motion.easing.standard ?? base.motion.easing,
    },
  };
}

export function generateAlternatives(  request: DirectionRequest,
  count = 2,
): DesignDirection[] {
  const primary = generateDesignDirection(request);
  const avoid = [...(request.avoidDirections ?? []), primary.id];
  const alternatives: DesignDirection[] = [];
  for (let index = 0; index < count; index += 1) {
    const next = generateDesignDirection({
      ...request,
      avoidDirections: avoid,
      seed: (request.seed ?? 0) + index + 1,
    });
    avoid.push(next.id);
    if (next.id !== primary.id) alternatives.push(next);
  }
  return alternatives;
}

export function summarizeDirection(direction: DesignDirection): string {
  return [
    `**${direction.name}** for ${direction.industry}`,
    `Audience: ${direction.audience}`,
    `Palette: ${direction.palette.background} ground, ${direction.palette.ink} ink, ${direction.palette.accent} accent`,
    `Type: ${direction.typography.display.family} / ${direction.typography.body.family} / ${direction.typography.mono.family}`,
    `Background: ${direction.background.type}`,
    `Motion: ${direction.motion.level}`,
  ].join("\n");
}

export function directionToMarkdown(direction: DesignDirection): string {
  const rows = direction.typography.hierarchy
    .map(
      (step) =>
        `| ${step.level} | ${step.size} | ${step.lineHeight} | ${step.weight} | ${step.tracking} |`,
    )
    .join("\n");

  return `## Design direction: ${direction.name}

${direction.summary}

- **Industry:** ${direction.industry}
- **Audience:** ${direction.audience}
- **Personality:** ${direction.personality.join(", ")}
- **Archetype id:** \`${direction.id}\`

### Palette

| Role | Value | Use |
| --- | --- | --- |
| Background | \`${direction.palette.background}\` | Page ground |
| Surface | \`${direction.palette.surface}\` | Panels, forms |
| Ink | \`${direction.palette.ink}\` | Primary text |
| Muted | \`${direction.palette.muted}\` | Secondary text |
| Accent | \`${direction.palette.accent}\` | Primary action and state |
| Accent ink | \`${direction.palette.accentInk}\` | Text on accent |
| Border | \`${direction.palette.border}\` | Hairlines and dividers |
| Support | ${direction.palette.support.map((color) => `\`${color}\``).join(", ")} | Status and annotation |

${direction.palette.rationale}

${direction.palette.contrastNotes.map((note) => `- ${note}`).join("\n")}

### Typography

\`${direction.typography.display.family}\` for display, \`${direction.typography.body.family}\` for body, \`${direction.typography.mono.family}\` for labels.

${direction.typography.rationale}

| Step | Size | Line height | Weight | Tracking |
| --- | --- | --- | --- | --- |
${rows}

\`\`\`html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${direction.typography.googleFontsUrl}" rel="stylesheet">
\`\`\`

### Layout

${direction.layout.structure}

- Grid: ${direction.layout.grid}
- Density: ${direction.layout.density}
- Radius: ${direction.layout.cornerRadius}
- Max width: ${direction.layout.maxWidth}
${direction.layout.principles.map((principle) => `- ${principle}`).join("\n")}

Section rhythm:
${direction.layout.sectionRhythm.map((item, index) => `${index + 1}. ${item}`).join("\n")}

### Background

**${direction.background.type}**

${direction.background.rationale}

Layers:
${direction.background.layers.map((layer) => `- ${layer}`).join("\n")}

Performance: ${direction.background.performanceNotes}

${direction.background.videoGuidance ? `Video guidance: ${direction.background.videoGuidance}\n` : ""}${direction.background.css ? `\`\`\`css\n${direction.background.css}\n\`\`\`\n` : ""}
Avoid: ${direction.background.avoid.join("; ")}

### Motion

Level: **${direction.motion.level}**

${direction.motion.principles.map((principle) => `- ${principle}`).join("\n")}

Durations: ${direction.motion.durations.join(", ")}. Easing: ${direction.motion.easing}.

Avoid: ${direction.motion.avoid.join("; ")}

### Imagery and copy

- Imagery: ${direction.imagery.strategy} ${direction.imagery.treatment}
- Voice: ${direction.copy.voice}
- Headline directions: ${direction.copy.headlineExamples.map((example) => `"${example}"`).join(" / ")}
- Copy to avoid: ${direction.copy.avoid.join("; ")}

### Anti-slop guardrails

${direction.antiSlop.map((rule) => `- ${rule}`).join("\n")}
${direction.avoid.map((rule) => `- Avoid: ${rule}`).join("\n")}
`;
}

export function directionToDesignSystem(direction: DesignDirection, projectName: string): import("../types.js").DesignSystem {
  const sizes: Record<string, string> = {};
  for (const step of direction.typography.hierarchy) sizes[step.level] = step.size;
  const now = new Date().toISOString();
  const baseRadius = Number.parseInt(direction.layout.cornerRadius, 10);
  const hasRadius = Number.isFinite(baseRadius) && baseRadius > 0;

  const radii: Record<string, string> = {
    none: "0px",
    sm: hasRadius ? `${baseRadius}px` : "0px",
    md: hasRadius ? `${clamp(baseRadius * 2, 2, 12)}px` : "0px",
    lg: hasRadius ? `${clamp(baseRadius * 3, 3, 18)}px` : "0px",
    full: "9999px",
  };

  return {
    version: 1,
    project: {
      name: projectName,
      framework: "unknown",
      directionId: direction.id,
      directionName: direction.name,
    },
    colors: {
      background: direction.palette.background,
      surface: direction.palette.surface,
      ink: direction.palette.ink,
      muted: direction.palette.muted,
      accent: direction.palette.accent,
      accentInk: direction.palette.accentInk,
      border: direction.palette.border,
      support1: direction.palette.support[0] ?? direction.palette.accent,
      support2: direction.palette.support[1] ?? direction.palette.muted,
    },
    typography: {
      display: direction.typography.display.family,
      body: direction.typography.body.family,
      mono: direction.typography.mono.family,
      scaleRatio: direction.typography.scaleRatio,
      sizes,
      weights: { regular: 400, medium: 500, semibold: 600, bold: 700 },
      lineHeights: { display: 1.02, heading: 1.14, body: 1.6, small: 1.5 },
    },
    spacing: {
      base: 4,
      scale: [0, 4, 8, 12, 16, 24, 32, 48, 64, 96, 128],
    },
    radii,
    shadows: {
      none: "none",
      hairline: `0 0 0 1px ${direction.palette.border}`,
      raised: "0 1px 2px rgba(20, 20, 20, 0.06)",
    },
    components: {
      button: {
        radius: radii.sm ?? "2px",
        height: "44px",
        paddingX: "20px",
        fontWeight: 500,
        transition: "160ms ease-out",
      },
      input: {
        radius: radii.sm ?? "2px",
        height: "44px",
        border: `1px solid ${direction.palette.border}`,
      },
      section: {
        paddingY: "96px",
      },
    },
    motion: {
      durations: {
        instant: "0ms",
        fast: direction.motion.durations[0] ?? "120ms",
        base: direction.motion.durations[1] ?? "200ms",
        slow: direction.motion.durations[2] ?? "320ms",
      },
      easing: {
        standard: direction.motion.easing,
        enter: direction.motion.easing,
      },
      reducedMotion: "Render the final state; keep opacity-only transitions under 120ms.",
    },
    backgrounds: {
      default: direction.background.type,
      rules: [direction.background.rationale, ...direction.background.avoid.map((item) => `Avoid: ${item}`)],
      allowed: [direction.background.type, "solid"],
    },
    breakpoints: { sm: 640, md: 768, lg: 1024, xl: 1280, "2xl": 1536 },
    history: [{ directionId: direction.id, at: now }],
    updatedAt: now,
  };
}
