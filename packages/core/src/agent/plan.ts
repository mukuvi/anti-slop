import type {
  AgentPlan,
  DesignDirection,
  IntentResult,
} from "../types.js";

export function buildPlan(
  intent: IntentResult,
  options: {
    hasProject: boolean;
    hasDirection: boolean;
    hasReview: boolean;
    needsBrowser: boolean;
  },
): AgentPlan {
  const base = {
    intent: intent.intent,
    needsProject: intent.requiresProject && !options.hasProject,
    needsBrowser: options.needsBrowser,
  };

  switch (intent.intent) {
    case "review":
      return {
        ...base,
        tools: [
          "inspect_project",
          "detect_design_slop",
          ...(options.needsBrowser ? ["review_ui"] : []),
          "recommend_improvements",
        ],
        steps: [
          "Inspect the project structure, stack and tokens",
          "Run the anti-slop rules against components and copy",
          options.needsBrowser
            ? "Capture the rendered page at desktop, tablet and mobile widths"
            : "Confirm findings against the rendered page when a URL is available",
          "Rank findings by impact and propose the smallest effective fixes",
        ],
      };
    case "inspection":
      return {
        ...base,
        tools: ["inspect_project", "validate_design_system", "detect_design_slop"],
        steps: [
          "Detect framework, styling layer, components and routes",
          "Read design tokens and the AntiSlop configuration",
          "Validate the design system and surface inconsistencies",
          "Report opportunities without modifying files",
        ],
      };
    case "modification":
      return {
        ...base,
        tools: [
          "inspect_project",
          ...(options.hasReview ? [] : ["detect_design_slop"]),
          "recommend_improvements",
          "validate_design_system",
        ],
        steps: [
          "Read the existing components and tokens that will be touched",
          "State what must not change: behaviour, content, routing, data",
          "Map the requested change onto existing tokens and primitives",
          "Produce a file-level patch plan and request approval",
          "Re-review the rendered result at three viewports",
        ],
      };
    case "code":
      return {
        ...base,
        tools: [
          "generate_design_direction",
          ...(options.hasProject ? ["inspect_project"] : []),
          "validate_design_system",
        ],
        steps: [
          "Derive the direction from purpose, audience, industry and brand personality",
          "Define palette roles, type pairing and scale, spacing, radii, background and motion",
          "Implement with semantic tokens and responsive rules inside the existing stack",
          "Self-review against the anti-slop rules and mark deliberate exceptions",
        ],
      };
    case "advice":
    default:
      return {
        ...base,
        tools: [
          options.hasProject ? "inspect_project" : "generate_design_direction",
        ],
        steps: [
          options.hasProject
            ? "Read the project context relevant to the question"
            : "Anchor the answer in a concrete design direction",
          "Give one recommendation and the trade-off",
          "Name the next smallest step",
        ],
      };
  }
}

export function planToMarkdown(plan: AgentPlan): string {
  return `**Intent:** ${plan.intent}  
**Tools:** ${plan.tools.map((tool) => `\`${tool}\``).join(", ")}
${plan.steps.map((step, index) => `${index + 1}. ${step}`).join("\n")}`;
}

export function demoModeHeader(providerConfigured: boolean): string {
  if (providerConfigured) return "";
  return `> **Demo mode: no model provider is configured.** This answer is produced by AntiSlop's local design intelligence, project inspector and rules engine. It is real analysis, not a simulated model response. Add a provider key on the server to get model-written code and critique.\n`;
}

export function describeDirection(direction: DesignDirection): string {
  return `${direction.name} (${direction.industry}) with ${direction.typography.display.family} / ${direction.typography.body.family}, ${direction.background.type} background and ${direction.motion.level} motion.`;
}
