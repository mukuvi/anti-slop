import { useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  Folder,
  Palette,
  RefreshCw,
  X,
} from "lucide-react";
import { cx, shortPath } from "../lib/format";
import type { AnalysisEvent, Finding } from "../lib/types";
import { ScoreDial, SectionLabel, SeverityBadge, Spinner, Tabs } from "./ui";

type Tab = "project" | "review" | "direction";

export function ContextPanel({
  projectPath,
  analysis,
  direction,
  onClose,
  onOpenProject,
  onOpenReview,
  onRefresh,
  refreshing,
  mobileOpen,
}: {
  projectPath: string;
  analysis: AnalysisEvent | null;
  direction: AnalysisEvent["direction"];
  onClose: () => void;
  onOpenProject: () => void;
  onOpenReview: () => void;
  onRefresh: () => void;
  refreshing: boolean;
  mobileOpen: boolean;
}) {
  const [tab, setTab] = useState<Tab>("project");
  const project = analysis?.project ?? null;
  const review = analysis?.review ?? null;

  return (
    <>
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-30 bg-ink/35 xl:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      ) : null}
      <aside
        className={cx(
          "fixed inset-y-0 right-0 z-40 flex w-[340px] max-w-[90vw] shrink-0 flex-col border-l border-line bg-paper transition-transform duration-240 xl:static xl:z-0 xl:translate-x-0",
          mobileOpen ? "translate-x-0" : "translate-x-full",
        )}
        aria-label="Project context"
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <SectionLabel>Context</SectionLabel>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing || !projectPath}
              className="flex h-6 w-6 items-center justify-center border border-transparent text-ink-faint hover:border-line hover:text-ink disabled:opacity-40"
              aria-label="Refresh project context"
            >
              {refreshing ? <Spinner /> : <RefreshCw size={13} />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-6 w-6 items-center justify-center border border-transparent text-ink-faint hover:border-line hover:text-ink xl:hidden"
              aria-label="Close context"
            >
              <X size={14} />
            </button>
          </div>
        </div>

        <div className="px-4 pt-2">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { value: "project", label: "Project" },
              { value: "review", label: "Review" },
              { value: "direction", label: "Direction" },
            ]}
          />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          {tab === "project" ? (
            <div className="space-y-5">
              <div>
                <div className="font-display text-xl leading-tight text-ink">
                  {project?.name ?? (projectPath ? "Not inspected yet" : "No project attached")}
                </div>
                <div className="mt-1 break-all font-mono text-[9.5px] leading-relaxed text-ink-faint">
                  {projectPath
                    ? shortPath(projectPath)
                    : "Attach a project to read its code and tokens."}
                </div>
              </div>

              {project ? (
                <>
                  <dl className="space-y-1.5 border-t border-line pt-3 text-xs">
                    {[
                      ["Framework", `${project.framework}${project.frameworkVersion ? ` ${project.frameworkVersion}` : ""}`],
                      ["Styling", project.styling.join(", ")],
                      ["TypeScript", project.typescript ? "yes" : "no"],
                      ["Components", String(project.components)],
                      ["Routes", project.pages.length > 0 ? project.pages.slice(0, 4).join(", ") : "none detected"],
                      ["AntiSlop", project.hasAntiSlop ? "configured" : "not configured"],
                    ].map(([key, value]) => (
                      <div key={key} className="flex justify-between gap-4">
                        <dt className="shrink-0 font-mono text-[9px] uppercase tracking-[0.08em] text-ink-faint">
                          {key}
                        </dt>
                        <dd className="text-right text-[11.5px] leading-snug text-ink-soft">
                          {value}
                        </dd>
                      </div>
                    ))}
                  </dl>

                  {project.signals.length > 0 ? (
                    <div className="border-t border-line pt-3">
                      <SectionLabel className="mb-2">Signals</SectionLabel>
                      <ul className="space-y-1.5">
                        {project.signals.slice(0, 5).map((signal) => (
                          <li
                            key={signal}
                            className="flex gap-2 text-[11.5px] leading-snug text-ink-muted"
                          >
                            <span className="mt-1.5 h-1 w-1 shrink-0 bg-ink-faint" />
                            {signal}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {project.warnings.length > 0 ? (
                    <div className="border border-ochre/40 bg-ochre/5 px-3 py-2">
                      <SectionLabel className="mb-1 !text-[#7a5a18]">Warnings</SectionLabel>
                      {project.warnings.map((warning) => (
                        <p key={warning} className="text-[11px] leading-snug text-ink-muted">
                          {warning}
                        </p>
                      ))}
                    </div>
                  ) : null}

                  <button
                    type="button"
                    onClick={onOpenProject}
                    className="flex w-full items-center justify-between border border-line bg-canvas px-3 py-2 text-left text-xs text-ink transition-colors hover:border-ink"
                  >
                    <span className="flex items-center gap-2">
                      <Folder size={12} /> Project detail and agent config
                    </span>
                    <ChevronRight size={13} />
                  </button>
                </>
              ) : (
                <p className="text-xs leading-relaxed text-ink-muted">
                  Attach a directory from the composer. AntiSlop only reads projects inside
                  the allowed roots configured on the server.
                </p>
              )}
            </div>
          ) : null}

          {tab === "review" ? (
            <div className="space-y-5">
              {review ? (
                <>
                  <div className="flex items-center justify-between">
                    <ScoreDial
                      score={review.filesScanned === 0 ? 0 : review.score}
                      grade={review.filesScanned === 0 ? undefined : review.grade}
                      size={68}
                      label={review.filesScanned === 0 ? "Not scored" : "Slop score"}
                    />
                    <div className="text-right">
                      <div className="label">Files</div>
                      <div className="font-display text-2xl">{review.filesScanned}</div>
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-ink-muted">{review.summary}</p>

                  <div className="grid grid-cols-4 gap-1">
                    {(["critical", "high", "medium", "low"] as const).map((severity) => (
                      <div key={severity} className="border border-line bg-canvas px-2 py-2">
                        <div className="font-mono text-[8.5px] uppercase tracking-[0.08em] text-ink-faint">
                          {severity.slice(0, 4)}
                        </div>
                        <div className="font-display text-lg leading-none text-ink">
                          {review.counts[severity]}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2 border-t border-line pt-3">
                    <SectionLabel>Priority findings</SectionLabel>
                    {review.findings.slice(0, 4).map((finding: Finding) => (
                      <div key={finding.id} className="border-b border-line/70 pb-2 last:border-0">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-[11.5px] font-medium leading-snug text-ink">
                            {finding.title}
                          </span>
                          <SeverityBadge severity={finding.severity} />
                        </div>
                        <p className="mt-1 line-clamp-2 font-mono text-[9px] text-ink-faint">
                          {finding.evidence}
                        </p>
                      </div>
                    ))}
                    {review.findings.length === 0 ? (
                      <p className="text-xs text-ink-muted">
                        No tracked generic patterns in this pass.
                      </p>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    onClick={onOpenReview}
                    className="flex w-full items-center justify-between border border-line bg-canvas px-3 py-2 text-xs text-ink transition-colors hover:border-ink"
                  >
                    <span className="flex items-center gap-2">
                      <BookOpen size={12} /> Full review and screenshots
                    </span>
                    <ArrowUpRight size={13} />
                  </button>
                </>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs leading-relaxed text-ink-muted">
                    No review in this session yet. Run one against the attached project,
                    optionally with a rendered URL.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenReview}
                    disabled={!projectPath}
                    className="btn-secondary w-full disabled:opacity-40"
                  >
                    Open review
                  </button>
                </div>
              )}
            </div>
          ) : null}

          {tab === "direction" ? (
            <div className="space-y-5">
              {direction ? (
                <>
                  <div>
                    <SectionLabel className="mb-1">Active direction</SectionLabel>
                    <div className="font-display text-xl leading-tight text-ink">
                      {direction.name}
                    </div>
                    <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink-muted">
                      {direction.summary}
                    </p>
                  </div>

                  <div>
                    <SectionLabel className="mb-2 flex items-center gap-1.5">
                      <Palette size={10} /> Palette
                    </SectionLabel>
                    <div className="grid grid-cols-4 gap-1">
                      {[
                        ["bg", direction.palette.background],
                        ["surface", direction.palette.surface],
                        ["ink", direction.palette.ink],
                        ["accent", direction.palette.accent],
                      ].map(([label, value]) => (
                        <div key={label}>
                          <div
                            className="h-9 border border-line"
                            style={{ background: value }}
                          />
                          <div className="mt-1 truncate font-mono text-[8px] uppercase tracking-[0.06em] text-ink-faint">
                            {label}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <dl className="space-y-1.5 border-t border-line pt-3 text-xs">
                    {[
                      ["Display", direction.fonts.display],
                      ["Body", direction.fonts.body],
                      ["Mono", direction.fonts.mono],
                      ["Background", direction.background],
                      ["Motion", direction.motion],
                      ["Radius", direction.radius],
                    ].map(([key, value]) => (
                      <div key={key} className="flex justify-between gap-4">
                        <dt className="font-mono text-[9px] uppercase tracking-[0.08em] text-ink-faint">
                          {key}
                        </dt>
                        <dd className="text-right text-[11.5px] text-ink-soft">{value}</dd>
                      </div>
                    ))}
                  </dl>

                  <button
                    type="button"
                    onClick={onOpenProject}
                    className="flex w-full items-center justify-between border border-line bg-canvas px-3 py-2 text-xs text-ink transition-colors hover:border-ink"
                  >
                    <span>Generate or apply a direction</span>
                    <ArrowUpRight size={13} />
                  </button>
                </>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs leading-relaxed text-ink-muted">
                    No direction generated in this session. Ask for a page, a redesign or a
                    direction in the workspace.
                  </p>
                </div>
              )}
            </div>
          ) : null}
        </div>

        <div className="border-t border-line px-4 py-3">
          <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint">
            <span>Read-only inspection</span>
            <span className="h-1.5 w-1.5 bg-moss" />
          </div>
        </div>
      </aside>
    </>
  );
}
