const enabled =
  process.stdout.isTTY && !process.env.NO_COLOR && process.env.TERM !== "dumb";

function wrap(code: string): (value: string) => string {
  return (value: string) => (enabled ? `\u001b[${code}m${value}\u001b[0m` : value);
}

export const style = {
  bold: wrap("1"),
  dim: wrap("2"),
  red: wrap("31"),
  green: wrap("32"),
  yellow: wrap("33"),
  blue: wrap("34"),
  magenta: wrap("35"),
  cyan: wrap("36"),
  gray: wrap("90"),
};

export function heading(value: string): string {
  return `\n${style.bold(value)}\n${style.gray("─".repeat(Math.min(72, value.length + 8)))}`;
}

export function severityColor(severity: string): (value: string) => string {
  switch (severity) {
    case "critical":
    case "high":
      return style.red;
    case "medium":
      return style.yellow;
    default:
      return style.gray;
  }
}

export const symbols = {
  ok: style.green("✓"),
  warn: style.yellow("!"),
  error: style.red("✕"),
  arrow: style.gray("→"),
  bullet: style.gray("·"),
};

export function progress(value: string): void {
  process.stderr.write(`${style.gray("·")} ${value}\n`);
}
