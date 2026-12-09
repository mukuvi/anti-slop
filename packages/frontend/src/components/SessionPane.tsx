import { cx, relativeTime, truncate } from "../lib/format";
import type { Session } from "../lib/types";

export function SessionPane({
  open,
  onClose,
  sessions,
  activeSessionId,
  onSelectSession,
  onNewSession,
  onDeleteSession,
}: {
  open: boolean;
  onClose: () => void;
  sessions: Session[];
  activeSessionId?: string;
  onSelectSession: (id: string) => void;
  onNewSession: () => void;
  onDeleteSession: (id: string) => void;
}) {
  return (
    <>
      <div
        className={cx(
          "fixed inset-0 z-40 bg-black/25 lg:hidden",
          open ? "block" : "hidden",
        )}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={cx(
          "z-50 flex w-[236px] shrink-0 flex-col border-r border-line bg-paper lg:z-0",
          "max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:transition-transform",
          open ? "max-lg:translate-x-0" : "max-lg:-translate-x-full",
          "lg:static lg:translate-x-0",
        )}
        aria-label="Sessions"
      >
        <div className="flex items-center justify-between border-b border-line bg-paper-deep px-2 py-1">
          <span className="text-[11px] font-bold">Sessions</span>
          <div className="flex items-center gap-1">
            <button type="button" className="btn !min-h-[22px] !px-2 !py-0" onClick={onNewSession}>
              New
            </button>
            <button
              type="button"
              className="btn !min-h-[22px] !px-1.5 !py-0 lg:hidden"
              onClick={onClose}
              aria-label="Close sessions"
            >
              ×
            </button>
          </div>
        </div>

        <div className="tk-tree m-1.5 min-h-0 flex-1 overflow-y-auto">
          {sessions.length === 0 ? (
            <p className="px-2 py-2 text-[11px] text-ink-muted">No sessions.</p>
          ) : (
            <ul>
              {sessions.map((session) => {
                const active = session.id === activeSessionId;
                return (
                  <li key={session.id} className="group relative border-b border-line/50">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSession(session.id);
                        onClose();
                      }}
                      className="tk-tree-row pr-6"
                      data-selected={active}
                    >
                      <span className="min-w-0 flex-1 truncate">
                        {truncate(session.title, 34)}
                      </span>
                      <span className="tk-tree-meta shrink-0">
                        {relativeTime(session.updatedAt)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        onDeleteSession(session.id);
                      }}
                      className="absolute right-1 top-1/2 -translate-y-1/2 px-1 text-[11px] text-ink-faint opacity-0 hover:text-ink group-hover:opacity-100 focus:opacity-100"
                      aria-label={`Delete ${session.title}`}
                    >
                      ×
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="border-t border-line px-2 py-1 text-[10px] text-ink-muted">
          {sessions.length} session{sessions.length === 1 ? "" : "s"} stored locally
        </div>
      </aside>
    </>
  );
}
