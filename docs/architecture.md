# Architecture

AntiSlop is a local-first monorepo. Every interface (dashboard, CLI, MCP) calls the same
core. The model is optional and can never be the only path to a useful answer.

## Package graph

```
                          ┌──────────────────┐
                          │   @antislop/core │
                          │ types · engine   │
                          │ direction · rules│
                          │ memory · inspect │
                          └───────┬──────────┘
                                  │
        ┌─────────────────┬───────┴────────┬─────────────────┐
        ▼                 ▼                ▼                 ▼
┌───────────────┐ ┌───────────────┐ ┌──────────────┐ ┌──────────────┐
│ @antislop/    │ │ @antislop/    │ │ @antislop/   │ │ @antislop/   │
│ providers     │ │ browser-qa    │ │ backend      │ │ mcp          │
│ adapters      │ │ Playwright    │ │ Express + SSE│ │ stdio tools  │
└───────────────┘ └───────────────┘ └──────┬───────┘ └──────────────┘
                                           │
                                    ┌──────▼───────┐
                                    │ @antislop/   │
                                    │ cli          │
                                    └──────┬───────┘
                                           │
                                    ┌──────▼───────┐
                                    │ @antislop/   │
                                    │ frontend     │
                                    └──────────────┘
```

`core` has no dependency on a provider, browser or HTTP framework. `providers` accepts the
`ChatProvider` interface declared in core. `browser-qa` returns core's `SlopFinding`
shape. `backend` and `mcp` are transport layers over the same functions. `cli` uses core
and browser QA directly and can launch the MCP server.

## Source layout

```
packages/core/src/
  types.ts                     shared data contracts
  intent.ts                    weighted intent classifier
  inspector.ts                 framework, components, routes, tokens
  design/
    fonts.ts                   curated font catalogue and Google Fonts URLs
    archetypes.ts              14 complete design directions
    direction.ts               industry inference, selection, scale, overrides
  rules/
    definitions.ts             31 rule definitions and severity weights
    scanner.ts                 static detectors and report scoring
  content/copy.ts              generic copy, proof and em dash audit
  design-system/
    schema.ts                  Zod schemas
    store.ts                   init, load, save, rules.md generation
    validate.ts                contrast, scale, spacing, radius and motion checks
  agent/
    plan.ts                    intent to tool and step plan
    prompt.ts                  system prompt and context assembly
    demo.ts                    deterministic demo responses
    engine.ts                  orchestration and streaming
packages/providers/src/
  openai.ts                    OpenAI, DeepSeek, custom, local OpenAI-compatible
  anthropic.ts                 Messages API with SSE
  gemini.ts                    generateContent and streamGenerateContent
  opencode.ts                  OpenCode v2 session adapter
  vision.ts                    optional screenshot critique
  registry.ts                  provider metadata, env resolution, factory
packages/browser-qa/src/
  dom.ts                       self-contained in-page DOM collector
  index.ts                     Playwright capture, findings, responsive report
packages/backend/src/
  app.ts                       routes, SSE, validation, static frontend
  env.ts                       documented environment
  store.ts                     settings and credentials (0600)
  runtime.ts                   provider resolution
  integrations.ts              client-specific snippets
packages/mcp/src/index.ts      eight MCP tools
packages/cli/src/index.ts      six commands plus helpers
```

## Request lifecycle

### Chat

1. The dashboard sends `POST /api/chat` and reads Server-Sent Events.
2. `classifyIntent` labels the message and records the signals and confidence.
3. If a project path is present, `inspectProject` walks code and style files, detects the
   framework, overlays workspace dependencies for monorepos, inventories components and
   routes, and reads tokens. For review, inspection or modification intents,
   `scanProject` runs the static rules.
4. `directionFor` either loads the project's stored system (through
   `directionFromDesignSystem`) or generates a new direction. A redesign request is the
   only time a new direction replaces the stored one, and applying it is a separate
   approved write.
5. `buildPlan` maps intent to tools and steps. The meta event is sent to the client.
6. If a provider is configured, the engine builds a system prompt with anti-slop rules,
   the project rules, the design system, the direction, findings and project inventory.
   The provider is streamed. Otherwise `buildDemoMarkdown` produces deterministic
   analysis.
7. The backend emits `meta`, `analysis`, `token`, `done` or `error`; it never emits a
   fabricated model response.

### Review

`POST /api/review` always runs the static scanner. If a URL is present and Playwright is
available, `reviewRendered` opens Chromium at desktop, tablet and mobile sizes, captures
JPEG evidence, collects DOM facts and converts them into findings. The static and rendered
reports remain separate because source intent and rendered reality are different evidence.

### MCP

The MCP process is independent and read-only. It calls the same core functions, enforces
`ANTISLOP_ALLOWED_ROOTS`, and returns JSON text in tool results. It does not proxy the HTTP
API, so it works without the dashboard running.

## Design intelligence

The direction engine is not a random theme picker. It has four stages:

1. **Brief reading.** Industry keywords, explicit hints, personality adjectives and
   audience phrases are extracted. Unknown briefs fall back to SaaS, with a clear signal.
2. **Candidate selection.** Each industry maps to one or more of 14 archetypes. Personality
   and keyword overlap re-rank candidates. A hash of the brief, seed and audience selects
   one deterministically, while `avoidDirections` prevents repeating recently used systems.
3. **Constraint overrides.** A requested video, photography, texture, gradient, solid,
   abstract or layered background is accepted, but the direction explains the cost and
   constrains the treatment. Explicit colour hints are applied one at a time; a requested
   purple becomes one accent on a neutral ground, not a purple-to-blue gradient.
4. **Token construction.** A modular scale is generated from base size and ratio, a
   hierarchy is measured in px, Google Fonts are assembled from real weights, and the
   result is converted into the project's `DesignSystem`.

Fourteen archetypes cover fintech, developer portfolios, luxury, SaaS, agencies, public
sector, healthcare, education, commerce, architecture, entertainment, wellness, technical
infrastructure and modernist catalogues. They deliberately do not share one palette or
font pairing. The example site uses `market-stall`. The AntiSlop dashboard deliberately uses a
Tkinter-inspired desktop workstation instead: grey chrome, bevels, a menu bar, notebook
tabs, a sessions tree and a status bar.

## Anti-slop engine

Rules are definitions, not bans. Each has a category, default severity, rationale, fix and
an `acceptable` field describing when the pattern can stay.

Detection works over source files with extensions for HTML, TSX, JSX, Vue, Svelte, Astro,
CSS, SCSS, Less and MDX. It skips `node_modules`, build output, symlinks, minified assets
and maps. The scanner:

- Reads class attributes and CSS declarations, not rendered text alone.
- Handles Tailwind class sequences and raw `linear-gradient(...)` values.
- Counts and contextualises repetition (one three-column grid is not flagged; two or more
  are).
- Requires decorative intent for icon findings (oversized icons or icons inside card
  tiles), so functional navigation icons are not noise.
- Ignores `backdrop-blur-none`, functional spinners and single optical spacing tweaks.
- Audits copy separately, because markup structure alone cannot judge language.
- Returns one aggregated finding per rule with the strongest evidence and occurrence count.

Scores subtract weighted severity with a small density multiplier, then clamp to 0–100.
A repository with no front-end source is **unscored** (`0`, with an explicit summary),
never given a false A.

Rendered rules cover overflow, tap targets, missing labels and alt text, focusable heading
order, measured contrast, tiny body text, backdrop blur, radius drift and typeface sprawl.
Static and rendered findings share the same `SlopFinding` contract.

## Design system memory

`.antislop/config.json` is the source of truth. `.antislop/rules.md` is the same policy in
plain Markdown for agents and humans. Both are written atomically through a temporary file
and rename.

```
config.json
  version, project
  agent: strictness, preservation, approval, file-modification policy
  design: direction, industry, audience, personality, avoid list
  review: ignore, include, maxFiles
  provider: default provider/model
  designSystem:
    colors, typography, spacing, radii, shadows, components
    motion, backgrounds, breakpoints
    history of applied directions
  history
```

Validation checks required semantic colours, hex format, six WCAG contrast pairs, type
hierarchy order, body size, scale ratio, spacing monotonicity, radius count, reduced-motion
rules, background allow-list, breakpoints, glow-like shadows and button height.

`directionFromDesignSystem` reconstructs a usable direction from stored tokens. This is how
follow-up work continues the project's system instead of inventing a parallel one.

## Provider abstraction

`ChatProvider` is intentionally small:

```ts
interface ChatProvider {
  readonly id: string;
  readonly model: string;
  complete(request: ModelRequest): Promise<ModelResult>;
  stream?(request, onToken): Promise<ModelResult>;
}
```

`ModelRequest` carries system, messages, model, temperature, max tokens and an abort
signal. Adapters translate the same request into chat completions, Messages or
generateContent. `registry.ts` maps environment variables and explicit settings to an
adapter. Adding a provider means one adapter file and one registry entry; the engine, CLI,
MCP and rules never change.

Keys live only on the server. The dashboard sends provider and model ids, never keys. The
backend resolves the stored or environment credential at request time. See
[Providers](providers.md).

## Browser QA

Playwright is an optional peer dependency, loaded dynamically so the application installs
and runs without Chromium. The DOM collector is a single self-contained function passed to
`page.evaluate`, so it cannot accidentally reference Node state. It computes:

- viewport and scroll width, overflow offenders,
- heading order and count,
- font families actually rendered,
- text elements with computed colours and effective backgrounds,
- WCAG contrast failures with measured ratios,
- tap target dimensions,
- images without alt and inputs without labels,
- animated elements, gradients, shadows, backdrop blur and radius distribution.

Screenshots are written to `.antislop/screenshots/<timestamp>/` and returned as data URLs
for the dashboard. They are gitignored.

## Security boundaries

| Boundary | Control |
| --- | --- |
| Browser to API | Zod validation, body limit, CORS allow-list, rate limit |
| API to filesystem | Allowed roots, `path.resolve`, symlink skipping, read caps |
| API to secrets | Credentials file mode 0600, no read endpoint, masked status |
| Agent to project writes | Explicit approval flag, writes limited to `.antislop` |
| Agent to shell | No shell execution anywhere in the product |
| Agent to provider | Server-side adapter, redacted errors, abort support |
| MCP to filesystem | Same allowed-roots check, read-only tools |

See [Security](security.md) for residual risks.

## Extension points

- **New provider:** add an adapter implementing `ChatProvider`, register it in
  `packages/providers/src/registry.ts`, add env documentation.
- **New rule:** add a definition in `rules/definitions.ts` and a detector in
  `rules/scanner.ts`. Detectors return a rule id, count and hit evidence.
- **New direction:** add an archetype to `design/archetypes.ts` with its own palette,
  fonts, layout, background, motion and anti-slop notes.
- **New MCP tool:** register it in `packages/mcp/src/index.ts`; return JSON text and never
  write without approval.
- **New client integration:** add snippets to `backend/src/integrations.ts` and test the
  actual transport before claiming support.

## Decisions and trade-offs

- **Heuristics before model calls.** Static analysis is fast, private and deterministic.
  The model adds judgement, not the only source of truth.
- **Read-only by default.** The dashboard and MCP cannot edit source. The CLI writes only
  plans and project memory. This is safer and easier to audit, at the cost of not being an
  autonomous code editor.
- **One direction per project.** The agent avoids inventing a new system each session.
  Alternatives are offered explicitly and applying one is an approved write.
- **Separate static and rendered evidence.** Combining them into one score would hide which
  claim came from source and which from pixels.
- **Explicit demo mode.** Hiding the missing provider would be easy and wrong. Every demo
  response says what produced it.

## Known limits

- Class and copy heuristics can misfire on heavily generated markup or unusual CSS
  pipelines. Findings include confidence and a request to confirm against the render.
- The scanner does not execute JavaScript frameworks; dynamic class composition may be
  invisible. Rendered review is the complement.
- Vision review is a single-screenshot critique, not a full visual regression system.
- OpenCode's v2 HTTP API is experimental; the adapter is isolated so changes are local.
- Session history is browser-local. The backend is stateless apart from settings and
  credentials.
