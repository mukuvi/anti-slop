import { useEffect, useState } from "react";
import { Folder, Settings2 } from "lucide-react";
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
      eyebrow="Inference"
      title="Provider and model"
      wide
      footer={
        <>
          <button type="button" className="btn-quiet" onClick={onOpenSettings}>
            <Settings2 size={13} /> Full settings
          </button>
          <button type="button" className="btn-quiet" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => onSave(selected, modelValue)}
            disabled={saving || (selected !== "demo" && !modelValue.trim())}
          >
            {saving ? <Spinner /> : null}
            Use this model
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-2 sm:grid-cols-2">
          {config?.providers.map((entry) => {
            const entryStatus = config.providerStatus.find((item) => item.id === entry.id);
            const active = selected === entry.id;
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => setSelected(entry.id)}
                className={cx(
                  "border p-3 text-left transition-colors",
                  active
                    ? "border-ink bg-paper"
                    : "border-line bg-canvas hover:border-ink/50",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-ink">{entry.label}</span>
                  <span
                    className={cx(
                      "h-1.5 w-1.5 shrink-0",
                      entryStatus?.configured ? "bg-moss" : "bg-ochre",
                    )}
                  />
                </div>
                <p className="mt-1 text-[11px] leading-snug text-ink-muted">
                  {entry.description}
                </p>
                {entry.modelExamples.length > 0 ? (
                  <p className="mt-1.5 font-mono text-[9px] text-ink-faint">
                    {entry.modelExamples.slice(0, 2).join(" · ")}
                  </p>
                ) : null}
              </button>
            );
          })}
        </div>

        {selected !== "demo" ? (
          <>
            <Field
              label="Model id"
              htmlFor="provider-model"
              hint={
                info?.modelExamples.length
                  ? `Examples: ${info.modelExamples.join(", ")}. The exact id is not hardcoded.`
                  : "Enter the exact model id. Custom endpoints use whatever id they expose."
              }
            >
              <input
                id="provider-model"
                value={modelValue}
                onChange={(event) => setModelValue(event.target.value)}
                placeholder={info?.modelExamples[0] ?? "model-id"}
                className="field font-mono text-[12px]"
                spellCheck={false}
              />
            </Field>
            {status && !status.configured ? (
              <div className="border border-ochre/50 bg-ochre/5 px-3 py-2">
                <p className="text-xs leading-relaxed text-ink-soft">{status.detail}</p>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="mt-1 text-xs text-vermilion underline underline-offset-2"
                >
                  Open provider settings
                </button>
              </div>
            ) : null}
            {selected === "opencode" ? (
              <p className="border-l-2 border-line pl-3 text-[11px] leading-relaxed text-ink-muted">
                OpenCode owns its provider credentials. AntiSlop creates a session on your
                running server, sends the composed design prompt, waits for the reply and
                deletes the session.
              </p>
            ) : null}
          </>
        ) : (
          <div className="border border-line bg-canvas px-3 py-3 text-xs leading-relaxed text-ink-muted">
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
      eyebrow="Project context"
      title="Attach a directory"
      footer={
        <>
          <button type="button" className="btn-quiet" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => onAttach(value.trim() || ".")}
            disabled={attaching}
          >
            {attaching ? <Spinner /> : <Folder size={13} />}
            Inspect and attach
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <Field
          label="Absolute or relative path"
          htmlFor="attach-path"
          hint="The backend rejects paths outside ANTISLOP_ALLOWED_ROOTS."
        >
          <input
            id="attach-path"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder="/path/to/your/site"
            className="field font-mono text-[11px]"
            spellCheck={false}
          />
        </Field>

        {config?.settings.recentProjects.length ? (
          <div>
            <SectionLabel className="mb-2">Recent</SectionLabel>
            <div className="space-y-1">
              {config.settings.recentProjects.map((path) => (
                <button
                  key={path}
                  type="button"
                  onClick={() => setValue(path)}
                  className={cx(
                    "flex w-full items-center justify-between border px-2 py-1.5 text-left transition-colors",
                    value === path
                      ? "border-ink bg-paper"
                      : "border-line bg-canvas hover:border-ink/50",
                  )}
                >
                  <span className="truncate font-mono text-[10px] text-ink-soft">
                    {shortPath(path)}
                  </span>
                  <span className="ml-3 shrink-0 font-mono text-[9px] text-ink-faint">
                    use
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <div className="border-t border-line pt-3">
          <SectionLabel className="mb-1">Allowed roots</SectionLabel>
          {config?.allowedRoots.map((root) => (
            <button
              key={root}
              type="button"
              onClick={() => setValue(root)}
              className="block w-full break-all text-left font-mono text-[9.5px] leading-relaxed text-ink-faint hover:text-ink"
            >
              {root}
            </button>
          ))}
        </div>

        {error ? <ErrorBanner message={error} /> : null}
      </div>
    </Modal>
  );
}
