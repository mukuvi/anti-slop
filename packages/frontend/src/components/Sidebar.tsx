import {
  FolderCog,
  MessageSquare,
  Plug,
  Plus,
  ScanSearch,
  Settings,
  Trash2,
  X,
} from "lucide-react";
import { cx, relativeTime, truncate } from "../lib/format";
import type { Session, View } from "../lib/types";
import { SectionLabel } from "./ui";

const NAV: Array<{ view: View; label: string; number: string; icon: typeof MessageSquare }> = [
  { view: "workspace", label: "Workspace", number: "01", icon: MessageSquare },
  { view: "review", label: "Review", number: "02", icon: ScanSearch },
  { view: "project", label: "Project", number: "03", icon: FolderCog },
  { view: "integrations", label: "Integrations", number: "04", icon: Plug },
  { view: "settings", label: "Settings", number: "05", icon: Settings },
];

export function Sidebar({
  view,
  onView,
  sessions,
  activeSessionId,
  onSelectSession,
  onNewSession,
  onDeleteSession,
  provider,
  model,
  open,
  onClose,
  version,
}: {
  view: View;
  onView: (view: View) => void;
  sessions: Session[];
  activeSessionId?: string;
  onSelectSession: (id: string) => void;
  onNewSession: () => void;
  onDeleteSession: (id: string) => void;
  provider: string;
  model: string;
  open: boolean;
  onClose: () => void;
  version: string;
}) {
  const demo = provider === "demo" || !provider;

  return (
    <>
      <div
        className={cx(
          "fixed inset-0 z-30 bg-ink/40 transition-opacity lg:hidden",
          open ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={cx(
          "fixed inset-y-0 left-0 z-40 flex w-[268px] shrink-0 flex-col border-r border-ink bg-ink text-paper transition-transform duration-240 lg:static lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
        aria-label="Primary navigation"
      >
        <div className="flex items-start justify-between border-b border-white/10 px-5 pb-5 pt-6">
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-display text-[27px] leading-none tracking-tight text-paper">
                AntiSlop
              </span>
              <span className="mb-[3px] h-2 w-2 bg-vermilion" aria-hidden="true" />
            </div>
            <div className="mt-2 font-mono text-[9px] uppercase tracking-[0.22em] text-white/35">
              Design intelligence
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="border border-white/10 p-1 text-white/60 hover:border-white/30 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X size={15} />
          </button>
        </div>

        <nav className="border-b border-white/10 py-2">
          {NAV.map((item) => {
            const active = view === item.view;
            const Icon = item.icon;
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => {
                  onView(item.view);
                  onClose();
                }}
                className={cx(
                  "group relative flex min-h-[44px] w-full items-center gap-3 px-5 py-2.5 text-left transition-colors",
                  active ? "text-paper" : "text-white/50 hover:text-white/85",
                )}
              >
                {active ? (
                  <span className="absolute inset-y-0 left-0 w-[2px] bg-vermilion" />
                ) : null}
                <span className="font-mono text-[9px] tracking-[0.08em] text-white/25">
                  {item.number}
                </span>
                <Icon size={14} strokeWidth={1.6} />
                <span className="text-[13px] tracking-wide">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex items-center justify-between px-5 pb-2 pt-5">
          <SectionLabel dark>History</SectionLabel>
          <button
            type="button"
            onClick={() => {
              onNewSession();
              onView("workspace");
              onClose();
            }}
            className="flex min-h-[26px] items-center gap-1 border border-white/15 px-2 py-1 font-mono text-[9px] uppercase tracking-[0.12em] text-white/60 transition-colors hover:border-white/40 hover:text-white"
          >
            <Plus size={10} /> New
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
          {sessions.length === 0 ? (
            <p className="px-3 py-2 text-xs leading-relaxed text-white/30">
              No sessions yet. Ask anything in the workspace.
            </p>
          ) : (
            <ul className="space-y-0.5">
              {sessions.map((session) => {
                const active = session.id === activeSessionId && view === "workspace";
                return (
                  <li key={session.id} className="group relative">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSession(session.id);
                        onView("workspace");
                        onClose();
                      }}
                      className={cx(
                        "w-full border-l-2 px-3 py-2 text-left transition-colors",
                        active
                          ? "border-vermilion bg-white/[0.06] text-paper"
                          : "border-transparent text-white/55 hover:bg-white/[0.04] hover:text-white/85",
                      )}
                    >
                      <div className="pr-5 text-[12.5px] leading-snug">
                        {truncate(session.title, 54)}
                      </div>
                      <div className="mt-1 flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.08em] text-white/25">
                        <span>{relativeTime(session.updatedAt)}</span>
                        <span>·</span>
                        <span>{session.messages.length} msg</span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        onDeleteSession(session.id);
                      }}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-white/25 opacity-0 transition-opacity hover:text-vermilion group-hover:opacity-100 focus:opacity-100"
                      aria-label={`Delete ${session.title}`}
                    >
                      <Trash2 size={12} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="border-t border-white/10 px-5 py-4">
          <button
            type="button"
            onClick={() => {
              onView("settings");
              onClose();
            }}
            className="flex min-h-[28px] w-full items-center justify-between text-left"
          >
            <span className="label-dark">Provider</span>
            <span className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-white/65">
              <span
                className={cx(
                  "h-1.5 w-1.5",
                  demo ? "bg-ochre" : "bg-[#5DA37E]",
                )}
              />
              {demo ? "Demo" : provider}
            </span>
          </button>
          <div className="mt-1 truncate font-mono text-[9px] text-white/25">
            {model || "local analysis"}
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3 font-mono text-[9px] uppercase tracking-[0.1em] text-white/20">
            <span>v{version}</span>
            <span>No keys in browser</span>
          </div>
        </div>
      </aside>
    </>
  );
}
