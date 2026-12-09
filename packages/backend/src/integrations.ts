import path from "node:path";
import { env } from "./env.js";

export interface IntegrationSnippet {
  id: string;
  name: string;
  mechanism: "mcp" | "instructions" | "both";
  status: "implemented" | "documented";
  summary: string;
  files: Array<{ path: string; language: string; content: string }>;
  steps: string[];
}

const mcpEntry = path.join(env.repoRoot, "packages", "mcp", "dist", "index.js");
const cliEntry = path.join(env.repoRoot, "packages", "cli", "dist", "index.js");

function mcpJson(): string {
  // The client launches the server in the project root, so the MCP default
  // (process.cwd()) is the correct allowed root. Do not emit VS Code-only
  // variables here; they are not expanded by every MCP client.
  return JSON.stringify(
    {
      mcpServers: {
        antislop: {
          command: process.execPath,
          args: [mcpEntry],
        },
      },
    },
    null,
    2,
  );
}

const rulesBlock = `# AntiSlop design rules

Before changing UI in this project, consult the AntiSlop MCP server when it is
available. Use these tools:

- inspect_project before editing an existing interface.
- generate_design_direction before creating a new page or section.
- detect_design_slop and review_ui before declaring a visual change complete.
- validate_design_system when adding or changing tokens.

Read .antislop/rules.md and .antislop/config.json first. Use the project's tokens.
Do not add purple or blue atmospheric gradients, glassmorphism, random glows,
three-column icon grids or generic SaaS hero copy. Do not fabricate testimonials
or statistics. Keep em dashes to at most one per 300 words.

Preserve existing functionality, routes and component APIs unless the request
explicitly asks to change them. Ask for approval before writing files.`;

export function buildIntegrations(): IntegrationSnippet[] {
  return [
    {
      id: "opencode",
      name: "OpenCode",
      mechanism: "both",
      status: "implemented",
      summary:
        "OpenCode v2 connects to local MCP servers under mcp.servers. Add AntiSlop there, or use the CLI. OpenCode can also use the AntiSlop provider adapter to delegate model calls back to its own server.",
      steps: [
        `Add the local server with: opencode mcp add antislop -- node "${mcpEntry}"`,
        "Or paste the configuration below into opencode.jsonc, then run `opencode mcp list` to confirm the connection.",
        "Ask OpenCode to call antislop_inspect_project or antislop_generate_design_direction before editing UI.",
      ],
      files: [
        {
          path: "opencode.jsonc",
          language: "jsonc",
          content: `{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "antislop": {
        "type": "local",
        "command": ["${process.execPath}", "${mcpEntry}"],
        "cwd": ".",
        "environment": {
          "ANTISLOP_ALLOWED_ROOTS": "{env:PWD}"
        }
      }
    }
  }
}`,
        },
        {
          path: "AGENTS.md",
          language: "markdown",
          content: rulesBlock,
        },
      ],
    },
    {
      id: "claude-code",
      name: "Claude Code",
      mechanism: "both",
      status: "implemented",
      summary:
        "Claude Code supports stdio MCP servers. Register AntiSlop with the claude mcp add command or a project .mcp.json, and add a CLAUDE.md rules block.",
      steps: [
        `claude mcp add antislop -- ${process.execPath} "${mcpEntry}"`,
        "Commit .mcp.json so the server is available to the whole team.",
        "Add CLAUDE.md so the design rules are present even before the first tool call.",
      ],
      files: [
        { path: ".mcp.json", language: "json", content: mcpJson() },
        { path: "CLAUDE.md", language: "markdown", content: rulesBlock },
      ],
    },
    {
      id: "cursor",
      name: "Cursor",
      mechanism: "both",
      status: "documented",
      summary:
        "Cursor reads project MCP servers from .cursor/mcp.json and project rules from .cursor/rules. Both files are generated below; verify the MCP connection in your Cursor version before relying on it.",
      steps: [
        "Paste .cursor/mcp.json into the project and restart Cursor.",
        "Keep .cursor/rules/antislop.mdc in the repo so the rules travel with the code.",
        "Ask Cursor Agent to call antislop_review_ui after a visual change.",
      ],
      files: [
        { path: ".cursor/mcp.json", language: "json", content: mcpJson() },
        {
          path: ".cursor/rules/antislop.mdc",
          language: "markdown",
          content: `---
description: AntiSlop design intelligence rules
alwaysApply: true
---

${rulesBlock}`,
        },
      ],
    },
    {
      id: "windsurf",
      name: "Windsurf",
      mechanism: "both",
      status: "documented",
      summary:
        "Windsurf supports MCP servers through mcp_config.json and project rules through .windsurf/rules. AntiSlop generates both files. The exact MCP config location varies by Windsurf version; verify it before claiming the tools are connected.",
      steps: [
        "Add the mcpServers entry to your Windsurf mcp_config.json and restart.",
        "Add .windsurf/rules/antislop.md for rule context when MCP is unavailable.",
        "Use the Cascade agent to call inspect_project before a redesign.",
      ],
      files: [
        { path: "mcp_config.json", language: "json", content: mcpJson() },
        { path: ".windsurf/rules/antislop.md", language: "markdown", content: rulesBlock },
      ],
    },
    {
      id: "any-agent",
      name: "Other compatible agents",
      mechanism: "instructions",
      status: "implemented",
      summary:
        "Any agent that can run a command can use the CLI. Any agent that reads project instructions can use the rules adapter. MCP is only claimed when the client supports stdio servers.",
      steps: [
        `Run node "${cliEntry}" analyze from the project root.`,
        "Use the --json flag for machine-readable output in scripts.",
        "Write .antislop/rules.md into the agent's instructions file if it does not support MCP.",
      ],
      files: [
        {
          path: "AGENTS.md",
          language: "markdown",
          content: rulesBlock,
        },
      ],
    },
  ];
}

export function mcpServerPath(): string {
  return mcpEntry;
}

export function cliPath(): string {
  return cliEntry;
}
