export function cx(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(" ");
}

export function relativeTime(iso: string): string {
  const date = new Date(iso).getTime();
  if (Number.isNaN(date)) return "";
  const seconds = Math.round((Date.now() - date) / 1000);
  if (seconds < 45) return "just now";
  if (seconds < 3600) return `${Math.round(seconds / 60)}m ago`;
  if (seconds < 86_400) return `${Math.round(seconds / 3600)}h ago`;
  if (seconds < 604_800) return `${Math.round(seconds / 86_400)}d ago`;
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export function shortPath(value: string): string {
  if (!value) return "No project attached";
  const parts = value.split("/").filter(Boolean);
  if (parts.length <= 2) return value;
  return `…/${parts.slice(-2).join("/")}`;
}

export const severityClass: Record<string, string> = {
  critical: "border-vermilion bg-vermilion text-white",
  high: "border-vermilion/50 bg-vermilion/10 text-vermilion-deep",
  medium: "border-ochre/60 bg-ochre/10 text-[#7a5a18]",
  low: "border-line bg-paper-deep/60 text-ink-muted",
};

export const severityDot: Record<string, string> = {
  critical: "bg-vermilion",
  high: "bg-vermilion/70",
  medium: "bg-ochre",
  low: "bg-ink-faint",
};

export function scoreTone(score: number): string {
  if (score >= 90) return "text-moss";
  if (score >= 70) return "text-ochre";
  return "text-vermilion";
}

export function truncate(value: string, max = 120): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

export async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = value;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(area);
      return ok;
    } catch {
      return false;
    }
  }
}

export function languageLabel(language: string): string {
  if (!language) return "text";
  return language.toLowerCase();
}
