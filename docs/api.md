# HTTP API reference

Base URL: `http://127.0.0.1:4319`. There is no authentication in the local build. Bind to
loopback or put a proxy in front before exposing it.

All request bodies are JSON and limited to 300 KB. Errors use a consistent shape:

```json
{
  "error": {
    "code": "validation_error",
    "message": "The request contains invalid fields.",
    "detail": "message: too small"
  }
}
```

Codes include `validation_error`, `path_not_allowed`, `not_found`, `approval_required`,
`config_error`, `provider_config`, `provider_auth`, `provider_rate_limit`, `browser_unavailable`,
`rate_limited` and `server_error`.

## Health and configuration

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Version, demo status, browser availability, allowed roots |
| `GET` | `/api/providers` | Provider metadata and configured status |
| `GET` | `/api/config` | Settings, credential status, browser, paths |
| `PUT` | `/api/config` | Save provider, model, endpoint, key, temperature, vision |
| `DELETE` | `/api/config/credentials/:provider` | Remove a stored key |

`PUT /api/config` accepts:

```json
{
  "provider": "openai",
  "model": "gpt-4.1",
  "baseUrl": "https://api.openai.com/v1",
  "apiKey": "sk-...",
  "temperature": 0.65,
  "maxTokens": 2600,
  "opencode": { "serverUrl": "http://127.0.0.1:4096" },
  "vision": { "provider": "openai", "model": "gpt-4.1" }
}
```

`apiKey` and `baseUrl` may be `null` to clear. Secrets are never returned. `GET /api/config`
returns `hasKey` booleans and sources only.

## Projects

| Method | Route | Body |
| --- | --- | --- |
| `POST` | `/api/projects/inspect` | `{ path, review?: boolean }` |
| `POST` | `/api/projects/init` | `{ path, brief?, industry?, directionId?, name?, force?, approved: true }` |
| `GET` | `/api/projects/config?path=` | none |
| `PUT` | `/api/projects/config` | `{ path, approved: true, agent?, design?, review? }` |
| `PUT` | `/api/projects/rules` | `{ path, approved: true, content? }` |
| `POST` | `/api/projects/validate` | `{ path }` |
| `GET` | `/api/projects/recent` | none |

`init`, config updates, rules writes and applying a direction require `approved: true`.
They write only under `.antislop/`.

Inspection returns:

```json
{
  "project": { "name": "...", "framework": "nextjs", "components": [], "tokens": {} },
  "projectMarkdown": "...",
  "config": { "project": {}, "agent": {}, "design": {}, "designSystem": {}, "rules": "..." },
  "configError": null,
  "validation": { "valid": true, "issues": [], "stats": {} },
  "validationMarkdown": "...",
  "review": null
}
```

## Direction

| Method | Route | Body |
| --- | --- | --- |
| `GET` | `/api/directions` | none |
| `POST` | `/api/direction` | `{ brief, industry?, audience?, personality?, requirements?, avoidDirections?, count?, path?, apply?, approved? }` |
| `POST` | `/api/classify` | `{ message }` |

`apply: true` requires a project path and `approved: true`. Without it, the route is a pure
generator and returns the direction, alternatives, design system and Markdown.

## Review

| Method | Route | Body |
| --- | --- | --- |
| `POST` | `/api/review` | `{ path, url?, includeScreenshots?, fullPage? }` |
| `POST` | `/api/responsive` | `{ url, path?, viewports? }` |
| `POST` | `/api/vision` | `{ url, path?, provider?, model?, prompt?, viewport? }` |

`/api/review` always returns a static `review`. When a URL is present, it adds a `browser`
report or a `browserError`. It does not fail the static review because Chromium is missing.

`/api/responsive` and `/api/vision` require Playwright. Vision additionally requires a
configured vision provider.

## Chat (SSE)

`POST /api/chat` returns `text/event-stream`. Body:

```json
{
  "message": "Review this project",
  "history": [{ "role": "user", "content": "..." }],
  "projectPath": "/absolute/path",
  "provider": "demo",
  "model": "",
  "temperature": 0.65,
  "maxTokens": 2600
}
```

The provider key is resolved on the server; do not send keys in this body.

Events:

| Event | Data |
| --- | --- |
| `meta` | Mode, intent, confidence, signals, plan, provider, model |
| `analysis` | Project summary, direction summary, review score and findings |
| `token` | `{ "text": "..." }` |
| `done` | Mode, intent, plan, provider, model, usage, direction id, review summary |
| `error` | `{ code, message, hint? }` |

The stream always ends. A client disconnect aborts the provider request.

## Integrations

`GET /api/integrations` returns generated client snippets, the MCP server path, the CLI path
and the eight tool names. The server does not store these snippets; they are assembled from
the current installation paths.

## Rate limits

Approximate per-IP limits:

- `/api/chat`: 30 requests per minute.
- Other API routes: 180 requests per minute.

The limiter is in-memory and per process. It is a guardrail for a local tool, not a
production gateway.
