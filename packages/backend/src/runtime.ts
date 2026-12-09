import type { ChatProvider } from "@antislop/core";
import {
  createProvider,
  ProviderError,
  resolveProviderSettings,
  type ProviderSettings,
} from "@antislop/providers";
import { env } from "./env.js";
import {
  envWithStoredCredentials,
  loadCredentials,
  loadSettings,
  type StoredCredentials,
} from "./store.js";

export interface ResolvedProvider {
  provider?: ChatProvider;
  providerId: string;
  label: string;
  model: string;
  error?: { code: string; message: string };
}

export function buildProviderSettings(
  providerId: string,
  model: string,
  credentials: StoredCredentials,
  projectPath?: string,
): ProviderSettings {
  const merged = envWithStoredCredentials(credentials);
  const stored = credentials.providers[providerId];
  const resolved = resolveProviderSettings(
    {
      provider: providerId,
      model,
      apiKey: stored?.apiKey,
      baseUrl:
        providerId === "opencode"
          ? stored?.opencode?.serverUrl
          : stored?.baseUrl,
      opencode: {
        serverUrl: stored?.opencode?.serverUrl ?? merged.ANTISLOP_OPENCODE_URL,
        directory:
          projectPath ??
          stored?.opencode?.directory ??
          merged.ANTISLOP_OPENCODE_DIRECTORY ??
          env.repoRoot,
        providerID: stored?.opencode?.providerID,
      },
    },
    merged,
  );
  return resolved;
}

export async function resolveProvider(
  requestedProvider?: string,
  requestedModel?: string,
  projectPath?: string,
): Promise<ResolvedProvider> {
  const [settings, credentials] = await Promise.all([loadSettings(), loadCredentials()]);
  let providerId = (requestedProvider ?? settings.provider ?? "demo").trim();
  const model = (requestedModel ?? settings.model ?? "").trim();

  if (!providerId || providerId === "demo") {
    return {
      providerId: "demo",
      label: "Local analysis (demo)",
      model: "deterministic",
    };
  }

  providerId = providerId.toLowerCase();

  if (providerId !== "opencode" && !model) {
    return {
      providerId,
      label: providerId,
      model: "",
      error: {
        code: "missing_model",
        message:
          "Select a model id in Settings. AntiSlop does not hardcode a model for any provider.",
      },
    };
  }

  try {
    const providerSettings = buildProviderSettings(
      providerId,
      model,
      credentials,
      projectPath,
    );
    const provider = createProvider(providerSettings);
    return {
      provider,
      providerId,
      label: providerId,
      model: providerId === "opencode" && !model ? "OpenCode default" : model,
    };
  } catch (error) {
    if (error instanceof ProviderError && error.kind === "config") {
      return {
        providerId,
        label: providerId,
        model,
        error: { code: "provider_config", message: error.message },
      };
    }
    return {
      providerId,
      label: providerId,
      model,
      error: {
        code: "provider_error",
        message: (error as Error).message,
      },
    };
  }
}

export async function resolveVisionProvider(
  requestedProvider?: string,
  requestedModel?: string,
): Promise<{ settings?: ProviderSettings; providerId: string; model: string; error?: string }> {
  const [settings, credentials] = await Promise.all([loadSettings(), loadCredentials()]);
  const providerId =
    requestedProvider ??
    (settings.vision.provider !== "none" ? settings.vision.provider : "");
  const model = requestedModel ?? settings.vision.model ?? "";

  if (!providerId || providerId === "none") {
    return {
      providerId: "none",
      model: "",
      error:
        "Vision review is optional and not configured. Set a vision provider and model in Settings, then try again.",
    };
  }

  if (!model) {
    return {
      providerId,
      model: "",
      error: "Set a vision model id in Settings.",
    };
  }

  if (providerId === "opencode") {
    return {
      providerId,
      model,
      error:
        "OpenCode is not used for vision analysis. Choose an OpenAI-compatible, Anthropic or Gemini vision model.",
    };
  }

  const providerSettings = buildProviderSettings(providerId, model, credentials);
  return { settings: providerSettings, providerId, model };
}
