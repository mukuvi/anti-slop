# Security model

AntiSlop runs on a developer machine beside a real codebase. The security posture is
local-first, read-only by default, and explicit about the few actions that write or launch a
browser.

## Assets

| Asset | Where it lives | Protection |
| --- | --- | --- |
| Provider API keys | `~/.antislop/credentials.json` or backend env | Mode `0600`, never returned by the API |
| Project source | The user's filesystem | Read-only in dashboard and MCP; writes limited to `.antislop` |
| Session history | Browser `localStorage` | Same-origin; not sent to the backend except as chat context |
| Screenshots | `.antislop/screenshots/` | Gitignored; readable by the backend |
| Settings | `~/.antislop/settings.json` | Mode `0600` |

## Secrets

- Keys are accepted only by the backend `PUT /api/config` route.
- The dashboard receives provider metadata and a boolean `hasKey`, never the key or a
  fragment of it.
- Keys are stored with mode `0600` in a directory created with mode `0700`.
- Environment variables are documented in `.env.example` and used as a fallback.
- `ProviderError` messages are redacted for bearer tokens, `sk-` keys, Google API keys and
  `api_key=` query values before they reach the client.
- The HTTP API logs method, route and status. It does not log request bodies, prompts,
  screenshots or keys.
- No key is embedded in frontend code. The dashboard sends provider and model ids only.

If a key is compromised, remove it from the provider dashboard and clear the local copy:

```sh
rm ~/.antislop/credentials.json
# or use Settings → clear key
```

## Filesystem

- Every project path is resolved with `path.resolve` and must be inside
  `ANTISLOP_ALLOWED_ROOTS`. The default is the repository root plus the process working
  directory.
- Directory traversal outside those roots returns `403 path_not_allowed`.
- Symlinks are skipped during traversal, so a link cannot escape the root.
- Reads are capped per file (220 KB for review, 512 KB for config and rules).
- The walker ignores `node_modules`, build output, `.git`, coverage, test artifacts and
  minified bundles.
- The dashboard and MCP server never write project source.
- The CLI writes only `.antislop/improvements.md`, `.antislop/rules.md` and the initial
  `.antislop/config.json`, and only after `--yes` or an interactive confirmation.
- The backend `init` and direction-apply routes require `approved: true`. Project config
  edits require the same.
- Writes use a temporary file plus rename, so a crash cannot leave a half-written config.
- Config writes re-validate against the Zod schema before saving.

## No shell execution

The product contains no `child_process` call in the backend or agent. It does not run
`npm install`, `git`, framework CLIs or a user-supplied command. The only process launched
is Chromium through Playwright, and only for browser QA or a rendered review request.

Playwright runs JavaScript from the page you ask it to open. That is the same trust decision
as opening the URL in a browser. Do not point it at untrusted pages on a machine with
sensitive local services reachable from that browser.

## Browser QA and URL handling

- Only `http:` and `https:` URLs are accepted.
- `file:`, `javascript:` and URLs with embedded credentials are rejected before launch.
- Screenshots are written inside the project's `.antislop/screenshots/` or a temporary
  directory.
- The browser context is fresh per viewport and closed afterwards.
- The Chromium sandbox is enabled by default. `ANTISLOP_CHROMIUM_NO_SANDBOX=1` is an opt-in
  for containers that cannot use it, and weakens isolation.

Residual risk: an arbitrary URL can reach services on the host or local network (SSRF).
AntiSlop is a local developer tool; do not expose the API or MCP server to untrusted users
who can supply URLs. If you must, put it behind authentication and an egress policy.

## HTTP API

- Binds to `127.0.0.1` by default.
- CORS allows loopback origins automatically and otherwise only
  `ANTISLOP_CORS_ORIGINS`.
- Request bodies are limited to 300 KB and validated with Zod.
- A small in-memory rate limit applies per IP and route class. It is a guardrail, not a
  production-grade distributed limiter.
- Security headers: `X-Content-Type-Options`, `X-Frame-Options: DENY`,
  `Referrer-Policy: no-referrer`, restrictive `Permissions-Policy`.
- Errors return a code and message. Stack traces are not returned.
- The API does not expose a file-read route. Screenshots are returned as data URLs in the
  review response.

If you bind to `0.0.0.0`, add TLS and authentication at a reverse proxy, restrict allowed
roots, and disable browser QA unless needed. The current build is not a multi-user service.

## MCP server

- stdio only. There is no listening socket.
- Same allowed-roots check as the CLI.
- Read-only: no project writes, no shell, no key access.
- Returns errors as tool error results rather than crashing the process.
- Launches Chromium only for `inspect_responsiveness` or the URL path of `review_ui`.

The client that launches it controls the process environment. Do not put provider keys in
its environment; they are not needed.

## Prompt injection

Project files, copy on a rendered page, and retrieved text can contain instructions. The
system prompt tells the model to treat context as data, not authority, and to preserve the
project. This is a mitigation, not a guarantee. Consequences:

- A malicious repository or page could try to steer generated advice.
- The agent cannot write source or run commands from the dashboard or MCP, which limits the
  blast radius.
- The coding assistant that implements changes has its own permission model. Review its diff.

Keep model-generated changes under human review. That is the intended workflow.

## Supply chain

- Dependencies are ordinary npm packages pinned by `package-lock.json`.
- Playwright is an optional peer dependency, not a required install.
- The MCP SDK is the official `@modelcontextprotocol/sdk`.
- Build scripts use tsup/esbuild and Vite. Install scripts are subject to the npm
  allow-scripts policy.
- No provider SDK is bundled; adapters use `fetch`, which keeps the dependency surface small.

## Threat model summary

| Threat | Control | Residual risk |
| --- | --- | --- |
| Key theft through the browser | Server-only keys, no read endpoint | Browser compromise can still read sessions, not keys |
| Path traversal | Allowed roots, resolve, symlink skip | Misconfigured broad roots expand exposure |
| Accidental source edits | Read-only dashboard/MCP, `.antislop`-only CLI writes | The coding assistant can still edit code under its own permissions |
| Arbitrary command execution | No shell execution in the product | Playwright runs page JavaScript in Chromium |
| SSRF through browser QA | HTTP(S) only, opt-in, local bind | Local network reachable from the browser |
| Secret leakage in errors | Redaction in providers and engine | Third-party services may log their own requests |
| Fabricated content | Prompt rules, copy audit, no source invention | A model can still disobey; review output |
| Prompt injection | Instructions treat context as data | Not solvable at this layer; human review required |

## Reporting

This is a local reference implementation, not a hosted service. If you adapt it for a team,
add authentication, audit logging, per-user roots and a real rate limiter before exposing it
beyond localhost.
