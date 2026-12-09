import type {
  AgentPlan,
  DesignDirection,
  DesignSystem,
  IntentResult,
  ProjectProfile,
  ReviewReport,
} from "../types.js";
import { projectToMarkdown } from "../inspector.js";
import { reviewToMarkdown } from "../rules/scanner.js";

export interface DemoInput {
  message: string;
  intent: IntentResult;
  plan: AgentPlan;
  project?: ProjectProfile;
  direction?: DesignDirection;
  designSystem?: DesignSystem;
  review?: ReviewReport;
  providerConfigured?: boolean;
}

function focusSection(message: string, direction: DesignDirection): string | null {
  const lower = message.toLowerCase();
  if (/\bbackground|video|photograph|texture|gradient\b/.test(lower)) {
    return `### Background decision

**${direction.background.type}.** ${direction.background.rationale}

${direction.background.layers.map((layer) => `- ${layer}`).join("\n")}

**Performance:** ${direction.background.performanceNotes}

${direction.background.videoGuidance ? `**If video:** ${direction.background.videoGuidance}\n` : ""}${direction.background.css ? `\`\`\`css\n${direction.background.css}\n\`\`\`\n` : ""}**Avoid:** ${direction.background.avoid.join("; ")}.`;
  }
  if (/\bfont|type|typograph|headline\b/.test(lower)) {
    return `### Typography decision

- Display: **${direction.typography.display.family}** at ${direction.typography.hierarchy[0]?.size ?? "large"} / ${direction.typography.hierarchy[0]?.lineHeight ?? "1.02"}, weight ${direction.typography.hierarchy[0]?.weight ?? 500}, tracking ${direction.typography.hierarchy[0]?.tracking ?? "-0.03em"}.
- Body: **${direction.typography.body.family}** at ${direction.typography.baseSize}, line height 1.6.
- Labels and data: **${direction.typography.mono.family}** in small caps or uppercase at 12–13px.

${direction.typography.rationale}

\`\`\`html
<link href="${direction.typography.googleFontsUrl}" rel="stylesheet">
\`\`\`

Do not load a third family for a marketing page. Do not use the display face below 20px.`;
  }
  if (/\bcolou?r|palette|accent\b/.test(lower)) {
    return `### Palette decision

| Role | Value |
| --- | --- |
| Background | \`${direction.palette.background}\` |
| Surface | \`${direction.palette.surface}\` |
| Ink | \`${direction.palette.ink}\` |
| Muted | \`${direction.palette.muted}\` |
| Accent | \`${direction.palette.accent}\` |
| Accent ink | \`${direction.palette.accentInk}\` |
| Border | \`${direction.palette.border}\` |

${direction.palette.rationale}

${direction.palette.contrastNotes.map((note) => `- ${note}`).join("\n")}`;
  }
  if (/\blayout|grid|section|spacing|structure\b/.test(lower)) {
    return `### Layout decision

${direction.layout.structure}

- Grid: ${direction.layout.grid}
- Density: ${direction.layout.density}
- Radius: ${direction.layout.cornerRadius}
- Max width: ${direction.layout.maxWidth}

${direction.layout.principles.map((principle) => `- ${principle}`).join("\n")}

**Section rhythm**
${direction.layout.sectionRhythm.map((item, index) => `${index + 1}. ${item}`).join("\n")}`;
  }
  if (/\banimation|motion|transition\b/.test(lower)) {
    return `### Motion decision

**Level: ${direction.motion.level}.** ${direction.motion.principles.join(" ")}

- Durations: ${direction.motion.durations.join(", ")}
- Easing: \`${direction.motion.easing}\`
- Avoid: ${direction.motion.avoid.join("; ")}`;
  }
  if (/\bcopy|content|text|headline|testimonial|claim\b/.test(lower)) {
    return `### Copy direction

**Voice:** ${direction.copy.voice}

Headline directions:
${direction.copy.headlineExamples.map((example) => `- "${example}"`).join("\n")}

Avoid: ${direction.copy.avoid.join("; ")}. Do not add testimonials or statistics without a named source and permission.`;
  }
  return null;
}

function tokenSnippet(direction: DesignDirection, useTailwind: boolean): string {
  const sizes = direction.typography.hierarchy
    .map((step) => `  --text-${step.level}: ${step.size};`)
    .join("\n");
  const css = `:root {
  --color-background: ${direction.palette.background};
  --color-surface: ${direction.palette.surface};
  --color-ink: ${direction.palette.ink};
  --color-muted: ${direction.palette.muted};
  --color-accent: ${direction.palette.accent};
  --color-accent-ink: ${direction.palette.accentInk};
  --color-border: ${direction.palette.border};
  --font-display: "${direction.typography.display.family}", ${direction.typography.display.fallback};
  --font-body: "${direction.typography.body.family}", ${direction.typography.body.fallback};
  --font-mono: "${direction.typography.mono.family}", ${direction.typography.mono.fallback};
${sizes}
  --radius-sm: ${direction.layout.cornerRadius};
  --space-section: 96px;
  --duration-fast: ${direction.motion.durations[0] ?? "120ms"};
  --duration-base: ${direction.motion.durations[1] ?? "200ms"};
  --ease-standard: ${direction.motion.easing};
}

body {
  background: var(--color-background);
  color: var(--color-ink);
  font-family: var(--font-body);
  font-size: ${direction.typography.baseSize};
  line-height: 1.6;
}

h1, h2, h3 {
  font-family: var(--font-display);
  font-weight: ${direction.typography.hierarchy[0]?.weight ?? 500};
  letter-spacing: ${direction.typography.hierarchy[0]?.tracking ?? "-0.02em"};
  text-wrap: balance;
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; }
}`;

  if (!useTailwind) return `### Foundation tokens\n\n\`\`\`css\n${css}\n\`\`\``;

  const tailwind = `// tailwind.config.ts
export default {
  theme: {
    extend: {
      colors: {
        background: "${direction.palette.background}",
        surface: "${direction.palette.surface}",
        ink: "${direction.palette.ink}",
        muted: "${direction.palette.muted}",
        accent: { DEFAULT: "${direction.palette.accent}", ink: "${direction.palette.accentInk}" },
        line: "${direction.palette.border}",
      },
      fontFamily: {
        display: ["${direction.typography.display.family}", "serif"],
        body: ["${direction.typography.body.family}", "sans-serif"],
        mono: ["${direction.typography.mono.family}", "monospace"],
      },
      fontSize: {
${direction.typography.hierarchy
  .map(
    (step) =>
      `        ${step.level}: ["${step.size}", { lineHeight: "${step.lineHeight}", letterSpacing: "${step.tracking}" }],`,
  )
  .join("\n")}
      },
      borderRadius: { DEFAULT: "${direction.layout.cornerRadius}" },
      maxWidth: { content: "${direction.layout.maxWidth}" },
    },
  },
};`;
  return `### Foundation tokens\n\n\`\`\`css\n${css}\n\`\`\`\n\n\`\`\`ts\n${tailwind}\n\`\`\``;
}

export function buildDemoMarkdown(input: DemoInput): string {
  const {
    message,
    intent,
    plan,
    project,
    direction,
    designSystem,
    review,
    providerConfigured = false,
  } = input;
  const sections: string[] = [];

  if (!providerConfigured) {
    sections.push(
      `> **Demo mode: no model provider is configured.** This answer is produced by AntiSlop's local design intelligence, project inspector and rules engine. It is real analysis, not a simulated model response. Add a provider key on the server to get model-written code and critique.`,
    );
  }

  sections.push(
    `## ${intent.intent === "review" ? "Design review" : intent.intent === "inspection" ? "Project inspection" : intent.intent === "code" ? "Design direction and implementation" : intent.intent === "modification" ? "Change plan" : "Recommendation"}`,
  );

  if (project) {
    sections.push(
      `**Project:** ${project.name} · ${project.framework}${project.frameworkVersion ? ` ${project.frameworkVersion}` : ""} · ${project.styling.join(", ")} · ${project.components.length} components · ${project.scannedFiles} files scanned.`,
    );
  }

  if (intent.intent === "inspection") {
    if (project) {
      sections.push(`### What is here\n\n${projectToMarkdown(project)}`);
      sections.push(
        `### Opportunities

${project.warnings.length > 0 ? project.warnings.map((warning) => `- ${warning}`).join("\n") : "- No structural warnings."}
- ${project.hasAntiSlop ? "A design system is configured; subsequent changes should use its tokens." : "No design system is configured. Run `antislop init` so future changes stop reinventing tokens."}
- ${project.tokens.cssVariables && Object.keys(project.tokens.cssVariables).length > 0 ? `The project exposes ${Object.keys(project.tokens.cssVariables).length} CSS variables; prefer these over new literals.` : "No CSS custom properties were found; token coverage is likely low."}`,
      );
      if (review) {
        sections.push(`### Anti-slop snapshot\n\n${review.summary} Score ${review.score}/100 (${review.grade}).`);
        const top = review.findings.slice(0, 5);
        if (top.length > 0) {
          sections.push(
            top
              .map(
                (finding, index) =>
                  `${index + 1}. **${finding.title}** (${finding.severity}) · ${finding.file ?? "project-wide"}${finding.line ? `:${finding.line}` : ""}. ${finding.suggestion}`,
              )
              .join("\n"),
          );
        }
      }
      sections.push(`### Next step\n\nRun \`antislop review\` for the full rules report, or attach a URL to add rendered screenshots at three viewports.`);
      return sections.join("\n\n");
    }
    sections.push("No project path was supplied, so there is nothing to inspect. Set a project directory in the dashboard or pass it to the CLI.");
    return sections.join("\n\n");
  }

  if (intent.intent === "review") {
    if (review) {
      sections.push(reviewToMarkdown(review));
      const critical = review.findings.filter((finding) => finding.severity === "critical" || finding.severity === "high");
      if (critical.length > 0) {
        sections.push(
          `### Fix order\n\n${critical
            .slice(0, 6)
            .map(
              (finding, index) =>
                `${index + 1}. **${finding.title}** · ${finding.file ?? "project-wide"}${finding.line ? `:${finding.line}` : ""}\n   ${finding.suggestion}`,
            )
            .join("\n\n")}`,
        );
      }
      sections.push(
        `### What this review cannot see\n\nStatic rules cannot judge art direction, real copy accuracy, perceived performance or whether a pattern is a deliberate brand decision. Confirm against the rendered page. ${project ? "Pass `--url` to the CLI or use the Review tab with a URL for screenshots and viewport checks." : ""}`,
      );
      return sections.join("\n\n");
    }
    sections.push("A static review needs a project directory. Attach one in the workspace and run the message again.");
    return sections.join("\n\n");
  }

  if (!direction && !designSystem) {
    sections.push(
      `I need one piece of information before recommending a visual direction: what is the site for, who is it for, and what should the visitor do? A single sentence is enough ("a treasury dashboard for finance teams evaluating risk"). Without it, any palette or type pairing would be a guess.`,
    );
    return sections.join("\n\n");
  }

  if (intent.intent === "modification") {
    const useTailwind = project?.styling.some((style) => /tailwind/i.test(style)) ?? false;
    sections.push(`### What will not change\n\n${project ? `${project.name}'s ${project.framework} structure, routes, data flow and existing component APIs stay intact.` : "Existing structure, content and behaviour stay intact."} Any token change is additive until approved.`);

    if (designSystem) {
      sections.push(
        `### Existing system takes precedence\n\nThe project already defines tokens in \`.antislop/config.json\`. Use these and do not introduce parallel values:\n\n\`\`\`json\n${JSON.stringify({ colors: designSystem.colors, typography: { display: designSystem.typography.display, body: designSystem.typography.body, sizes: designSystem.typography.sizes }, spacing: designSystem.spacing, radii: designSystem.radii }, null, 2)}\n\`\`\``,
      );
    }

    if (direction) {
      const focus = focusSection(message, direction);
      sections.push(focus ?? `### Reference direction\n\n${direction.summary}\n\n**Palette:** ${direction.palette.background} ground / ${direction.palette.ink} ink / ${direction.palette.accent} accent.  \n**Type:** ${direction.typography.display.family} / ${direction.typography.body.family}.  \n**Background:** ${direction.background.type}.  \n**Motion:** ${direction.motion.level}.`);
    }

    sections.push(
      `### File-level plan\n\n${plan.steps.map((step, index) => `${index + 1}. ${step}`).join("\n")}

${
  project && project.components.length > 0
    ? `Likely files to touch:\n${project.components
        .filter((component) => component.kind === "component" || component.kind === "page" || component.kind === "layout")
        .slice(0, 8)
        .map((component) => `- \`${component.path}\``)
        .join("\n")}`
    : "Attach a project to get exact file paths. Without one, this remains a design-level plan."
}

### Approval

This is a proposal. AntiSlop does not write to project files without an explicit approval flag. Approve the plan and I will produce the edits, or ask for a narrower change first.`,
    );
    return sections.join("\n\n");
  }

  // code and advice
  sections.push(`### Direction\n\n${direction!.summary}`);
  if (intent.intent === "code") {
    sections.push(
      `**${direction!.name}** for ${direction!.industry}. Audience: ${direction!.audience}. Personality: ${direction!.personality.join(", ")}.`,
    );
  }

  const focus = direction ? focusSection(message, direction) : null;
  if (focus) sections.push(focus);
  else if (direction) {
    sections.push(
      `### Why this fits\n\n${direction.summary}\n\n- Palette: ${direction.palette.rationale}\n- Type: ${direction.typography.rationale}\n- Background: ${direction.background.rationale}\n- Motion: ${direction.motion.principles.join(" ")}`,
    );
  }

  if (intent.intent === "code" && direction) {
    const useTailwind = project?.styling.some((style) => /tailwind/i.test(style)) ?? false;
    sections.push(tokenSnippet(direction, useTailwind));
    sections.push(
      `### Section blueprint\n\n${direction.layout.sectionRhythm.map((item, index) => `${index + 1}. ${item}`).join("\n")}

### Guardrails for this build\n\n${direction.antiSlop.map((rule) => `- ${rule}`).join("\n")}\n- ${direction.avoid.map((item) => `Avoid ${item}`).join(".\n- ")}.`,
    );
  }

  if (designSystem) {
    sections.push(`### Configured tokens\n\nThe project already has a system in \`.antislop/config.json\`. Reuse these values rather than the reference direction above:

- Colours: ${Object.entries(designSystem.colors).slice(0, 8).map(([key, value]) => `\`${key}\` ${value}`).join(", ")}
- Type: ${designSystem.typography.display} / ${designSystem.typography.body}
- Spacing: ${designSystem.spacing.scale.join(", ")}`);
  }

  sections.push(
    `### Next step\n\n${
      intent.intent === "code"
        ? `Pick one section and implement it first with the tokens above, then render it at 360px, 768px and 1280px before adding the next.`
        : `Decide the single change that removes the most generic element on the page, and make only that change this round.`
    }`,
  );

  return sections.join("\n\n");
}
