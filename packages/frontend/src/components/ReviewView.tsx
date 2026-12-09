import { useState } from "react";
import {
  AlertTriangle,
  Eye,
  Image as ImageIcon,
  Loader2,
  ScanSearch,
} from "lucide-react";
import { api, ApiError } from "../lib/api";
import { cx, shortPath } from "../lib/format";
import type {
  AppConfig,
  BrowserReview,
  Finding,
  Project,
  Review,
} from "../lib/types";
import { Markdown } from "./Markdown";
import {
  EmptyState,
  ErrorBanner,
  Field,
  ScoreDial,
  SectionLabel,
  SeverityBadge,
  Tabs,
} from "./ui";

type ResultTab = "findings" | "rendered" | "vision";
const SEVERITIES = ["all", "critical", "high", "medium", "low"] as const;

export function ReviewView({
  projectPath,
  onProjectChange,
  config,
  project,
  onProject,
}: {
  projectPath: string;
  onProjectChange: (path: string) => void;
  config: AppConfig | null;
  project: Project | null;
  onProject: (project: Project) => void;
}) {
  const [pathInput, setPathInput] = useState(projectPath);
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message: string; detail?: string } | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [browser, setBrowser] = useState<BrowserReview | null>(null);
  const [browserError, setBrowserError] = useState<string | undefined>();
  const [tab, setTab] = useState<ResultTab>("findings");
  const [severity, setSeverity] = useState<(typeof SEVERITIES)[number]>("all");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [visionLoading, setVisionLoading] = useState(false);
  const [vision, setVision] = useState<{ text: string; model: string } | null>(null);

  const run = async () => {
    setLoading(true);
    setError(null);
    setVision(null);
    try {
      const result = await api.review({
        path: pathInput.trim() || ".",
        url: url.trim() || undefined,
      });
      setReview(result.review);
      setBrowser(result.browser);
      setBrowserError(result.browserError);
      onProjectChange(pathInput.trim() || ".");
      setTab("findings");
      if (!project) {
        try {
          const inspected = await api.inspect(pathInput.trim() || ".");
          onProject(inspected.project);
        } catch {
          // The review still stands even if the inventory fails.
        }
      }
    } catch (caught) {
      const apiError = caught instanceof ApiError ? caught : null;
      setError({
        message: apiError?.message ?? (caught as Error).message,
        detail: apiError?.detail,
      });
    } finally {
      setLoading(false);
    }
  };

  const runVision = async () => {
    if (!url.trim()) {
      setError({ message: "Add the rendered URL before running a vision review." });
      return;
    }
    setVisionLoading(true);
    setError(null);
    try {
      const result = await api.vision({
        url: url.trim(),
        path: pathInput.trim() || undefined,
      });
      setVision({ text: result.text, model: result.model });
      setTab("vision");
    } catch (caught) {
      const apiError = caught instanceof ApiError ? caught : null;
      setError({
        message: apiError?.message ?? (caught as Error).message,
        detail: apiError?.detail,
      });
    } finally {
      setVisionLoading(false);
    }
  };

  const findings = (review?.findings ?? []).filter(
    (finding) => severity === "all" || finding.severity === severity,
  );
  const visionConfigured =
    config?.settings.vision.provider && config.settings.vision.provider !== "none";

  return (
    <div className="mx-auto w-full max-w-[1120px] px-4 py-8 sm:px-8 sm:py-10">
      <div className="label mb-3">Quality gate</div>
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h2 className="max-w-[22ch] font-display text-[36px] leading-[1.03] tracking-[-0.02em] text-ink sm:text-[46px]">
            Review the interface, not the intention.
          </h2>
          <p className="mt-3 max-w-[62ch] text-sm leading-relaxed text-ink-muted">
            Static rules read the source. The rendered pass measures the page at three
            widths, catches overflow, contrast and touch targets, and keeps screenshots
            as evidence. Every finding is contextual, not a ban.
          </p>
        </div>
        {project ? (
          <div className="shrink-0 border border-line bg-canvas px-3 py-2">
            <div className="label">Attached</div>
            <div className="mt-1 max-w-[240px] truncate font-mono text-[10px] text-ink">
              {shortPath(project.root)}
            </div>
            <div className="mt-0.5 font-mono text-[9px] text-ink-faint">
              {project.framework} · {project.components.length} components
            </div>
          </div>
        ) : null}
      </div>

      <div className="mt-7 grid gap-3 border border-line bg-canvas p-3 sm:grid-cols-[1.2fr_1fr_auto] sm:p-4">
        <Field label="Project directory" htmlFor="review-path">
          <input
            id="review-path"
            value={pathInput}
            onChange={(event) => setPathInput(event.target.value)}
            placeholder="/path/to/your/site"
            className="field font-mono text-[11px]"
            spellCheck={false}
          />
        </Field>
        <Field
          label="Rendered URL (optional)"
          htmlFor="review-url"
          hint={
            config?.browser.available
              ? "Adds screenshots and DOM checks. Three viewports take 10 to 15 seconds."
              : config?.browser.detail ?? "Playwright is not installed."
          }
        >
          <input
            id="review-url"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="http://localhost:3000"
            className="field font-mono text-[11px]"
            spellCheck={false}
          />
        </Field>
        <div className="flex items-end">
          <button
            type="button"
            onClick={run}
            disabled={loading}
            className="btn-primary h-[38px] w-full sm:w-auto"
          >
            {loading ? <Loader2 size={14} className="animate-spin" /> : <ScanSearch size={14} />}
            {loading ? "Reviewing" : "Run review"}
          </button>
        </div>
      </div>

      {error ? (
        <div className="mt-3">
          <ErrorBanner message={error.message} detail={error.detail} onRetry={run} />
        </div>
      ) : null}

      {!review ? (
        <div className="mt-8">
          <EmptyState title="No review in this session yet">
            Point the form at a project directory. Add a running URL to include rendered
            screenshots, contrast measurements and responsive overflow. A project without
            a URL still gets the static rules report.
          </EmptyState>
        </div>
      ) : (
        <div className="mt-8">
          <div className="flex flex-col gap-6 border-y border-line py-6 md:flex-row md:items-center md:justify-between">
            <ScoreDial
              score={review.filesScanned === 0 ? 0 : review.score}
              grade={review.filesScanned === 0 ? undefined : review.grade}
              size={92}
              label={review.filesScanned === 0 ? "Not scored" : "Slop score"}
            />
            <div className="max-w-[62ch]">
              <p className="text-sm leading-relaxed text-ink-soft">{review.summary}</p>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[9.5px] uppercase tracking-[0.08em] text-ink-faint">
                <span>{review.filesScanned} files scanned</span>
                <span>{review.mode} mode</span>
                <span>Generated {new Date(review.generatedAt).toLocaleString()}</span>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-1 md:grid-cols-2">
              {(["critical", "high", "medium", "low"] as const).map((key) => (
                <div key={key} className="border border-line px-3 py-2 text-center">
                  <div className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-ink-faint">
                    {key}
                  </div>
                  <div className="font-display text-xl leading-none">{review.counts[key]}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <Tabs
              value={tab}
              onChange={setTab}
              tabs={[
                { value: "findings", label: "Findings", count: review.findings.length },
                {
                  value: "rendered",
                  label: "Rendered",
                  count: browser?.findings.length ?? 0,
                },
                { value: "vision", label: "Vision" },
              ]}
            />
            {tab === "findings" ? (
              <div className="flex flex-wrap items-center gap-1">
                {SEVERITIES.map((entry) => (
                  <button
                    key={entry}
                    type="button"
                    onClick={() => setSeverity(entry)}
                    className={cx(
                      "border px-2 py-1 font-mono text-[9px] uppercase tracking-[0.08em] transition-colors",
                      severity === entry
                        ? "border-ink bg-ink text-paper"
                        : "border-line text-ink-muted hover:border-ink hover:text-ink",
                    )}
                  >
                    {entry}
                  </button>
                ))}
              </div>
            ) : null}
            {tab === "vision" ? (
              <button
                type="button"
                onClick={runVision}
                disabled={visionLoading || !visionConfigured}
                className="btn-secondary !px-3 !py-1.5 text-xs"
                title={
                  visionConfigured
                    ? "Send a screenshot to the configured vision model"
                    : "Configure a vision provider in Settings first"
                }
              >
                {visionLoading ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Eye size={12} />
                )}
                {visionLoading ? "Analysing" : "Run vision review"}
              </button>
            ) : null}
          </div>

          {tab === "findings" ? (
            <div className="mt-2">
              {findings.length === 0 ? (
                <p className="border-b border-line py-8 text-sm text-ink-muted">
                  No findings at this severity. A clean rules pass does not prove the design
                  is good, only that it avoids the tracked generic patterns.
                </p>
              ) : (
                findings.map((finding: Finding) => {
                  const open = expanded === finding.id;
                  return (
                    <div key={finding.id} className="border-b border-line">
                      <button
                        type="button"
                        onClick={() => setExpanded(open ? null : finding.id)}
                        className="flex w-full items-start gap-3 py-3.5 text-left transition-colors hover:bg-canvas"
                      >
                        <SeverityBadge severity={finding.severity} />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="text-[13.5px] font-medium text-ink">
                              {finding.title}
                            </span>
                            <span className="font-mono text-[9px] text-ink-faint">
                              {finding.file ?? "project-wide"}
                              {finding.line ? `:${finding.line}` : ""}
                              {finding.occurrences ? ` · ${finding.occurrences}×` : ""}
                            </span>
                          </div>
                          <p className="mt-1 line-clamp-2 font-mono text-[10px] leading-relaxed text-ink-faint">
                            {finding.evidence}
                          </p>
                        </div>
                      </button>
                      {open ? (
                        <div className="grid gap-4 border-t border-line/70 bg-canvas px-4 py-4 sm:grid-cols-2">
                          <div>
                            <SectionLabel className="mb-1">Why it matters</SectionLabel>
                            <p className="text-xs leading-relaxed text-ink-muted">
                              {finding.why}
                            </p>
                          </div>
                          <div>
                            <SectionLabel className="mb-1">Fix</SectionLabel>
                            <p className="text-xs leading-relaxed text-ink-soft">
                              {finding.suggestion}
                            </p>
                          </div>
                          <div className="sm:col-span-2 flex items-center justify-between border-t border-line/60 pt-2 font-mono text-[9px] uppercase tracking-[0.08em] text-ink-faint">
                            <span>Rule {finding.ruleId}</span>
                            <span>Confidence {Math.round(finding.confidence * 100)}%</span>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                })
              )}
            </div>
          ) : null}

          {tab === "rendered" ? (
            <div className="mt-3 space-y-5">
              {browserError ? (
                <div className="border border-ochre/50 bg-ochre/5 px-4 py-3">
                  <div className="flex items-start gap-2">
                    <AlertTriangle size={14} className="mt-0.5 text-ochre" />
                    <div>
                      <p className="text-sm font-medium text-ink">Rendered pass skipped</p>
                      <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                        {browserError}
                      </p>
                    </div>
                  </div>
                </div>
              ) : null}

              {!browser ? (
                <p className="py-6 text-sm text-ink-muted">
                  Add a rendered URL and run the review again to capture the page at
                  desktop, tablet and mobile widths.
                </p>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <SectionLabel>Viewports</SectionLabel>
                    <span className="font-mono text-[9px] text-ink-faint">
                      {new Date(browser.generatedAt).toLocaleString()}
                    </span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {browser.viewports.map((viewport) => (
                      <div key={viewport.name} className="border border-line">
                        <div className="flex items-center justify-between border-b border-line bg-paper px-2 py-1.5">
                          <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-muted">
                            {viewport.name} · {viewport.width}px
                          </span>
                          <span
                            className={cx(
                              "h-1.5 w-1.5",
                              viewport.overflow ? "bg-vermilion" : "bg-moss",
                            )}
                            title={viewport.overflow ? "Overflow" : "No overflow"}
                          />
                        </div>
                        {viewport.screenshot ? (
                          <img
                            src={viewport.screenshot.dataUrl}
                            alt={`${viewport.name} viewport screenshot`}
                            className="block h-auto w-full"
                            loading="lazy"
                          />
                        ) : (
                          <div className="flex h-32 items-center justify-center text-ink-faint">
                            <ImageIcon size={18} />
                          </div>
                        )}
                        <div className="border-t border-line px-2 py-1 font-mono text-[9px] text-ink-faint">
                          scroll {viewport.scrollWidth}px
                          {viewport.overflow ? " · horizontal overflow" : ""}
                        </div>
                      </div>
                    ))}
                  </div>

                  {browser.findings.length > 0 ? (
                    <div>
                      <SectionLabel className="mb-2">Rendered findings</SectionLabel>
                      {browser.findings.map((finding) => (
                        <div
                          key={finding.id}
                          className="flex items-start gap-3 border-t border-line py-2.5"
                        >
                          <SeverityBadge severity={finding.severity} />
                          <div>
                            <div className="text-[12.5px] font-medium text-ink">
                              {finding.title}
                            </div>
                            <div className="mt-0.5 font-mono text-[9.5px] text-ink-faint">
                              {finding.evidence}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}

                  {browser.notes.length > 0 ? (
                    <div className="border-l-2 border-line pl-3">
                      {browser.notes.map((note) => (
                        <p key={note} className="text-[11px] leading-relaxed text-ink-muted">
                          {note}
                        </p>
                      ))}
                    </div>
                  ) : null}
                </>
              )}
            </div>
          ) : null}

          {tab === "vision" ? (
            <div className="mt-3">
              {vision ? (
                <div className="border border-line bg-canvas p-4 sm:p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <SectionLabel>Vision model · {vision.model}</SectionLabel>
                    <span className="font-mono text-[9px] text-ink-faint">
                      Screenshot evidence
                    </span>
                  </div>
                  <Markdown content={vision.text} />
                </div>
              ) : (
                <div className="space-y-3 py-4">
                  <p className="max-w-[62ch] text-sm leading-relaxed text-ink-muted">
                    Vision review is optional. It sends a single viewport screenshot to the
                    configured vision model for an art-direction critique. It never replaces
                    the rules engine, and it does not fabricate product facts.
                  </p>
                  {!visionConfigured ? (
                    <p className="border border-line bg-canvas px-3 py-2 text-xs text-ink-muted">
                      No vision provider configured. Add one in Settings. The rest of the
                      review is fully functional without it.
                    </p>
                  ) : null}
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
