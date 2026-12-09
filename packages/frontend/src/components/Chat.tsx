import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { copyText, cx, relativeTime, shortPath } from "../lib/format";
import type { ChatMessage, Session } from "../lib/types";
import { Markdown } from "./Markdown";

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
    <div className="mt-1.5 flex items-center gap-3 text-[10px]">
      <button
        type="button"
        onClick={async () => {
          if (await copyText(message.content)) {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1400);
          }
        }}
        className="text-[#0000ee] underline hover:text-[#551a8b]"
      >
        {copied ? "Copied" : "Copy"}
      </button>
      {onRegenerate ? (
        <button
          type="button"
          onClick={onRegenerate}
          className="text-[#0000ee] underline hover:text-[#551a8b]"
        >
          Retry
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
  return (
    <article className="border-b border-dashed border-line py-2.5 last:border-b-0">
      <div className="mb-1 flex flex-wrap items-baseline gap-x-2 text-[10px] text-ink-muted">
        <span className="font-bold text-ink">AntiSlop:</span>
        {message.mode ? (
          <span>[{message.mode === "live" ? "live model" : "local engine"}]</span>
        ) : null}
        {message.intent ? <span>[{message.intent}]</span> : null}
        <span className="ml-auto">{relativeTime(message.createdAt)}</span>
      </div>
      {message.error ? (
        <div className="tk-sunken border-vermilion px-2 py-1.5 text-[11px] text-vermilion">
          {message.content}
        </div>
      ) : (
        <div>
          <Markdown content={message.content} />
          {streaming ? (
            <span className="ml-0.5 inline-block h-3 w-1.5 animate-caret bg-ink align-middle" />
          ) : null}
          {!streaming ? (
            <MessageActions message={message} onRegenerate={onRegenerate} />
          ) : null}
        </div>
      )}
    </article>
  );
}

function UserMessage({ message }: { message: ChatMessage }) {
  return (
    <div className="border-b border-dashed border-line py-2.5">
      <div className="mb-1 flex items-baseline gap-2 text-[10px] text-ink-muted">
        <span className="font-bold text-ink">You:</span>
        <span>{relativeTime(message.createdAt)}</span>
      </div>
      <p className="whitespace-pre-wrap text-[12px] leading-relaxed text-ink">
        {message.content}
      </p>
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
    <div className="p-1.5 text-[11.5px] leading-relaxed">
      <div className="font-mono text-[11px] font-bold">AntiSlop 0.1.0</div>
      <p className="mt-1.5 max-w-[78ch]">
        A local design review workstation for AI coding assistants. Describe what you are
        building, or attach an existing project. Inspection is read-only.
      </p>
      <div className="mt-3 border-t border-line pt-2">
        <div className="text-[11px] font-bold">Getting started</div>
        <ol className="mt-1 list-decimal space-y-0.5 pl-5">
          <li>Attach a project from File &gt; Attach project, or use the button below.</li>
          <li>Type a brief in the box at the bottom of this window.</li>
          <li>Use Tools &gt; Review project to run the anti-slop report.</li>
        </ol>
      </div>
      <div className="mt-3">
        <button type="button" className="btn" onClick={onOpenProject}>
          Attach project…
        </button>
        <span className="ml-2 font-mono text-[10px] text-ink-muted">
          {projectPath ? shortPath(projectPath) : "no subject"}
        </span>
      </div>
      <div className="mt-3 border-t border-line pt-2">
        <div className="text-[11px] font-bold">Sample briefs</div>
        <ul className="mt-0.5">
          {STARTERS.map((starter) => (
            <li key={starter}>
              <button
                type="button"
                onClick={() => onSend(starter)}
                className="text-left text-[#0000ee] underline hover:text-[#551a8b]"
              >
                {starter}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-3 text-[10px] text-ink-muted">
        Free-form input. No fixed workflow.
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
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [session.messages.length, streaming]);

  useEffect(() => {
    const area = textareaRef.current;
    if (!area) return;
    area.style.height = "auto";
    area.style.height = `${Math.min(160, Math.max(64, area.scrollHeight))}px`;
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
      <div className="tk-sunken m-1.5 mb-0 min-h-0 flex-1 overflow-y-auto bg-white p-2">
        {session.messages.length === 0 ? (
          <EmptyState
            onSend={onSend}
            onOpenProject={onOpenProject}
            projectPath={projectPath}
          />
        ) : (
          <div>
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
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      <fieldset className="tk-group mx-1.5 mb-1.5 mt-1">
        <legend>Brief</legend>
        {error ? (
          <div className="mb-1.5">
            <div className="tk-sunken border-vermilion px-2 py-1 text-[10.5px]">
              <span className="font-bold text-vermilion">{error.message}</span>
              {error.hint ? (
                <span className="ml-1 text-ink-muted">{error.hint}</span>
              ) : null}
            </div>
          </div>
        ) : null}
        <textarea
          ref={textareaRef}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={onKeyDown}
          rows={3}
          placeholder="Describe the site, the change, the question or the problem…"
          className="tk-sunken block min-h-[64px] w-full p-1.5 text-[12px] leading-relaxed text-ink placeholder:text-ink-faint focus:outline-none"
          aria-label="Brief AntiSlop"
          disabled={streaming}
        />
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {streaming ? (
            <button type="button" className="btn" onClick={onStop}>
              Stop
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={send}
              disabled={!input.trim()}
            >
              Send
            </button>
          )}
          <span className="text-[10px] text-ink-muted">Ctrl+Enter</span>
          <button
            type="button"
            onClick={onOpenProject}
            className="ml-auto max-w-[45%] truncate text-[10px] text-[#0000ee] underline"
          >
            Subject: {projectPath ? shortPath(projectPath) : "attach project"}
          </button>
          <span className={cx("text-[10px] text-ink-muted", !projectPath && "")}>
            {providerLabel}
          </span>
        </div>
      </fieldset>
    </div>
  );
}
