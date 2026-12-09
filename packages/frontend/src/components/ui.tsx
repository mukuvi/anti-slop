import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { cx, scoreTone, severityClass } from "../lib/format";

export function SectionLabel({
  children,
  dark,
  className,
}: {
  children: ReactNode;
  dark?: boolean;
  className?: string;
}) {
  return <div className={cx(dark ? "label-dark" : "label", className)}>{children}</div>;
}

export function CopyButton({
  value,
  label = "Copy",
  className,
}: {
  value: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1400);
        } catch {
          setCopied(false);
        }
      }}
      className={cx("btn !min-h-[22px] !px-2 !py-0", className)}
      aria-label={copied ? "Copied" : label}
    >
      {copied ? "Copied" : label}
    </button>
  );
}

export function SeverityBadge({ severity }: { severity: string }) {
  return (
    <span
      className={cx(
        "inline-block border px-1 text-[9px] font-bold uppercase leading-[15px]",
        severityClass[severity] ?? severityClass.low,
      )}
    >
      {severity}
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  eyebrow,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  eyebrow?: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.setTimeout(() => closeRef.current?.focus(), 20);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-black/30 px-3 py-8 sm:py-16"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tk-dialog-title"
        className={cx(
          "w-full border-2 border-line-dark bg-paper shadow-none",
          wide ? "max-w-4xl" : "max-w-xl",
        )}
        style={{
          borderColor: "#ffffff #5a5a5a #5a5a5a #ffffff",
        }}
      >
        <div className="tk-dialog-titlebar">
          <span id="tk-dialog-title" className="truncate">
            {title}
          </span>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="btn !min-h-[20px] !px-2 !py-0 font-bold"
            aria-label="Close dialog"
          >
            ×
          </button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto bg-paper px-4 py-3">
          {eyebrow ? (
            <div className="mb-1 text-[9.5px] font-bold uppercase tracking-[0.06em] text-ink-muted">
              {eyebrow}
            </div>
          ) : null}
          {children}
        </div>
        {footer ? (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-paper px-3 py-2">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function Tabs<T extends string>({
  value,
  onChange,
  tabs,
  dark,
}: {
  value: T;
  onChange: (value: T) => void;
  tabs: Array<{ value: T; label: string; count?: number }>;
  dark?: boolean;
}) {
  return (
    <div role="tablist" className="tk-notebook overflow-x-auto">
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            role="tab"
            aria-selected={active}
            type="button"
            onClick={() => onChange(tab.value)}
            className={cx("tk-tab shrink-0", active ? "tk-tab-active" : "")}
          >
            {tab.label}
            {typeof tab.count === "number" ? ` (${tab.count})` : ""}
          </button>
        );
      })}
    </div>
  );
}

export function ScoreDial({
  score,
  grade,
  label = "Slop score",
}: {
  score: number;
  grade?: string;
  size?: number;
  label?: string;
}) {
  return (
    <div>
      <div className="flex items-baseline gap-1.5">
        <span className={cx("text-[26px] font-bold leading-none", scoreTone(score))}>
          {score}
        </span>
        <span className="text-[11px] text-ink-muted">/100</span>
        {grade ? <span className="ml-1 text-[12px] font-bold">{grade}</span> : null}
      </div>
      <div className="mt-1 text-[10px] text-ink-muted">{label}</div>
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cx("inline-block text-[11px] font-bold leading-none", className)}
      aria-hidden="true"
    >
      …
    </span>
  );
}

export function Field({
  label,
  hint,
  htmlFor,
  children,
  className,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("space-y-1", className)}>
      <label htmlFor={htmlFor} className="block text-[11px] font-bold text-ink">
        {label}
      </label>
      {children}
      {hint ? <p className="text-[10px] leading-snug text-ink-muted">{hint}</p> : null}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  description?: string;
}) {
  const id = useId();
  return (
    <div className="flex items-start gap-2 border-b border-line/60 py-2 last:border-b-0">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-[2px] h-3.5 w-3.5 accent-[#316ac5]"
      />
      <div>
        <label htmlFor={id} className="text-[11px] font-bold">
          {label}
        </label>
        {description ? (
          <p className="mt-0.5 text-[10px] leading-snug text-ink-muted">{description}</p>
        ) : null}
      </div>
    </div>
  );
}

export function ErrorBanner({
  message,
  detail,
  onRetry,
}: {
  message: string;
  detail?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="tk-sunken border-vermilion px-2 py-1.5">
      <div className="flex items-start gap-2">
        <span className="text-[12px] font-bold text-vermilion">!</span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold">{message}</p>
          {detail ? (
            <p className="mt-0.5 break-words text-[10.5px] text-ink-muted">{detail}</p>
          ) : null}
        </div>
        {onRetry ? (
          <button type="button" onClick={onRetry} className="btn !min-h-[22px] !px-2 !py-0">
            Retry
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <fieldset className="tk-group">
      <legend>Notice</legend>
      <div className="text-[12px] font-bold">{title}</div>
      {children ? (
        <div className="mt-1 max-w-[70ch] text-[11px] leading-relaxed text-ink-muted">
          {children}
        </div>
      ) : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </fieldset>
  );
}
