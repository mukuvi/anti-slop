import { promises as fs } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export const PROJECT_DIR = ".antislop";
export const CONFIG_FILE = "config.json";
export const RULES_FILE = "rules.md";

export function antislopDir(projectRoot: string): string {
  return path.join(projectRoot, PROJECT_DIR);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export function shortHash(value: string, length = 8): string {
  return crypto.createHash("sha1").update(value).digest("hex").slice(0, length);
}

export function lineOf(content: string, index: number): number {
  if (index <= 0) return 1;
  let line = 1;
  for (let i = 0; i < index && i < content.length; i += 1) {
    if (content.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

export function truncate(value: string, max = 160): string {
  const clean = value.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

export function unique<T>(items: T[]): T[] {
  return Array.from(new Set(items));
}

export function isInside(root: string, target: string): boolean {
  const rel = path.relative(path.resolve(root), path.resolve(target));
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

export function toPosix(value: string): string {
  return value.split(path.sep).join("/");
}

export function relativeTo(root: string, file: string): string {
  return toPosix(path.relative(root, file)) || path.basename(file);
}

/** Resolve a user supplied path and refuse anything outside the allowed roots. */
export function resolveProjectPath(
  input: string | undefined,
  allowedRoots: string[],
  fallback = process.cwd(),
): string {
  const raw = input && input.trim().length > 0 ? input.trim() : fallback;
  const resolved = path.resolve(raw.replace(/^~(?=$|\/|\\)/, process.env.HOME ?? "~"));
  if (allowedRoots.length === 0) return resolved;
  const allowed = allowedRoots.some((root) => isInside(path.resolve(root), resolved));
  if (!allowed) {
    throw new Error(
      `Project path is outside the allowed roots. Set ANTISLOP_ALLOWED_ROOTS to allow it.`,
    );
  }
  return resolved;
}

export async function pathExists(target: string): Promise<boolean> {
  try {
    await fs.access(target);
    return true;
  } catch {
    return false;
  }
}

export async function readTextFile(file: string, maxBytes = 512_000): Promise<string> {
  const stat = await fs.stat(file);
  if (!stat.isFile()) throw new Error(`Not a file: ${file}`);
  if (stat.size > maxBytes) {
    const handle = await fs.open(file, "r");
    try {
      const buffer = Buffer.alloc(maxBytes);
      await handle.read(buffer, 0, maxBytes, 0);
      return buffer.toString("utf8");
    } finally {
      await handle.close();
    }
  }
  return fs.readFile(file, "utf8");
}

export async function ensureDir(dir: string): Promise<void> {
  await fs.mkdir(dir, { recursive: true });
}

/** Write via a temp file and rename so a crash cannot leave a half-written config. */
export async function atomicWrite(file: string, content: string): Promise<void> {
  await ensureDir(path.dirname(file));
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, content, "utf8");
  await fs.rename(tmp, file);
}

export interface WalkOptions {
  maxFiles?: number;
  maxDepth?: number;
  extensions?: string[];
  ignore?: string[];
  includeHidden?: boolean;
}

const DEFAULT_IGNORE = new Set([
  "node_modules",
  "dist",
  "build",
  "out",
  ".next",
  ".nuxt",
  ".svelte-kit",
  ".git",
  ".hg",
  ".svn",
  "coverage",
  ".antislop",
  "vendor",
  "playwright-report",
  "test-results",
  ".turbo",
  ".cache",
  ".vercel",
  ".output",
  "public/build",
]);

export async function walkFiles(
  root: string,
  options: WalkOptions = {},
): Promise<string[]> {
  const {
    maxFiles = 2500,
    maxDepth = 12,
    extensions,
    ignore = [],
    includeHidden = false,
  } = options;
  const ignoreSet = new Set([...DEFAULT_IGNORE, ...ignore]);
  const extSet = extensions ? new Set(extensions.map((e) => e.toLowerCase())) : null;
  const results: string[] = [];

  async function walk(dir: string, depth: number): Promise<void> {
    if (results.length >= maxFiles || depth > maxDepth) return;
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (results.length >= maxFiles) return;
      const name = entry.name;
      if (!includeHidden && name.startsWith(".")) {
        if (name !== ".antislop") continue;
      }
      if (ignoreSet.has(name)) continue;
      const full = path.join(dir, name);
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        await walk(full, depth + 1);
      } else if (entry.isFile()) {
        if (name.endsWith(".min.js") || name.endsWith(".min.css")) continue;
        if (name.endsWith(".map")) continue;
        if (extSet) {
          const ext = path.extname(name).toLowerCase();
          if (!extSet.has(ext)) continue;
        }
        results.push(full);
      }
    }
  }

  await walk(root, 0);
  return results;
}

/** Crude text extraction from HTML/JSX/Vue/Svelte for content rules. */
export function extractVisibleText(source: string): string {
  let text = source;
  text = text.replace(/<script[\s\S]*?<\/script>/gi, " ");
  text = text.replace(/<style[\s\S]*?<\/style>/gi, " ");
  text = text.replace(/<!--[\s\S]*?-->/g, " ");
  text = text.replace(/\{\/\*[\s\S]*?\*\/\}/g, " ");
  // JSX expression attributes and handlers
  text = text.replace(/\w+=\{[^}]*\}/g, " ");
  text = text.replace(/className=("|')[^"']*\1/g, " ");
  text = text.replace(/class=("|')[^"']*\1/g, " ");
  text = text.replace(/<[^>]+>/g, " ");
  text = text.replace(/\{[^{}]*\}/g, " ");
  return text.replace(/\s+/g, " ").trim();
}

export function countWords(text: string): number {
  const words = text.trim().match(/[\p{L}\p{N}'’-]+/gu);
  return words ? words.length : 0;
}

export function percentage(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 100);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/* ----------------------------- colour helpers ----------------------------- */

export function normalizeHex(input: string): string | null {
  const value = input.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(value)) {
    return `#${value
      .split("")
      .map((c) => c + c)
      .join("")}`.toLowerCase();
  }
  if (/^[0-9a-f]{6}$/i.test(value)) return `#${value.toLowerCase()}`;
  if (/^[0-9a-f]{8}$/i.test(value)) return `#${value.slice(0, 6).toLowerCase()}`;
  return null;
}

export function relativeLuminance(hex: string): number {
  const normalized = normalizeHex(hex);
  if (!normalized) return 0;
  const rgb = [1, 3, 5].map((offset) => {
    const channel = parseInt(normalized.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.03928
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

export function contrastRatio(a: string, b: string): number {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function isDark(hex: string): boolean {
  return relativeLuminance(hex) < 0.35;
}

export function isPurpleOrBlue(hex: string): boolean {
  const normalized = normalizeHex(hex);
  if (!normalized) return false;
  const r = parseInt(normalized.slice(1, 3), 16);
  const g = parseInt(normalized.slice(3, 5), 16);
  const b = parseInt(normalized.slice(5, 7), 16);
  const purple = b > 100 && r > 80 && b > g + 30 && r > g - 20 && g < 140;
  const blue = b > 150 && b > r + 50 && b > g + 30;
  return purple || blue;
}
