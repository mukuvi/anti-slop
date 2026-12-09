import { useEffect, useState } from "react";
import { cx, shortPath } from "../lib/format";
import type { AppConfig } from "../lib/types";
import { ErrorBanner, Field, Modal, SectionLabel, Spinner } from "./ui";

export function ProviderModal({
  open,
  onClose,
  config,
  provider,
  model,
  onSave,
  onOpenSettings,
  saving,
  error,
}: {
  open: boolean;
  onClose: () => void;
  config: AppConfig | null;
  provider: string;
  model: string;
  onSave: (provider: string, model: string) => Promise<void>;
  onOpenSettings: () => void;
  saving: boolean;
  error: string | null;
}) {
  const [selected, setSelected] = useState(provider);
  const [modelValue, setModelValue] = useState(model);

  useEffect(() => {
    if (open) {
      setSelected(provider || "demo");
      setModelValue(model);
    }
  }, [open, provider, model]);

  const info = config?.providers.find((entry) => entry.id === selected);
  const status = config?.providerStatus.find((entry) => entry.id === selected);

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Provider"
      title="Provider and model"
      wide
      footer={
        <>
          <button type="button" className="btn" onClick={onOpenSettings}>
            Full settings…
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onSave(selected, modelValue)}
            disabled={saving || (selected !== "demo" && !modelValue.trim())}
          >
            {saving ? <Spinner /> : null}
            Use this model
          </button>
        </>
      }
    >
      <div className="space-y-2">
        <fieldset className="tk-group !mt-0">
          <legend>Provider</legend>
          <div className="tk-sunken max-h-64 overflow-y-auto">
            {[...(config?.providers ?? [])]
              .sort((a, b) => (a.id === "demo" ? -1 : b.id === "demo" ? 1 : 0))
              .map((entry) => {
              const entryStatus = config?.providerStatus.find((item) => item.id === entry.id);
              return (
                <label
                  key={entry.id}
                  className={cx(
                    "flex cursor-pointer items-start gap-2 border-b border-line/60 px-2 py-1.5 last:border-0",
                    selected === entry.id ? "bg-[#e8eef8]" : "hover:bg-[#f0f0f0]",
                  )}
                >
                  <input
                    type="radio"
                    name="provider"
                    checked={selected === entry.id}
                    onChange={() => setSelected(entry.id)}
                    className="mt-0.5 h-3 w-3 accent-[#316ac5]"
                  />
                  <span className="min-w-0">
                    <span className="flex items-baseline gap-2">
                      <span className="text-[11px] font-bold">{entry.label}</span>
                      <span
                        className={cx(
                          "text-[9px]",
                          entryStatus?.configured ? "text-moss" : "text-ochre",
                        )}
                      >
                        [{entryStatus?.configured ? "configured" : "needs setup"}]
                      </span>
                    </span>
                    <span className="mt-0.5 block text-[10px] leading-snug text-ink-muted">
                      {entry.description}
                    </span>
                    {entry.modelExamples.length > 0 ? (
                      <span className="mt-0.5 block font-mono text-[9px] text-ink-muted">
                        {entry.modelExamples.slice(0, 2).join(" · ")}
                      </span>
                    ) : null}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {selected !== "demo" ? (
          <>
            <Field
              label="Model id"
              htmlFor="provider-model"
              hint={
                info?.modelExamples.length
                  ? `Examples: ${info.modelExamples.join(", ")}. The id is not hardcoded.`
                  : "Enter the exact model id."
              }
            >
              <input
                id="provider-model"
                value={modelValue}
                onChange={(event) => setModelValue(event.target.value)}
                placeholder={info?.modelExamples[0] ?? "model-id"}
                className="field font-mono !text-[10.5px]"
                spellCheck={false}
              />
            </Field>
            {status && !status.configured ? (
              <div className="tk-sunken border-ochre px-2 py-1.5 text-[10.5px]">
                {status.detail}
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="ml-1 text-[#0000ee] underline"
                >
                  Open settings
                </button>
              </div>
            ) : null}
            {selected === "opencode" ? (
              <p className="text-[10px] leading-relaxed text-ink-muted">
                OpenCode owns its provider credentials. AntiSlop creates a session on the
                running server, sends the prompt, waits for the reply and deletes the session.
              </p>
            ) : null}
          </>
        ) : (
          <div className="tk-sunken px-2 py-1.5 text-[10.5px] leading-relaxed">
            Demo mode makes no model call. It runs the design engine, inspector and rules
            engine locally and labels every answer.
          </div>
        )}

        {error ? <ErrorBanner message={error} /> : null}
      </div>
    </Modal>
  );
}

export function ProjectModal({
  open,
  onClose,
  config,
  currentPath,
  onAttach,
  attaching,
  error,
}: {
  open: boolean;
  onClose: () => void;
  config: AppConfig | null;
  currentPath: string;
  onAttach: (path: string) => Promise<void>;
  attaching: boolean;
  error: string | null;
}) {
  const [value, setValue] = useState(currentPath);

  useEffect(() => {
    if (open) setValue(currentPath);
  }, [open, currentPath]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Project"
      title="Attach a directory"
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onAttach(value.trim() || ".")}
            disabled={attaching}
          >
            {attaching ? <Spinner /> : null}
            Inspect and attach
          </button>
        </>
      }
    >
      <div className="space-y-2">
        <Field
          label="Directory"
          htmlFor="attach-path"
          hint="The backend rejects paths outside ANTISLOP_ALLOWED_ROOTS."
        >
          <input
            id="attach-path"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder="/path/to/your/site"
            className="field font-mono !text-[10.5px]"
            spellCheck={false}
          />
        </Field>

        {config?.settings.recentProjects.length ? (
          <fieldset className="tk-group">
            <legend>Recent</legend>
            <div className="tk-sunken max-h-40 overflow-y-auto">
              {config.settings.recentProjects.map((path) => (
                <button
                  key={path}
                  type="button"
                  onClick={() => setValue(path)}
                  className="flex w-full items-baseline justify-between gap-2 border-b border-line/60 px-2 py-1 text-left text-[10.5px] last:border-0 hover:bg-[#e8eef8]"
                >
                  <span className="truncate font-mono">{shortPath(path)}</span>
                  <span className="shrink-0 text-[9px] text-ink-muted">use</span>
                </button>
              ))}
            </div>
          </fieldset>
        ) : null}

        <fieldset className="tk-group">
          <legend>Allowed roots</legend>
          {config?.allowedRoots.map((root) => (
            <button
              key={root}
              type="button"
              onClick={() => setValue(root)}
              className="block w-full break-all text-left font-mono text-[9.5px] text-ink-muted hover:text-[#0000ee] hover:underline"
            >
              {root}
            </button>
          ))}
        </fieldset>

        {error ? <ErrorBanner message={error} /> : null}
      </div>
    </Modal>
  );
}
