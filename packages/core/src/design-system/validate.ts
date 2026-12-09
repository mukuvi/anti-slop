import type {
  DesignSystem,
  DesignSystemValidation,
  ValidationIssue,
} from "../types.js";
import { contrastRatio, normalizeHex } from "../utils.js";

const REQUIRED_COLORS = [
  "background",
  "surface",
  "ink",
  "muted",
  "accent",
  "accentInk",
  "border",
];

function parsePx(value: string): number | null {
  const match = /^(\d+(?:\.\d+)?)\s*px$/.exec(value.trim());
  return match ? Number(match[1]) : null;
}

export function validateDesignSystem(system: DesignSystem): DesignSystemValidation {
  const issues: ValidationIssue[] = [];
  let contrastPairs = 0;
  let contrastFailures = 0;

  const colorEntries = Object.entries(system.colors ?? {});
  if (colorEntries.length === 0) {
    issues.push({
      level: "error",
      path: "colors",
      message: "No colour tokens are defined.",
      fix: "Run `antislop init` to generate a palette, or add background, surface, ink, accent and border tokens.",
    });
  }

  for (const key of REQUIRED_COLORS) {
    const value = system.colors?.[key];
    if (!value) {
      issues.push({
        level: "error",
        path: `colors.${key}`,
        message: `Missing required colour token \`${key}\`.`,
        fix: `Add colors.${key} to .antislop/config.json.`,
      });
    } else if (!normalizeHex(value)) {
      issues.push({
        level: "error",
        path: `colors.${key}`,
        message: `\`${key}\` is not a valid hex colour: ${value}`,
        fix: "Use a 3 or 6 digit hex value, for example #1A1A1A.",
      });
    }
  }

  for (const [key, value] of colorEntries) {
    if (!normalizeHex(value)) {
      issues.push({
        level: "warning",
        path: `colors.${key}`,
        message: `Colour \`${key}\` is not hex (${value}). Contrast cannot be measured.`,
        fix: "Convert this token to hex so contrast can be validated.",
      });
    }
  }

  const pairs: Array<[string, string, number, string]> = [
    ["ink", "background", 4.5, "Body text on the page ground"],
    ["ink", "surface", 4.5, "Body text on panels"],
    ["muted", "background", 4.5, "Secondary text on the page ground"],
    ["muted", "surface", 4.5, "Secondary text on panels"],
    ["accentInk", "accent", 4.5, "Text on primary actions"],
    ["accent", "background", 3, "Accent used for large text or UI edges"],
  ];

  for (const [foreground, background, minimum, use] of pairs) {
    const fg = system.colors?.[foreground];
    const bg = system.colors?.[background];
    if (!fg || !bg || !normalizeHex(fg) || !normalizeHex(bg)) continue;
    contrastPairs += 1;
    const ratio = contrastRatio(fg, bg);
    if (ratio + 0.01 < minimum) {
      contrastFailures += 1;
      issues.push({
        level: ratio < minimum - 1 ? "error" : "warning",
        path: `colors.${foreground} on colors.${background}`,
        message: `${use} has contrast ${ratio.toFixed(2)}:1, below ${minimum}:1.`,
        fix: "Darken or lighten the foreground, or move this pair apart. Do not rely on colour alone for state.",
      });
    }
  }

  if (colorEntries.length > 14) {
    issues.push({
      level: "warning",
      path: "colors",
      message: `${colorEntries.length} colour tokens. A system this large usually means the palette is not decided.`,
      fix: "Aim for 7 to 10 semantic tokens: background, surface, ink, muted, accent, accentInk, border and two support colours.",
    });
  }

  const sizes = Object.entries(system.typography?.sizes ?? {})
    .map(([key, value]) => ({ key, px: parsePx(value), value }))
    .filter((entry): entry is { key: string; px: number; value: string } => entry.px !== null);

  if (sizes.length === 0) {
    issues.push({
      level: "error",
      path: "typography.sizes",
      message: "No typography sizes are defined in px.",
      fix: "Add display, h1, h2, h3, body and small sizes in px.",
    });
  }

  const order = ["display", "h1", "h2", "h3", "body", "small", "label"];
  const ordered = order
    .map((key) => sizes.find((entry) => entry.key === key))
    .filter((entry): entry is { key: string; px: number; value: string } => Boolean(entry));
  for (let index = 1; index < ordered.length; index += 1) {
    const previous = ordered[index - 1]!;
    const current = ordered[index]!;
    if (current.px > previous.px) {
      issues.push({
        level: "error",
        path: `typography.sizes.${current.key}`,
        message: `${current.key} (${current.value}) is larger than ${previous.key} (${previous.value}).`,
        fix: "Hierarchy must descend from display to label.",
      });
    }
  }

  const body = sizes.find((entry) => entry.key === "body");
  if (body && body.px < 15) {
    issues.push({
      level: "warning",
      path: "typography.sizes.body",
      message: `Body text is ${body.value}. Long-form body copy should be at least 16px, 17–18px for editorial layouts.`,
    });
  }

  const ratio = system.typography?.scaleRatio;
  if (!ratio || ratio < 1.1 || ratio > 1.7) {
    issues.push({
      level: "warning",
      path: "typography.scaleRatio",
      message: `Scale ratio ${ratio} produces either indistinguishable or theatrical steps.`,
      fix: "Use 1.2 to 1.333 for product UI, 1.333 to 1.5 for editorial pages.",
    });
  }

  if (ordered.length >= 4) {
    const observed = ordered[1]!.px / ordered[2]!.px;
    if (ratio && Math.abs(observed - ratio) > 0.18) {
      issues.push({
        level: "info",
        path: "typography.sizes",
        message: `Measured step (${observed.toFixed(2)}) differs from the declared ratio (${ratio}).`,
        fix: "Either update the declared ratio or snap the sizes to one scale.",
      });
    }
  }

  const scale = system.spacing?.scale ?? [];
  if (scale.length < 4) {
    issues.push({
      level: "error",
      path: "spacing.scale",
      message: "Spacing scale needs at least four steps.",
      fix: "Use 0, 4, 8, 12, 16, 24, 32, 48, 64, 96, 128.",
    });
  }
  for (let index = 1; index < scale.length; index += 1) {
    if (scale[index]! <= scale[index - 1]!) {
      issues.push({
        level: "error",
        path: `spacing.scale[${index}]`,
        message: `Spacing scale is not ascending at index ${index}.`,
      });
    }
  }

  const radii = Object.entries(system.radii ?? {});
  if (radii.length > 5) {
    issues.push({
      level: "warning",
      path: "radii",
      message: `${radii.length} radius tokens. Aim for none, sm, md and full.`,
      fix: "Consolidate radius values by component role.",
    });
  }
  for (const [key, value] of radii) {
    if (!/^(0|9999|\d+(\.\d+)?)(px|rem|em|%)$/.test(value)) {
      issues.push({
        level: "warning",
        path: `radii.${key}`,
        message: `Radius \`${value}\` is not a simple length.`,
      });
    }
  }

  if (!system.motion?.reducedMotion) {
    issues.push({
      level: "error",
      path: "motion.reducedMotion",
      message: "No reduced-motion rule is defined.",
      fix: "Add a rule that removes non-essential motion and renders final states.",
    });
  }

  const allowed = system.backgrounds?.allowed ?? [];
  if (system.backgrounds?.default && !allowed.includes(system.backgrounds.default)) {
    issues.push({
      level: "warning",
      path: "backgrounds",
      message: `Default background (${system.backgrounds.default}) is not in the allowed list.`,
    });
  }

  const breakpoints = Object.entries(system.breakpoints ?? {}).sort((a, b) => a[1] - b[1]);
  if (breakpoints.length < 3) {
    issues.push({
      level: "warning",
      path: "breakpoints",
      message: "Fewer than three breakpoints. Responsive behaviour will be improvised.",
    });
  }
  if (breakpoints.length === 0) {
    issues.push({
      level: "warning",
      path: "breakpoints",
      message: "No breakpoints are defined. Responsive behaviour will be improvised.",
    });
  }

  for (const [name, shadow] of Object.entries(system.shadows ?? {})) {
    if (/rgba?\([^)]*\)/.test(shadow) && /\b(?:[3-9]\d|\d{3,})px\b/.test(shadow)) {
      issues.push({
        level: "warning",
        path: `shadows.${name}`,
        message: "Large coloured shadow detected. This is often a decorative glow rather than elevation.",
      });
    }
  }

  if (system.components?.button) {
    const height = String(system.components.button.height ?? "");
    const parsed = parsePx(height);
    if (parsed !== null && parsed < 44) {
      issues.push({
        level: "warning",
        path: "components.button.height",
        message: `Primary button height is ${height}; 44px is the minimum comfortable touch target.`,
      });
    }
  }

  const valid = issues.every((issue) => issue.level !== "error");

  return {
    valid,
    issues,
    stats: {
      colors: colorEntries.length,
      contrastPairs,
      contrastFailures,
      sizes: sizes.length,
      spacingSteps: scale.length,
    },
  };
}

export function validationToMarkdown(validation: DesignSystemValidation): string {
  const icon = (level: ValidationIssue["level"]): string =>
    level === "error" ? "✕" : level === "warning" ? "!" : "·";
  return `# Design system validation

**${validation.valid ? "Structurally valid" : "Needs attention"}** · ${validation.stats.colors} colours · ${validation.stats.contrastPairs} contrast pairs · ${validation.stats.contrastFailures} failures · ${validation.stats.sizes} type sizes · ${validation.stats.spacingSteps} spacing steps

${
  validation.issues.length === 0
    ? "No structural or contrast issues found."
    : validation.issues
        .map(
          (issue) =>
            `- ${icon(issue.level)} **${issue.level.toUpperCase()}** \`${issue.path}\`: ${issue.message}${issue.fix ? `\n  - Fix: ${issue.fix}` : ""}`,
        )
        .join("\n")
}
`;
}
