# Installation

## Requirements

- Node.js **20.19 or newer** (24.x is used in development).
- npm 10 or newer. The repository uses npm workspaces.
- Optional: a Chromium binary through Playwright for rendered reviews.
- Optional: a running OpenCode server if you want OpenCode to execute model calls.

Nothing else is required. A model provider is optional.

## Install and run

```sh
git clone <your-fork-or-copy> antislop
cd antislop
npm install
npm run dev
```

`npm run dev` builds the shared libraries first, then starts:

| Service | URL |
| --- | --- |
| Dashboard | <http://localhost:5319> |
| API | <http://127.0.0.1:4319> |

The Vite dev server proxies `/api` to the backend. Do not open the dashboard from a
different hostname unless you also update `ANTISLOP_CORS_ORIGINS`.

Production:

```sh
npm run build
npm start
```

If `packages/frontend/dist/index.html` exists, the backend serves the dashboard and the
API on one origin at <http://127.0.0.1:4319>.

## First run

1. Open the dashboard.
2. The provider bar says **Demo**. That is expected and fully functional.
3. Go to **Project**, attach a directory inside an allowed root, and inspect it.
4. Ask a question in **Workspace**. A demo response explains what it is.
5. To use a model, open **Settings**, choose a provider, enter the model id and a
   server-side key, and save.

For a project outside this repository, either start the backend from that project's parent
or set `ANTISLOP_ALLOWED_ROOTS`.

```sh
ANTISLOP_ALLOWED_ROOTS="/home/me/work:/home/me/clients" npm run dev
```

Paths are separated by `:` on Unix and `,` on Windows. Each entry must be absolute.
Symlinked directories are skipped during traversal.

## Optional browser QA

Playwright is an optional peer dependency and is not installed by default.

```sh
npm install playwright
npx playwright install chromium
```

Verify:

```sh
curl http://127.0.0.1:4319/api/health
# "browser": { "available": true, ... }
```

If Playwright is installed but Chromium is missing, the health endpoint explains the exact
command to run. In containers that block the Chromium sandbox, set:

```sh
ANTISLOP_CHROMIUM_NO_SANDBOX=1
```

This weakens browser isolation. Use it only in a trusted local environment.

## The example site

```sh
# serve the improved page
cd examples/example-site/after
python3 -m http.server 8099

# in another terminal, from the repository root
node packages/cli/dist/index.js review examples/example-site/after \
  --url http://127.0.0.1:8099/ --all
```

The before and after pages are described in
[`examples/example-site/README.md`](../examples/example-site/README.md).

## CLI without a global install

The CLI is built to `packages/cli/dist/index.js`:

```sh
node packages/cli/dist/index.js directions
node packages/cli/dist/index.js analyze /path/to/project
node packages/cli/dist/index.js review /path/to/project --url http://localhost:3000
```

From npm scripts:

```sh
npm run cli -- review . --all
```

Package managers can link it:

```sh
npm link --workspace @antislop/cli
antislop --help
```

## MCP without installing anything globally

Point any stdio MCP client at:

```sh
node /absolute/path/to/antislop/packages/mcp/dist/index.js
```

The dashboard **Integrations** page prints the exact path for this installation. It also
generates configuration for OpenCode, Claude Code, Cursor, Windsurf and a generic
instructions file.

## Environment

Copy the example file and edit it:

```sh
cp .env.example .env
```

The backend loads `.env` from the current directory and from the repository root. APIs keys
in `.env` are server-side only. The dashboard never receives them.

| Variable | Purpose |
| --- | --- |
| `ANTISLOP_PORT` | API port, default `4319` |
| `ANTISLOP_HOST` | Bind address, default `127.0.0.1` |
| `ANTISLOP_ALLOWED_ROOTS` | Allowed project directories |
| `ANTISLOP_PROVIDER` | `demo`, `opencode`, `openai`, `anthropic`, `deepseek`, `gemini`, `custom` |
| `ANTISLOP_MODEL` | Model id for the default provider |
| `ANTISLOP_OPENAI_API_KEY` | Server-side OpenAI or compatible key |
| `ANTISLOP_OPENAI_BASE_URL` | Optional endpoint override |
| `ANTISLOP_ANTHROPIC_API_KEY` | Server-side Anthropic key |
| `ANTISLOP_DEEPSEEK_API_KEY` | Server-side DeepSeek key |
| `ANTISLOP_GEMINI_API_KEY` | Server-side Gemini key |
| `ANTISLOP_CUSTOM_API_KEY` | Optional key for a custom endpoint |
| `ANTISLOP_CUSTOM_BASE_URL` | Custom OpenAI-compatible endpoint |
| `ANTISLOP_OPENCODE_URL` | OpenCode server, default `http://127.0.0.1:4096` |
| `ANTISLOP_OPENCODE_DIRECTORY` | Directory used for OpenCode sessions |
| `ANTISLOP_BROWSER_QA` | Set to `0` to disable Playwright entirely |
| `ANTISLOP_VISION_PROVIDER` | `openai`, `anthropic`, `gemini` or `none` |
| `ANTISLOP_VISION_MODEL` | Vision model id |
| `ANTISLOP_HOME` | Settings and credentials directory, default `~/.antislop` |
| `ANTISLOP_CORS_ORIGINS` | Extra comma-separated origins |
| `ANTISLOP_CHROMIUM_NO_SANDBOX` | Set to `1` only in trusted containers |
| `ANTISLOP_MCP_COMMAND` | Override the printed MCP launch command |
| `ANTISLOP_CLI_COMMAND` | Override the printed CLI launch command |

Stored dashboard settings take precedence over these defaults for provider and model.
Credentials saved in the dashboard are written to `~/.antislop/credentials.json` with mode
`0600`; environment keys are used as a fallback. Do not commit `.env` or the credentials
file.

## Troubleshooting

### `EADDRINUSE`

Another process owns port 4319 or 5319.

```sh
lsof -i :4319
ANTISLOP_PORT=4320 npm run dev
```

The Vite proxy uses `ANTISLOP_API_URL` (default `http://127.0.0.1:4319`). Set it to match a
custom port.

### `path_not_allowed`

The project path is outside `ANTISLOP_ALLOWED_ROOTS`. Set the variable, restart the
backend, and try again. The dashboard shows the current roots in **Settings**.

### Browser QA says Playwright is missing

```sh
npm install playwright
npx playwright install chromium
```

`playwright-core` alone is not enough unless you provide a browser executable.

### Provider returns 401 or 403

The key is invalid, lacks access to the model, or was saved for a different provider.
Open **Settings**, confirm the provider selected in the form, and re-enter the key. Error
messages are redacted before they reach the browser.

### A model id is rejected

AntiSlop does not hardcode model names. Use the exact id the provider exposes. For a
custom endpoint, `GET /v1/models` usually lists them. For OpenCode, run:

```sh
curl http://127.0.0.1:4096/api/model
```

### OpenCode cannot be reached

Start the server in the project you want OpenCode to see:

```sh
cd /path/to/project
opencode serve
```

The default URL is `http://127.0.0.1:4096`. If OpenCode requires a password or token, put it
in the provider key field; the adapter sends it as a bearer token.

### The dashboard cannot reach the API

Run the backend (`npm run dev` or `npm start`), then reload. The dashboard shows a
dedicated offline screen rather than pretending state exists.

### `crypto.randomUUID is not a function`

The browser is too old for the dashboard's session ids. Use a current Chrome, Firefox,
Safari or Edge.

### Tests fail before the CLI is built

CLI integration tests skip when `packages/cli/dist/index.js` is missing. Run the full build
first:

```sh
npm run build
npm test
```

## Uninstall

Stop the server, then remove the repository. Settings and credentials live outside it:

```sh
rm -rf ~/.antislop
```

Remove `.antislop/` from a project only if you no longer want its design system.
