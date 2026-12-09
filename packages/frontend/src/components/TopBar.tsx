import { ChevronDown, Folder, Menu, PanelRight } from "lucide-react";
import { cx, shortPath } from "../lib/format";
import type { View } from "../lib/types";

const VIEW_LABEL: Record<View, string> = {
  workspace: "Workspace",
  review: "Review",
  project: "Project",
  integrations: "Integrations",
  settings: "Settings",
};

export function TopBar({
  view,
  title,
  projectPath,
  provider,
  model,
  demo,
  onOpenMenu,
  onOpenProvider,
  onOpenProject,
  contextOpen,
  onToggleContext,
}: {
  view: View;
  title: string;
  projectPath: string;
  provider: string;
  model: string;
  demo: boolean;
  onOpenMenu: () => void;
  onOpenProvider: () => void;
  onOpenProject: () => void;
  contextOpen: boolean;
  onToggleContext: () => void;
}) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-paper/95 px-3 backdrop-blur-none sm:px-5">
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenMenu}
          className="border border-line p-1.5 text-ink-muted hover:border-ink hover:text-ink lg:hidden"
          aria-label="Open navigation"
        >
          <Menu size={16} />
        </button>
        <div className="hidden items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint sm:flex">
          {view === "workspace" ? (
            <>
              <span>Workspace</span>
              <span className="text-line">/</span>
            </>
          ) : null}
        </div>
        <h1 className="truncate font-display text-lg leading-none text-ink sm:text-xl">
          {view === "workspace" ? title : VIEW_LABEL[view]}
        </h1>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenProject}
          aria-label="Attach project"
          className="hidden max-w-[230px] items-center gap-2 border border-line bg-canvas px-2.5 py-1.5 text-left transition-colors hover:border-ink md:flex"
          title={projectPath || "Attach a project"}
        >
          <Folder size={12} className="shrink-0 text-ink-faint" />
          <span className="truncate font-mono text-[10px] text-ink-muted">
            {shortPath(projectPath)}
          </span>
          <ChevronDown size={11} className="shrink-0 text-ink-faint" />
        </button>

        <button
          type="button"
          onClick={onOpenProvider}
          className="flex items-center gap-2 border border-line bg-canvas px-2.5 py-1.5 transition-colors hover:border-ink"
          title="Provider and model"
        >
          <span
            className={cx(
              "h-1.5 w-1.5 shrink-0",
              demo ? "bg-ochre" : "bg-moss",
            )}
          />
          <span className="max-w-[120px] truncate font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted sm:max-w-[180px]">
            {demo ? "Demo" : `${provider}${model ? ` · ${model}` : ""}`}
          </span>
          <ChevronDown size={11} className="shrink-0 text-ink-faint" />
        </button>

        {view === "workspace" ? (
          <button
            type="button"
            onClick={onToggleContext}
            aria-pressed={contextOpen}
            className={cx(
              "border p-1.5 transition-colors xl:hidden",
              contextOpen
                ? "border-ink bg-ink text-paper"
                : "border-line text-ink-muted hover:border-ink hover:text-ink",
            )}
            aria-label="Toggle context panel"
          >
            <PanelRight size={16} />
          </button>
        ) : null}
      </div>
    </header>
  );
}
