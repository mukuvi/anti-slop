import { useEffect, useState } from "react";
import { api, ApiError } from "../lib/api";
import { copyText } from "../lib/format";
import type { IntegrationsResponse } from "../lib/types";
import { CopyButton, EmptyState, ErrorBanner, Tabs } from "./ui";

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
    <div className="p-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-1">
        <h2 className="text-[14px] font-bold">Integrations</h2>
        <span className="text-[10px] text-ink-muted">MCP, CLI and project instructions</span>
      </div>
      <p className="mt-1 max-w-[90ch] text-[11px] leading-relaxed text-ink-muted">
        AntiSlop plugs into an existing coding assistant. Where the client supports stdio
        MCP, use MCP. Otherwise use the CLI and the generated project rules.
      </p>

      {error ? <div className="mt-2"><ErrorBanner message={error} /></div> : null}

      {data ? (
        <>
          <div className="mt-2 grid gap-2 lg:grid-cols-2">
            <fieldset className="tk-group !mt-0">
              <legend>MCP server</legend>
              <div className="break-all font-mono text-[10px]">{data.mcpServerPath}</div>
              <div className="mt-1.5 flex items-center gap-2">
                <CopyButton value={data.mcpServerPath} label="Copy path" />
                <span className="text-[10px] text-ink-muted">
                  stdio · {data.tools.length} tools
                </span>
              </div>
            </fieldset>
            <fieldset className="tk-group !mt-0">
              <legend>CLI</legend>
              <div className="break-all font-mono text-[10px]">
                node {data.cliPath} analyze
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="btn"
                  onClick={async () => {
                    const ok = await copyText(`node "${data.cliPath}" analyze`);
                    setCopiedCommand(ok);
                    window.setTimeout(() => setCopiedCommand(false), 1400);
                  }}
                >
                  {copiedCommand ? "Copied" : "Copy command"}
                </button>
                <span className="text-[10px] text-ink-muted">
                  init · analyze · review · improve · rules · mcp
                </span>
              </div>
            </fieldset>
          </div>

          <div className="mt-2">
            <Tabs
              value={active}
              onChange={setActive}
              tabs={data.integrations.map((entry) => ({
                value: entry.id,
                label: entry.name,
              }))}
            />
          </div>

          <div className="tk-tabpanel mt-0 bg-white p-2">
            {integration ? (
              <div>
                <div className="flex flex-wrap items-center gap-2 border-b border-line pb-1">
                  <span className="font-mono text-[9.5px] font-bold">
                    [{integration.mechanism === "both"
                      ? "MCP + instructions"
                      : integration.mechanism === "mcp"
                        ? "MCP"
                        : "instructions"}]
                  </span>
                  <span
                    className={
                      integration.status === "implemented"
                        ? "font-mono text-[9.5px] text-moss"
                        : "font-mono text-[9.5px] text-ochre"
                    }
                  >
                    [{integration.status}]
                  </span>
                </div>
                <p className="mt-1.5 max-w-[90ch] text-[11px] leading-relaxed">
                  {integration.summary}
                </p>

                <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-[10.5px] leading-relaxed">
                  {integration.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>

                <div className="mt-2 space-y-2">
                  {integration.files.map((file) => (
                    <fieldset key={file.path} className="tk-group">
                      <legend>{file.path}</legend>
                      <div className="mb-1 flex justify-end">
                        <CopyButton value={file.content} label="Copy file" />
                      </div>
                      <pre className="tk-sunken max-h-[320px] overflow-auto p-2 font-mono text-[10px] leading-relaxed">
                        <code>{file.content}</code>
                      </pre>
                    </fieldset>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          <fieldset className="tk-group mt-2">
            <legend>MCP tools</legend>
            <div className="grid gap-x-4 gap-y-0.5 sm:grid-cols-2">
              {data.tools.map((tool) => (
                <div key={tool} className="border-b border-line/60 py-1">
                  <div className="font-mono text-[10.5px] font-bold">{tool}</div>
                  <div className="text-[10px] leading-snug text-ink-muted">
                    {TOOL_COPY[tool] ?? "Read-only design intelligence tool."}
                  </div>
                </div>
              ))}
            </div>
          </fieldset>

          <fieldset className="tk-group">
            <legend>Compatibility notes</legend>
            <p className="text-[10.5px] leading-relaxed text-ink-muted">
              The MCP server is implemented over stdio and tested with an MCP client. OpenCode
              v2 reads local servers under mcp.servers. Claude Code, Cursor and Windsurf read
              their own project MCP files; Cursor and Windsurf are marked documented where the
              client version could not be verified. No tool writes project files.
            </p>
          </fieldset>
        </>
      ) : !error ? (
        <div className="mt-2">
          <EmptyState title="Loading integration manifests">
            The backend is assembling paths and snippets from this installation.
          </EmptyState>
        </div>
      ) : null}
    </div>
  );
}
