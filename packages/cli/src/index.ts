#!/usr/bin/env node
import path from "node:path";
import os from "node:os";
import readline from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { Command } from "commander";
import {
  ARCHETYPES,
  applyDirection,
  atomicWrite,
  createConfig,
  directionToMarkdown,
  ensureDir,
  generateDesignDirection,
  initProject,
  inspectProject,
  listKnownDirections,
  loadProjectConfig,
  projectToMarkdown,
  renderRulesMarkdown,
  reviewToMarkdown,
  scanProject,
  validateDesignSystem,
  validationToMarkdown,
  antislopDir,
  directionFromDesignSystem,
  type AntiSlopConfig,
  type DesignDirection,
  type ReviewReport,
} from "@antislop/core";
import {
  browserReviewToMarkdown,
  checkBrowser,
  reviewRendered,
} from "@antislop/browser-qa";
import { heading, severityColor, style, symbols } from "./ui.js";

const program = new Command();

program
  .name("antislop")
  .description(
    "Design intelligence and anti-slop review for existing websites. Read-only unless a write command is explicitly approved.",
  )
  .version("0.1.0")
  .showHelpAfterError();

function resolveTarget(input: string | undefined): string {
  const raw = input ?? ".";
  const expanded = raw.replace(/^~(?=$|\/|\\)/, os.homedir());
  return path.resolve(expanded);
}

function relativeCwd(target: string): string {
  const rel = path.relative(process.cwd(), target);
  return rel === "" ? "." : rel;
}

async function confirm(question: string): Promise<boolean> {
  if (!stdin.isTTY) return false;
  const rl = readline.createInterface({ input: stdin, output: stdout });
  try {
    const answer = await rl.question(`${question} ${style.dim("[y/N]")} `);
    return /^y(es)?$/i.test(answer.trim());
  } finally {
    rl.close();
  }
}

function directionById(id: string): DesignDirection {
  const archetype = ARCHETYPES.find((entry) => entry.id === id);
  if (!archetype) {
    throw new Error(
      `Unknown direction "${id}". Run \`antislop directions\` to see the available ids.`,
    );
  }
  return generateDesignDirection({
    brief: `${archetype.name} for this project`,
    industry: archetype.industries[0],
    avoidDirections: ARCHETYPES.filter((entry) => entry.id !== id).map((entry) => entry.id),
  });
}

function printDirection(direction: DesignDirection): void {
  console.log(
    `${symbols.arrow} ${style.bold(direction.name)} ${style.gray(`(${direction.id})`)}`,
  );
  console.log(`  ${direction.summary}`);
  console.log(
    `  ${style.gray("Palette")}  ${direction.palette.background} · ${direction.palette.ink} · ${direction.palette.accent}`,
  );
  console.log(
    `  ${style.gray("Type")}     ${direction.typography.display.family} / ${direction.typography.body.family} / ${direction.typography.mono.family}`,
  );
  console.log(
    `  ${style.gray("Surface")}  ${direction.background.type} background · ${direction.motion.level} motion · radius ${direction.layout.cornerRadius}`,
  );
  console.log();
}

function printReview(review: ReviewReport, all = false): void {
  const gradeColor =
    review.score >= 80 ? style.green : review.score >= 60 ? style.yellow : style.red;
  console.log(
    `${style.bold("Design slop score")}  ${gradeColor(`${review.score}/100`)} ${style.gray(`(${review.grade})`)}  ${style.gray(`· ${review.filesScanned} files scanned`)}`,
  );
  console.log(review.summary);
  console.log(
    style.gray(
      `Critical ${review.counts.critical} · High ${review.counts.high} · Medium ${review.counts.medium} · Low ${review.counts.low}`,
    ),
  );
  console.log();

  const findings = all ? review.findings : review.findings.slice(0, 10);
  if (findings.length === 0) {
    console.log(`${symbols.ok} No tracked generic patterns found.`);
    return;
  }

  findings.forEach((finding, index) => {
    const color = severityColor(finding.severity);
    const location = finding.file
      ? `${finding.file}${finding.line ? `:${finding.line}` : ""}`
      : "project-wide";
    console.log(
      `${String(index + 1).padStart(2, " ")}. ${color(finding.severity.toUpperCase().padEnd(8))} ${style.bold(finding.title)}`,
    );
    console.log(
      `    ${style.gray(location)}${finding.occurrences ? style.gray(` · ${finding.occurrences} occurrence${finding.occurrences === 1 ? "" : "s"}`) : ""}`,
    );
    console.log(`    ${style.gray("Evidence")} ${finding.evidence}`);
    console.log(`    ${style.gray("Fix")} ${finding.suggestion}`);
    console.log();
  });

  if (!all && review.findings.length > findings.length) {
    console.log(
      style.gray(
        `${review.findings.length - findings.length} more findings. Run with --all to see them.`,
      ),
    );
  }

  const deliberate = review.notes[review.notes.length - 1];
  if (deliberate) console.log(style.gray(deliberate));
}

function failThreshold(review: ReviewReport, threshold: string | undefined): number {
  if (!threshold) return 0;
  const order = { critical: 0, high: 1, medium: 2, low: 3 } as const;
  const branch = review.findings.filter(
    (finding) => order[finding.severity] <= order[threshold as keyof typeof order],
  );
  return branch.length;
}

program
  .command("init")
  .description("Create .antislop/config.json and .antislop/rules.md for this project.")
  .argument("[path]", "project directory", ".")
  .option("--name <name>", "project name")
  .option("--brief <brief>", "what the site is for, who it serves, brand personality")
  .option("--industry <industry>", "industry hint")
  .option("--direction <id>", "force a direction id (see `antislop directions`)")
  .option("--force", "overwrite an existing AntiSlop config")
  .option("--yes", "approve writing files without an interactive prompt")
  .option("--json", "print machine-readable JSON")
  .action(async (target: string, options: Record<string, unknown>) => {
    const root = resolveTarget(target);
    const project = await inspectProject(root);
    const existing = await loadProjectConfig(root).catch(() => null);

    if (existing && !options.force) {
      if (options.json) {
        console.log(
          JSON.stringify(
            {
              created: false,
              reason: "already-configured",
              configPath: path.join(root, ".antislop", "config.json"),
              direction: {
                id: existing.config.design.directionId,
                name: existing.config.design.directionName,
              },
            },
            null,
            2,
          ),
        );
        return;
      }
      console.log(
        `${symbols.warn} AntiSlop is already configured for ${style.bold(project.name)}.`,
      );
      console.log(
        style.gray(
          `   Direction: ${existing.config.design.directionName ?? "unset"}. Use --force to replace the design system.`,
        ),
      );
      return;
    }

    if (!options.yes) {
      const approved = await confirm(
        `Write .antislop/config.json and rules.md in ${relativeCwd(root)}?`,
      );
      if (!approved) {
        console.error(
          `${symbols.error} Cancelled. Re-run with --yes in a non-interactive environment.`,
        );
        process.exitCode = 1;
        return;
      }
    }

    const direction = options.direction
      ? directionById(String(options.direction))
      : generateDesignDirection({
          brief:
            String(options.brief ?? "") ||
            `${project.name}. A ${project.framework} project that needs a deliberate, non-generic design direction.`,
          industry: options.industry ? String(options.industry) : undefined,
          avoidDirections: existing?.config.history.map((entry) => entry.directionId) ?? [],
        });

    const result = await initProject(root, {
      name: options.name ? String(options.name) : undefined,
      framework: project.framework,
      brief: options.brief ? String(options.brief) : undefined,
      industry: options.industry ? String(options.industry) : undefined,
      direction,
      force: Boolean(options.force),
    });

    if (options.json) {
      console.log(
        JSON.stringify(
          {
            created: result.created,
            config: result.config,
            direction,
          },
          null,
          2,
        ),
      );
      return;
    }

    console.log(
      `${symbols.ok} ${result.created ? "Created" : "Kept existing"} AntiSlop config for ${style.bold(project.name)}.`,
    );
    console.log(style.gray(`   ${path.join(relativeCwd(root), ".antislop", "config.json")}`));
    console.log(style.gray(`   ${path.join(relativeCwd(root), ".antislop", "rules.md")}`));
    console.log();
    printDirection(direction);
    console.log(
      style.gray(
        "Next: run `antislop review`, or add the MCP server so your coding agent can call AntiSlop.",
      ),
    );
  });

program
  .command("analyze")
  .description("Detect framework, components, styles and the stored design system.")
  .argument("[path]", "project directory", ".")
  .option("--json", "print machine-readable JSON")
  .action(async (target: string, options: Record<string, unknown>) => {
    const root = resolveTarget(target);
    const project = await inspectProject(root);
    const config = await loadProjectConfig(root).catch(() => null);
    const validation = config ? validateDesignSystem(config.config.designSystem) : null;

    if (options.json) {
      console.log(
        JSON.stringify(
          {
            project,
            config: config
              ? {
                  project: config.config.project,
                  agent: config.config.agent,
                  design: config.config.design,
                }
              : null,
            designSystem: config?.config.designSystem ?? null,
            validation,
          },
          null,
          2,
        ),
      );
      return;
    }

    console.log(heading("Project"));
    console.log(`  ${style.gray("Name")}        ${project.name}`);
    console.log(`  ${style.gray("Root")}        ${project.root}`);
    console.log(
      `  ${style.gray("Framework")}   ${project.framework}${project.frameworkVersion ? ` ${project.frameworkVersion}` : ""}${project.typescript ? " · TypeScript" : ""}`,
    );
    console.log(`  ${style.gray("Styling")}     ${project.styling.join(", ")}`);
    console.log(`  ${style.gray("Files")}       ${project.scannedFiles}`);
    console.log(`  ${style.gray("Components")}  ${project.components.length}`);
    console.log(
      `  ${style.gray("Routes")}      ${project.pages.length > 0 ? project.pages.join(", ") : "none detected"}`,
    );
    console.log(
      `  ${style.gray("AntiSlop")}    ${project.hasAntiSlop ? "configured" : "not configured"}`,
    );

    console.log(heading("Tokens"));
    console.log(
      `  CSS variables   ${Object.keys(project.tokens.cssVariables).length}`,
    );
    console.log(
      `  Tailwind colors ${project.tokens.tailwindColors.join(", ") || "none"}`,
    );
    console.log(
      `  Font families   ${project.tokens.fontFamilies.join(", ") || "none"}`,
    );
    console.log(
      `  Radii           ${project.tokens.tailwindRadii.join(", ") || "none"}`,
    );

    if (config) {
      console.log(heading("Design direction"));
      console.log(
        `  ${config.config.design.directionName ?? "unset"} ${style.gray(`(${config.config.design.directionId ?? "no id"})`)}`,
      );
      console.log(
        `  ${style.gray("Industry")} ${config.config.design.industry ?? "unset"} · ${style.gray("Audience")} ${config.config.design.audience ?? "unset"}`,
      );
      console.log(
        `  ${style.gray("Strictness")} ${config.config.agent.strictness} · ${style.gray("Approval")} ${config.config.agent.requireApproval ? "required" : "not required"}`,
      );
    }

    if (validation) {
      console.log(heading("Design system validation"));
      console.log(
        `  ${validation.valid ? symbols.ok : symbols.error} ${validation.valid ? "Structurally valid" : "Needs attention"} · ${validation.stats.contrastFailures} contrast failure(s) of ${validation.stats.contrastPairs} pairs`,
      );
      for (const issue of validation.issues.slice(0, 6)) {
        console.log(`  ${style.gray(`[${issue.level}]`)} ${issue.path}: ${issue.message}`);
      }
    }

    if (project.warnings.length > 0) {
      console.log(heading("Warnings"));
      for (const warning of project.warnings) console.log(`  ${symbols.warn} ${warning}`);
    }

    console.log();
    console.log(
      style.gray(
        "Run `antislop review` for the anti-slop rules, or `antislop analyze --json` for automation.",
      ),
    );
  });

program
  .command("review")
  .description("Run the anti-slop rules, with optional rendered browser review.")
  .argument("[path]", "project directory", ".")
  .option("--url <url>", "rendered URL to review with Playwright")
  .option("--all", "show every finding")
  .option("--markdown", "print the full markdown report")
  .option("--no-screenshots", "skip screenshots when --url is used")
  .option("--fail-on <severity>", "exit 1 when findings at or above this severity exist")
  .option("--json", "print machine-readable JSON")
  .action(async (target: string, options: Record<string, unknown>) => {
    const root = resolveTarget(target);
    const config = await loadProjectConfig(root).catch(() => null);
    const review = await scanProject(root, {
      maxFiles: config?.config.review.maxFiles ?? 400,
      ignore: config?.config.review.ignore ?? [],
    });

    let browser = null;
    let browserError: string | undefined;
    if (options.url) {
      const availability = await checkBrowser();
      if (availability.available) {
        try {
          browser = await reviewRendered({
            url: String(options.url),
            projectPath: root,
            includeScreenshots: options.screenshots !== false,
          });
        } catch (error) {
          browserError = (error as Error).message;
        }
      } else {
        browserError = availability.detail;
      }
    }

    if (options.json) {
      console.log(JSON.stringify({ review, browser, browserError }, null, 2));
    } else if (options.markdown) {
      console.log(reviewToMarkdown(review));
      if (browser) console.log(browserReviewToMarkdown(browser));
    } else {
      console.log(heading(`Design review · ${relativeCwd(root)}`));
      printReview(review, Boolean(options.all));
      if (browser) {
        console.log(heading("Rendered review"));
        for (const viewport of browser.viewports) {
          console.log(
            `  ${viewport.overflow ? symbols.warn : symbols.ok} ${viewport.name.padEnd(8)} ${viewport.width}px · scroll ${viewport.scrollWidth}px${viewport.screenshot?.path ? style.gray(` · ${viewport.screenshot.path}`) : ""}`,
          );
        }
        for (const finding of browser.findings) {
          console.log(
            `  ${severityColor(finding.severity)(finding.severity.toUpperCase().padEnd(8))} ${finding.title}`,
          );
          console.log(`           ${style.gray(finding.evidence)}`);
        }
      }
      if (browserError) {
        console.log(`\n${symbols.warn} Browser review skipped: ${browserError}`);
      }
    }

    if (typeof options.failOn === "string" && failThreshold(review, options.failOn) > 0) {
      process.exitCode = 1;
    }
  });

program
  .command("improve")
  .description(
    "Build a prioritised improvement plan. Writes only .antislop/improvements.md, never source files.",
  )
  .argument("[path]", "project directory", ".")
  .option("--brief <brief>", "design direction hint")
  .option("--yes", "approve writing .antislop/improvements.md")
  .option("--write-rules", "also regenerate .antislop/rules.md (requires --yes)")
  .option("--json", "print machine-readable JSON")
  .action(async (target: string, options: Record<string, unknown>) => {
    const root = resolveTarget(target);
    const project = await inspectProject(root);
    const config = await loadProjectConfig(root).catch(() => null);
    const review = await scanProject(root, {
      maxFiles: config?.config.review.maxFiles ?? 400,
      ignore: config?.config.review.ignore ?? [],
    });
    const direction = config
      ? directionFromDesignSystem(config.config.designSystem, `${project.name} ${project.framework}`)
      : generateDesignDirection({
          brief:
            String(options.brief ?? "") ||
            `${project.name}. A ${project.framework} project that needs a specific visual direction.`,
        });

    const recommendations = review.findings.slice(0, 10).map((finding, index) => ({
      priority: index + 1,
      title: finding.title,
      severity: finding.severity,
      ruleId: finding.ruleId,
      file: finding.file,
      line: finding.line,
      why: finding.why,
      fix: finding.suggestion,
    }));

    const markdown = `# Improvement plan for ${project.name}

Generated by AntiSlop on ${new Date().toISOString()}.

**Current score:** ${review.score}/100 (${review.grade})  
**Files scanned:** ${review.filesScanned}  
**Direction:** ${direction.name} (\`${direction.id}\`)

${review.summary}

## Priority fixes

${
  recommendations.length === 0
    ? `No tracked generic patterns were found. The next gain is specificity: make one section prove the product instead of describing it.

1. Replace one generic claim with a verifiable detail (a name, a date, a number with a source).
2. Use the ${direction.typography.display.family} display face at ${direction.typography.hierarchy[0]?.size ?? "display size"} with ${direction.typography.hierarchy[0]?.tracking ?? "negative"} tracking.
3. Set the background to the ${direction.background.type} treatment described below.`
    : recommendations
        .map(
          (item) =>
            `### ${item.priority}. ${item.title} (${item.severity})\n\n- Rule: \`${item.ruleId}\`\n- Location: ${item.file ?? "project-wide"}${item.line ? `:${item.line}` : ""}\n- Why: ${item.why}\n- Fix: ${item.fix}`,
        )
        .join("\n\n")
}

## Direction guardrails

- Background: **${direction.background.type}**. ${direction.background.rationale}
- Palette: \`${direction.palette.background}\` ground, \`${direction.palette.ink}\` ink, \`${direction.palette.accent}\` accent.
- Type: ${direction.typography.display.family} display, ${direction.typography.body.family} body, ${direction.typography.mono.family} labels.
- Motion: ${direction.motion.level}. ${direction.motion.principles[0] ?? ""}
- Radius: ${direction.layout.cornerRadius}. Grid: ${direction.layout.grid}

${direction.antiSlop.map((rule) => `- ${rule}`).join("\n")}

## Preserve

- Existing routes, data flow, content and component APIs.
- Existing design tokens unless a token change is explicitly approved.
- Accessibility behaviour, focus order and reduced-motion support.

## Apply

This plan is a proposal. AntiSlop does not modify source files from the CLI. Implement the changes in the project, then run:

\`\`\`sh
antislop review --url http://localhost:3000
\`\`\`

Only .antislop/improvements.md was written.
`;

    const targetFile = path.join(antislopDir(root), "improvements.md");
    if (options.yes) {
      await ensureDir(antislopDir(root));
      await atomicWrite(targetFile, markdown);
      if (options.writeRules && config) {
        await atomicWrite(
          path.join(antislopDir(root), "rules.md"),
          renderRulesMarkdown(config.config),
        );
      }
    }

    if (options.json) {
      console.log(
        JSON.stringify(
          {
            score: review.score,
            grade: review.grade,
            direction: { id: direction.id, name: direction.name },
            recommendations,
            written: options.yes ? targetFile : null,
            markdown,
          },
          null,
          2,
        ),
      );
      return;
    }

    console.log(heading(`Improvement plan · ${relativeCwd(root)}`));
    console.log(
      `${style.bold(review.score + "/100")} ${style.gray(`(${review.grade})`)} · ${recommendations.length} prioritised fixes · ${direction.name}`,
    );
    console.log();
    console.log(markdown);
    console.log();
    if (options.yes) {
      console.log(`${symbols.ok} Wrote ${relativeCwd(targetFile)}`);
    } else {
      console.log(
        style.gray("Nothing was written. Re-run with --yes to save this plan to .antislop/improvements.md."),
      );
    }
  });

program
  .command("rules")
  .description("Print the project design rules, or regenerate them with --write.")
  .argument("[path]", "project directory", ".")
  .option("--write", "write .antislop/rules.md from the current config")
  .option("--yes", "approve the write")
  .option("--json", "print machine-readable JSON")
  .action(async (target: string, options: Record<string, unknown>) => {
    const root = resolveTarget(target);
    const config = await loadProjectConfig(root).catch(() => null);
    const project = await inspectProject(root);

    let rules: string;
    let generatedFrom = "config";
    if (config) {
      rules = options.write ? renderRulesMarkdown(config.config) : config.rules || renderRulesMarkdown(config.config);
    } else {
      const direction = generateDesignDirection({
        brief: `${project.name}. A ${project.framework} project.`,
      });
      const temp: AntiSlopConfig = createConfig(project.name, project.framework, direction);
      rules = renderRulesMarkdown(temp);
      generatedFrom = "generated-preview";
    }

    if (options.write) {
      if (!options.yes) {
        const approved = await confirm(`Write .antislop/rules.md in ${relativeCwd(root)}?`);
        if (!approved) {
          console.error(`${symbols.error} Cancelled.`);
          process.exitCode = 1;
          return;
        }
      }
      if (!config) {
        console.error(
          `${symbols.error} No .antislop/config.json. Run \`antislop init\` before writing rules.`,
        );
        process.exitCode = 1;
        return;
      }
      await ensureDir(antislopDir(root));
      await atomicWrite(path.join(antislopDir(root), "rules.md"), rules);
    }

    if (options.json) {
      console.log(
        JSON.stringify(
          {
            path: path.join(root, ".antislop", "rules.md"),
            source: generatedFrom,
            written: Boolean(options.write),
            rules,
          },
          null,
          2,
        ),
      );
      return;
    }

    if (options.write) {
      console.log(`${symbols.ok} Wrote ${relativeCwd(path.join(root, ".antislop", "rules.md"))}`);
      return;
    }

    if (!config) {
      console.log(
        style.gray(
          "# No .antislop/config.json found. Previewing generated rules. Run `antislop init` to adopt them.",
        ),
      );
      console.log();
    }
    console.log(rules);
  });

program
  .command("directions")
  .description("List the available direction archetypes.")
  .option("--json", "print machine-readable JSON")
  .action(async (options: Record<string, unknown>) => {
    const directions = await listKnownDirections();
    if (options.json) {
      console.log(JSON.stringify({ directions }, null, 2));
      return;
    }
    console.log(heading("Directions"));
    for (const direction of directions) {
      console.log(`  ${direction.id.padEnd(28)} ${style.gray(direction.name)}`);
    }
    console.log();
    console.log(style.gray("Use `antislop init --direction <id>` to force one."));
  });

program
  .command("mcp")
  .description("Run the AntiSlop MCP server over stdio for an AI coding assistant.")
  .action(async () => {
    const { startMcpServer } = await import("@antislop/mcp");
    await startMcpServer();
  });

program.parseAsync(process.argv).catch((error: unknown) => {
  console.error(`${symbols.error} ${(error as Error).message}`);
  process.exit(1);
});
