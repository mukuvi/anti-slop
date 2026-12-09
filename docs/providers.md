# Provider configuration

AntiSlop never depends on a single model vendor. The core agent talks to a small
`ChatProvider` interface; each adapter translates that request into one provider's wire
format. No model id is hardcoded.

## Resolution order

For a chat request, the backend resolves a provider in this order:

1. Provider and model sent by the dashboard or CLI for this request.
2. Provider and model stored in `~/.antislop/settings.json` from **Settings**.
3. `ANTISLOP_PROVIDER` and `ANTISLOP_MODEL` from the environment.
4. The built-in `demo` mode.

Credentials are resolved separately:

1. The key stored for that provider in `~/.antislop/credentials.json` (mode `0600`).
2. `ANTISLOP_<PROVIDER>_API_KEY` from the environment.
3. No key. The request fails with a clear configuration error. It does **not** silently
   fall back to demo when a real provider was explicitly selected.

When no provider is selected at all, the agent runs in demo mode and labels the response.

## Demo

`provider: demo` performs no network call. It runs the direction engine, inspector, rules
engine and copy audit. This mode always works, including in CI and with no internet.

The response header says:

> Demo mode: no model provider is configured. This answer is produced by AntiSlop's local
> design intelligence, project inspector and rules engine. It is real analysis, not a
> simulated model response.

## OpenCode

Recommended when you already use OpenCode and want it to own provider credentials, model
selection and tools.

Start an OpenCode server in the project directory:

```sh
cd /path/to/project
opencode serve
# default: http://127.0.0.1:4096
```

Configure AntiSlop:

```sh
ANTISLOP_PROVIDER=opencode
ANTISLOP_OPENCODE_URL=http://127.0.0.1:4096
ANTISLOP_OPENCODE_DIRECTORY=/path/to/project
```

Or use **Settings → OpenCode** and enter the server URL. The model field is optional; if
set, use `providerID/modelID`, for example `deepseek/deepseek-chat` as exposed by your
OpenCode installation. Leave it blank to use OpenCode's default model. The adapter also
accepts a bare model id and will omit the provider part.

Adapter flow:

1. `POST /api/session` with title, location and optional model.
2. `POST /api/session/:id/prompt` with the composed AntiSlop prompt.
3. `POST /api/experimental/session/:id/wait`.
4. `GET /api/session/:id/message?type=assistant` and extract text parts.
5. `DELETE /api/session/:id`.

The reply is buffered, not streamed token by token, because OpenCode owns the session
lifecycle. The dashboard shows a progress state and then the full reply. If the OpenCode
server requires authentication, put its token in the provider key field. The adapter sends
it as `Authorization: Bearer` first, which is what a paired client token uses. A manually
started `opencode serve` prints a server password; the adapter retries once with Basic auth
using the `opencode` username, which is how that password is accepted. Neither token is
logged.

OpenCode's HTTP API is experimental. If it changes, only
`packages/providers/src/opencode.ts` needs an update. The adapter has been verified against
a live OpenCode v2.2.0 server: health, model listing and a completed prompt.

## OpenAI

```sh
ANTISLOP_PROVIDER=openai
ANTISLOP_MODEL=gpt-4.1
ANTISLOP_OPENAI_API_KEY=sk-...
# optional
ANTISLOP_OPENAI_BASE_URL=https://api.openai.com/v1
```

Endpoint: `POST <base>/chat/completions`. Streaming uses `stream: true` and
`stream_options.include_usage`. The adapter reads both delta text and final usage.

## DeepSeek

```sh
ANTISLOP_PROVIDER=deepseek
ANTISLOP_MODEL=deepseek-chat
ANTISLOP_DEEPSEEK_API_KEY=sk-...
# optional
ANTISLOP_DEEPSEEK_BASE_URL=https://api.deepseek.com/v1
```

DeepSeek uses the OpenAI-compatible path. Reasoning models can be selected by model id;
AntiSlop does not add hidden reasoning settings. If a model needs extra body fields, the
`ProviderSettings.extraBody` property is passed through by the adapter (programmatic use
today, not exposed in the dashboard).

## Anthropic

```sh
ANTISLOP_PROVIDER=anthropic
ANTISLOP_MODEL=claude-sonnet-4-5
ANTISLOP_ANTHROPIC_API_KEY=sk-ant-...
# optional
ANTISLOP_ANTHROPIC_BASE_URL=https://api.anthropic.com
```

Endpoint: `POST /v1/messages`, `anthropic-version: 2023-06-01`. The adapter maps the system
prompt to Anthropic's top-level `system`, sends user/assistant messages, and parses
`content_block_delta` events for streaming.

## Gemini

```sh
ANTISLOP_PROVIDER=gemini
ANTISLOP_MODEL=gemini-2.5-pro
ANTISLOP_GEMINI_API_KEY=...
# optional
ANTISLOP_GEMINI_BASE_URL=https://generativelanguage.googleapis.com/v1beta
```

Endpoint: `POST /models/<model>:generateContent?key=...`, or
`:streamGenerateContent?alt=sse` with streaming. The API key is a query parameter in
Gemini's design; it is never logged, and error messages are redacted. Use a server-side key
only.

## Custom OpenAI-compatible endpoints

Use this for local servers, gateways, proxies and self-hosted models.

```sh
ANTISLOP_PROVIDER=custom
ANTISLOP_MODEL=my-model
ANTISLOP_CUSTOM_BASE_URL=http://127.0.0.1:11434/v1
ANTISLOP_CUSTOM_API_KEY=optional
```

The adapter appends `/chat/completions` unless the base URL already ends there. Include the
provider's version prefix in the base URL, normally `/v1`, for example
`http://127.0.0.1:11434/v1`. It sends a bearer token when a key is present and accepts extra
headers through `ProviderSettings.headers` for programmatic use.

Examples that usually work when their server is running:

- Ollama: `http://127.0.0.1:11434/v1`, model `llama3.2` (whatever is pulled).
- LM Studio: `http://127.0.0.1:1234/v1`, the model id shown in the server.
- Any gateway that implements `POST /v1/chat/completions`.

AntiSlop does not ship or manage those servers.

## Model-specific settings

- **Provider:** selects the adapter.
- **Model:** exact provider id. Examples in the UI are suggestions, never defaults.
- **Endpoint:** optional override; required for `custom`.
- **API key:** stored server-side. Leave blank to keep an existing key.
- **Temperature:** default `0.65`, configurable in Settings.
- **Max tokens:** default `2600`, configurable in Settings.
- **Vision provider and model:** optional, used only for screenshot critique.

`ProviderSettings.extraBody` is available to adapters for model-specific fields. It is not
currently exposed as a dashboard field because arbitrary provider fields are easy to get
wrong across vendors; add it in code when a specific model requires it.

## Streaming support

| Provider | Streaming | Notes |
| --- | --- | --- |
| OpenCode | No (buffered) | Session wait, then read the assistant message |
| OpenAI-compatible | Yes | SSE, usage included when supported |
| Anthropic | Yes | SSE content block deltas |
| DeepSeek | Yes | OpenAI-compatible |
| Gemini | Yes | `streamGenerateContent?alt=sse` |
| Custom | Yes | OpenAI-compatible SSE |
| Demo | Simulated chunking of local text | Clearly labelled, not a model |

## Error handling

Errors are typed as `ProviderError` with `kind`:

| Kind | Typical cause | Dashboard behaviour |
| --- | --- | --- |
| `auth` | 401/403, invalid key | Error with a Settings hint |
| `rate_limit` | 429 | Wait and retry message |
| `config` | missing key, model, URL | Opens the provider settings path |
| `network` | endpoint unreachable | Check endpoint and network |
| `server` | 5xx or malformed response | Provider error, no retry loop |
| `aborted` | user stopped generation | Request ends quietly |

Keys are redacted from error text in both the providers package and the agent engine.

## Vision review

Vision is optional and separate from chat. Supported providers: OpenAI-compatible,
Anthropic and Gemini. OpenCode is deliberately excluded because routing images through its
session API would create a second image pipeline.

```sh
ANTISLOP_VISION_PROVIDER=openai
ANTISLOP_VISION_MODEL=gpt-4.1
```

Or configure it in **Settings**. The review page captures one viewport screenshot and
sends it with a critic prompt. If vision is not configured, the button is disabled and the
rest of the review remains available. The prompt forbids inventing product facts.

## Adding a provider

1. Create `packages/providers/src/<name>.ts` implementing `ChatProvider`.
2. Translate `ModelRequest` to the provider request.
3. Normalise text, usage and errors. Use `ProviderError` and never include keys.
4. Add metadata to `PROVIDERS` in `registry.ts` and a case in `createProvider`.
5. Add environment variables to `.env.example` and this document.
6. Add a mock-server test. No test may depend on a real vendor key.

The core engine, CLI, MCP server and rules engine do not change.
