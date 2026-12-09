import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const moduleDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(moduleDir, "../../..");

for (const candidate of [
  path.join(process.cwd(), ".env"),
  path.join(repoRoot, ".env"),
  path.join(process.cwd(), "../../.env"),
]) {
  dotenv.config({ path: candidate, override: false, quiet: true });
}

function splitRoots(value: string | undefined): string[] {
  if (!value) return [];
  const separator = process.platform === "win32" ? "," : ":";
  return value
    .split(separator)
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => path.resolve(entry));
}

const configuredRoots = splitRoots(process.env.ANTISLOP_ALLOWED_ROOTS);
const defaultRoots = Array.from(new Set([repoRoot, process.cwd()]));

export const env = {
  repoRoot,
  port: Number(process.env.ANTISLOP_PORT ?? "4319"),
  host: process.env.ANTISLOP_HOST ?? "127.0.0.1",
  allowedRoots: configuredRoots.length > 0 ? configuredRoots : defaultRoots,
  home: process.env.ANTISLOP_HOME || path.join(process.env.HOME ?? process.cwd(), ".antislop"),
  browserQaEnabled: process.env.ANTISLOP_BROWSER_QA !== "0",
  corsOrigins: (process.env.ANTISLOP_CORS_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  version: "0.1.0",
  mcpCommand:
    process.env.ANTISLOP_MCP_COMMAND ??
    `node ${path.join(repoRoot, "packages", "mcp", "dist", "index.js")}`,
  cliCommand:
    process.env.ANTISLOP_CLI_COMMAND ??
    `node ${path.join(repoRoot, "packages", "cli", "dist", "index.js")}`,
  frontendDist: path.join(repoRoot, "packages", "frontend", "dist"),
};

export function isLoopbackOrigin(origin: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin);
}
