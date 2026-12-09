# CLI guide

The CLI works inside any website repository. It detects the framework, components, styles
and tokens, runs the same rules and design intelligence as the dashboard, and writes only
inside `.antislop/` with approval.

Build it first:

```sh
npm run build -w @antislop/cli
node packages/cli/dist/index.js --help
```

Or from the repository root: `npm run cli -- --help`. After linking the workspace, the
binary is `antislop`.

## Commands

| Command | Purpose |
| --- | --- |
| `antislop init` | Create `.antislop/config.json` and `.antislop/rules.md` |
| `antislop analyze` | Framework, components, routes, tokens and validation |
| `antislop review` | Static anti-slop report, optional rendered review |
| `antislop improve` | Prioritised plan written to `.antislop/improvements.md` |
| `antislop rules` | Print or regenerate the project rules |
| `antislop directions` | List direction archetype ids |
| `antislop mcp` | Run the MCP server over stdio |

Every command accepts an optional project path, defaulting to `.`, and most accept
`--json` for automation.

## `init`

```sh
antislop init /path/to/site \
  --brief "A treasury dashboard for finance teams evaluating risk"
```

| Option | Effect |
| --- | --- |
| `--name <name>` | Project name stored in rules and config |
| `--brief <text>` | Purpose, audience, industry and personality |
| `--industry <text>` | Industry hint, for example `fintech` |
| `--direction <id>` | Force an archetype; see `antislop directions` |
| `--force` | Replace an existing design system |
| `--yes` | Approve the write without a prompt |
| `--json` | Print machine-readable output |

The command inspects the project first and passes its framework to the config. If a config
already exists, it prints the existing direction and exits without writing unless `--force`
is set.

Interactive terminals ask for approval. Non-interactive runs require `--yes`, otherwise the
command exits with code 1. It writes only:

```
.antislop/config.json
.antislop/rules.md
```

No source file is touched.

## `analyze`

```sh
antislop analyze
antislop analyze . --json
```

Reports:

- framework and version, TypeScript, package manager,
- styling layer, component count, detected routes,
- CSS variables, Tailwind colour/font/radius keys, font families,
- configured direction and agent policy,
- design system validation with contrast failures,
- warnings about partial inventories or missing styles.

`--json` returns the full `ProjectProfile`, config summary, design system and validation.

## `review`

```sh
antislop review
antislop review /path/to/site --url http://localhost:3000 --all
antislop review --markdown > review.md
antislop review --json
```

| Option | Effect |
| --- | --- |
| `--url <url>` | Enable rendered review through Playwright |
| `--all` | Show every finding instead of the first ten |
| `--markdown` | Print the full Markdown report |
| `--no-screenshots` | Skip screenshot capture for the URL pass |
| `--fail-on <severity>` | Exit 1 when findings at or above the severity exist |
| `--json` | Return `{ review, browser, browserError }` |

The static pass always runs. If no front-end source is found, the report is explicitly
unscored instead of claiming an A. If Playwright or Chromium is missing, the static report
still succeeds and a warning explains the rendered skip.

Exit code is `0` unless `--fail-on` matches or an error occurs.

Screenshots are written to `.antislop/screenshots/<timestamp>/` and are gitignored.

## `improve`

```sh
antislop improve
antislop improve --yes
antislop improve --yes --write-rules
```

Builds a Markdown plan from the current findings and direction:

- priority fixes with rule id, location, why and fix,
- direction guardrails (background, palette, type, motion, radius),
- what must be preserved,
- the next command to re-review.

Without `--yes`, it prints the plan and writes nothing. With `--yes`, it writes only
`.antislop/improvements.md`. `--write-rules` also regenerates `.antislop/rules.md` from the
stored config. Source files are never edited.

## `rules`

```sh
antislop rules
antislop rules --json
antislop rules --write --yes
```

Prints `.antislop/rules.md`. If no config exists, it previews generated rules and says so.
`--write` requires an existing config and approval. It rewrites only `rules.md`.

## `directions`

```sh
antislop directions
antislop directions --json
```

Prints the 14 archetype ids and names. Use an id with `init --direction`.

## `mcp`

```sh
antislop mcp
```

Starts the MCP server on stdio. Nothing is printed to stdout except the protocol. Use this
from a client configuration, or point the client at
`packages/mcp/dist/index.js` directly. See [MCP](mcp.md).

## Examples

### Review before and after a change

```sh
antislop review . --markdown > before-review.md
# implement a section using .antislop/rules.md
antislop review . --url http://localhost:3000 --markdown > after-review.md
```

### Fail CI on high-impact findings

```sh
antislop review . --fail-on high
```

Exit code 1 means at least one critical or high finding exists. This is a policy gate, not a
verdict on design quality; configure the threshold intentionally.

### Machine-readable inventory

```sh
antislop analyze . --json | jq '.project.framework, .validation.valid'
```

### A forced direction

```sh
antislop directions
antislop init . --direction editorial-ledger --brief "A fintech ledger for operators"
```

## Framework detection

The inspector reads `package.json`, workspace manifests, config files and source
extensions. It recognises:

- Next.js, React, Vue, Nuxt, Svelte, SvelteKit, Astro and static HTML,
- Tailwind CSS, CSS Modules, SCSS, styled-components, Emotion, Chakra, MUI, Bootstrap,
  UnoCSS, CVA and plain CSS,
- TypeScript, package manager lockfiles, app/pages/routes directories,
- Tailwind theme keys and CSS custom properties.

Monorepo roots merge workspace dependencies, so a root with `packages/web` that depends on
React and Tailwind is still recognised. The signal list says that it is a monorepo.

## Safety

- The CLI is local and runs with your user permissions. It can read any path you give it.
- Writes require `--yes` or an interactive `y`.
- Writes are limited to `.antislop/`.
- No shell command is executed.
- No provider key is read or written by `init`, `analyze`, `review`, `improve` or `rules`.
  Those commands are entirely local. `mcp` is read-only too.

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Success |
| `1` | Error, cancelled approval, or `--fail-on` threshold reached |

## Troubleshooting

- **`Unknown direction`** run `antislop directions` and use the exact id.
- **`No .antislop/config.json`** run `antislop init` first.
- **Browser review skipped** install Playwright and Chromium, then retry.
- **A rule misfires** open the finding, confirm it against the rendered page, and document a
  deliberate exception in `.antislop/rules.md`. The engine flags patterns, not intent.
