import type { Session } from "./types";

const SESSIONS_KEY = "antislop.sessions.v1";
const WORKSPACE_KEY = "antislop.workspace.v1";

export interface WorkspaceState {
  activeSessionId?: string;
  projectPath: string;
  provider: string;
  model: string;
  view: string;
}

export function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function newSession(projectPath?: string): Session {
  const now = new Date().toISOString();
  return {
    id: uid(),
    title: "New session",
    createdAt: now,
    updatedAt: now,
    projectPath,
    messages: [],
  };
}

export function loadSessions(): Session[] {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry): entry is Session => {
      if (!entry || typeof entry !== "object") return false;
      const session = entry as Session;
      return (
        typeof session.id === "string" &&
        typeof session.title === "string" &&
        Array.isArray(session.messages)
      );
    });
  } catch {
    return [];
  }
}

export function saveSessions(sessions: Session[]): void {
  try {
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions.slice(0, 60)));
  } catch {
    // A full quota should not break the workspace; the session remains in memory.
  }
}

export function loadWorkspace(): WorkspaceState {
  const fallback: WorkspaceState = {
    projectPath: "",
    provider: "demo",
    model: "",
    view: "workspace",
  };
  try {
    const raw = localStorage.getItem(WORKSPACE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
    return { ...fallback, ...parsed };
  } catch {
    return fallback;
  }
}

export function saveWorkspace(state: WorkspaceState): void {
  try {
    localStorage.setItem(WORKSPACE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors.
  }
}
