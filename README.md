# AntiSlop

**A provider-agnostic design intelligence agent for AI coding assistants.** It reads an
existing project, argues for a specific visual direction, and flags the patterns that
make a site look machine-generated. It is not a UI library, a template generator or a
prompt collection.

AntiSlop runs as a local workspace, an HTTP API, an MCP server and a CLI. It works inside
React, Next.js, Vue, Nuxt, Svelte, SvelteKit, Astro and plain HTML/CSS projects without
rebuilding them. The dashboard is deliberately a Tkinter-style desktop workbench: grey
chrome, bevels, a menu bar, notebook tabs, a sessions tree and a status bar.

```
┌──────────────────────────────────────────────────────────────────────────┐
│ dashboard (React/Vite)    CLI (antislop)    MCP client (OpenCode, etc.)  │
│            │                    │                     │                 │
│            └────────────┬───────┴──────────┬──────────┘                 │
│                         ▼                  ▼                            │
│                  backend HTTP API      MCP server                       │
│                         │                  │                            │
│                         └────────┬─────────┘                            │
│                                  ▼                                      │
│                    core agent engine + design intelligence              │
│                    rules engine · inspector · memory · browser QA       │
│                                  │                                      │
│                    provider adapters (server-side only)                 │
│          OpenCode · OpenAI-compatible · Anthropic · DeepSeek · Gemini    │
│                         · custom endpoints · demo                       │
└──────────────────────────────────────────────────────────────────────────┘
```

## What it does

- **Takes any instruction.** Build, redesign, review, inspect, advise, experiment. Intent
  is classified as advice, code generation, project inspection or modification, then the
  answer and tools change accordingly.
- **Develops a direction, not a default.** Palette roles, a modular type scale, layout
  principles, a background decision, motion policy, imagery, copy voice and explicit
  anti-slop guardrails are derived from the brief, industry, audience and personality.
- **Keeps a design system per project.** Palette, type scale, spacing, radii, shadows,
  component rules, motion, background rules and breakpoints live in
  `.antislop/config.json`. A human-readable `.antislop/rules.md` travels with the repo.
- **Reviews source and rendered output.** Static rules catch generic AI patterns. An
  optional Playwright pass measures real pages at desktop, tablet and mobile widths,
  capturing screenshots, overflow, contrast, touch targets and DOM facts.
- **Explains every rejection.** A pattern is only a finding when it is inappropriate,
  repetitive or contrary to the direction. Each finding includes evidence, why it
  matters, the smallest effective fix, and the contexts where the pattern is legitimate.
- **Never invents proof.** Copy review flags generic claims, unverified statistics,
  placeholder testimonials and em dash overuse. The agent is instructed never to
  fabricate customers, quotes or metrics.
- **Works without a model.** With no API key, every feature runs in a clearly labelled
  demo mode backed by the deterministic design, inspection and rules engines. It is real
  analysis, not a simulated model response.

## Quick start

Requirements: Node.js **20.19+** and npm.

```sh
npm install
npm run dev
```

- Dashboard: <http://localhost:5319>
- API: <http://localhost:4319>

The dashboard proxies `/api` to the backend. Vite and the API run together.

Production build:

```sh
npm run build
npm start
# dashboard and API on http://127.0.0.1:4319
```

The backend serves `packages/frontend/dist` when it exists.

### Use it on an existing project

1. Open **Project** in the dashboard, attach a directory, and initialise AntiSlop.
2. Ask anything in **Workspace**, for example:
   `Review this project and remove everything that looks AI-generated.`
3. Run **Review** with the project path, and optionally a running URL.
4. Connect **Integrations** so your coding assistant can call the same tools.

Or from a terminal:

```sh
antislop init --brief "A treasury dashboard for finance teams"
antislop review --url http://localhost:3000
antislop improve --yes
```

The CLI binary is `packages/cli/dist/index.js` in this repository, exposed as `antislop`
when the package is installed or linked.

## Demo mode

There is no fake model call. If no provider is configured, `runAgent` bypasses the
provider layer and builds an answer from:

- the project inspector (framework, styling, components, routes, tokens),
- the design direction generator,
- the anti-slop rules engine,
- the copy audit.

Every demo answer begins with a visible note that says so. The dashboard marks the
provider as **Demo**, and the MCP server returns the same deterministic analysis. Add a
provider key when you want model-written code and critique.

## Integrations

| Integration | Mechanism | What is implemented |
| --- | --- | --- |
| Project config | `.antislop/config.json` + `.antislop/rules.md` | Generated, validated, versioned, human-readable |
| MCP server | stdio, `@modelcontextprotocol/sdk` | 8 read-only tools, tested with an MCP client |
| CLI | `antislop init \| analyze \| review \| improve \| rules \| mcp` | Framework inspection, reviews, safe writes, JSON output |
| OpenCode | v2 `mcp.servers` local server + `AGENTS.md` | Config generated; OpenCode can also be the model provider |
| Claude Code | `.mcp.json` + `CLAUDE.md` | Config generated; MCP is the transport |
| Cursor | `.cursor/mcp.json` + `.cursor/rules` | Config generated; verify MCP support in your version |
| Windsurf | `mcp_config.json` + `.windsurf/rules` | Config generated; verify the MCP file path |
| Other agents | CLI + project instructions | No MCP compatibility claimed without stdio support |

Compatibility is stated, not assumed. The MCP transport is real stdio and was verified
with an MCP client. The instructions files are adapters for clients that do not expose
MCP, not a promise that a client enforces them at tool level.

## MCP tools

| Tool | Purpose |
| --- | --- |
| `analyze_design` | Project or URL context, score, findings and a direction in one call |
| `generate_design_direction` | Palette, type scale, layout, background, motion, guardrails |
| `inspect_project` | Framework, components, routes, tokens, validation. Read-only |
| `review_ui` | Static rules plus optional rendered screenshots at three widths |
| `detect_design_slop` | Only the tracked generic patterns, with evidence and a fix |
| `recommend_improvements` | A prioritised plan grounded in existing tokens |
| `validate_design_system` | Contrast, scale, spacing, radii and breakpoint checks |
| `inspect_responsiveness` | Overflow and touch-target checks per viewport |

All tools are read-only. `generate_design_direction` can apply a direction only when the
caller passes `apply: true` **and** `approved: true`.

## Packages

| Package | Responsibility |
| --- | --- |
| `packages/core` | Types, intent classification, design intelligence, rules, inspector, memory, agent orchestration |
| `packages/providers` | Provider adapters: OpenCode, OpenAI-compatible, Anthropic, Gemini, vision |
| `packages/browser-qa` | Playwright capture, DOM facts, viewport and accessibility checks |
| `packages/backend` | Express API, SSE chat, provider configuration, project routes, secret storage |
| `packages/mcp` | MCP stdio server with eight tools |
| `packages/cli` | Project inspection, review, improvements and MCP launcher |
| `packages/frontend` | React/Vite/Tailwind dashboard, styled as a Tkinter-inspired desktop workstation |
| `examples/example-site` | A deliberately generic page and its improved counterpart |
| `tests` | Unit and integration tests |

## Documentation

- [Architecture](docs/architecture.md)
- [Installation](docs/install.md)
- [Provider configuration](docs/providers.md)
- [OpenCode integration](docs/opencode.md)
- [MCP server and client examples](docs/mcp.md)
- [CLI guide](docs/cli.md)
- [Adding AntiSlop to an existing website](docs/website-integration.md)
- [Design intelligence and the anti-slop engine](docs/design-intelligence.md)
- [Security model](docs/security.md)
- [HTTP API](docs/api.md)
- [Deploy on Oracle Cloud](docs/oracle.md)
- [Environment variables](.env.example)

## Example

`examples/example-site` contains a generic SaaS landing page (`before/`) and a deliberate
coffee roaster site (`after/`) with its own design system. The before page scores 0/100
with 1 critical and 6 high findings. The after page scores 100/100, with a clean rendered
pass at 1440, 834 and 390px. See the [example README](examples/example-site/README.md).

The clean score is not presented as proof of good design. It means the tracked generic
patterns are absent. The value is the direction, the written system and the evidence.

## Tests

```sh
npm run build     # required before CLI integration tests
npm test          # vitest: 73 unit and integration tests
npm run typecheck
```

Coverage includes intent classification, direction generation, copy audits, the scanner,
project inspection, design system storage and contrast validation, provider adapters
against mock HTTP servers (including streaming), the HTTP API with SSE, the MCP server
over an in-memory transport, and the built CLI.

Playwright tests are optional: browser QA tests validate URL safety and availability
without requiring Chromium. Install it to use rendered review:

```sh
npm install playwright
npx playwright install chromium
```

## Security

- API keys are accepted only by the backend, stored in `~/.antislop/credentials.json`
  with mode `0600`, never returned to the browser, and redacted from errors.
- Project paths must resolve inside `ANTISLOP_ALLOWED_ROOTS`; traversal is rejected.
- No arbitrary shell execution. The only process launched is Chromium for opted-in
  browser QA.
- File writes require an explicit approval flag and are limited to `.antislop/`.
  The MCP server and dashboard are read-only for project source.
- CORS is limited to loopback origins by default; request bodies are size-limited and
  validated with Zod; a small in-memory rate limit protects the API.
- Rendering an arbitrary URL can reach internal services. That is a local developer
  tool risk; see [Security](docs/security.md) before exposing the backend.

## Known limits

- Static rules are heuristic. They can miss visual problems and can flag an intentional
  choice. Every finding must be confirmed against the rendered page.
- Vision review is optional and requires a vision-capable provider. It is never used to
  invent product facts.
- Playwright is an optional peer dependency. Rendered checks return a clear error when
  Chromium is missing.
- OpenCode provider mode requires a running OpenCode server and uses its v2 HTTP API. If
  the API changes, the adapter may need updating.
- The dashboard stores session history in the browser. It is not a multi-user service.

## License

MIT. See `package.json` and the package manifests.
