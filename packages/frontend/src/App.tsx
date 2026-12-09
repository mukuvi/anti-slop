import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  api,
  ApiError,
  sessionTitle,
  streamChat,
} from "./lib/api";
import {
  loadSessions,
  loadWorkspace,
  newSession,
  saveSessions,
  saveWorkspace,
  uid,
  type WorkspaceState,
} from "./lib/storage";
import type {
  AnalysisEvent,
  AppConfig,
  ChatMessage,
  InspectResponse,
  Session,
  View,
} from "./lib/types";
import { SessionPane } from "./components/SessionPane";
import { TopBar } from "./components/TopBar";
import { Chat } from "./components/Chat";
import { ContextPanel } from "./components/ContextPanel";
import { ReviewView } from "./components/ReviewView";
import { ProjectView } from "./components/ProjectView";
import { IntegrationsView } from "./components/IntegrationsView";
import { SettingsView } from "./components/SettingsView";
import { ProjectModal, ProviderModal } from "./components/Modals";
import { Modal } from "./components/ui";

const VIEWS: View[] = ["workspace", "review", "project", "integrations", "settings"];

function isView(value: string): value is View {
  return (VIEWS as string[]).includes(value);
}

export default function App() {
  const boot = useRef<{
    sessions: Session[];
    workspace: WorkspaceState;
    activeId: string;
  } | null>(null);
  if (!boot.current) {
    const saved = loadSessions();
    const workspace = loadWorkspace();
    const sessions = saved.length > 0 ? saved : [newSession()];
    const activeId =
      sessions.find((session) => session.id === workspace.activeSessionId)?.id ??
      sessions[0]!.id;
    boot.current = { sessions, workspace, activeId };
  }

  const [sessions, setSessions] = useState<Session[]>(boot.current.sessions);
  const [activeId, setActiveId] = useState(boot.current.activeId);
  const [view, setView] = useState<View>(
    isView(boot.current.workspace.view) ? boot.current.workspace.view : "workspace",
  );
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [projectPath, setProjectPath] = useState(boot.current.workspace.projectPath);
  const [provider, setProvider] = useState(boot.current.workspace.provider || "demo");
  const [model, setModel] = useState(boot.current.workspace.model);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [contextOpen, setContextOpen] = useState(false);
  const [inspecting, setInspecting] = useState(false);
  const [inspection, setInspection] = useState<InspectResponse | null>(null);
  const [inspectError, setInspectError] = useState<string | null>(null);
  const [streaming, setStreaming] = useState(false);
  const [chatError, setChatError] = useState<{ message: string; hint?: string } | null>(
    null,
  );
  const [providerModal, setProviderModal] = useState(false);
  const [projectModal, setProjectModal] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [savingProvider, setSavingProvider] = useState(false);
  const [providerError, setProviderError] = useState<string | null>(null);
  const [attaching, setAttaching] = useState(false);
  const [attachError, setAttachError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const newChatRef = useRef<() => void>(() => {});

  const activeSession = useMemo(
    () => sessions.find((session) => session.id === activeId) ?? sessions[0]!,
    [sessions, activeId],
  );

  const latestAnalysis = useMemo(() => {
    for (const message of [...activeSession.messages].reverse()) {
      if (message.analysis) return message.analysis;
    }
    return null;
  }, [activeSession]);

  const attachedAnalysis = useMemo<AnalysisEvent | null>(() => {
    if (!inspection) return null;
    const project = inspection.project;
    const system = inspection.config?.designSystem;
    return {
      project: {
        name: project.name,
        root: project.root,
        framework: project.framework,
        frameworkVersion: project.frameworkVersion,
        styling: project.styling,
        typescript: project.typescript,
        components: project.components.length,
        pages: project.pages,
        hasAntiSlop: project.hasAntiSlop,
        signals: project.signals,
        warnings: project.warnings,
      },
      direction: system
        ? {
            id: inspection.config?.design.directionId ?? "stored",
            name: inspection.config?.design.directionName ?? "Stored system",
            summary: "Loaded from .antislop/config.json.",
            industry: inspection.config?.design.industry ?? "unspecified",
            palette: {
              background: system.colors.background ?? "#ffffff",
              surface: system.colors.surface ?? "#ffffff",
              ink: system.colors.ink ?? "#000000",
              muted: system.colors.muted ?? "#444444",
              accent: system.colors.accent ?? "#316ac5",
              accentInk: system.colors.accentInk ?? "#ffffff",
              border: system.colors.border ?? "#9a9a9a",
              support: [
                system.colors.support1 ?? system.colors.accent ?? "#316ac5",
                system.colors.support2 ?? system.colors.muted ?? "#444444",
              ],
              rationale: "Stored palette.",
              contrastNotes: [],
            },
            fonts: {
              display: system.typography.display,
              body: system.typography.body,
              mono: system.typography.mono,
            },
            background: "configured",
            motion: "configured",
            radius: system.radii.sm ?? "0px",
          }
        : null,
      review: null,
    };
  }, [inspection]);

  const contextAnalysis = latestAnalysis ?? attachedAnalysis;

  const loadConfig = useCallback(async () => {
    setConfigError(null);
    try {
      const next = await api.config();
      setConfig(next);
      setProvider(next.settings.provider || "demo");
      setModel(next.settings.model);
      const insideAllowedRoot = (value: string) =>
        next.allowedRoots.some(
          (root) => value === root || value.startsWith(`${root}/`),
        );
      if (projectPath && !insideAllowedRoot(projectPath)) {
        setProjectPath("");
        setInspection(null);
      } else if (!projectPath && next.settings.recentProjects[0]) {
        setProjectPath(next.settings.recentProjects[0]);
      }
    } catch (caught) {
      const message =
        caught instanceof ApiError ? caught.message : (caught as Error).message;
      setConfigError(message);
    }
  }, [projectPath]);

  useEffect(() => {
    void loadConfig();
    // Run once on boot; later refreshes are explicit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => saveSessions(sessions), 240);
    return () => window.clearTimeout(timer);
  }, [sessions]);

  useEffect(() => {
    saveWorkspace({
      activeSessionId: activeId,
      projectPath,
      provider,
      model,
      view,
    });
  }, [activeId, projectPath, provider, model, view]);

  useEffect(() => {
    document.title =
      view === "workspace"
        ? `${activeSession.title} · AntiSlop`
        : `${view[0]!.toUpperCase()}${view.slice(1)} · AntiSlop`;
  }, [view, activeSession.title]);

  useEffect(() => {
    if (view !== "project" || !projectPath || inspection || inspecting) return;
    void inspectProject(projectPath);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, projectPath]);

  const updateAssistant = useCallback(
    (
      sessionId: string,
      messageId: string,
      updater: (message: ChatMessage) => ChatMessage,
    ) => {
      setSessions((current) =>
        current.map((session) =>
          session.id === sessionId
            ? {
                ...session,
                updatedAt: new Date().toISOString(),
                messages: session.messages.map((message) =>
                  message.id === messageId ? updater(message) : message,
                ),
              }
            : session,
        ),
      );
    },
    [],
  );

  const inspectProject = useCallback(async (path: string): Promise<InspectResponse | null> => {
    setInspecting(true);
    setInspectError(null);
    try {
      const result = await api.inspect(path);
      setInspection(result);
      setProjectPath(result.project.root);
      if (config) {
        setConfig({
          ...config,
          settings: {
            ...config.settings,
            recentProjects: [
              result.project.root,
              ...config.settings.recentProjects.filter(
                (entry) => entry !== result.project.root,
              ),
            ].slice(0, 12),
          },
        });
      }
      return result;
    } catch (caught) {
      const apiError = caught instanceof ApiError ? caught : null;
      setInspectError(
        [apiError?.message ?? (caught as Error).message, apiError?.detail]
          .filter(Boolean)
          .join(" — "),
      );
      return null;
    } finally {
      setInspecting(false);
    }
  }, [config]);

  const sendMessage = useCallback(
    async (text: string, historyBase?: ChatMessage[]) => {
      const trimmed = text.trim();
      if (!trimmed || streaming) return;

      const sessionId = activeSession.id;
      const base = historyBase ?? activeSession.messages;
      const now = new Date().toISOString();
      const userMessage: ChatMessage = {
        id: uid(),
        role: "user",
        content: trimmed,
        createdAt: now,
      };
      const assistantId = uid();
      const assistantMessage: ChatMessage = {
        id: assistantId,
        role: "assistant",
        content: "",
        createdAt: now,
        mode: provider === "demo" ? "demo" : "live",
      };

      setChatError(null);
      setStreaming(true);
      setSessions((current) =>
        current.map((session) =>
          session.id === sessionId
            ? {
                ...session,
                title:
                  session.messages.length === 0
                    ? sessionTitle([userMessage])
                    : session.title,
                updatedAt: now,
                projectPath: projectPath || session.projectPath,
                messages: [...base, userMessage, assistantMessage],
              }
            : session,
        ),
      );

      const controller = new AbortController();
      abortRef.current = controller;

      let buffer = "";
      let timer: number | undefined;
      const flush = () => {
        if (!buffer) return;
        const chunk = buffer;
        buffer = "";
        updateAssistant(sessionId, assistantId, (message) => ({
          ...message,
          content: message.content + chunk,
        }));
      };
      const schedule = () => {
        if (timer) return;
        timer = window.setTimeout(() => {
          timer = undefined;
          flush();
        }, 36);
      };

      const history = base
        .filter((message) => message.content.trim().length > 0)
        .slice(-10)
        .map((message) => ({ role: message.role, content: message.content.slice(0, 6000) }));

      try {
        await streamChat(
          {
            message: trimmed,
            history,
            projectPath: projectPath || undefined,
            provider,
            model,
            forceDemo: provider === "demo",
            temperature: config?.settings.temperature,
            maxTokens: config?.settings.maxTokens,
          },
          {
            onMeta: (meta) => {
              updateAssistant(sessionId, assistantId, (message) => ({
                ...message,
                mode: meta.mode,
                intent: meta.intent.intent,
                plan: meta.plan,
              }));
            },
            onAnalysis: (analysis) => {
              updateAssistant(sessionId, assistantId, (message) => ({
                ...message,
                analysis,
              }));
              setInspection(null);
            },
            onToken: (token) => {
              buffer += token;
              schedule();
            },
            onDone: (done) => {
              updateAssistant(sessionId, assistantId, (message) => ({
                ...message,
                mode: done.mode,
                intent: done.intent.intent,
                plan: done.plan,
              }));
            },
            onError: (streamError) => {
              setChatError({ message: streamError.message, hint: streamError.hint });
              updateAssistant(sessionId, assistantId, (message) => {
                if (message.content.trim().length > 0) return message;
                return {
                  ...message,
                  content: streamError.message,
                  error: true,
                };
              });
            },
          },
          controller.signal,
        );
      } finally {
        if (timer) {
          window.clearTimeout(timer);
          timer = undefined;
        }
        flush();
        setStreaming(false);
        abortRef.current = null;
      }
    },
    [
      activeSession,
      config,
      model,
      projectPath,
      provider,
      streaming,
      updateAssistant,
    ],
  );

  const stop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
  };

  const regenerate = () => {
    if (streaming) return;
    const messages = activeSession.messages;
    const lastUserIndex = [...messages]
      .map((message, index) => ({ message, index }))
      .filter((entry) => entry.message.role === "user")
      .at(-1)?.index;
    if (lastUserIndex === undefined) return;
    const text = messages[lastUserIndex]?.content ?? "";
    const history = messages.slice(0, lastUserIndex);
    void sendMessage(text, history);
  };

  const newChat = () => {
    stop();
    const session = newSession(projectPath || undefined);
    setSessions((current) => [session, ...current]);
    setActiveId(session.id);
    setView("workspace");
    setChatError(null);
  };
  newChatRef.current = newChat;

  const deleteSession = (id: string) => {
    const session = sessions.find((entry) => entry.id === id);
    if (!session) return;
    if (session.messages.length > 0 && !window.confirm("Delete this local session?")) {
      return;
    }
    setSessions((current) => {
      const next = current.filter((entry) => entry.id !== id);
      if (next.length === 0) {
        const fresh = newSession(projectPath || undefined);
        setActiveId(fresh.id);
        return [fresh];
      }
      if (id === activeId) setActiveId(next[0]!.id);
      return next;
    });
  };

  const attachProject = async (path: string) => {
    setAttaching(true);
    setAttachError(null);
    const result = await inspectProject(path);
    setAttaching(false);
    if (result) {
      setProjectModal(false);
      setInspection(result);
    } else {
      setAttachError(
        "Could not inspect that directory. Check the path and that it sits inside an allowed root.",
      );
    }
  };

  const saveProvider = async (nextProvider: string, nextModel: string) => {
    setSavingProvider(true);
    setProviderError(null);
    try {
      const next = await api.saveConfig({
        provider: nextProvider,
        model: nextProvider === "demo" ? "" : nextModel,
      });
      setConfig(next);
      setProvider(next.settings.provider);
      setModel(next.settings.model);
      setProviderModal(false);
    } catch (caught) {
      const apiError = caught instanceof ApiError ? caught : null;
      setProviderError(apiError?.message ?? (caught as Error).message);
    } finally {
      setSavingProvider(false);
    }
  };

  const handleConfig = useCallback((next: AppConfig) => {
    setConfig(next);
    setProvider(next.settings.provider || "demo");
    setModel(next.settings.model);
  }, []);

  const refreshContext = async () => {
    if (!projectPath) return;
    await inspectProject(projectPath);
  };

  const providerLabel = useMemo(() => {
    if (!config) return "Local engine";
    const entry = config.providers.find((item) => item.id === provider);
    return entry?.label ?? provider;
  }, [config, provider]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey)) return;
      const key = event.key.toLowerCase();
      if (key === "n") {
        event.preventDefault();
        newChatRef.current();
      } else if (key === "o") {
        event.preventDefault();
        setAttachError(null);
        setProjectModal(true);
      } else if (key === "i") {
        event.preventDefault();
        setSidebarOpen(true);
      } else if (key === ",") {
        event.preventDefault();
        setView("settings");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!config && !configError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper">
        <fieldset className="tk-group !mt-0 w-[320px]">
          <legend>AntiSlop</legend>
          <div className="text-[12px] font-bold">Starting workstation…</div>
          <div className="mt-1 text-[11px] text-ink-muted">
            Reading project and provider state from the local API.
          </div>
        </fieldset>
      </div>
    );
  }

  if (!config && configError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper px-4">
        <fieldset className="tk-group !mt-0 w-full max-w-lg">
          <legend>Error</legend>
          <div className="text-[12px] font-bold text-vermilion">Backend unavailable</div>
          <p className="mt-1 text-[11px] leading-relaxed">{configError}</p>
          <p className="mt-1 text-[10.5px] leading-relaxed text-ink-muted">
            Start the API with <code className="font-mono">npm run dev</code>, then retry.
            The workstation cannot invent project state while the backend is down.
          </p>
          <button type="button" onClick={loadConfig} className="btn mt-2">
            Retry connection
          </button>
        </fieldset>
      </div>
    );
  }

  const goToView = (next: View) => {
    setView(next);
    setSidebarOpen(false);
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-paper">
      <TopBar
        view={view}
        title={activeSession.title}
        provider={provider}
        model={model}
        demo={provider === "demo"}
        onOpenIndex={() => setSidebarOpen(true)}
        onOpenProvider={() => {
          setProviderError(null);
          setProviderModal(true);
        }}
        onOpenProject={() => {
          setAttachError(null);
          setProjectModal(true);
        }}
        onSelectView={goToView}
        contextOpen={contextOpen}
        onToggleContext={() => setContextOpen((value) => !value)}
        onNewSession={newChat}
        onInspectProject={() => {
          if (projectPath) {
            void inspectProject(projectPath);
          } else {
            setAttachError(null);
            setProjectModal(true);
          }
        }}
        onAbout={() => setAboutOpen(true)}
      />

      <div className="flex min-h-0 flex-1">
        <SessionPane
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          sessions={sessions}
          activeSessionId={activeId}
          onSelectSession={(id) => {
            setActiveId(id);
            const selected = sessions.find((session) => session.id === id);
            if (selected?.projectPath) {
              setProjectPath(selected.projectPath);
            }
            setInspection(null);
          }}
          onNewSession={() => {
            newChat();
            setSidebarOpen(false);
          }}
          onDeleteSession={deleteSession}
        />

        <main className="flex min-w-0 flex-1 flex-col px-1.5">
          <div className="tk-tabpanel flex min-h-0 flex-1 flex-col overflow-hidden">
            {view === "workspace" ? (
              <div className="flex min-h-0 flex-1">
                <Chat
                  session={activeSession}
                  streaming={streaming}
                  error={chatError}
                  onSend={(message) => void sendMessage(message)}
                  onStop={stop}
                  onRegenerate={regenerate}
                  onOpenProject={() => {
                    setAttachError(null);
                    setProjectModal(true);
                  }}
                  projectPath={projectPath}
                  providerLabel={providerLabel}
                />
                <ContextPanel
                  projectPath={projectPath}
                  analysis={contextAnalysis}
                  direction={contextAnalysis?.direction ?? null}
                  onClose={() => setContextOpen(false)}
                  onOpenProject={() => goToView("project")}
                  onOpenReview={() => goToView("review")}
                  onRefresh={refreshContext}
                  refreshing={inspecting}
                  mobileOpen={contextOpen}
                />
              </div>
            ) : (
              <div className="min-h-0 flex-1 overflow-y-auto bg-paper">
                {view === "review" ? (
                  <ReviewView
                    projectPath={projectPath}
                    onProjectChange={(path) => {
                      setProjectPath(path);
                      setInspection(null);
                    }}
                    config={config}
                    project={inspection?.project ?? null}
                    onProject={(project) => {
                      if (inspection) setInspection({ ...inspection, project });
                    }}
                  />
                ) : null}
                {view === "project" ? (
                  <ProjectView
                    projectPath={projectPath}
                    onProjectChange={(path) => {
                      setProjectPath(path);
                    }}
                    appConfig={config}
                    inspection={inspection}
                    loading={inspecting}
                    error={inspectError}
                    onInspect={async (path) => {
                      await inspectProject(path);
                    }}
                  />
                ) : null}
                {view === "integrations" ? <IntegrationsView /> : null}
                {view === "settings" ? (
                  <SettingsView config={config} onConfig={handleConfig} />
                ) : null}
              </div>
            )}
          </div>
        </main>
      </div>

      <footer className="tk-status mx-1.5 mb-1.5 mt-1">
        <span className="tk-status-cell min-w-[72px]">
          {streaming ? "Working…" : "Ready"}
        </span>
        <span className="tk-status-cell min-w-0 flex-1 truncate">
          {projectPath || "No project attached"}
        </span>
        <span className="tk-status-cell max-w-[220px] truncate">{providerLabel}</span>
        <span className="tk-status-cell hidden sm:block">UTF-8</span>
        <span className="tk-status-cell">v{config?.version ?? "0.1.0"}</span>
      </footer>

      <Modal
        open={aboutOpen}
        onClose={() => setAboutOpen(false)}
        title="About AntiSlop"
        eyebrow="AntiSlop 0.1.0"
        footer={
          <button type="button" className="btn" onClick={() => setAboutOpen(false)}>
            OK
          </button>
        }
      >
        <div className="space-y-2 text-[11px] leading-relaxed">
          <p>
            <strong>AntiSlop</strong> is a local design review workstation for AI coding
            assistants. It reads a project, keeps a written design system, reviews source
            and rendered output, and exposes the same engine through MCP and the CLI.
          </p>
          <p>
            Demo mode runs the deterministic inspector and rules engine. Configure a provider
            in Settings to use a model. API keys never reach this browser window.
          </p>
          <p className="font-mono text-[10px] text-ink-muted">
            Provider: {providerLabel} · Project: {projectPath || "none"}
          </p>
        </div>
      </Modal>

      <ProviderModal
        open={providerModal}
        onClose={() => setProviderModal(false)}
        config={config}
        provider={provider}
        model={model}
        onSave={saveProvider}
        onOpenSettings={() => {
          setProviderModal(false);
          setView("settings");
        }}
        saving={savingProvider}
        error={providerError}
      />

      <ProjectModal
        open={projectModal}
        onClose={() => setProjectModal(false)}
        config={config}
        currentPath={projectPath}
        onAttach={attachProject}
        attaching={attaching}
        error={attachError}
      />
    </div>
  );
}
