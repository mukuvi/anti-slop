import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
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
import { Sidebar } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import { Chat } from "./components/Chat";
import { ContextPanel } from "./components/ContextPanel";
import { ReviewView } from "./components/ReviewView";
import { ProjectView } from "./components/ProjectView";
import { IntegrationsView } from "./components/IntegrationsView";
import { SettingsView } from "./components/SettingsView";
import { ProjectModal, ProviderModal } from "./components/Modals";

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
  const [savingProvider, setSavingProvider] = useState(false);
  const [providerError, setProviderError] = useState<string | null>(null);
  const [attaching, setAttaching] = useState(false);
  const [attachError, setAttachError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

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

  const loadConfig = useCallback(async () => {
    setConfigError(null);
    try {
      const next = await api.config();
      setConfig(next);
      setProvider(next.settings.provider || "demo");
      setModel(next.settings.model);
      if (!projectPath && next.settings.recentProjects[0]) {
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

  if (!config && !configError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper">
        <div className="text-center">
          <div className="flex items-baseline justify-center gap-1.5">
            <span className="font-display text-4xl text-ink">AntiSlop</span>
            <span className="mb-1.5 h-2.5 w-2.5 bg-vermilion" />
          </div>
          <div className="mt-3 font-mono text-[10px] uppercase tracking-[0.18em] text-ink-faint">
            Reading project and provider state
          </div>
        </div>
      </div>
    );
  }

  if (!config && configError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper px-6">
        <div className="w-full max-w-lg border border-line bg-canvas p-6">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-vermilion">
            <AlertTriangle size={13} /> Backend unavailable
          </div>
          <h1 className="mt-3 font-display text-3xl text-ink">
            The design engine is offline.
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">{configError}</p>
          <p className="mt-2 text-xs leading-relaxed text-ink-faint">
            Start the API with <code className="font-mono">npm run dev</code>, then retry.
            The dashboard cannot invent project state while the backend is down.
          </p>
          <button type="button" onClick={loadConfig} className="btn-primary mt-4">
            <RefreshCw size={13} /> Retry connection
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-paper">
      <Sidebar
        view={view}
        onView={setView}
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
        onNewSession={newChat}
        onDeleteSession={deleteSession}
        provider={provider}
        model={model}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        version={config?.version ?? "0.1.0"}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          view={view}
          title={activeSession.title}
          projectPath={projectPath}
          provider={provider}
          model={model}
          demo={provider === "demo"}
          onOpenMenu={() => setSidebarOpen(true)}
          onOpenProvider={() => {
            setProviderError(null);
            setProviderModal(true);
          }}
          onOpenProject={() => {
            setAttachError(null);
            setProjectModal(true);
          }}
          contextOpen={contextOpen}
          onToggleContext={() => setContextOpen((value) => !value)}
        />

        <div className="relative flex min-h-0 flex-1">
          <main className="min-w-0 flex-1 overflow-hidden">
            {view === "workspace" ? (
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
            ) : null}

            {view !== "workspace" ? (
              <div className="h-full overflow-y-auto">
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
            ) : null}
          </main>

          {view === "workspace" ? (
            <ContextPanel
              projectPath={projectPath}
              analysis={latestAnalysis}
              direction={latestAnalysis?.direction ?? null}
              onClose={() => setContextOpen(false)}
              onOpenProject={() => {
                setView("project");
                setContextOpen(false);
              }}
              onOpenReview={() => {
                setView("review");
                setContextOpen(false);
              }}
              onRefresh={refreshContext}
              refreshing={inspecting}
              mobileOpen={contextOpen}
            />
          ) : null}
        </div>
      </div>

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
