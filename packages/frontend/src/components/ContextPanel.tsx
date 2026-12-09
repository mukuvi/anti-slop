import { useState } from "react";
import { cx, shortPath } from "../lib/format";
import type { AnalysisEvent, Finding } from "../lib/types";
import { ScoreDial, SeverityBadge, Spinner, Tabs } from "./ui";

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
          className="fixed inset-0 z-40 bg-black/25 xl:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      ) : null}
      <aside
        className={cx(
          "z-50 flex w-[300px] shrink-0 flex-col border-l border-line bg-paper xl:z-0",
          "max-xl:fixed max-xl:inset-y-0 max-xl:right-0 max-xl:transition-transform",
          mobileOpen ? "max-xl:translate-x-0" : "max-xl:translate-x-full",
          "xl:static xl:translate-x-0",
        )}
        aria-label="Context"
      >
        <div className="flex items-center justify-between border-b border-line bg-paper-deep px-2 py-1">
          <span className="text-[11px] font-bold">Context</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              className="btn !min-h-[22px] !px-2 !py-0"
              onClick={onRefresh}
              disabled={refreshing || !projectPath}
            >
              {refreshing ? <Spinner /> : null}
              Refresh
            </button>
            <button
              type="button"
              className="btn !min-h-[22px] !px-1.5 !py-0 xl:hidden"
              onClick={onClose}
              aria-label="Close context"
            >
              ×
            </button>
          </div>
        </div>

        <div className="px-1.5 pt-1">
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

        <div className="tk-tabpanel m-1.5 min-h-0 flex-1 overflow-y-auto !bg-paper p-2">
          {tab === "project" ? (
            <div className="space-y-2">
              <fieldset className="tk-group">
                <legend>Subject</legend>
                <div className="text-[12px] font-bold">
                  {project?.name ?? (projectPath ? "Not inspected" : "No project")}
                </div>
                <div className="mt-0.5 break-all font-mono text-[10px] text-ink-muted">
                  {projectPath ? shortPath(projectPath) : "No directory attached"}
                </div>
                {project ? (
                  <div className="mt-2">
                    <div className="ledger-row">
                      <span className="text-[10.5px] text-ink-muted">Framework</span>
                      <span className="text-[11px]">
                        {project.framework}
                        {project.frameworkVersion ? ` ${project.frameworkVersion}` : ""}
                      </span>
                    </div>
                    <div className="ledger-row">
                      <span className="text-[10.5px] text-ink-muted">Styling</span>
                      <span className="text-right text-[11px]">
                        {project.styling.join(", ")}
                      </span>
                    </div>
                    <div className="ledger-row">
                      <span className="text-[10.5px] text-ink-muted">Components</span>
                      <span className="text-[11px]">{project.components}</span>
                    </div>
                    <div className="ledger-row">
                      <span className="text-[10.5px] text-ink-muted">Routes</span>
                      <span className="max-w-[170px] truncate text-right text-[11px]">
                        {project.pages.length}
                      </span>
                    </div>
                    <div className="ledger-row">
                      <span className="text-[10.5px] text-ink-muted">AntiSlop</span>
                      <span className="text-[11px]">
                        {project.hasAntiSlop ? "configured" : "not configured"}
                      </span>
                    </div>
                  </div>
                ) : null}
              </fieldset>

              {project?.signals.length ? (
                <fieldset className="tk-group">
                  <legend>Signals</legend>
                  <ul className="space-y-1">
                    {project.signals.slice(0, 5).map((signal) => (
                      <li key={signal} className="flex gap-1.5 text-[10.5px] leading-snug">
                        <span className="mt-[5px] h-1 w-1 shrink-0 bg-ink" />
                        {signal}
                      </li>
                    ))}
                  </ul>
                </fieldset>
              ) : null}

              {project?.warnings.length ? (
                <fieldset className="tk-group">
                  <legend>Warnings</legend>
                  {project.warnings.map((warning) => (
                    <p key={warning} className="text-[10.5px] leading-snug text-ochre">
                      {warning}
                    </p>
                  ))}
                </fieldset>
              ) : null}

              <button type="button" className="btn w-full" onClick={onOpenProject}>
                Open project settings
              </button>
            </div>
          ) : null}

          {tab === "review" ? (
            <div className="space-y-2">
              {review ? (
                <>
                  <fieldset className="tk-group">
                    <legend>Score</legend>
                    <div className="flex items-center justify-between">
                      <ScoreDial
                        score={review.filesScanned === 0 ? 0 : review.score}
                        grade={review.filesScanned === 0 ? undefined : review.grade}
                        size={62}
                        label={review.filesScanned === 0 ? "Not scored" : "Slop score"}
                      />
                      <div className="text-right text-[10.5px] text-ink-muted">
                        <div>{review.filesScanned} files</div>
                        <div>{review.findings.length} findings</div>
                      </div>
                    </div>
                    <p className="mt-2 text-[10.5px] leading-snug text-ink-muted">
                      {review.summary}
                    </p>
                  </fieldset>

                  <fieldset className="tk-group">
                    <legend>Counts</legend>
                    <div className="grid grid-cols-4 gap-1">
                      {(["critical", "high", "medium", "low"] as const).map((severity) => (
                        <div key={severity} className="tk-sunken px-1 py-1 text-center">
                          <div className="text-[9px] uppercase text-ink-muted">
                            {severity.slice(0, 4)}
                          </div>
                          <div className="text-[15px] font-bold">{review.counts[severity]}</div>
                        </div>
                      ))}
                    </div>
                  </fieldset>

                  <fieldset className="tk-group">
                    <legend>Priority findings</legend>
                    <ul>
                      {review.findings.slice(0, 5).map((finding: Finding) => (
                        <li key={finding.id} className="border-b border-line/60 py-1.5 last:border-0">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-[10.5px] leading-snug">{finding.title}</span>
                            <SeverityBadge severity={finding.severity} />
                          </div>
                          <div className="mt-0.5 font-mono text-[9px] text-ink-faint">
                            {finding.file ?? "project"}
                            {finding.line ? `:${finding.line}` : ""}
                          </div>
                        </li>
                      ))}
                      {review.findings.length === 0 ? (
                        <li className="text-[10.5px] text-ink-muted">No findings.</li>
                      ) : null}
                    </ul>
                  </fieldset>

                  <button type="button" className="btn w-full" onClick={onOpenReview}>
                    Open full review
                  </button>
                </>
              ) : (
                <>
                  <p className="text-[10.5px] leading-snug text-ink-muted">
                    No review in this session. Run one from the Review tab.
                  </p>
                  <button
                    type="button"
                    className="btn w-full"
                    onClick={onOpenReview}
                    disabled={!projectPath}
                  >
                    Open review
                  </button>
                </>
              )}
            </div>
          ) : null}

          {tab === "direction" ? (
            <div className="space-y-2">
              {direction ? (
                <>
                  <fieldset className="tk-group">
                    <legend>Direction</legend>
                    <div className="text-[12px] font-bold">{direction.name}</div>
                    <p className="mt-1 text-[10.5px] leading-snug text-ink-muted">
                      {direction.summary}
                    </p>
                  </fieldset>

                  <fieldset className="tk-group">
                    <legend>Palette</legend>
                    <div className="grid grid-cols-4 gap-1">
                      {[
                        ["bg", direction.palette.background],
                        ["surface", direction.palette.surface],
                        ["ink", direction.palette.ink],
                        ["accent", direction.palette.accent],
                      ].map(([label, value]) => (
                        <div key={label}>
                          <div
                            className="h-8 border border-ink"
                            style={{ background: value }}
                          />
                          <div className="mt-0.5 truncate text-[9px] text-ink-muted">
                            {label}
                          </div>
                        </div>
                      ))}
                    </div>
                  </fieldset>

                  <fieldset className="tk-group">
                    <legend>System</legend>
                    <div className="ledger-row">
                      <span className="text-[10.5px] text-ink-muted">Display</span>
                      <span className="text-[11px]">{direction.fonts.display}</span>
                    </div>
                    <div className="ledger-row">
                      <span className="text-[10.5px] text-ink-muted">Body</span>
                      <span className="text-[11px]">{direction.fonts.body}</span>
                    </div>
                    <div className="ledger-row">
                      <span className="text-[10.5px] text-ink-muted">Mono</span>
                      <span className="text-[11px]">{direction.fonts.mono}</span>
                    </div>
                    <div className="ledger-row">
                      <span className="text-[10.5px] text-ink-muted">Background</span>
                      <span className="text-[11px]">{direction.background}</span>
                    </div>
                    <div className="ledger-row">
                      <span className="text-[10.5px] text-ink-muted">Motion</span>
                      <span className="text-[11px]">{direction.motion}</span>
                    </div>
                  </fieldset>
                </>
              ) : (
                <p className="text-[10.5px] leading-snug text-ink-muted">
                  No direction in this session. Ask for a page or a redesign.
                </p>
              )}
            </div>
          ) : null}
        </div>
      </aside>
    </>
  );
}
