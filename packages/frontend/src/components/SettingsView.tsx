import { useEffect, useMemo, useState } from "react";
import { api, ApiError } from "../lib/api";
import { cx } from "../lib/format";
import type { AppConfig } from "../lib/types";
import { CopyButton, ErrorBanner, Field, Spinner } from "./ui";

const VISION_PROVIDERS = ["none", "openai", "anthropic", "gemini", "deepseek", "custom"];

export function SettingsView({
  config,
  onConfig,
}: {
  config: AppConfig | null;
  onConfig: (config: AppConfig) => void;
}) {
  const [provider, setProvider] = useState("demo");
  const [model, setModel] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [temperature, setTemperature] = useState(0.65);
  const [maxTokens, setMaxTokens] = useState(2600);
  const [visionProvider, setVisionProvider] = useState("none");
  const [visionModel, setVisionModel] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<{ message: string; detail?: string } | null>(null);
  const [clearing, setClearing] = useState(false);

  const info = useMemo(
    () => config?.providers.find((entry) => entry.id === provider),
    [config, provider],
  );
  const credential = useMemo(
    () => config?.credentials.find((entry) => entry.provider === provider),
    [config, provider],
  );
  const status = useMemo(
    () => config?.providerStatus.find((entry) => entry.id === provider),
    [config, provider],
  );

  useEffect(() => {
    if (!config) return;
    setProvider(config.settings.provider);
    setModel(config.settings.model);
    setTemperature(config.settings.temperature);
    setMaxTokens(config.settings.maxTokens);
    setVisionProvider(config.settings.vision.provider);
    setVisionModel(config.settings.vision.model);
  }, [config]);

  useEffect(() => {
    const entry = config?.credentials.find((item) => item.provider === provider);
    setBaseUrl(
      provider === "opencode"
        ? entry?.baseUrl ?? "http://127.0.0.1:4096"
        : entry?.baseUrl ?? "",
    );
    setApiKey("");
  }, [provider, config]);

  const save = async () => {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const payload: Record<string, unknown> = {
        provider,
        model: provider === "demo" ? "" : model,
        temperature,
        maxTokens,
        vision: { provider: visionProvider, model: visionModel },
      };
      if (apiKey.trim()) payload.apiKey = apiKey.trim();
      if (baseUrl.trim()) payload.baseUrl = baseUrl.trim();
      const next = await api.saveConfig(payload);
      onConfig(next);
      setApiKey("");
      setSaved(true);
      window.setTimeout(() => setSaved(false), 1800);
    } catch (caught) {
      const apiError = caught instanceof ApiError ? caught : null;
      setError({
        message: apiError?.message ?? (caught as Error).message,
        detail: apiError?.detail,
      });
    } finally {
      setSaving(false);
    }
  };

  const clearKey = async () => {
    setClearing(true);
    setError(null);
    try {
      const next = await api.deleteCredential(provider);
      onConfig(next);
    } catch (caught) {
      setError({ message: caught instanceof Error ? caught.message : "Could not clear key." });
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="p-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-1">
        <h2 className="text-[14px] font-bold">Settings</h2>
        <span className="text-[10px] text-ink-muted">Provider, model and server</span>
      </div>
      <p className="mt-1 max-w-[90ch] text-[11px] leading-relaxed text-ink-muted">
        Keys are stored on the backend and never returned to this window. Demo mode requires
        no provider.
      </p>

      <div className="mt-2 grid gap-2 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="space-y-2">
          <fieldset className="tk-group !mt-0">
            <legend>Model provider</legend>
            <div className="grid items-end gap-2 sm:grid-cols-[1fr_1fr]">
              <Field label="Provider" htmlFor="provider">
                <select
                  id="provider"
                  value={provider}
                  onChange={(event) => setProvider(event.target.value)}
                  className="field"
                >
                  {config?.providers.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.label}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="pb-1.5 text-[10px]">
                <span
                  className={cx(
                    "font-bold",
                    status?.configured ? "text-moss" : "text-ochre",
                  )}
                >
                  {status?.configured ? "configured" : "not configured"}
                </span>
                <div className="text-ink-muted">{status?.detail}</div>
              </div>
            </div>

            {info ? (
              <p className="mt-1 text-[10.5px] leading-snug text-ink-muted">
                {info.description}
              </p>
            ) : null}

            {provider !== "demo" ? (
              <>
                <Field
                  label="Model id"
                  htmlFor="model"
                  className="mt-2"
                  hint={
                    info?.modelExamples.length
                      ? `Examples: ${info.modelExamples.join(", ")}. The id is not hardcoded.`
                      : "Enter the exact model id exposed by the provider."
                  }
                >
                  <input
                    id="model"
                    value={model}
                    onChange={(event) => setModel(event.target.value)}
                    placeholder={info?.modelExamples[0] ?? "model-id"}
                    className="field font-mono !text-[10.5px]"
                    list="model-examples"
                    spellCheck={false}
                  />
                  <datalist id="model-examples">
                    {info?.modelExamples.map((example) => (
                      <option key={example} value={example} />
                    ))}
                  </datalist>
                </Field>

                <Field
                  label={provider === "opencode" ? "OpenCode server URL" : "Endpoint (optional)"}
                  htmlFor="base-url"
                  className="mt-2"
                  hint={
                    provider === "opencode"
                      ? "Start with `opencode serve`. One session is created per request and deleted."
                      : "Leave blank for the provider default. Include /v1 for OpenAI-compatible servers."
                  }
                >
                  <input
                    id="base-url"
                    value={baseUrl}
                    onChange={(event) => setBaseUrl(event.target.value)}
                    placeholder={
                      provider === "opencode"
                        ? "http://127.0.0.1:4096"
                        : "https://api.example.com/v1"
                    }
                    className="field font-mono !text-[10.5px]"
                    spellCheck={false}
                  />
                </Field>

                {provider !== "opencode" ? (
                  <Field
                    label="API key"
                    htmlFor="api-key"
                    className="mt-2"
                    hint={
                      credential?.hasKey
                        ? `A key is stored (${credential.source}). Leave blank to keep it.`
                        : "Stored server-side with mode 0600."
                    }
                  >
                    <div className="flex gap-1">
                      <input
                        id="api-key"
                        type="password"
                        value={apiKey}
                        onChange={(event) => setApiKey(event.target.value)}
                        placeholder={credential?.hasKey ? "••••••••" : "sk-…"}
                        className="field font-mono !text-[10.5px]"
                        autoComplete="off"
                        spellCheck={false}
                      />
                      {credential?.hasKey ? (
                        <button
                          type="button"
                          onClick={clearKey}
                          disabled={clearing}
                          className="btn shrink-0"
                          aria-label="Clear stored key"
                        >
                          {clearing ? <Spinner /> : "Clear"}
                        </button>
                      ) : null}
                    </div>
                  </Field>
                ) : null}

                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Field label="Temperature" htmlFor="temperature">
                    <input
                      id="temperature"
                      type="number"
                      min={0}
                      max={1.5}
                      step={0.05}
                      value={temperature}
                      onChange={(event) => setTemperature(Number(event.target.value))}
                      className="field font-mono !text-[10.5px]"
                    />
                  </Field>
                  <Field label="Max tokens" htmlFor="max-tokens">
                    <input
                      id="max-tokens"
                      type="number"
                      min={128}
                      max={32000}
                      step={128}
                      value={maxTokens}
                      onChange={(event) => setMaxTokens(Number(event.target.value))}
                      className="field font-mono !text-[10.5px]"
                    />
                  </Field>
                </div>
              </>
            ) : (
              <div className="tk-sunken mt-2 px-2 py-1.5 text-[10.5px] leading-relaxed">
                Demo mode makes no model call. It runs the local design engine, inspector and
                rules engine. Every response is labelled.
              </div>
            )}

            {error ? <div className="mt-2"><ErrorBanner message={error.message} detail={error.detail} /></div> : null}

            <div className="mt-2 flex items-center gap-2 border-t border-line pt-1.5">
              <button type="button" onClick={save} disabled={saving} className="btn btn-primary">
                {saving ? <Spinner /> : null}
                Save settings
              </button>
              {saved ? <span className="text-[10px] text-moss">Saved.</span> : null}
            </div>
          </fieldset>

          <fieldset className="tk-group">
            <legend>Vision review (optional)</legend>
            <p className="text-[10.5px] leading-snug text-ink-muted">
              Used only for the screenshot critique in Review. Leave disabled to avoid sending
              images to a provider.
            </p>
            <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
              <Field label="Vision provider" htmlFor="vision-provider">
                <select
                  id="vision-provider"
                  value={visionProvider}
                  onChange={(event) => setVisionProvider(event.target.value)}
                  className="field"
                >
                  {VISION_PROVIDERS.map((entry) => (
                    <option key={entry} value={entry}>
                      {entry}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Vision model" htmlFor="vision-model">
                <input
                  id="vision-model"
                  value={visionModel}
                  onChange={(event) => setVisionModel(event.target.value)}
                  placeholder="model-id"
                  className="field font-mono !text-[10.5px]"
                />
              </Field>
            </div>
          </fieldset>
        </div>

        <div className="space-y-2">
          <fieldset className="tk-group !mt-0">
            <legend>Server</legend>
            <div className="ledger-row">
              <span className="text-[10.5px] text-ink-muted">Version</span>
              <span className="font-mono text-[10.5px]">{config?.version ?? "—"}</span>
            </div>
            <div className="ledger-row">
              <span className="text-[10.5px] text-ink-muted">Home</span>
              <span className="break-all text-right font-mono text-[10px]">
                {config?.home ?? "—"}
              </span>
            </div>
            <div className="ledger-row">
              <span className="text-[10.5px] text-ink-muted">Browser QA</span>
              <span
                className={cx(
                  "text-[10.5px]",
                  config?.browser.available ? "text-moss" : "text-ochre",
                )}
              >
                {config?.browser.available ? "available" : "not installed"}
              </span>
            </div>
            {!config?.browser.available ? (
              <p className="mt-1 text-[10px] leading-snug text-ink-muted">
                {config?.browser.detail}
              </p>
            ) : null}
          </fieldset>

          <fieldset className="tk-group">
            <legend>Allowed project roots</legend>
            {config?.allowedRoots.map((root) => (
              <div key={root} className="break-all border-b border-line/60 py-0.5 font-mono text-[10px] last:border-0">
                {root}
              </div>
            ))}
            <p className="mt-1 text-[10px] leading-snug text-ink-muted">
              Change ANTISLOP_ALLOWED_ROOTS in the backend environment to allow another
              directory. Paths outside these roots are rejected.
            </p>
          </fieldset>

          <fieldset className="tk-group">
            <legend>Credential status</legend>
            {config?.credentials.map((entry) => (
              <div key={entry.provider} className="ledger-row">
                <span className="font-mono text-[10.5px]">{entry.provider}</span>
                <span
                  className={cx(
                    "text-[10px]",
                    entry.hasKey ? "text-moss" : "text-ink-muted",
                  )}
                >
                  {entry.hasKey ? entry.source : "not set"}
                </span>
              </div>
            ))}
          </fieldset>

          <fieldset className="tk-group">
            <legend>Security notes</legend>
            <ul className="list-disc space-y-0.5 pl-4 text-[10px] leading-snug text-ink-muted">
              <li>Keys are accepted by the backend only and never returned here.</li>
              <li>Credentials live in the AntiSlop home with mode 0600.</li>
              <li>Project paths must sit inside an allowed root.</li>
              <li>No shell command is executed on your behalf.</li>
              <li>Writes require an explicit approval and stay inside .antislop.</li>
            </ul>
          </fieldset>

          <fieldset className="tk-group">
            <legend>Environment variables</legend>
            <div className="max-h-64 space-y-0.5 overflow-y-auto font-mono text-[9.5px]">
              {[
                ["ANTISLOP_PROVIDER", "demo | opencode | openai | anthropic | deepseek | gemini | custom"],
                ["ANTISLOP_MODEL", "model id"],
                ["ANTISLOP_ALLOWED_ROOTS", "colon-separated absolute paths"],
                ["ANTISLOP_OPENAI_API_KEY", "server-side key"],
                ["ANTISLOP_ANTHROPIC_API_KEY", "server-side key"],
                ["ANTISLOP_DEEPSEEK_API_KEY", "server-side key"],
                ["ANTISLOP_GEMINI_API_KEY", "server-side key"],
                ["ANTISLOP_OPENCODE_URL", "http://127.0.0.1:4096"],
                ["ANTISLOP_BROWSER_QA", "0 disables Playwright"],
              ].map(([name, description]) => (
                <div key={name} className="border-b border-line/60 pb-0.5">
                  <div>{name}</div>
                  <div className="text-ink-muted">{description}</div>
                </div>
              ))}
            </div>
            <div className="mt-1.5">
              <CopyButton value="cp .env.example .env" label="Copy setup command" />
            </div>
          </fieldset>
        </div>
      </div>
    </div>
  );
}
