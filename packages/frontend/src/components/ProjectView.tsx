import { useEffect, useMemo, useState } from "react";
import { api, ApiError } from "../lib/api";
import { cx, shortPath } from "../lib/format";
import type {
  AppConfig,
  Direction,
  InspectResponse,
  ValidationIssue,
} from "../lib/types";
import { ErrorBanner, Field, Modal, SectionLabel, Toggle, Spinner } from "./ui";

function issueColor(level: ValidationIssue["level"]): string {
  if (level === "error") return "text-vermilion";
  if (level === "warning") return "text-ochre";
  return "text-ink-muted";
}

export function ProjectView({
  projectPath,
  onProjectChange,
  appConfig,
  inspection,
  loading,
  error,
  onInspect,
}: {
  projectPath: string;
  onProjectChange: (path: string) => void;
  appConfig: AppConfig | null;
  inspection: InspectResponse | null;
  loading: boolean;
  error: string | null;
  onInspect: (path: string) => Promise<void>;
}) {
  const [pathInput, setPathInput] = useState(projectPath);
  const [brief, setBrief] = useState("");
  const [industry, setIndustry] = useState("");
  const [generating, setGenerating] = useState(false);
  const [direction, setDirection] = useState<Direction | null>(null);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [applyOpen, setApplyOpen] = useState(false);
  const [applying, setApplying] = useState(false);
  const [initOpen, setInitOpen] = useState(false);
  const [initBrief, setInitBrief] = useState("");
  const [initIndustry, setInitIndustry] = useState("");
  const [initDirection, setInitDirection] = useState("");
  const [initing, setIniting] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [agentForm, setAgentForm] = useState({
    strictness: "balanced" as "balanced" | "strict" | "advisory",
    preserveExistingDesign: true,
    requireApproval: true,
    allowFileModification: false,
  });
  const [savingAgent, setSavingAgent] = useState(false);
  const [agentSaved, setAgentSaved] = useState(false);
  const [agentError, setAgentError] = useState<string | null>(null);

  const config = inspection?.config ?? null;
  const validation = inspection?.validation ?? null;

  useEffect(() => {
    if (config) {
      setAgentForm({
        strictness: config.agent.strictness,
        preserveExistingDesign: config.agent.preserveExistingDesign,
        requireApproval: config.agent.requireApproval,
        allowFileModification: config.agent.allowFileModification,
      });
      setIndustry(config.design.industry ?? "");
    }
  }, [config]);

  useEffect(() => {
    setPathInput(projectPath);
  }, [projectPath]);

  const hierarchy = useMemo(
    () => direction?.typography.hierarchy ?? [],
    [direction],
  );

  const inspect = async () => {
    const value = pathInput.trim() || ".";
    onProjectChange(value);
    await onInspect(value);
  };

  const generate = async () => {
    setGenerating(true);
    setGenerateError(null);
    try {
      const result = await api.direction({
        brief:
          brief.trim() ||
          `Develop a direction for ${inspection?.project.name ?? "this project"}.`,
        industry: industry.trim() || undefined,
        count: 2,
        path: pathInput.trim() || undefined,
        apply: false,
      });
      setDirection(result.direction);
    } catch (caught) {
      setGenerateError(caught instanceof ApiError ? caught.message : (caught as Error).message);
    } finally {
      setGenerating(false);
    }
  };

  const apply = async () => {
    if (!direction) return;
    setApplying(true);
    setGenerateError(null);
    try {
      await api.direction({
        brief: brief.trim() || `Apply ${direction.name} to the project.`,
        industry: industry.trim() || undefined,
        path: pathInput.trim() || ".",
        apply: true,
        approved: true,
      });
      setApplyOpen(false);
      await onInspect(pathInput.trim() || ".");
    } catch (caught) {
      setGenerateError(caught instanceof ApiError ? caught.message : (caught as Error).message);
      setApplyOpen(false);
    } finally {
      setApplying(false);
    }
  };

  const init = async () => {
    setIniting(true);
    setInitError(null);
    try {
      await api.initProject({
        path: pathInput.trim() || ".",
        brief: initBrief.trim() || undefined,
        industry: initIndustry.trim() || undefined,
        directionId: initDirection || undefined,
        approved: true,
      });
      setInitOpen(false);
      await onInspect(pathInput.trim() || ".");
    } catch (caught) {
      setInitError(caught instanceof ApiError ? caught.message : (caught as Error).message);
    } finally {
      setIniting(false);
    }
  };

  const saveAgent = async () => {
    setSavingAgent(true);
    setAgentError(null);
    setAgentSaved(false);
    try {
      await api.updateProjectConfig({
        path: pathInput.trim() || ".",
        approved: true,
        agent: {
          strictness: agentForm.strictness,
          preserveExistingDesign: agentForm.preserveExistingDesign,
          requireApproval: agentForm.requireApproval,
          allowFileModification: agentForm.allowFileModification,
        },
      });
      setAgentSaved(true);
      window.setTimeout(() => setAgentSaved(false), 2200);
      await onInspect(pathInput.trim() || ".");
    } catch (caught) {
      setAgentError(caught instanceof ApiError ? caught.message : (caught as Error).message);
    } finally {
      setSavingAgent(false);
    }
  };

  return (
    <div className="p-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-1">
        <h2 className="text-[14px] font-bold">Project</h2>
        <span className="text-[10px] text-ink-muted">Design system memory</span>
      </div>
      <p className="mt-1 max-w-[90ch] text-[11px] leading-relaxed text-ink-muted">
        Inspect the framework and tokens, adopt a direction once, then keep every later
        change inside the written system. AntiSlop does not rebuild the site.
      </p>

      <fieldset className="tk-group mt-2">
        <legend>Subject directory</legend>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <Field label="Directory" htmlFor="project-path" className="flex-1">
            <input
              id="project-path"
              value={pathInput}
              onChange={(event) => setPathInput(event.target.value)}
              placeholder="/path/to/project"
              spellCheck={false}
              className="field font-mono !text-[10.5px]"
            />
          </Field>
          <button type="button" onClick={inspect} disabled={loading} className="btn btn-primary">
            {loading ? "Inspecting…" : "Inspect"}
          </button>
        </div>
      </fieldset>

      {error ? <div className="mt-2"><ErrorBanner message={error} /></div> : null}

      {!inspection ? (
        <fieldset className="tk-group mt-2">
          <legend>No subject</legend>
          <p className="max-w-[80ch] text-[11px] leading-relaxed">
            Attach a project directory to inspect the framework, components, routes and
            tokens. The backend only reads inside its allowed roots.
          </p>
          {appConfig ? (
            <div className="mt-2 border-t border-line pt-1.5">
              <SectionLabel className="mb-1">Allowed roots</SectionLabel>
              {appConfig.allowedRoots.map((root) => (
                <div key={root} className="break-all font-mono text-[10px]">
                  {root}
                </div>
              ))}
            </div>
          ) : null}
        </fieldset>
      ) : (
        <div className="mt-2 grid gap-2 xl:grid-cols-[1.05fr_0.95fr]">
          <div className="space-y-2">
            <fieldset className="tk-group !mt-0">
              <legend>Subject summary</legend>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <div className="text-[13px] font-bold">{inspection.project.name}</div>
                  <div className="break-all font-mono text-[9.5px] text-ink-muted">
                    {shortPath(inspection.project.root)}
                  </div>
                </div>
                <div className="text-right font-mono text-[9.5px] text-ink-muted">
                  <div>
                    {inspection.project.framework}
                    {inspection.project.frameworkVersion
                      ? ` ${inspection.project.frameworkVersion}`
                      : ""}
                  </div>
                  <div>{inspection.project.typescript ? "TypeScript" : "JavaScript"}</div>
                </div>
              </div>

              <div className="mt-2 grid grid-cols-4 gap-1">
                {[
                  ["Components", String(inspection.project.components.length)],
                  ["Routes", String(inspection.project.pages.length)],
                  ["Styles", String(inspection.project.stylesheets.length)],
                  ["Files", String(inspection.project.scannedFiles)],
                ].map(([label, value]) => (
                  <div key={label} className="tk-sunken px-1 py-1 text-center">
                    <div className="text-[9px] uppercase text-ink-muted">{label}</div>
                    <div className="text-[15px] font-bold">{value}</div>
                  </div>
                ))}
              </div>

              <div className="mt-2">
                <div className="ledger-row">
                  <span className="text-[10.5px] text-ink-muted">Styling</span>
                  <span className="text-[11px]">{inspection.project.styling.join(", ")}</span>
                </div>
                <div className="ledger-row">
                  <span className="text-[10.5px] text-ink-muted">Package manager</span>
                  <span className="text-[11px]">{inspection.project.packageManager}</span>
                </div>
                <div className="ledger-row">
                  <span className="text-[10.5px] text-ink-muted">Design system</span>
                  <span className="text-[11px]">{config ? "configured" : "not configured"}</span>
                </div>
              </div>

              {inspection.project.signals.length > 0 ? (
                <div className="mt-2 border-t border-line pt-1.5">
                  <SectionLabel className="mb-1">Signals</SectionLabel>
                  <ul className="space-y-0.5">
                    {inspection.project.signals.map((signal) => (
                      <li key={signal} className="flex gap-1.5 text-[10.5px] leading-snug">
                        <span className="mt-[5px] h-1 w-1 shrink-0 bg-ink" />
                        {signal}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {inspection.project.warnings.length > 0 ? (
                <div className="tk-sunken mt-2 border-ochre px-2 py-1">
                  {inspection.project.warnings.map((warning) => (
                    <p key={warning} className="text-[10.5px] leading-snug">
                      {warning}
                    </p>
                  ))}
                </div>
              ) : null}
            </fieldset>

            <fieldset className="tk-group">
              <legend>Design system validation</legend>
              {validation ? (
                <>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-[10px] text-ink-muted">
                      {validation.stats.colors} colours · {validation.stats.contrastPairs}{" "}
                      contrast pairs · {validation.stats.contrastFailures} failures
                    </span>
                    <span
                      className={cx(
                        "text-[10.5px] font-bold",
                        validation.valid ? "text-moss" : "text-vermilion",
                      )}
                    >
                      {validation.valid ? "valid" : "needs attention"}
                    </span>
                  </div>
                  <div className="mt-1.5 space-y-1">
                    {validation.issues.length === 0 ? (
                      <p className="text-[10.5px] text-moss">No structural or contrast issues.</p>
                    ) : (
                      validation.issues.map((issue, index) => (
                        <div key={`${issue.path}-${index}`} className="border-t border-line/60 pt-1">
                          <div className={cx("font-mono text-[9.5px] font-bold", issueColor(issue.level))}>
                            [{issue.level}] {issue.path}
                          </div>
                          <div className="text-[10.5px] leading-snug">{issue.message}</div>
                          {issue.fix ? (
                            <div className="text-[10px] leading-snug text-ink-muted">
                              Fix: {issue.fix}
                            </div>
                          ) : null}
                        </div>
                      ))
                    )}
                  </div>
                </>
              ) : (
                <p className="text-[10.5px] text-ink-muted">
                  Adopt a direction to create and validate a design system.
                </p>
              )}
            </fieldset>

            {config ? (
              <fieldset className="tk-group">
                <legend>Agent policy</legend>
                {agentError ? <div className="mb-1.5"><ErrorBanner message={agentError} /></div> : null}
                <div className="flex items-center gap-2 border-b border-line/60 py-1.5">
                  <span className="text-[11px] font-bold">Strictness</span>
                  <div className="flex gap-1">
                    {(["advisory", "balanced", "strict"] as const).map((level) => (
                      <button
                        key={level}
                        type="button"
                        onClick={() => setAgentForm({ ...agentForm, strictness: level })}
                        className={cx("btn !min-h-[22px] !px-2 !py-0", agentForm.strictness === level ? "font-bold" : "")}
                      >
                        {level}
                      </button>
                    ))}
                  </div>
                  {agentSaved ? <span className="ml-auto text-[10px] text-moss">Saved</span> : null}
                </div>
                <Toggle
                  label="Preserve the existing design"
                  description="Keep structure, components and tokens unless explicitly changed."
                  checked={agentForm.preserveExistingDesign}
                  onChange={(value) => setAgentForm({ ...agentForm, preserveExistingDesign: value })}
                />
                <Toggle
                  label="Require approval before file changes"
                  description="AntiSlop proposes changes; it does not write source files."
                  checked={agentForm.requireApproval}
                  onChange={(value) => setAgentForm({ ...agentForm, requireApproval: value })}
                />
                <Toggle
                  label="Allow file modification"
                  description="Policy flag for future integrations. Dashboard and MCP remain read-only."
                  checked={agentForm.allowFileModification}
                  onChange={(value) => setAgentForm({ ...agentForm, allowFileModification: value })}
                />
                <div className="mt-2 flex items-center justify-between gap-2 border-t border-line pt-1.5">
                  <span className="text-[10px] text-ink-muted">
                    Saving rewrites config.json and rules.md.
                  </span>
                  <button type="button" onClick={saveAgent} disabled={savingAgent} className="btn">
                    {savingAgent ? <Spinner /> : null}
                    Save policy
                  </button>
                </div>
              </fieldset>
            ) : null}
          </div>

          <div className="space-y-2">
            {!config ? (
              <fieldset className="tk-group !mt-0">
                <legend>Not initialised</legend>
                <p className="text-[11px] leading-relaxed">
                  Create <code className="font-mono">.antislop/config.json</code> and{" "}
                  <code className="font-mono">.antislop/rules.md</code> with a palette, type
                  scale, spacing, radii, motion and breakpoints.
                </p>
                <button type="button" onClick={() => setInitOpen(true)} className="btn btn-primary mt-2">
                  Initialise design system…
                </button>
              </fieldset>
            ) : (
              <fieldset className="tk-group !mt-0">
                <legend>Current direction</legend>
                <div className="flex items-baseline justify-between gap-2">
                  <div className="text-[12px] font-bold">
                    {config.design.directionName ?? "Unnamed direction"}
                  </div>
                  <button
                    type="button"
                    onClick={() => setRulesOpen(true)}
                    className="text-[10px] text-[#0000ee] underline"
                  >
                    View rules
                  </button>
                </div>
                <div className="font-mono text-[9.5px] text-ink-muted">
                  {config.design.industry ?? "industry unset"} ·{" "}
                  {config.design.audience ?? "audience unset"}
                </div>
                {config.designSystem ? (
                  <>
                    <div className="mt-2 grid grid-cols-4 gap-1">
                      {Object.entries(config.designSystem.colors)
                        .slice(0, 8)
                        .map(([name, value]) => (
                          <div key={name}>
                            <div className="h-8 border border-ink" style={{ background: value }} />
                            <div className="mt-0.5 truncate text-[9px] text-ink-muted">{name}</div>
                          </div>
                        ))}
                    </div>
                    <div className="mt-2">
                      <div className="ledger-row">
                        <span className="text-[10.5px] text-ink-muted">Display</span>
                        <span className="text-[11px]">{config.designSystem.typography.display}</span>
                      </div>
                      <div className="ledger-row">
                        <span className="text-[10.5px] text-ink-muted">Body</span>
                        <span className="text-[11px]">{config.designSystem.typography.body}</span>
                      </div>
                      <div className="ledger-row">
                        <span className="text-[10.5px] text-ink-muted">Scale</span>
                        <span className="text-[11px]">{config.designSystem.typography.scaleRatio}</span>
                      </div>
                      <div className="ledger-row">
                        <span className="text-[10.5px] text-ink-muted">Spacing</span>
                        <span className="text-[11px]">{config.designSystem.spacing.scale.length} steps</span>
                      </div>
                    </div>
                  </>
                ) : null}
              </fieldset>
            )}

            <fieldset className="tk-group">
              <legend>Generate direction</legend>
              <Field label="Brief" htmlFor="direction-brief">
                <textarea
                  id="direction-brief"
                  value={brief}
                  onChange={(event) => setBrief(event.target.value)}
                  rows={3}
                  placeholder="Purpose, audience, industry and personality."
                  className="field !min-h-[58px] resize-none !text-[11px]"
                />
              </Field>
              <Field label="Industry hint" htmlFor="direction-industry" className="mt-2">
                <input
                  id="direction-industry"
                  value={industry}
                  onChange={(event) => setIndustry(event.target.value)}
                  placeholder="fintech, architecture, developer portfolio…"
                  className="field !text-[11px]"
                />
              </Field>
              {generateError ? <div className="mt-1.5"><ErrorBanner message={generateError} /></div> : null}
              <button type="button" onClick={generate} disabled={generating} className="btn mt-2">
                {generating ? <Spinner /> : null}
                {generating ? "Generating…" : "Generate"}
              </button>

              {direction ? (
                <div className="tk-sunken mt-2 p-2">
                  <div className="text-[12px] font-bold">{direction.name}</div>
                  <p className="mt-0.5 text-[10.5px] leading-snug text-ink-muted">
                    {direction.summary}
                  </p>
                  <div className="mt-1.5 grid grid-cols-5 gap-1">
                    {[
                      direction.palette.background,
                      direction.palette.surface,
                      direction.palette.ink,
                      direction.palette.accent,
                      direction.palette.support[0] ?? direction.palette.border,
                    ].map((color) => (
                      <div
                        key={color}
                        className="h-7 border border-ink"
                        style={{ background: color }}
                        title={color}
                      />
                    ))}
                  </div>
                  <div className="mt-1 font-mono text-[9px] text-ink-muted">
                    {direction.typography.display.family} / {direction.typography.body.family} ·{" "}
                    {direction.background.type} · {direction.motion.level}
                  </div>
                  <div className="mt-1 max-h-24 overflow-y-auto">
                    {hierarchy.slice(0, 5).map((step) => (
                      <div key={step.level} className="ledger-row !py-0.5 text-[10.5px]">
                        <span className="text-ink-muted">{step.level}</span>
                        <span>{step.size}</span>
                        <span className="text-ink-muted">
                          {step.lineHeight} / {step.weight}
                        </span>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setApplyOpen(true)}
                    disabled={!config}
                    className="btn mt-1.5 w-full"
                    title={config ? "Write this direction to .antislop" : "Initialise the project first"}
                  >
                    Apply to project…
                  </button>
                </div>
              ) : null}
            </fieldset>

            <fieldset className="tk-group">
              <legend>Rules</legend>
              <p className="text-[10.5px] leading-snug text-ink-muted">
                Project rules are plain Markdown and travel with the repository.
              </p>
              {config ? (
                <button
                  type="button"
                  onClick={() => setRulesOpen(true)}
                  className="mt-1 text-[10px] text-[#0000ee] underline"
                >
                  Open .antislop/rules.md
                </button>
              ) : null}
            </fieldset>
          </div>
        </div>
      )}

      <Modal
        open={initOpen}
        onClose={() => setInitOpen(false)}
        eyebrow="File change requires approval"
        title="Initialise AntiSlop"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setInitOpen(false)}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary" onClick={init} disabled={initing}>
              {initing ? <Spinner /> : null}
              Write files
            </button>
          </>
        }
      >
        <div className="space-y-2">
          <p className="text-[11px] leading-relaxed">
            Creates <code className="font-mono">.antislop/config.json</code> and{" "}
            <code className="font-mono">.antislop/rules.md</code>. No source file is modified.
          </p>
          <Field label="Brief" htmlFor="init-brief">
            <textarea
              id="init-brief"
              value={initBrief}
              onChange={(event) => setInitBrief(event.target.value)}
              rows={3}
              placeholder="What the site is for, who it serves, and how it should feel."
              className="field !min-h-[58px] resize-none !text-[11px]"
            />
          </Field>
          <div className="grid gap-2 sm:grid-cols-2">
            <Field label="Industry" htmlFor="init-industry">
              <input
                id="init-industry"
                value={initIndustry}
                onChange={(event) => setInitIndustry(event.target.value)}
                placeholder="fintech"
                className="field !text-[11px]"
              />
            </Field>
            <Field label="Direction id (optional)" htmlFor="init-direction">
              <input
                id="init-direction"
                value={initDirection}
                onChange={(event) => setInitDirection(event.target.value)}
                placeholder="editorial-ledger"
                className="field font-mono !text-[10.5px]"
              />
            </Field>
          </div>
          {initError ? <ErrorBanner message={initError} /> : null}
        </div>
      </Modal>

      <Modal
        open={applyOpen}
        onClose={() => setApplyOpen(false)}
        eyebrow="File change requires approval"
        title={direction ? `Apply ${direction.name}?` : "Apply direction"}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setApplyOpen(false)}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary" onClick={apply} disabled={applying}>
              {applying ? <Spinner /> : null}
              Apply and write tokens
            </button>
          </>
        }
      >
        <p className="text-[11px] leading-relaxed">
          Replaces the project's design tokens in{" "}
          <code className="font-mono">.antislop/config.json</code> and regenerates{" "}
          <code className="font-mono">rules.md</code>. Source files are untouched.
        </p>
      </Modal>

      <Modal
        open={rulesOpen}
        onClose={() => setRulesOpen(false)}
        eyebrow="Project rules"
        title=".antislop/rules.md"
        wide
        footer={
          <button type="button" className="btn" onClick={() => setRulesOpen(false)}>
            Close
          </button>
        }
      >
        <pre className="tk-sunken max-h-[60vh] overflow-auto whitespace-pre-wrap p-2 font-mono text-[10.5px] leading-relaxed">
          {config?.rules ?? inspection?.config?.rules ?? "No rules generated yet."}
        </pre>
      </Modal>
    </div>
  );
}
