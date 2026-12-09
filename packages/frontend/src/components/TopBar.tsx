import { useEffect, useRef, useState } from "react";
import { cx } from "../lib/format";
import type { View } from "../lib/types";

const NAV: Array<{ view: View; label: string }> = [
  { view: "workspace", label: "Workspace" },
  { view: "review", label: "Review" },
  { view: "project", label: "Project" },
  { view: "integrations", label: "Integrations" },
  { view: "settings", label: "Settings" },
];

interface MenuItem {
  label: string;
  key?: string;
  action?: () => void;
  separator?: boolean;
  disabled?: boolean;
}

export function TopBar({
  view,
  title,
  provider,
  model,
  demo,
  onOpenIndex,
  onOpenProvider,
  onOpenProject,
  onSelectView,
  contextOpen,
  onToggleContext,
  onNewSession,
  onInspectProject,
  onAbout,
}: {
  view: View;
  title: string;
  provider: string;
  model: string;
  demo: boolean;
  onOpenIndex: () => void;
  onOpenProvider: () => void;
  onOpenProject: () => void;
  onSelectView: (view: View) => void;
  contextOpen: boolean;
  onToggleContext: () => void;
  onNewSession: () => void;
  onInspectProject: () => void;
  onAbout: () => void;
}) {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenu) return;
    const close = (event: MouseEvent) => {
      if (!barRef.current?.contains(event.target as Node)) setOpenMenu(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenMenu(null);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", escape);
    };
  }, [openMenu]);

  const menus: Array<{ id: string; label: string; items: MenuItem[] }> = [
    {
      id: "file",
      label: "File",
      items: [
        { label: "New session", key: "Ctrl+N", action: onNewSession },
        { label: "Attach project…", key: "Ctrl+O", action: onOpenProject },
        { separator: true, label: "" },
        { label: "Settings", action: () => onSelectView("settings") },
        { separator: true, label: "" },
        { label: "About AntiSlop", action: onAbout },
      ],
    },
    {
      id: "view",
      label: "View",
      items: [
        ...NAV.map((entry) => ({
          label: entry.label,
          action: () => onSelectView(entry.view),
        })),
        { separator: true, label: "" },
        { label: "Session index", key: "Ctrl+I", action: onOpenIndex },
        { label: "Context margin", action: onToggleContext },
      ],
    },
    {
      id: "tools",
      label: "Tools",
      items: [
        { label: "Inspect project", action: onInspectProject },
        { label: "Review project", action: () => onSelectView("review") },
        { label: "Generate direction", action: () => onSelectView("project") },
        { separator: true, label: "" },
        { label: "MCP integration", action: () => onSelectView("integrations") },
        { label: "Provider settings", action: onOpenProvider },
      ],
    },
    {
      id: "help",
      label: "Help",
      items: [
        { label: "Integration guide", action: () => onSelectView("integrations") },
        { label: "About AntiSlop", action: onAbout },
      ],
    },
  ];

  return (
    <header className="relative z-40 shrink-0">
      <div className="tk-menu px-1" ref={barRef}>
        <span className="mr-2 flex items-center gap-1.5 px-1.5 py-1 text-[11px] font-bold">
          <span className="inline-block h-2.5 w-2.5 border border-ink bg-vermilion" />
          AntiSlop
        </span>
        {menus.map((menu) => (
          <div key={menu.id} className="relative">
            <button
              type="button"
              className="tk-menu-item"
              data-open={openMenu === menu.id}
              onClick={() => setOpenMenu(openMenu === menu.id ? null : menu.id)}
              onMouseEnter={() => {
                if (openMenu) setOpenMenu(menu.id);
              }}
              aria-haspopup="menu"
              aria-expanded={openMenu === menu.id}
            >
              {menu.label}
            </button>
            {openMenu === menu.id ? (
              <div className="tk-menu-popup" role="menu">
                {menu.items.map((item, index) =>
                  item.separator ? (
                    <div key={`sep-${index}`} className="tk-menu-separator" />
                  ) : (
                    <button
                      key={item.label}
                      type="button"
                      role="menuitem"
                      className="tk-menu-option"
                      onClick={() => {
                        setOpenMenu(null);
                        item.action?.();
                      }}
                    >
                      <span>{item.label}</span>
                      {item.key ? (
                        <span className="font-mono text-[9px] text-ink-faint">
                          {item.key}
                        </span>
                      ) : null}
                    </button>
                  ),
                )}
              </div>
            ) : null}
          </div>
        ))}
        <span className="ml-auto hidden truncate px-2 text-[10px] text-ink-muted sm:block">
          {title}
        </span>
      </div>

      <div className="tk-toolbar">
        <button type="button" className="btn" onClick={onNewSession}>
          New
        </button>
        <button type="button" className="btn hidden sm:inline-flex" onClick={onInspectProject}>
          Inspect
        </button>
        <button type="button" className="btn hidden sm:inline-flex" onClick={() => onSelectView("review")}>
          Review
        </button>
        <button type="button" className="btn hidden sm:inline-flex" onClick={() => onSelectView("project")}>
          Direction
        </button>
        <div className="tk-toolbar-sep hidden sm:block" />
        <button type="button" className="btn hidden md:inline-flex" onClick={onOpenProject}>
          Project…
        </button>
        <button type="button" className="btn hidden sm:inline-flex" onClick={onOpenProvider}>
          Provider…
        </button>
        <button type="button" className="btn lg:hidden" onClick={onOpenIndex}>
          Sessions
        </button>
        {view === "workspace" ? (
          <button type="button" className="btn xl:hidden" onClick={onToggleContext}>
            {contextOpen ? "Hide context" : "Context"}
          </button>
        ) : null}
        <div className="ml-auto hidden items-center gap-2 pl-3 text-[10.5px] text-ink-muted sm:flex">
          <span className={cx("h-2 w-2 border border-ink", demo ? "bg-ochre" : "bg-moss")} />
          <span className="max-w-[180px] truncate">
            {demo ? "Demo engine" : `${provider}${model ? ` · ${model}` : ""}`}
          </span>
        </div>
      </div>

      <div className="tk-notebook px-2 pt-1">
        {NAV.map((entry) => (
          <button
            key={entry.view}
            type="button"
            className={cx("tk-tab", view === entry.view ? "tk-tab-active" : "")}
            onClick={() => onSelectView(entry.view)}
            aria-current={view === entry.view ? "page" : undefined}
          >
            {entry.label}
          </button>
        ))}
      </div>
    </header>
  );
}
