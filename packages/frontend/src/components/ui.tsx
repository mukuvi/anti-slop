import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Copy, X } from "lucide-react";
import { copyText, cx, scoreTone, severityClass } from "../lib/format";

export function SectionLabel({
  children,
  dark,
  className,
}: {
  children: ReactNode;
  dark?: boolean;
  className?: string;
}) {
  return (
    <div className={cx(dark ? "label-dark" : "label", className)}>{children}</div>
  );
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
        const ok = await copyText(value);
        if (!ok) return;
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1600);
      }}
      className={cx(
        "inline-flex items-center gap-1.5 border border-line px-2 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted transition-colors hover:border-ink hover:text-ink focus-ring",
        className,
      )}
      aria-label={copied ? "Copied" : label}
    >
      {copied ? <Check size={11} /> : <Copy size={11} />}
      {copied ? "Copied" : label}
    </button>
  );
}

export function SeverityBadge({ severity }: { severity: string }) {
  return (
    <span
      className={cx(
        "inline-flex items-center border px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em]",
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
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.setTimeout(() => closeRef.current?.focus(), 30);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/45 px-4 py-8 sm:py-16"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0 : 0.16 }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
            initial={{ opacity: 0, y: reduced ? 0 : 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reduced ? 0 : 6 }}
            transition={{ duration: reduced ? 0 : 0.18 }}
            className={cx(
              "relative w-full border border-ink bg-canvas",
              wide ? "max-w-4xl" : "max-w-xl",
            )}
          >
            <div className="flex items-start justify-between gap-6 border-b border-line px-5 py-4 sm:px-7">
              <div>
                {eyebrow ? <div className="label mb-1">{eyebrow}</div> : null}
                <h2
                  id="modal-title"
                  className="font-display text-2xl leading-tight text-ink"
                >
                  {title}
                </h2>
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                className="mt-1 border border-transparent p-1 text-ink-muted hover:border-line hover:text-ink focus-ring"
                aria-label="Close dialog"
              >
                <X size={16} />
              </button>
            </div>
            <div className="px-5 py-5 sm:px-7">{children}</div>
            {footer ? (
              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-paper px-5 py-3 sm:px-7">
                {footer}
              </div>
            ) : null}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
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
    <div
      role="tablist"
      className={cx(
        "flex items-center gap-0 overflow-x-auto border-b",
        dark ? "border-white/10" : "border-line",
      )}
    >
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            role="tab"
            aria-selected={active}
            type="button"
            onClick={() => onChange(tab.value)}
            className={cx(
              "relative -mb-px shrink-0 border-b-2 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors focus-ring",
              active
                ? dark
                  ? "border-vermilion text-white"
                  : "border-vermilion text-ink"
                : dark
                  ? "border-transparent text-white/45 hover:text-white"
                  : "border-transparent text-ink-faint hover:text-ink",
            )}
          >
            {tab.label}
            {typeof tab.count === "number" ? (
              <span className={cx("ml-1.5", dark ? "text-white/30" : "text-ink-faint")}>
                {tab.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export function ScoreDial({
  score,
  grade,
  size = 76,
  label = "Slop score",
}: {
  score: number;
  grade?: string;
  size?: number;
  label?: string;
}) {
  const radius = (size - 8) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - Math.max(0, Math.min(100, score)) / 100);
  return (
    <div className="flex items-center gap-4">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#D6D1C4"
            strokeWidth="2"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            className={scoreTone(score)}
            strokeWidth="2.5"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="butt"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={cx("font-display text-2xl leading-none", scoreTone(score))}>
            {score}
          </span>
          {grade ? (
            <span className="label mt-0.5 text-[9px]">{grade}</span>
          ) : null}
        </div>
      </div>
      <div>
        <div className="label">{label}</div>
        <div className="mt-1 text-xs text-ink-muted">out of 100</div>
      </div>
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cx(
        "inline-block h-3.5 w-3.5 animate-spin border border-current border-t-transparent",
        className,
      )}
      aria-hidden="true"
    />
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
    <div className={cx("space-y-1.5", className)}>
      <label htmlFor={htmlFor} className="label block">
        {label}
      </label>
      {children}
      {hint ? <p className="text-xs leading-snug text-ink-faint">{hint}</p> : null}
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
    <div className="flex items-start justify-between gap-4 border-b border-line py-3 last:border-b-0">
      <div>
        <label htmlFor={id} className="text-sm font-medium text-ink">
          {label}
        </label>
        {description ? (
          <p className="mt-0.5 text-xs leading-snug text-ink-muted">{description}</p>
        ) : null}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cx(
          "relative mt-0.5 h-5 w-9 shrink-0 border transition-colors focus-ring",
          checked ? "border-moss bg-moss" : "border-line bg-paper-deep",
        )}
      >
        <span
          className={cx(
            "absolute top-0.5 h-3.5 w-3.5 bg-canvas transition-transform",
            checked ? "left-[18px]" : "left-0.5",
          )}
        />
      </button>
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
    <div className="border border-vermilion/40 bg-vermilion/5 px-4 py-3">
      <div className="flex items-start gap-3">
        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-vermilion" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-vermilion-deep">{message}</p>
          {detail ? (
            <p className="mt-1 break-words text-xs leading-snug text-ink-muted">{detail}</p>
          ) : null}
        </div>
        {onRetry ? (
          <button type="button" onClick={onRetry} className="btn-quiet !px-2 !py-1 text-xs">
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
    <div className="border border-dashed border-line px-6 py-8">
      <div className="font-display text-xl text-ink">{title}</div>
      {children ? (
        <div className="mt-2 max-w-measure text-sm leading-relaxed text-ink-muted">
          {children}
        </div>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
