import { promises as fs } from "node:fs";
import path from "node:path";
import { env } from "./env.js";

export interface ServerSettings {
  version: 1;
  provider: string;
  model: string;
  temperature: number;
  maxTokens: number;
  recentProjects: string[];
  vision: {
    provider: string;
    model: string;
  };
}

export interface ProviderCredential {
  apiKey?: string;
  baseUrl?: string;
  opencode?: {
    serverUrl?: string;
    directory?: string;
    providerID?: string;
  };
}

export interface StoredCredentials {
  version: 1;
  providers: Record<string, ProviderCredential>;
}

const settingsFile = path.join(env.home, "settings.json");
const credentialsFile = path.join(env.home, "credentials.json");

function defaults(): ServerSettings {
  return {
    version: 1,
    provider: process.env.ANTISLOP_PROVIDER || "demo",
    model: process.env.ANTISLOP_MODEL || "",
    temperature: 0.65,
    maxTokens: 2600,
    recentProjects: [],
    vision: {
      provider: process.env.ANTISLOP_VISION_PROVIDER || "none",
      model: process.env.ANTISLOP_VISION_MODEL || "",
    },
  };
}

async function ensureHome(): Promise<void> {
  await fs.mkdir(env.home, { recursive: true, mode: 0o700 });
  await fs.chmod(env.home, 0o700).catch(() => undefined);
}

async function readJson<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await fs.readFile(file, "utf8")) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw new Error(`Could not read ${path.basename(file)}: ${(error as Error).message}`);
  }
}

async function writeSecretJson(file: string, value: unknown): Promise<void> {
  await ensureHome();
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 });
  await fs.chmod(tmp, 0o600);
  await fs.rename(tmp, file);
  await fs.chmod(file, 0o600);
}

export async function loadSettings(): Promise<ServerSettings> {
  const stored = await readJson<Partial<ServerSettings>>(settingsFile);
  const base = defaults();
  if (!stored) return base;
  return {
    ...base,
    ...stored,
    version: 1,
    recentProjects: Array.isArray(stored.recentProjects)
      ? stored.recentProjects.filter((entry) => typeof entry === "string").slice(0, 20)
      : [],
    vision: {
      ...base.vision,
      ...(stored.vision ?? {}),
    },
  };
}

export async function saveSettings(
  patch: Partial<Omit<ServerSettings, "version" | "recentProjects">> & {
    recentProjects?: string[];
  },
): Promise<ServerSettings> {
  const current = await loadSettings();
  const next: ServerSettings = {
    ...current,
    ...patch,
    version: 1,
    temperature: clampNumber(patch.temperature ?? current.temperature, 0, 1.5),
    maxTokens: Math.round(clampNumber(patch.maxTokens ?? current.maxTokens, 128, 32000)),
    recentProjects: (patch.recentProjects ?? current.recentProjects).slice(0, 20),
    vision: { ...current.vision, ...(patch.vision ?? {}) },
  };
  await ensureHome();
  await fs.writeFile(settingsFile, `${JSON.stringify(next, null, 2)}\n`, { mode: 0o600 });
  await fs.chmod(settingsFile, 0o600).catch(() => undefined);
  return next;
}

function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export async function loadCredentials(): Promise<StoredCredentials> {
  const stored = await readJson<StoredCredentials>(credentialsFile);
  if (!stored || typeof stored !== "object" || !stored.providers) {
    return { version: 1, providers: {} };
  }
  return { version: 1, providers: stored.providers };
}

export async function saveCredential(
  provider: string,
  credential: ProviderCredential,
): Promise<void> {
  const credentials = await loadCredentials();
  const next: ProviderCredential = { ...(credentials.providers[provider] ?? {}) };
  if (credential.apiKey !== undefined) {
    if (credential.apiKey === "") delete next.apiKey;
    else next.apiKey = credential.apiKey;
  }
  if (credential.baseUrl !== undefined) {
    if (credential.baseUrl === "") delete next.baseUrl;
    else next.baseUrl = credential.baseUrl;
  }
  if (credential.opencode !== undefined) {
    next.opencode = { ...(next.opencode ?? {}), ...credential.opencode };
    if (!next.opencode.serverUrl) delete next.opencode.serverUrl;
  }
  if (Object.keys(next).length === 0) delete credentials.providers[provider];
  else credentials.providers[provider] = next;
  await writeSecretJson(credentialsFile, credentials);
}

export async function clearCredential(provider: string): Promise<void> {
  const credentials = await loadCredentials();
  delete credentials.providers[provider];
  await writeSecretJson(credentialsFile, credentials);
}

export function credentialStatus(credentials: StoredCredentials): Array<{
  provider: string;
  hasKey: boolean;
  baseUrl?: string;
  source: "stored" | "environment" | "none";
}> {
  const providers = ["opencode", "openai", "anthropic", "deepseek", "gemini", "custom"];
  return providers.map((provider) => {
    const stored = credentials.providers[provider];
    const envKey = process.env[`ANTISLOP_${provider.toUpperCase()}_API_KEY`];
    const envBase = process.env[`ANTISLOP_${provider.toUpperCase()}_BASE_URL`];
    const baseUrl =
      provider === "opencode"
        ? stored?.opencode?.serverUrl ?? process.env.ANTISLOP_OPENCODE_URL
        : stored?.baseUrl ?? envBase;
    const hasKey = Boolean(stored?.apiKey || envKey);
    return {
      provider,
      hasKey,
      baseUrl,
      source: stored?.apiKey
        ? "stored"
        : envKey
          ? "environment"
          : "none",
    };
  });
}

/** Merge stored credentials into a copy of env for provider resolution. */
export function envWithStoredCredentials(
  credentials: StoredCredentials,
): NodeJS.ProcessEnv {
  const merged: NodeJS.ProcessEnv = { ...process.env };
  for (const [provider, credential] of Object.entries(credentials.providers)) {
    const prefix = `ANTISLOP_${provider.toUpperCase()}`;
    if (credential.apiKey) merged[`${prefix}_API_KEY`] = credential.apiKey;
    if (credential.baseUrl) merged[`${prefix}_BASE_URL`] = credential.baseUrl;
    if (credential.opencode?.serverUrl) merged.ANTISLOP_OPENCODE_URL = credential.opencode.serverUrl;
    if (credential.opencode?.directory) merged.ANTISLOP_OPENCODE_DIRECTORY = credential.opencode.directory;
  }
  return merged;
}

export function storePaths(): { home: string; settings: string; credentials: string } {
  return { home: env.home, settings: settingsFile, credentials: credentialsFile };
}
