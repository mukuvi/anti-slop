# OpenCode integration

AntiSlop integrates with OpenCode in two independent directions. You can use either, or
both.

1. **AntiSlop as an MCP server inside OpenCode.** OpenCode's coding agent calls
   `inspect_project`, `generate_design_direction`, `review_ui` and the other read-only
   tools before it writes UI.
2. **OpenCode as the model provider for AntiSlop.** The dashboard and CLI delegate model
   calls to a running OpenCode server, so OpenCode owns credentials, models and tools.

These do not create a loop: the MCP tools are read-only and never call a model, and the
provider adapter does not call the MCP server.

This guide targets OpenCode **v2**. V1 placed servers directly under `mcp`; V2 uses
`mcp.servers`. The local OpenCode configuration used during development is v2.2.0.

## 1. Add the MCP server

From the repository root, build the MCP package:

```sh
npm run build -w @antislop/mcp
```

Then add the local server. Run this inside the project where you want the tools, and use an
absolute path to this checkout:

```sh
opencode mcp add antislop -- node /absolute/path/to/antislop/packages/mcp/dist/index.js
```

Verify:

```sh
opencode mcp list
```

You should see `antislop` connected. If your project needs a different allowed root:

```sh
opencode mcp add antislop \
  --env ANTISLOP_ALLOWED_ROOTS=/absolute/path/to/project \
  -- node /absolute/path/to/antislop/packages/mcp/dist/index.js
```

### Manual configuration

Create or edit `opencode.jsonc` in the project:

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
        },
        "codemode": false
      }
    }
  }
}
```

- `type: "local"` starts the process over stdio.
- `cwd` resolves from the workspace, so the MCP server sees the right project.
- `codemode: false` exposes the eight tools directly. Leave it at the default if you prefer
  Code Mode grouping under `tools.antislop.*`.
- `environment` uses `{env:NAME}` substitution, never shell expansion.
- Do not put secrets in this file. AntiSlop's MCP server needs no keys.

For a global setup, add `--global` to the CLI command, or put the same server object in
`~/.config/opencode/opencode.json(c)`.

## 2. Give OpenCode the rules

MCP tools help when the agent remembers to call them. Add a short instruction file so it
does.

`AGENTS.md` in the project root:

```markdown
# AntiSlop design rules

Before changing UI, call the AntiSlop MCP tools when they are available:

- `inspect_project` before editing an existing interface.
- `generate_design_direction` before creating a new page or section.
- `detect_design_slop` and `review_ui` before declaring a visual change complete.
- `validate_design_system` when adding or changing tokens.
- `inspect_responsiveness` before shipping a responsive change.

Read `.antislop/rules.md` and `.antislop/config.json` first. Use the project's tokens.
Preserve existing functionality, routes and component APIs unless the request explicitly
asks to change them.

Do not add purple or blue atmospheric gradients, glassmorphism, random glows, three-column
icon grids or generic SaaS hero copy. Do not fabricate testimonials or statistics. Keep em
dashes to at most one per 300 words.

Ask for approval before writing files. AntiSlop's MCP tools are read-only.
```

The dashboard generates this file in **Integrations → OpenCode** with the correct paths.

## 3. Example agent behaviour

A useful prompt inside OpenCode:

> Redesign the pricing page to feel like the rest of this project. Inspect the project
> first, use the stored design system, then review the result at mobile and desktop widths.
> Do not invent testimonials or metrics.

Expected tool sequence:

1. `antislop_inspect_project` with the project path.
2. `antislop_generate_design_direction` only if a new section needs a direction; otherwise
   use `.antislop/config.json`.
3. The coding agent edits the project.
4. `antislop_detect_design_slop` and `antislop_inspect_responsiveness`.
5. If Playwright is installed, `antislop_review_ui` with the running URL.

The tools return JSON text with a `markdown` field where useful, so OpenCode can quote the
evidence and fixes.

## 4. Use OpenCode as AntiSlop's model provider

Start OpenCode's server in the project:

```sh
cd /path/to/project
opencode serve
# http://127.0.0.1:4096
```

Configure AntiSlop:

```sh
export ANTISLOP_PROVIDER=opencode
export ANTISLOP_OPENCODE_URL=http://127.0.0.1:4096
# optional: a specific OpenCode model
export ANTISLOP_MODEL=deepseek/deepseek-chat
```

Or open **Settings**, choose **OpenCode**, enter the server URL and optionally a model id,
then save. The model field accepts `providerID/modelID`; leaving it blank uses the
OpenCode default.

How it works:

- AntiSlop creates a temporary OpenCode session with the project directory as its location.
- It sends a composed prompt containing its system instructions and the full project
  context.
- It waits for the session to become idle, reads the newest assistant message, and deletes
  the session.
- OpenCode owns the provider keys and model configuration. AntiSlop stores none for this
  path.
- Responses are buffered rather than streamed, because OpenCode owns the session.

If the server requires authentication, put the token in the provider key field. The adapter
sends `Authorization: Bearer <token>`.

Health check:

```sh
curl http://127.0.0.1:4096/api/info
```

Models available:

```sh
curl http://127.0.0.1:4096/api/model
```

## 5. What is verified

- The MCP server is implemented over stdio with `@modelcontextprotocol/sdk` and tested with
  an in-memory MCP client for tool listing and tool calls.
- The OpenCode provider adapter is tested against a mock HTTP server that implements the v2
  session, prompt, wait, message and delete routes.
- The adapter was also verified against a live OpenCode **v2.2.0** server on
  `http://127.0.0.1:4096`, including server health, model listing and a completed prompt
  through a free OpenCode model. A manually started server that prints a password accepts
  Basic auth with the `opencode` username; the adapter tries Bearer first (for pairing
  tokens) and falls back to Basic once on an auth failure.
- The v2 MCP configuration shape follows the current OpenCode documentation:
  `mcp.servers.<name>` with `type: "local"`.
- A live OpenCode server is required to verify your particular model and installation. The
  adapter reports a clear network error when it cannot reach one.

Not claimed: that every OpenCode build exposes identical experimental routes. The HTTP API
is marked experimental by OpenCode, and the adapter is isolated so it can be updated
without touching the agent.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `opencode mcp list` shows nothing | Check the absolute path and that `packages/mcp/dist/index.js` exists |
| Tools connect but return `allowed roots` | Set `ANTISLOP_ALLOWED_ROOTS` to the workspace |
| OpenCode provider says the server is unreachable | Run `opencode serve`, check the port and URL |
| Session finishes with no text | Check the selected model and agent in OpenCode; the adapter reports this case |
| Tools seem to consume context | Use `codemode: false` or disable unused tools with OpenCode permissions |

OpenCode permissions can also restrict which AntiSlop tools are exposed. See the OpenCode MCP
documentation for permission actions.
