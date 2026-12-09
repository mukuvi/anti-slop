import { useEffect, useState } from "react";
import { Check, Copy, Terminal, Wrench } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { copyText, cx } from "../lib/format";
import type { IntegrationsResponse } from "../lib/types";
import { CopyButton, EmptyState, ErrorBanner, SectionLabel, Tabs } from "./ui";

const TOOL_COPY: Record<string, string> = {
  analyze_design: "Project or URL context, score, findings and a direction in one call.",
  generate_design_direction: "Palette, type scale, layout, background, motion and guardrails.",
  inspect_project: "Framework, components, routes and tokens. Never writes.",
  review_ui: "Static rules plus optional rendered screenshots at three widths.",
  detect_design_slop: "Only the tracked generic patterns, with evidence and a fix.",
  recommend_improvements: "A prioritised plan grounded in existing tokens.",
  validate_design_system: "Contrast, scale, spacing, radii and breakpoint checks.",
  inspect_responsiveness: "Overflow and touch-target checks per viewport.",
};

export function IntegrationsView() {
  const [data, setData] = useState<IntegrationsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState("opencode");
  const [copiedCommand, setCopiedCommand] = useState(false);

  useEffect(() => {
    api
      .integrations()
      .then((result) => {
        setData(result);
        if (result.integrations[0]) setActive(result.integrations[0].id);
      })
      .catch((caught) => {
        setError(caught instanceof ApiError ? caught.message : (caught as Error).message);
      });
  }, []);

  const integration = data?.integrations.find((entry) => entry.id === active);

  return (
    <div className="mx-auto w-full max-w-[1120px] px-4 py-8 sm:px-8 sm:py-10">
      <div className="label mb-3">Integration</div>
      <h2 className="max-w-[24ch] font-display text-[36px] leading-[1.03] tracking-[-0.02em] text-ink sm:text-[46px]">
        Bring the critic into the tool you already use.
      </h2>
      <p className="mt-3 max-w-[66ch] text-sm leading-relaxed text-ink-muted">
        AntiSlop does not replace your coding assistant. It gives that assistant a design
        memory, a review gate and eight read-only MCP tools. Where a client supports stdio
        MCP, use MCP. Otherwise use the generated project instructions and the CLI.
      </p>

      {error ? <div className="mt-5"><ErrorBanner message={error} /></div> : null}

      {data ? (
        <>
          <div className="mt-7 grid gap-3 sm:grid-cols-2">
            <div className="border border-line bg-canvas p-4">
              <SectionLabel className="mb-2 flex items-center gap-2">
                <Terminal size={11} /> MCP server
              </SectionLabel>
              <code className="block break-all font-mono text-[10.5px] leading-relaxed text-ink-soft">
                {data.mcpServerPath}
              </code>
              <div className="mt-3 flex items-center gap-2">
                <CopyButton value={data.mcpServerPath} label="Copy path" />
                <span className="font-mono text-[9px] text-ink-faint">
                  stdio · {data.tools.length} tools
                </span>
              </div>
            </div>
            <div className="border border-line bg-canvas p-4">
              <SectionLabel className="mb-2 flex items-center gap-2">
                <Wrench size={11} /> CLI
              </SectionLabel>
              <code className="block break-all font-mono text-[10.5px] leading-relaxed text-ink-soft">
                node {data.cliPath} analyze
              </code>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await copyText(`node "${data.cliPath}" analyze`);
                    setCopiedCommand(ok);
                    window.setTimeout(() => setCopiedCommand(false), 1500);
                  }}
                  className="inline-flex items-center gap-1.5 border border-line px-2 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted hover:border-ink hover:text-ink"
                >
                  {copiedCommand ? <Check size={11} /> : <Copy size={11} />}
                  {copiedCommand ? "Copied" : "Copy command"}
                </button>
                <span className="font-mono text-[9px] text-ink-faint">
                  init · analyze · review · improve · rules · mcp
                </span>
              </div>
            </div>
          </div>

          <div className="mt-8">
            <Tabs
              value={active}
              onChange={setActive}
              tabs={data.integrations.map((entry) => ({
                value: entry.id,
                label: entry.name,
              }))}
            />
          </div>

          {integration ? (
            <div className="mt-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="border border-ink px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-ink">
                  {integration.mechanism === "both"
                    ? "MCP + instructions"
                    : integration.mechanism === "mcp"
                      ? "MCP"
                      : "Instructions"}
                </span>
                <span
                  className={cx(
                    "border px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em]",
                    integration.status === "implemented"
                      ? "border-moss/40 bg-moss/5 text-moss"
                      : "border-ochre/50 bg-ochre/5 text-[#7a5a18]",
                  )}
                >
                  {integration.status}
                </span>
              </div>
              <p className="mt-3 max-w-[70ch] text-sm leading-relaxed text-ink-soft">
                {integration.summary}
              </p>

              <ol className="mt-4 space-y-2 border-y border-line py-4">
                {integration.steps.map((step, index) => (
                  <li key={step} className="flex gap-3 text-xs leading-relaxed text-ink-muted">
                    <span className="font-mono text-[9px] text-ink-faint">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    {step}
                  </li>
                ))}
              </ol>

              <div className="mt-5 space-y-5">
                {integration.files.map((file) => (
                  <div key={file.path} className="border border-line">
                    <div className="flex items-center justify-between border-b border-line bg-paper px-3 py-2">
                      <span className="font-mono text-[10px] text-ink">
                        {file.path}
                      </span>
                      <CopyButton value={file.content} label="Copy file" />
                    </div>
                    <pre className="max-h-[360px] overflow-auto bg-[#14170f] p-4 text-[11.5px] leading-relaxed text-[#ECE9DF]">
                      <code>{file.content}</code>
                    </pre>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <div className="mt-10 border-t border-ink pt-5">
            <SectionLabel className="mb-3">MCP tools</SectionLabel>
            <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              {data.tools.map((tool, index) => (
                <div key={tool} className="flex gap-3 border-b border-line pb-3">
                  <span className="mt-0.5 font-mono text-[9px] text-ink-faint">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <code className="font-mono text-[11px] text-ink">{tool}</code>
                    <p className="mt-1 text-[11.5px] leading-snug text-ink-muted">
                      {TOOL_COPY[tool] ?? "Read-only design intelligence tool."}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-8 border border-line bg-canvas px-4 py-3">
            <SectionLabel className="mb-1">Compatibility, stated plainly</SectionLabel>
            <p className="text-xs leading-relaxed text-ink-muted">
              The MCP server is implemented over stdio and tested with an MCP client. Claude
              Code and Cursor read project MCP files; Windsurf reads mcp_config.json. Where
              a client does not support MCP, the generated instructions and CLI are adapters,
              not tool-level integration. AntiSlop never claims a client feature it cannot
              demonstrate.
            </p>
          </div>
        </>
      ) : !error ? (
        <div className="mt-8">
          <EmptyState title="Loading integration manifests">
            The backend is assembling paths and snippets from this installation.
          </EmptyState>
        </div>
      ) : null}
    </div>
  );
}
