# Adding AntiSlop to an existing website

AntiSlop is designed to move into a repository you already have. It does not require a
rebuild, a component library or a migration. It adds project memory, a design direction and
a review gate that your coding assistant can call.

Supported out of the box: React, Next.js, Vue, Nuxt, Svelte, SvelteKit, Astro and plain
HTML/CSS. Static inspection also recognises Tailwind, CSS Modules, SCSS, styled-components,
Emotion, Chakra, MUI, Bootstrap, UnoCSS and CVA.

## The five minute setup

### 1. Initialise the project

From the AntiSlop checkout:

```sh
node packages/cli/dist/index.js init /path/to/your-site \
  --brief "What the site is for, who it serves, and how it should feel"
```

Or open the dashboard, go to **Project**, attach the directory, and initialise it. Both
paths create:

```
your-site/
  .antislop/
    config.json     # design system, agent policy, direction history
    rules.md        # the same policy in plain Markdown for agents
```

No source file is modified.

If the site lives outside the backend's allowed roots, set:

```sh
ANTISLOP_ALLOWED_ROOTS=/path/to/your-site
```

### 2. Check what AntiSlop found

```sh
node packages/cli/dist/index.js analyze /path/to/your-site
```

This prints the framework, styling layer, component count, routes, CSS variables, Tailwind
keys, font families and design system validation. If the framework is wrong, the path is
probably pointing at a monorepo root. Point it at the app package or keep the root and use
the workspace detection signal.

### 3. Connect your coding assistant

Use the **Integrations** page or one of these:

- [OpenCode](opencode.md): local MCP server under `mcp.servers`.
- [Claude Code](mcp.md): `.mcp.json`.
- [Cursor](mcp.md): `.cursor/mcp.json`.
- [Windsurf](mcp.md): `mcp_config.json`.
- Any agent without MCP: use the CLI and copy `.antislop/rules.md` into its instruction
  file.

The MCP server needs no key and is read-only.

### 4. Configure a provider only if you want model-written code

The dashboard **Settings** page accepts a provider, model, endpoint and key. Keys stay on the
backend. If no key is configured, everything still works in demo mode.

### 5. Ask the agent to do real work

Example prompts:

> Inspect this project and tell me what framework, styling layer and tokens it uses.

> Review the landing page and remove everything that looks AI-generated, but keep the
> existing structure and functionality.

> Build a pricing page that belongs to this design system. Use the stored tokens and do not
> introduce a new palette.

> Make the hero more editorial without changing the navigation or the checkout.

The assistant should call `inspect_project` first, then make the edit in your repository,
then call `detect_design_slop` or `review_ui`. AntiSlop does not perform the edit; your
coding assistant does, under its own permission model.

## Example: Next.js App Router

```
my-site/
  app/
    layout.tsx
    page.tsx
    pricing/page.tsx
  components/
    hero.tsx
    pricing-card.tsx
  styles/
    globals.css
  tailwind.config.ts
  .antislop/
    config.json
    rules.md
```

Suggested sequence inside your coding assistant:

1. Call `inspect_project` with the repository root.
2. Read `.antislop/rules.md`.
3. Implement the change in `app/` or `components/`, using the semantic tokens in
   `.antislop/config.json`.
4. Start the dev server.
5. Call `inspect_responsiveness` or `review_ui` with `http://localhost:3000`.
6. Fix the findings that are real. Document deliberate exceptions in `.antislop/rules.md`.

The agent should not replace your routing, data fetching, auth or state management. The
system prompt explicitly asks it to preserve existing functionality and architecture.

## Example: React + Vite

```
src/
  components/
  pages/
  styles.css
  App.tsx
.antislop/
```

The inspector recognises `src/components`, `src/pages`, CSS Modules, Tailwind and CSS custom
properties. Define tokens in your global stylesheet or Tailwind theme and mirror them in
`.antislop/config.json`; the rules file explains which token applies to which role.

## Example: Vue or Svelte

```
src/
  components/
  views/ or routes/
  assets/
.antislop/
```

The inspector counts `.vue` and `.svelte` files, detects SvelteKit and Nuxt, and reads
styles. The agent should use your existing single-file component conventions. AntiSlop does
not generate a parallel component system.

## Example: plain HTML/CSS

```
site/
  index.html
  about.html
  css/site.css
  .antislop/
```

Plain HTML is fully supported. `inspect_project` lists the HTML routes, `review_ui` can
render any local URL, and the rules file is still useful for a human designer or an agent
that edits HTML directly. This is the setup used by the example site.

## What AntiSlop will and will not do

| It will | It will not |
| --- | --- |
| Read framework, components, routes and tokens | Rebuild the site or migrate the stack |
| Generate a project-specific direction | Force one house style on every project |
| Propose file-level changes | Write source files from the dashboard or MCP |
| Review source and rendered output | Claim a screenshot was taken when Playwright is absent |
| Store a design system per project | Invent testimonials, statistics or customers |
| Explain every rejected pattern | Ban a pattern without context |

## Preserving the existing project

`.antislop/config.json` contains an agent policy:

```json
{
  "agent": {
    "strictness": "balanced",
    "preserveExistingDesign": true,
    "allowFileModification": false,
    "requireApproval": true
  }
}
```

The policy is injected into the system prompt and the generated rules. The default is to
preserve structure, tokens and component APIs. Change it deliberately in **Project → Agent
policy**.

## Working in a monorepo

Point AntiSlop at the app package when possible:

```sh
antislop analyze apps/web
```

If you point it at the root, it merges workspace dependencies for framework and styling
detection and reports the packages it found. Component inventories then include every
workspace, which is useful for a design audit but noisy for a single page.

## CI

A read-only policy gate:

```sh
antislop review . --fail-on high
```

A report artifact:

```sh
antislop review . --markdown > design-review.md
```

Do not run `init` in CI unless you intend to commit project memory. Do not put provider keys
in CI logs; the CLI review does not need them.

## Rollback

AntiSlop's writes are limited to `.antislop/`:

```sh
rm -rf .antislop
```

Removing that directory drops the saved direction and rules. It does not affect your site.
If you committed `.antislop/`, revert it like any other project file.

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Framework says `unknown` | Path points at a wrapper or an unusual build | Point at the app package; check `package.json` |
| No tokens found | Styles generated at runtime | Add semantic values to `.antislop/config.json` manually |
| Review finds nothing on a visually generic page | Source uses dynamic classes | Add a rendered URL for DOM evidence |
| Agent ignores the rules | Client does not read instructions | Use MCP or put the rules in its instruction file |
| Path not allowed | Outside allowed roots | Set `ANTISLOP_ALLOWED_ROOTS` and restart |
