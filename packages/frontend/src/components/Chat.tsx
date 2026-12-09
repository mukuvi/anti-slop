import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowUp,
  Check,
  Copy,
  Folder,
  RotateCcw,
  Square,
} from "lucide-react";
import { copyText, cx, relativeTime, shortPath } from "../lib/format";
import type { ChatMessage, Session } from "../lib/types";
import { Markdown } from "./Markdown";
import { Spinner } from "./ui";

const STARTERS = [
  "Review this project and remove everything that looks AI-generated.",
  "Build a fintech landing page for finance teams who need proof, not promises.",
  "Make this interface feel more editorial without changing its functionality.",
  "Which background and type pairing fits an architecture studio?",
];

function MessageActions({
  message,
  onRegenerate,
}: {
  message: ChatMessage;
  onRegenerate?: () => void;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-3 flex items-center gap-3">
      <button
        type="button"
        onClick={async () => {
          if (await copyText(message.content)) {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1500);
          }
        }}
        className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint transition-colors hover:text-ink"
      >
        {copied ? <Check size={10} /> : <Copy size={10} />}
        {copied ? "Copied" : "Copy"}
      </button>
      {onRegenerate ? (
        <button
          type="button"
          onClick={onRegenerate}
          className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint transition-colors hover:text-ink"
        >
          <RotateCcw size={10} /> Retry
        </button>
      ) : null}
    </div>
  );
}

function AssistantMessage({
  message,
  streaming,
  onRegenerate,
}: {
  message: ChatMessage;
  streaming: boolean;
  onRegenerate?: () => void;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0 : 0.24 }}
      className="border-b border-line/70 pb-6"
    >
      <div className="mb-3 flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink">
          AntiSlop
        </span>
        {message.mode ? (
          <span
            className={cx(
              "border px-1.5 py-px font-mono text-[8.5px] uppercase tracking-[0.12em]",
              message.mode === "live"
                ? "border-moss/40 bg-moss/5 text-moss"
                : "border-ochre/40 bg-ochre/5 text-[#7a5a18]",
            )}
          >
            {message.mode === "live" ? "Live model" : "Demo engine"}
          </span>
        ) : null}
        {message.intent ? (
          <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-faint">
            {message.intent}
          </span>
        ) : null}
        <span className="ml-auto font-mono text-[9px] text-ink-faint">
          {relativeTime(message.createdAt)}
        </span>
      </div>
      {message.error ? (
        <div className="border border-vermilion/40 bg-vermilion/5 px-4 py-3 text-sm text-vermilion-deep">
          {message.content}
        </div>
      ) : (
        <div className="max-w-measure">
          <Markdown content={message.content} />
          {streaming ? (
            <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-caret bg-vermilion align-middle" />
          ) : null}
          {!streaming ? (
            <MessageActions message={message} onRegenerate={onRegenerate} />
          ) : null}
        </div>
      )}
    </motion.div>
  );
}

function UserMessage({ message }: { message: ChatMessage }) {
  return (
    <div className="flex flex-col items-end border-b border-line/70 pb-5">
      <div className="mb-1.5 flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.14em] text-ink-faint">
        <span>{relativeTime(message.createdAt)}</span>
        <span>·</span>
        <span className="text-ink-muted">You</span>
      </div>
      <div className="max-w-[90%] border-l-2 border-vermilion bg-canvas px-4 py-3 text-[14px] leading-relaxed text-ink sm:max-w-[80%]">
        {message.content}
      </div>
    </div>
  );
}

function EmptyState({
  onSend,
  onOpenProject,
  projectPath,
}: {
  onSend: (message: string) => void;
  onOpenProject: () => void;
  projectPath: string;
}) {
  return (
    <div className="mx-auto w-full max-w-[720px] px-1 py-10">
      <div className="label mb-4">Open session</div>
      <h2 className="max-w-[16ch] font-display text-[38px] leading-[1.02] tracking-[-0.02em] text-ink sm:text-[52px]">
        Design is a decision, not a default.
      </h2>
      <p className="mt-4 max-w-[54ch] text-[14.5px] leading-relaxed text-ink-muted">
        Ask for a direction, a critique, a build or an inspection. AntiSlop reads the
        project, argues for a specific system, and flags the patterns that make a
        site look generated.
      </p>
      <div className="mt-5 flex items-center gap-2 border border-line bg-canvas px-3 py-2">
        <Folder size={12} className="text-ink-faint" />
        <button
          type="button"
          onClick={onOpenProject}
          className="flex min-h-[30px] min-w-0 flex-1 items-center justify-between gap-3 text-left"
        >
          <span className="truncate font-mono text-[10px] text-ink-muted">
            {projectPath
              ? shortPath(projectPath)
              : "No project attached. Attach one to review real code."}
          </span>
          <span className="shrink-0 font-mono text-[9px] uppercase tracking-[0.08em] text-ink-faint">
            {projectPath ? "inspect" : "attach"}
          </span>
        </button>
      </div>

      <div className="mt-8 border-t border-ink">
        {STARTERS.map((starter, index) => (
          <button
            key={starter}
            type="button"
            onClick={() => onSend(starter)}
            className="group flex w-full items-start gap-4 border-b border-line px-1 py-3 text-left transition-colors hover:bg-canvas"
          >
            <span className="mt-1 font-mono text-[9px] text-ink-faint">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span className="flex-1 text-[13.5px] leading-snug text-ink-soft">
              {starter}
            </span>
            <ArrowUp
              size={13}
              className="mt-1 rotate-45 text-ink-faint transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-vermilion"
            />
          </button>
        ))}
      </div>
      <p className="mt-4 font-mono text-[9px] uppercase tracking-[0.12em] text-ink-faint">
        Free-form input · No fixed workflow
      </p>
    </div>
  );
}

export function Chat({
  session,
  streaming,
  error,
  onSend,
  onStop,
  onRegenerate,
  onOpenProject,
  projectPath,
  providerLabel,
}: {
  session: Session;
  streaming: boolean;
  error?: { message: string; hint?: string } | null;
  onSend: (message: string) => void;
  onStop: () => void;
  onRegenerate: () => void;
  onOpenProject: () => void;
  projectPath: string;
  providerLabel: string;
}) {
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [session.messages.length, streaming]);

  useEffect(() => {
    const area = textareaRef.current;
    if (!area) return;
    area.style.height = "auto";
    area.style.height = `${Math.min(180, area.scrollHeight)}px`;
  }, [input]);

  const send = () => {
    const value = input.trim();
    if (!value || streaming) return;
    setInput("");
    onSend(value);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      send();
    }
  };

  const lastAssistant = [...session.messages]
    .reverse()
    .find((message) => message.role === "assistant");

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[880px] px-4 pb-8 pt-6 sm:px-8 sm:pt-8">
          {session.messages.length === 0 ? (
            <EmptyState onSend={onSend} onOpenProject={onOpenProject} projectPath={projectPath} />
          ) : (
            <div className="space-y-6">
              {session.messages.map((message, index) =>
                message.role === "user" ? (
                  <UserMessage key={message.id} message={message} />
                ) : (
                  <AssistantMessage
                    key={message.id}
                    message={message}
                    streaming={streaming && index === session.messages.length - 1}
                    onRegenerate={
                      !streaming && message.id === lastAssistant?.id
                        ? onRegenerate
                        : undefined
                    }
                  />
                ),
              )}
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      <div className="shrink-0 border-t border-line bg-paper px-3 pb-4 pt-3 sm:px-8">
        <div className="mx-auto w-full max-w-[880px]">
          {error ? (
            <div className="mb-2 flex flex-wrap items-center gap-2 border border-vermilion/40 bg-vermilion/5 px-3 py-2 text-xs text-vermilion-deep">
              <span className="font-medium">{error.message}</span>
              {error.hint ? <span className="text-ink-muted">{error.hint}</span> : null}
            </div>
          ) : null}

          <div className="border border-ink bg-canvas focus-within:border-vermilion">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={onKeyDown}
              rows={1}
              placeholder="Describe the site, the change, the question or the problem…"
              className="block min-h-[44px] w-full resize-none bg-transparent px-3.5 pt-3 text-[14px] leading-relaxed text-ink placeholder:text-ink-faint focus:outline-none"
              aria-label="Message AntiSlop"
              disabled={streaming}
            />
            <div className="flex items-center justify-between gap-3 px-2.5 pb-2 pt-1">
              <div className="flex min-w-0 items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenProject}
                  aria-label="Attach project"
                  className="flex min-w-0 items-center gap-1.5 border border-line px-2 py-1.5 text-ink-muted transition-colors hover:border-ink hover:text-ink"
                  title="Attach project"
                >
                  <Folder size={11} />
                  <span className="truncate font-mono text-[9px] uppercase tracking-[0.06em]">
                    {projectPath ? shortPath(projectPath) : "Attach project"}
                  </span>
                </button>
                <span className="hidden font-mono text-[9px] uppercase tracking-[0.08em] text-ink-faint sm:inline">
                  {providerLabel}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="hidden font-mono text-[9px] text-ink-faint md:inline">
                  ⌘↵
                </span>
                {streaming ? (
                  <button
                    type="button"
                    onClick={onStop}
                    className="flex h-8 w-8 items-center justify-center border border-ink bg-ink text-paper transition-colors hover:bg-ink-soft"
                    aria-label="Stop generating"
                  >
                    <Square size={11} fill="currentColor" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={send}
                    disabled={!input.trim()}
                    className="flex h-8 w-8 items-center justify-center border border-vermilion bg-vermilion text-white transition-colors hover:bg-vermilion-deep disabled:border-line disabled:bg-paper-deep disabled:text-ink-faint"
                    aria-label="Send message"
                  >
                    {streaming ? <Spinner /> : <ArrowUp size={15} />}
                  </button>
                )}
              </div>
            </div>
          </div>
          <p className="mt-2 font-mono text-[9px] leading-relaxed text-ink-faint">
            AntiSlop proposes changes but never writes to source files without approval.
            Keys stay on the server.
          </p>
        </div>
      </div>
    </div>
  );
}
