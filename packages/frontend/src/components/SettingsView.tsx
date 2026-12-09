import { useEffect, useMemo, useState } from "react";
import {
  Check,
  KeyRound,
  Loader2,
  Lock,
  Server,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { api, ApiError } from "../lib/api";
import { cx } from "../lib/format";
import type { AppConfig } from "../lib/types";
import { CopyButton, ErrorBanner, Field, SectionLabel, Spinner } from "./ui";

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
    const credentialEntry = config?.credentials.find((entry) => entry.provider === provider);
    setBaseUrl(
      provider === "opencode"
        ? credentialEntry?.baseUrl ?? "http://127.0.0.1:4096"
        : credentialEntry?.baseUrl ?? "",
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
      window.setTimeout(() => setSaved(false), 2200);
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
      setError({ message: caught instanceof Error ? caught.message : "Could not clear the key." });
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1040px] px-4 py-8 sm:px-8 sm:py-10">
      <div className="label mb-3">Settings</div>
      <h2 className="max-w-[22ch] font-display text-[36px] leading-[1.03] tracking-[-0.02em] text-ink sm:text-[46px]">
        Choose a model. Keep the keys off the client.
      </h2>
      <p className="mt-3 max-w-[66ch] text-sm leading-relaxed text-ink-muted">
        AntiSlop works without a model. When one is configured, the backend calls it with
        project context and the design rules. The browser never receives a key.
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.05fr_0.95fr]">
        <section>
          <div className="flex items-center justify-between border-b border-ink pb-2">
            <SectionLabel>Model provider</SectionLabel>
            <span
              className={cx(
                "flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.1em]",
                status?.configured ? "text-moss" : "text-ochre",
              )}
            >
              <span
                className={cx("h-1.5 w-1.5", status?.configured ? "bg-moss" : "bg-ochre")}
              />
              {status?.configured ? "Configured" : "Needs setup"}
            </span>
          </div>

          <div className="mt-4 space-y-4">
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

            {info ? (
              <div className="border-l-2 border-line pl-3">
                <p className="text-xs leading-relaxed text-ink-muted">{info.description}</p>
                <div className="mt-1.5 flex flex-wrap gap-2 font-mono text-[9px] uppercase tracking-[0.08em] text-ink-faint">
                  <span>{info.supportsStreaming ? "streaming" : "buffered"}</span>
                  <span>·</span>
                  <span>{info.requiresKey ? "server key" : "no key"}</span>
                  {info.docsUrl ? (
                    <>
                      <span>·</span>
                      <a
                        href={info.docsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="underline decoration-line underline-offset-2 hover:text-ink"
                      >
                        provider docs
                      </a>
                    </>
                  ) : null}
                </div>
              </div>
            ) : null}

            {provider !== "demo" ? (
              <>
                <Field
                  label="Model id"
                  htmlFor="model"
                  hint={
                    info?.modelExamples.length
                      ? `Examples: ${info.modelExamples.join(", ")}. Any model id the provider accepts works.`
                      : "AntiSlop does not hardcode a model. Enter the exact id from the provider."
                  }
                >
                  <input
                    id="model"
                    value={model}
                    onChange={(event) => setModel(event.target.value)}
                    placeholder={info?.modelExamples[0] ?? "model-id"}
                    className="field font-mono text-[12px]"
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
                  hint={
                    provider === "opencode"
                      ? "Start it with `opencode serve`. AntiSlop creates one session per request and deletes it afterwards."
                      : "Leave blank for the provider default, or point at a proxy or local OpenAI-compatible server."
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
                    className="field font-mono text-[11px]"
                    spellCheck={false}
                  />
                </Field>

                {provider !== "opencode" ? (
                  <Field
                    label="API key"
                    htmlFor="api-key"
                    hint={
                      credential?.hasKey
                        ? `A key is already configured (${credential.source}). Leave blank to keep it.`
                        : "Stored server-side in the AntiSlop home directory with mode 0600."
                    }
                  >
                    <div className="flex gap-2">
                      <input
                        id="api-key"
                        type="password"
                        value={apiKey}
                        onChange={(event) => setApiKey(event.target.value)}
                        placeholder={credential?.hasKey ? "••••••••••••" : "sk-…"}
                        className="field font-mono text-[11px]"
                        autoComplete="off"
                        spellCheck={false}
                      />
                      {credential?.hasKey ? (
                        <button
                          type="button"
                          onClick={clearKey}
                          disabled={clearing}
                          className="btn-quiet shrink-0 border-line !px-2"
                          aria-label="Clear stored key"
                          title="Clear stored key"
                        >
                          {clearing ? <Spinner /> : <Trash2 size={13} />}
                        </button>
                      ) : null}
                    </div>
                  </Field>
                ) : null}

                <div className="grid grid-cols-2 gap-3">
                  <Field label="Temperature" htmlFor="temperature">
                    <input
                      id="temperature"
                      type="number"
                      min={0}
                      max={1.5}
                      step={0.05}
                      value={temperature}
                      onChange={(event) => setTemperature(Number(event.target.value))}
                      className="field font-mono text-[12px]"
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
                      className="field font-mono text-[12px]"
                    />
                  </Field>
                </div>
              </>
            ) : (
              <div className="border border-ochre/40 bg-ochre/5 px-3 py-3">
                <p className="text-xs leading-relaxed text-ink-soft">
                  Demo mode is fully functional for inspection and review. Chat answers come
                  from the deterministic design engine, not a model, and every response says
                  so. Add a provider key to get model-written code and critique.
                </p>
              </div>
            )}

            {error ? <ErrorBanner message={error.message} detail={error.detail} /> : null}

            <div className="flex items-center gap-3">
              <button type="button" onClick={save} disabled={saving} className="btn-primary">
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Lock size={13} />}
                {saving ? "Saving" : "Save provider settings"}
              </button>
              {saved ? (
                <span className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.1em] text-moss">
                  <Check size={11} /> Saved
                </span>
              ) : null}
            </div>
          </div>

          <div className="mt-8 border-t border-line pt-5">
            <SectionLabel className="mb-1">Optional vision model</SectionLabel>
            <p className="mb-3 text-xs leading-relaxed text-ink-muted">
              Used only for the optional screenshot critique. Leave it disabled if you do not
              want image data sent to a provider.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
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
                  className="field font-mono text-[12px]"
                />
              </Field>
            </div>
          </div>
        </section>

        <section className="space-y-6">
          <div className="border border-line bg-canvas p-4">
            <SectionLabel className="mb-2 flex items-center gap-2">
              <Server size={11} /> Server
            </SectionLabel>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between gap-4">
                <dt className="label">Version</dt>
                <dd className="font-mono text-[10.5px] text-ink-soft">{config?.version ?? "—"}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="label">Home</dt>
                <dd className="break-all text-right font-mono text-[10px] text-ink-soft">
                  {config?.home ?? "—"}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="label">Browser QA</dt>
                <dd
                  className={cx(
                    "text-right font-mono text-[10px]",
                    config?.browser.available ? "text-moss" : "text-ochre",
                  )}
                >
                  {config?.browser.available ? "available" : "not installed"}
                </dd>
              </div>
            </dl>
            {!config?.browser.available ? (
              <p className="mt-2 border-t border-line pt-2 text-[11px] leading-relaxed text-ink-muted">
                {config?.browser.detail}
              </p>
            ) : null}
          </div>

          <div className="border border-line bg-canvas p-4">
            <SectionLabel className="mb-2">Allowed project roots</SectionLabel>
            {config?.allowedRoots.map((root) => (
              <div
                key={root}
                className="mb-1 break-all border-b border-line/60 pb-1 font-mono text-[10px] text-ink-muted last:border-0"
              >
                {root}
              </div>
            ))}
            <p className="mt-2 text-[10.5px] leading-snug text-ink-faint">
              Change <code className="font-mono">ANTISLOP_ALLOWED_ROOTS</code> in the backend
              environment to allow another directory. Paths outside these roots are rejected.
            </p>
          </div>

          <div className="border border-line bg-canvas p-4">
            <SectionLabel className="mb-2 flex items-center gap-2">
              <KeyRound size={11} /> Credential status
            </SectionLabel>
            <div className="space-y-1.5">
              {config?.credentials.map((entry) => (
                <div
                  key={entry.provider}
                  className="flex items-center justify-between border-b border-line/60 pb-1.5 text-xs last:border-0"
                >
                  <span className="font-mono text-[10.5px] text-ink-soft">
                    {entry.provider}
                  </span>
                  <span
                    className={cx(
                      "font-mono text-[9px] uppercase tracking-[0.08em]",
                      entry.hasKey ? "text-moss" : "text-ink-faint",
                    )}
                  >
                    {entry.hasKey ? entry.source : "not set"}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="border border-line bg-canvas p-4">
            <SectionLabel className="mb-2 flex items-center gap-2">
              <ShieldCheck size={11} /> Security notes
            </SectionLabel>
            <ul className="space-y-1.5 text-[11px] leading-relaxed text-ink-muted">
              <li>Keys are accepted only by the backend and never returned to the browser.</li>
              <li>
                Credentials live in <code className="font-mono">{config?.home}/credentials.json</code>{" "}
                with mode 0600.
              </li>
              <li>Project paths must sit inside an allowed root; traversal is rejected.</li>
              <li>No shell command is executed on your behalf.</li>
              <li>Writes require an explicit approval flag and are limited to .antislop.</li>
            </ul>
          </div>

          <div className="border border-line bg-canvas p-4">
            <SectionLabel className="mb-2">Environment variables</SectionLabel>
            <div className="space-y-1.5 font-mono text-[9.5px] leading-relaxed text-ink-muted">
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
                <div key={name} className="flex flex-col border-b border-line/60 pb-1 last:border-0">
                  <span className="text-ink-soft">{name}</span>
                  <span className="text-ink-faint">{description}</span>
                </div>
              ))}
            </div>
            <div className="mt-2">
              <CopyButton value="cp .env.example .env" label="Copy setup" />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
