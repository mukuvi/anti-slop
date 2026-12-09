import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  FolderSearch,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { api, ApiError } from "../lib/api";
import { cx, shortPath } from "../lib/format";
import type {
  AppConfig,
  Direction,
  InspectResponse,
  ValidationIssue,
} from "../lib/types";
import { ErrorBanner, Field, Modal, SectionLabel, Toggle, Spinner } from "./ui";

function issueTone(level: ValidationIssue["level"]): string {
  if (level === "error") return "text-vermilion";
  if (level === "warning") return "text-[#7a5a18]";
  return "text-ink-faint";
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

  const directions = useMemo(() => {
    if (!direction) return [];
    return direction.typography.hierarchy;
  }, [direction]);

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
        brief: brief.trim() || `Develop a direction for ${inspection?.project.name ?? "this project"}.`,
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
    <div className="mx-auto w-full max-w-[1120px] px-4 py-8 sm:px-8 sm:py-10">
      <div className="label mb-3">Project</div>
      <h2 className="max-w-[24ch] font-display text-[36px] leading-[1.03] tracking-[-0.02em] text-ink sm:text-[46px]">
        One design system, kept on purpose.
      </h2>
      <p className="mt-3 max-w-[66ch] text-sm leading-relaxed text-ink-muted">
        Inspect the framework, components and tokens. Adopt a direction once, then make the
        project's own rules the source of truth. AntiSlop does not rebuild your site; it
        keeps every later change inside a decided system.
      </p>

      <div className="mt-6 flex flex-col gap-2 border border-line bg-canvas p-3 sm:flex-row sm:items-end sm:p-4">
        <Field label="Project directory" htmlFor="project-path" className="flex-1">
          <input
            id="project-path"
            value={pathInput}
            onChange={(event) => setPathInput(event.target.value)}
            placeholder="/path/to/project"
            spellCheck={false}
            className="field font-mono text-[11px]"
          />
        </Field>
        <button
          type="button"
          onClick={inspect}
          disabled={loading}
          className="btn-primary h-[38px]"
        >
          {loading ? <Loader2 size={14} className="animate-spin" /> : <FolderSearch size={14} />}
          {loading ? "Inspecting" : "Inspect project"}
        </button>
      </div>

      {error ? <div className="mt-3"><ErrorBanner message={error} /></div> : null}

      {!inspection ? (
        <div className="mt-8 border border-dashed border-line px-6 py-10">
          <div className="font-display text-2xl text-ink">Attach a project to begin.</div>
          <p className="mt-2 max-w-[58ch] text-sm leading-relaxed text-ink-muted">
            The backend only reads directories inside its allowed roots. Configure
            ANTISLOP_ALLOWED_ROOTS if the project lives elsewhere.
          </p>
          {appConfig ? (
            <div className="mt-4 border-t border-line pt-3">
              <SectionLabel className="mb-1">Allowed roots</SectionLabel>
              {appConfig.allowedRoots.map((root) => (
                <div key={root} className="break-all font-mono text-[10px] text-ink-faint">
                  {root}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="space-y-8">
            <section>
              <div className="flex flex-wrap items-end justify-between gap-3 border-b border-ink pb-3">
                <div>
                  <div className="label mb-1">Attached project</div>
                  <h3 className="font-display text-2xl leading-tight text-ink">
                    {inspection.project.name}
                  </h3>
                  <div className="mt-1 break-all font-mono text-[9.5px] text-ink-faint">
                    {shortPath(inspection.project.root)}
                  </div>
                </div>
                <div className="text-right font-mono text-[9px] uppercase tracking-[0.08em] text-ink-faint">
                  <div>
                    {inspection.project.framework}
                    {inspection.project.frameworkVersion
                      ? ` ${inspection.project.frameworkVersion}`
                      : ""}
                  </div>
                  <div>{inspection.project.typescript ? "TypeScript" : "JavaScript"}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-px border-b border-line bg-line sm:grid-cols-4">
                {[
                  ["Components", String(inspection.project.components.length)],
                  ["Routes", String(inspection.project.pages.length)],
                  ["Stylesheets", String(inspection.project.stylesheets.length)],
                  ["Files read", String(inspection.project.scannedFiles)],
                ].map(([label, value]) => (
                  <div key={label} className="bg-paper px-3 py-3">
                    <div className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-ink-faint">
                      {label}
                    </div>
                    <div className="font-display text-2xl leading-none text-ink">{value}</div>
                  </div>
                ))}
              </div>

              <dl className="mt-4 space-y-2 text-xs">
                <div className="flex justify-between gap-4">
                  <dt className="label">Styling</dt>
                  <dd className="text-right text-ink-soft">
                    {inspection.project.styling.join(", ")}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="label">Package manager</dt>
                  <dd className="text-right text-ink-soft">
                    {inspection.project.packageManager}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="label">Design system</dt>
                  <dd className="text-right text-ink-soft">
                    {config ? "configured" : "not configured"}
                  </dd>
                </div>
              </dl>

              {inspection.project.signals.length > 0 ? (
                <div className="mt-4">
                  <SectionLabel className="mb-2">Signals</SectionLabel>
                  <ul className="space-y-1.5">
                    {inspection.project.signals.map((signal) => (
                      <li key={signal} className="flex gap-2 text-[11.5px] leading-snug text-ink-muted">
                        <span className="mt-1.5 h-1 w-1 shrink-0 bg-ink-faint" />
                        {signal}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {inspection.project.warnings.length > 0 ? (
                <div className="mt-4 border border-ochre/40 bg-ochre/5 px-3 py-2">
                  {inspection.project.warnings.map((warning) => (
                    <p key={warning} className="text-[11px] leading-snug text-ink-muted">
                      {warning}
                    </p>
                  ))}
                </div>
              ) : null}
            </section>

            <section>
              <div className="flex items-center justify-between border-b border-line pb-2">
                <SectionLabel>Design system validation</SectionLabel>
                {validation ? (
                  <span
                    className={cx(
                      "font-mono text-[9px] uppercase tracking-[0.1em]",
                      validation.valid ? "text-moss" : "text-vermilion",
                    )}
                  >
                    {validation.valid ? "Structurally valid" : "Needs attention"}
                  </span>
                ) : null}
              </div>
              {validation ? (
                <div className="mt-3">
                  <p className="text-xs text-ink-muted">
                    {validation.stats.colors} colours · {validation.stats.contrastPairs} contrast
                    pairs · {validation.stats.contrastFailures} failures ·{" "}
                    {validation.stats.sizes} type sizes · {validation.stats.spacingSteps} spacing
                    steps
                  </p>
                  <div className="mt-3 space-y-2">
                    {validation.issues.length === 0 ? (
                      <p className="flex items-center gap-2 text-xs text-moss">
                        <ShieldCheck size={13} /> No structural or contrast issues.
                      </p>
                    ) : (
                      validation.issues.map((issue, index) => (
                        <div key={`${issue.path}-${index}`} className="border-b border-line/70 pb-2">
                          <div className="flex items-start gap-2">
                            <span className={cx("mt-1 h-1.5 w-1.5 shrink-0", issue.level === "error" ? "bg-vermilion" : issue.level === "warning" ? "bg-ochre" : "bg-ink-faint")} />
                            <div>
                              <div className={cx("font-mono text-[9px] uppercase tracking-[0.08em]", issueTone(issue.level))}>
                                {issue.level} · {issue.path}
                              </div>
                              <p className="mt-0.5 text-[11.5px] leading-snug text-ink-soft">
                                {issue.message}
                              </p>
                              {issue.fix ? (
                                <p className="mt-0.5 text-[11px] leading-snug text-ink-faint">
                                  Fix: {issue.fix}
                                </p>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ) : (
                <p className="mt-3 text-xs text-ink-muted">
                  Adopt a direction to create and validate a design system.
                </p>
              )}
            </section>

            {config ? (
              <section>
                <div className="flex items-center justify-between border-b border-line pb-2">
                  <SectionLabel>Agent policy for this project</SectionLabel>
                  {agentSaved ? (
                    <span className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.1em] text-moss">
                      <Check size={10} /> Saved
                    </span>
                  ) : null}
                </div>
                {agentError ? <div className="mt-3"><ErrorBanner message={agentError} /></div> : null}
                <div className="mt-1">
                  <div className="border-b border-line py-3">
                    <div className="label mb-1.5">Strictness</div>
                    <div className="flex gap-1">
                      {(["advisory", "balanced", "strict"] as const).map((level) => (
                        <button
                          key={level}
                          type="button"
                          onClick={() => setAgentForm({ ...agentForm, strictness: level })}
                          className={cx(
                            "border px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.08em] transition-colors",
                            agentForm.strictness === level
                              ? "border-ink bg-ink text-paper"
                              : "border-line text-ink-muted hover:border-ink hover:text-ink",
                          )}
                        >
                          {level}
                        </button>
                      ))}
                    </div>
                  </div>
                  <Toggle
                    label="Preserve the existing design"
                    description="Keep established structure, components and tokens unless explicitly changed."
                    checked={agentForm.preserveExistingDesign}
                    onChange={(value) =>
                      setAgentForm({ ...agentForm, preserveExistingDesign: value })
                    }
                  />
                  <Toggle
                    label="Require approval before file changes"
                    description="AntiSlop proposes patches; it does not write source files on its own."
                    checked={agentForm.requireApproval}
                    onChange={(value) =>
                      setAgentForm({ ...agentForm, requireApproval: value })
                    }
                  />
                  <Toggle
                    label="Allow file modification"
                    description="A policy flag for future integrations. The dashboard and MCP server remain read-only today."
                    checked={agentForm.allowFileModification}
                    onChange={(value) =>
                      setAgentForm({ ...agentForm, allowFileModification: value })
                    }
                  />
                  <div className="mt-3 flex items-center justify-between">
                    <p className="max-w-[44ch] text-[10.5px] leading-snug text-ink-faint">
                      Saving rewrites .antislop/config.json and regenerates rules.md. That is a
                      file change, so the save itself is the approval.
                    </p>
                    <button
                      type="button"
                      onClick={saveAgent}
                      disabled={savingAgent}
                      className="btn-secondary shrink-0 !px-3 !py-1.5 text-xs"
                    >
                      {savingAgent ? <Spinner /> : null}
                      Save policy
                    </button>
                  </div>
                </div>
              </section>
            ) : null}
          </div>

          <div className="space-y-8">
            {!config ? (
              <section className="border border-ink bg-canvas p-4">
                <SectionLabel className="mb-2">Adopt AntiSlop</SectionLabel>
                <h3 className="font-display text-2xl leading-tight text-ink">
                  Give this project a design memory.
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                  Creates .antislop/config.json and rules.md with a palette, type scale,
                  spacing, radii, motion, background rules and breakpoints. The site is not
                  rebuilt.
                </p>
                <button
                  type="button"
                  onClick={() => setInitOpen(true)}
                  className="btn-primary mt-4 w-full"
                >
                  Initialise design system <ArrowRight size={14} />
                </button>
              </section>
            ) : (
              <section>
                <div className="flex items-center justify-between border-b border-line pb-2">
                  <SectionLabel>Current direction</SectionLabel>
                  <button
                    type="button"
                    onClick={() => setRulesOpen(true)}
                    className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint hover:text-ink"
                  >
                    View rules
                  </button>
                </div>
                <div className="mt-3">
                  <div className="font-display text-2xl leading-tight text-ink">
                    {config.design.directionName ?? "Unnamed direction"}
                  </div>
                  <div className="mt-1 font-mono text-[9px] uppercase tracking-[0.08em] text-ink-faint">
                    {config.design.industry ?? "industry unset"} ·{" "}
                    {config.design.audience ?? "audience unset"}
                  </div>
                  {config.designSystem ? (
                    <>
                      <div className="mt-4 grid grid-cols-4 gap-1">
                        {Object.entries(config.designSystem.colors)
                          .slice(0, 8)
                          .map(([name, value]) => (
                            <div key={name}>
                              <div
                                className="h-8 border border-line"
                                style={{ background: value }}
                              />
                              <div className="mt-1 truncate font-mono text-[8px] text-ink-faint">
                                {name}
                              </div>
                            </div>
                          ))}
                      </div>
                      <dl className="mt-4 space-y-1.5 border-t border-line pt-3 text-xs">
                        <div className="flex justify-between gap-3">
                          <dt className="label">Display</dt>
                          <dd className="text-right text-ink-soft">
                            {config.designSystem.typography.display}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="label">Body</dt>
                          <dd className="text-right text-ink-soft">
                            {config.designSystem.typography.body}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="label">Scale</dt>
                          <dd className="text-right text-ink-soft">
                            {config.designSystem.typography.scaleRatio}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="label">Spacing</dt>
                          <dd className="text-right text-ink-soft">
                            {config.designSystem.spacing.scale.length} steps
                          </dd>
                        </div>
                      </dl>
                    </>
                  ) : null}
                </div>
              </section>
            )}

            <section>
              <div className="border-b border-line pb-2">
                <SectionLabel>Generate a direction</SectionLabel>
              </div>
              <div className="mt-3 space-y-3">
                <Field
                  label="What is the site for?"
                  htmlFor="direction-brief"
                  hint="Purpose, audience, industry and personality. One honest sentence is enough."
                >
                  <textarea
                    id="direction-brief"
                    value={brief}
                    onChange={(event) => setBrief(event.target.value)}
                    rows={3}
                    placeholder="A treasury dashboard for finance teams evaluating settlement risk. Calm, precise, not another blue SaaS."
                    className="field resize-none text-[12.5px]"
                  />
                </Field>
                <Field label="Industry hint" htmlFor="direction-industry">
                  <input
                    id="direction-industry"
                    value={industry}
                    onChange={(event) => setIndustry(event.target.value)}
                    placeholder="fintech, architecture, developer portfolio…"
                    className="field text-[12.5px]"
                  />
                </Field>
                {generateError ? <ErrorBanner message={generateError} /> : null}
                <button
                  type="button"
                  onClick={generate}
                  disabled={generating}
                  className="btn-secondary w-full"
                >
                  {generating ? <Spinner /> : null}
                  {generating ? "Generating" : "Generate direction"}
                </button>

                {direction ? (
                  <div className="border border-line bg-canvas p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="font-display text-xl leading-tight text-ink">
                          {direction.name}
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">
                          {direction.summary}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 grid grid-cols-5 gap-1">
                      {[
                        direction.palette.background,
                        direction.palette.surface,
                        direction.palette.ink,
                        direction.palette.accent,
                        direction.palette.support[0] ?? direction.palette.border,
                      ].map((color) => (
                        <div
                          key={color}
                          className="h-8 border border-line"
                          style={{ background: color }}
                          title={color}
                        />
                      ))}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[9px] text-ink-faint">
                      <span>{direction.typography.display.family}</span>
                      <span>+ {direction.typography.body.family}</span>
                      <span>· {direction.background.type}</span>
                      <span>· {direction.motion.level}</span>
                    </div>
                    <div className="mt-3 max-h-32 overflow-y-auto border-t border-line pt-2">
                      {directions.slice(0, 5).map((step) => (
                        <div
                          key={step.level}
                          className="flex items-baseline justify-between border-b border-line/50 py-1 text-[11px]"
                        >
                          <span className="font-mono text-[9px] uppercase tracking-[0.06em] text-ink-faint">
                            {step.level}
                          </span>
                          <span className="text-ink-soft">{step.size}</span>
                          <span className="font-mono text-[9px] text-ink-faint">
                            {step.lineHeight} / {step.weight}
                          </span>
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setApplyOpen(true)}
                      disabled={!config}
                      className="btn-primary mt-3 w-full !py-1.5 text-xs disabled:opacity-40"
                      title={config ? "Write this direction to .antislop" : "Initialise the project first"}
                    >
                      Apply to project
                    </button>
                  </div>
                ) : null}
              </div>
            </section>

            <section>
              <SectionLabel className="mb-2">Rules preview</SectionLabel>
              <p className="text-[11px] leading-relaxed text-ink-muted">
                The project rules are plain Markdown. They travel with the repository and
                are read by MCP clients and coding agents.{" "}
                {config ? (
                  <button
                    type="button"
                    onClick={() => setRulesOpen(true)}
                    className="underline decoration-line underline-offset-2 hover:text-ink"
                  >
                    Open rules.md
                  </button>
                ) : (
                  "Initialise the project to write them."
                )}
              </p>
            </section>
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
            <button type="button" className="btn-quiet" onClick={() => setInitOpen(false)}>
              Cancel
            </button>
            <button type="button" className="btn-primary" onClick={init} disabled={initing}>
              {initing ? <Spinner /> : null}
              Write .antislop files
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-ink-muted">
            This creates <code className="font-mono text-xs">.antislop/config.json</code> and{" "}
            <code className="font-mono text-xs">.antislop/rules.md</code>. No source file is
            modified.
          </p>
          <Field label="Brief" htmlFor="init-brief">
            <textarea
              id="init-brief"
              value={initBrief}
              onChange={(event) => setInitBrief(event.target.value)}
              rows={3}
              placeholder="What the site is for, who it serves, and how it should feel."
              className="field resize-none text-[12.5px]"
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Industry" htmlFor="init-industry">
              <input
                id="init-industry"
                value={initIndustry}
                onChange={(event) => setInitIndustry(event.target.value)}
                placeholder="fintech"
                className="field text-[12.5px]"
              />
            </Field>
            <Field label="Direction id (optional)" htmlFor="init-direction">
              <input
                id="init-direction"
                value={initDirection}
                onChange={(event) => setInitDirection(event.target.value)}
                placeholder="editorial-ledger"
                className="field font-mono text-[11px]"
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
            <button type="button" className="btn-quiet" onClick={() => setApplyOpen(false)}>
              Cancel
            </button>
            <button type="button" className="btn-primary" onClick={apply} disabled={applying}>
              {applying ? <Spinner /> : null}
              Apply and write tokens
            </button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-ink-muted">
          This replaces the project's design tokens in{" "}
          <code className="font-mono text-xs">.antislop/config.json</code> and regenerates{" "}
          <code className="font-mono text-xs">rules.md</code>. Source files are untouched.
          Existing components will not change until you implement the new tokens.
        </p>
        {!config ? (
          <p className="mt-3 border border-ochre/40 bg-ochre/5 px-3 py-2 text-xs text-ink-muted">
            This project has no config yet. Initialise it first so the direction has a home.
          </p>
        ) : null}
      </Modal>

      <Modal
        open={rulesOpen}
        onClose={() => setRulesOpen(false)}
        eyebrow="Project rules"
        title=".antislop/rules.md"
        wide
        footer={
          <>
            <span className="mr-auto font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint">
              Read by agents · travels with the repo
            </span>
            <button type="button" className="btn-secondary" onClick={() => setRulesOpen(false)}>
              Close
            </button>
          </>
        }
      >
        <pre className="max-h-[60vh] overflow-auto whitespace-pre-wrap border border-line bg-canvas p-4 font-mono text-[11px] leading-relaxed text-ink-soft">
          {config?.rules ?? inspection?.config?.rules ?? "No rules generated yet."}
        </pre>
      </Modal>
    </div>
  );
}
