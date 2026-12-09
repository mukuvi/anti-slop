import { useState } from "react";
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
          // The review still stands if the inventory fails.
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
      setError({ message: "Enter the rendered URL before running a vision review." });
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
    <div className="p-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-1">
        <h2 className="text-[14px] font-bold">Review</h2>
        <span className="text-[10px] text-ink-muted">
          Static rules + optional rendered proof
        </span>
      </div>
      <p className="mt-1 max-w-[90ch] text-[11px] leading-relaxed text-ink-muted">
        The static pass reads source. The rendered pass opens the URL at desktop, tablet and
        mobile widths. Every finding is contextual and includes the fix.
      </p>

      <fieldset className="tk-group mt-2">
        <legend>Review settings</legend>
        <div className="grid items-end gap-2 sm:grid-cols-[1.2fr_1fr_auto]">
          <Field label="Project directory" htmlFor="review-path">
            <input
              id="review-path"
              value={pathInput}
              onChange={(event) => setPathInput(event.target.value)}
              placeholder="/path/to/your/site"
              className="field font-mono !text-[10.5px]"
              spellCheck={false}
            />
          </Field>
          <Field label="Rendered URL (optional)" htmlFor="review-url">
            <input
              id="review-url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="http://localhost:3000"
              className="field font-mono !text-[10.5px]"
              spellCheck={false}
            />
          </Field>
          <button type="button" onClick={run} disabled={loading} className="btn btn-primary">
            {loading ? "Reviewing…" : "Run review"}
          </button>
        </div>
        <p className="mt-1 text-[10px] text-ink-muted">
          {config?.browser.available
            ? "Rendered review opens three viewports and takes 10 to 15 seconds."
            : config?.browser.detail ?? "Playwright is not installed."}
        </p>
      </fieldset>

      {error ? (
        <div className="mt-2">
          <ErrorBanner message={error.message} detail={error.detail} onRetry={run} />
        </div>
      ) : null}

      {!review ? (
        <div className="mt-2">
          <EmptyState title="No review results">
            Point the form at a project directory. Add a running URL to include rendered
            screenshots, contrast measurements and responsive overflow. A project without a
            URL still gets the static report.
          </EmptyState>
        </div>
      ) : (
        <div className="mt-2">
          <div className="grid gap-2 lg:grid-cols-[270px_1fr]">
            <fieldset className="tk-group !mt-0">
              <legend>Result</legend>
              <ScoreDial
                score={review.filesScanned === 0 ? 0 : review.score}
                grade={review.filesScanned === 0 ? undefined : review.grade}
                label={review.filesScanned === 0 ? "Not scored" : "Slop score"}
              />
              <div className="mt-2 grid grid-cols-4 gap-1">
                {(["critical", "high", "medium", "low"] as const).map((key) => (
                  <div key={key} className="tk-sunken px-1 py-1 text-center">
                    <div className="text-[9px] uppercase text-ink-muted">
                      {key.slice(0, 4)}
                    </div>
                    <div className="text-[15px] font-bold">{review.counts[key]}</div>
                  </div>
                ))}
              </div>
              <div className="mt-2 font-mono text-[9.5px] text-ink-muted">
                {review.filesScanned} files · {review.mode} ·{" "}
                {new Date(review.generatedAt).toLocaleString()}
              </div>
            </fieldset>

            <fieldset className="tk-group !mt-0">
              <legend>Summary</legend>
              <p className="text-[11.5px] leading-relaxed">{review.summary}</p>
              {project ? (
                <div className="mt-2 border-t border-line pt-1.5 text-[10.5px] text-ink-muted">
                  Subject: {shortPath(project.root)} · {project.framework} ·{" "}
                  {project.components.length} components
                </div>
              ) : null}
              {browserError ? (
                <div className="tk-sunken mt-2 border-ochre px-2 py-1 text-[10.5px]">
                  Rendered pass skipped: {browserError}
                </div>
              ) : null}
            </fieldset>
          </div>

          <div className="mt-2">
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
          </div>

          <div className="tk-tabpanel mt-0 bg-white p-2">
            {tab === "findings" ? (
              <div>
                <div className="mb-2 flex flex-wrap items-center gap-1.5 border-b border-line pb-1.5">
                  <SectionLabel className="mr-1">Severity</SectionLabel>
                  {SEVERITIES.map((entry) => (
                    <button
                      key={entry}
                      type="button"
                      onClick={() => setSeverity(entry)}
                      className={cx(
                        "btn !min-h-[22px] !px-2 !py-0",
                        severity === entry ? "font-bold" : "",
                      )}
                      data-selected={severity === entry}
                    >
                      {entry}
                    </button>
                  ))}
                  <span className="ml-auto text-[10px] text-ink-muted">
                    {findings.length} shown
                  </span>
                </div>

                {findings.length === 0 ? (
                  <p className="py-4 text-[11px] text-ink-muted">
                    No findings at this severity.
                  </p>
                ) : (
                  <div>
                    <div className="tk-sunken grid grid-cols-[84px_1fr_180px] gap-2 px-2 py-1 text-[10px] font-bold">
                      <span>Severity</span>
                      <span>Rule</span>
                      <span>Location</span>
                    </div>
                    {findings.map((finding: Finding) => {
                      const open = expanded === finding.id;
                      return (
                        <div key={finding.id} className="border-b border-line/70">
                          <button
                            type="button"
                            onClick={() => setExpanded(open ? null : finding.id)}
                            className="grid w-full grid-cols-[84px_1fr_180px] items-baseline gap-2 px-2 py-1.5 text-left text-[11px] hover:bg-[#e8eef8]"
                          >
                            <SeverityBadge severity={finding.severity} />
                            <span className="truncate">{finding.title}</span>
                            <span className="truncate font-mono text-[9.5px] text-ink-muted">
                              {finding.file ?? "project"}
                              {finding.line ? `:${finding.line}` : ""}
                              {finding.occurrences ? ` (${finding.occurrences}×)` : ""}
                            </span>
                          </button>
                          {open ? (
                            <div className="tk-sunken mx-2 mb-2 p-2 text-[10.5px]">
                              <div className="font-mono text-[9.5px] text-ink-muted">
                                Rule: {finding.ruleId} · confidence{" "}
                                {Math.round(finding.confidence * 100)}%
                              </div>
                              <div className="mt-1">
                                <strong>Evidence:</strong> {finding.evidence}
                              </div>
                              <div className="mt-1">
                                <strong>Why:</strong> {finding.why}
                              </div>
                              <div className="mt-1">
                                <strong>Fix:</strong> {finding.suggestion}
                              </div>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : null}

            {tab === "rendered" ? (
              <div>
                {browserError ? (
                  <div className="tk-sunken border-ochre px-2 py-1.5 text-[10.5px]">
                    Rendered pass skipped: {browserError}
                  </div>
                ) : null}
                {!browser ? (
                  <p className="py-4 text-[11px] text-ink-muted">
                    Add a rendered URL and run the review again.
                  </p>
                ) : (
                  <div>
                    <div className="grid gap-2 sm:grid-cols-3">
                      {browser.viewports.map((viewport) => (
                        <div key={viewport.name} className="tk-sunken">
                          <div className="flex items-center justify-between border-b border-line bg-paper-deep px-1.5 py-0.5 text-[10px]">
                            <span>
                              {viewport.name} · {viewport.width}px
                            </span>
                            <span className={viewport.overflow ? "text-vermilion" : "text-moss"}>
                              {viewport.overflow ? "overflow" : "ok"}
                            </span>
                          </div>
                          {viewport.screenshot ? (
                            <img
                              src={viewport.screenshot.dataUrl}
                              alt={`${viewport.name} viewport`}
                              className="block h-auto w-full"
                              loading="lazy"
                            />
                          ) : (
                            <div className="p-3 text-center text-[10px] text-ink-muted">
                              No screenshot
                            </div>
                          )}
                          <div className="border-t border-line px-1.5 py-0.5 font-mono text-[9px] text-ink-muted">
                            scroll {viewport.scrollWidth}px
                          </div>
                        </div>
                      ))}
                    </div>

                    {browser.findings.length > 0 ? (
                      <div className="mt-2">
                        <SectionLabel className="mb-1">Rendered findings</SectionLabel>
                        {browser.findings.map((finding) => (
                          <div key={finding.id} className="flex items-baseline gap-2 border-t border-line py-1">
                            <SeverityBadge severity={finding.severity} />
                            <span className="text-[11px]">{finding.title}</span>
                            <span className="ml-auto text-right font-mono text-[9px] text-ink-muted">
                              {finding.evidence}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : null}

                    {browser.notes.length > 0 ? (
                      <div className="mt-2 text-[10px] text-ink-muted">
                        {browser.notes.map((note) => (
                          <p key={note}>· {note}</p>
                        ))}
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            ) : null}

            {tab === "vision" ? (
              <div>
                <div className="mb-2 flex items-center justify-between gap-2 border-b border-line pb-1.5">
                  <span className="text-[11px]">
                    Optional vision critique of one screenshot.
                  </span>
                  <button
                    type="button"
                    onClick={runVision}
                    disabled={visionLoading || !visionConfigured}
                    className="btn"
                    title={
                      visionConfigured
                        ? "Send a screenshot to the configured vision model"
                        : "Configure a vision provider in Settings first"
                    }
                  >
                    {visionLoading ? "Analysing…" : "Run vision review"}
                  </button>
                </div>
                {vision ? (
                  <div className="max-w-[90ch]">
                    <div className="mb-1 font-mono text-[9.5px] text-ink-muted">
                      Vision model: {vision.model}
                    </div>
                    <Markdown content={vision.text} />
                  </div>
                ) : (
                  <div className="text-[11px] leading-relaxed text-ink-muted">
                    <p>
                      Vision review is optional. It sends a single viewport screenshot to the
                      configured vision model for an art-direction critique.
                    </p>
                    {!visionConfigured ? (
                      <div className="tk-sunken mt-2 px-2 py-1.5 text-[10.5px]">
                        No vision provider configured. Add one in Settings. The rest of the
                        review works without it.
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
