# MCP server

AntiSlop ships a Model Context Protocol server over stdio. It gives an AI coding assistant
eight read-only tools for design context, directions, review and responsiveness. The server
does not call a model, does not need an API key, and never writes to project source.

## Start the server

```sh
npm run build -w @antislop/mcp
node /absolute/path/to/antislop/packages/mcp/dist/index.js
```

Or through the CLI:

```sh
node packages/cli/dist/index.js mcp
```

Or with the package bin after linking:

```sh
antislop-mcp
```

The process speaks MCP on **stdout**. Logs go to stderr. Point a client at it; do not run it
interactively and expect a prompt.

Environment:

| Variable | Default | Effect |
| --- | --- | --- |
| `ANTISLOP_ALLOWED_ROOTS` | current working directory | Colon-separated absolute paths the tools may read |
| `ANTISLOP_BROWSER_QA` | enabled | Set `0` to refuse rendered tools |

The server sends initialization instructions to the client, describing the intended tool
sequence. It is safe to accept them: they only ask the agent to inspect before editing and
review before finishing.

## Tools

All tools return JSON text in a `content` block. Failures return `isError: true` with a
plain message. Paths default to the working directory and are checked against allowed
roots.

### `analyze_design`

One call for full context.

```json
{
  "path": "/path/to/project",
  "brief": "A treasury dashboard for finance teams evaluating risk",
  "url": "http://localhost:3000"
}
```

Returns project summary, stored design system, generated direction (full object and
Markdown), anti-slop score and findings, optional browser review, and constraints the agent
must follow.

### `generate_design_direction`

```json
{
  "brief": "A quiet hotel in the Dolomites, image-led, for design-conscious travellers",
  "industry": "hospitality",
  "audience": "design-conscious travellers",
  "personality": ["quiet", "premium"],
  "requirements": ["one full-bleed image", "no booking friction"],
  "avoidDirections": ["night-shift"],
  "alternatives": 2
}
```

Returns the direction, a ready-to-store design system object, Markdown, and alternatives.
It does not write anything. To persist a direction, use the dashboard or
`antislop init --direction <id>`, both of which require approval.

### `inspect_project`

```json
{ "path": "/path/to/project", "review": false }
```

Returns framework, styling, TypeScript, package manager, components, routes, stylesheets,
tokens, signals, warnings, stored config and design system validation. Set `review: true`
to include the static slop scan.

### `review_ui`

```json
{
  "path": "/path/to/project",
  "url": "http://localhost:3000",
  "includeScreenshots": true
}
```

Always runs the static scanner. If a URL is provided and Playwright is available, also
captures desktop, tablet and mobile screenshots and returns overflow, contrast and touch
target findings. If Chromium is missing, `browserError` explains the install command and
the static review still returns.

### `detect_design_slop`

```json
{ "path": "/path/to/project", "minSeverity": "medium" }
```

Returns only findings at or above the requested severity. Each finding includes the rule id,
evidence, why it matters, a fix, confidence and occurrence count.

### `recommend_improvements`

```json
{
  "path": "/path/to/project",
  "brief": "Keep the existing structure, make it less generic",
  "limit": 8
}
```

Returns a prioritised list grounded in the stored tokens and direction, plus the things that
must be preserved and the next single step.

### `validate_design_system`

```json
{ "path": "/path/to/project" }
```

Validates `.antislop/config.json`: required colours, six WCAG contrast pairs, modular type
order, body size, scale ratio, spacing monotonicity, radii, reduced motion, backgrounds and
breakpoints. Returns `valid`, issues and stats. Requires an initialised project.

### `inspect_responsiveness`

```json
{
  "url": "http://localhost:3000",
  "path": "/path/to/project",
  "viewports": [
    { "name": "desktop", "width": 1440, "height": 900 },
    { "name": "mobile", "width": 390, "height": 844 }
  ]
}
```

Requires Playwright. Returns per-viewport overflow, scroll width, tap-target counts,
offending selectors and screenshots.

## Client configuration

### OpenCode v2

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "antislop": {
        "type": "local",
        "command": ["node", "/absolute/path/to/antislop/packages/mcp/dist/index.js"],
        "cwd": ".",
        "environment": {
          "ANTISLOP_ALLOWED_ROOTS": "{env:PWD}"
        }
      }
    }
  }
}
```

Or:

```sh
opencode mcp add antislop -- node /absolute/path/to/antislop/packages/mcp/dist/index.js
```

See [OpenCode](opencode.md) for the full guide.

### Claude Code

`claude mcp add antislop -- node /absolute/path/to/antislop/packages/mcp/dist/index.js`

Or commit `.mcp.json`:

```json
{
  "mcpServers": {
    "antislop": {
      "command": "node",
      "args": ["/absolute/path/to/antislop/packages/mcp/dist/index.js"],
      "env": { "ANTISLOP_ALLOWED_ROOTS": "/absolute/path/to/project" }
    }
  }
}
```

Tool names are prefixed by the server in client-specific ways. A common form is
`antislop_inspect_project`.

### Cursor

`.cursor/mcp.json` uses the same `mcpServers` shape. Restart Cursor after adding it. Pair it
with `.cursor/rules/antislop.mdc`. The dashboard generates both. Cursor's MCP support varies
by version, so this adapter is documented rather than claimed as verified.

### Windsurf

Add the same `mcpServers` object to Windsurf's `mcp_config.json`, and optionally keep
`.windsurf/rules/antislop.md`. The config location varies by Windsurf version. Verify it
before claiming the tools are connected; the adapter is documented rather than verified.

### Any stdio MCP client

```json
{
  "mcpServers": {
    "antislop": {
      "command": "node",
      "args": ["/absolute/path/to/antislop/packages/mcp/dist/index.js"],
      "env": {
        "ANTISLOP_ALLOWED_ROOTS": "/absolute/path/to/project"
      }
    }
  }
}
```

## Recommended agent sequence

```text
inspect_project
  → generate_design_direction (only if a new section needs one)
  → [agent edits the project]
  → detect_design_slop
  → inspect_responsiveness
  → review_ui (if a running URL exists)
  → recommend_improvements
```

The server's initialization instructions say the same thing. The tools are not a workflow
engine; an agent can call any of them in any order.

## Security

- Every path is resolved and checked against `ANTISLOP_ALLOWED_ROOTS`.
- Symlinks are skipped during traversal.
- Reads are size-capped; build directories and dependencies are ignored.
- No tool executes shell commands.
- No tool writes project files.
- No API key is required or read.
- `inspect_responsiveness` and the URL part of `review_ui` launch Chromium. Do not expose
  this server to untrusted callers who can pass arbitrary URLs; see
  [Security](security.md).

## Testing the server

```sh
npm test
```

The MCP integration test connects with an in-memory transport, lists the eight tools, calls
direction generation, inspection, slop detection, validation and path rejection. It does not
require a real coding assistant.
