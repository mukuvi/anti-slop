import type { ChatProvider } from "@antislop/core";
import { AnthropicProvider } from "./anthropic.js";
import { GeminiProvider } from "./gemini.js";
import { OpenCodeProvider } from "./opencode.js";
import { OpenAICompatibleProvider } from "./openai.js";
import {
  ProviderError,
  type ProviderInfo,
  type ProviderSettings,
} from "./types.js";

export const PROVIDERS: ProviderInfo[] = [
  {
    id: "opencode",
    label: "OpenCode",
    description:
      "Delegates to a running OpenCode server. OpenCode owns provider credentials, models and tools; AntiSlop creates a session per request.",
    requiresKey: false,
    requiresBaseUrl: false,
    supportsStreaming: false,
    modelExamples: [],
    docsUrl: "https://opencode.ai/docs",
  },
  {
    id: "openai",
    label: "OpenAI",
    description: "OpenAI's chat completions API, or any endpoint that implements it.",
    requiresKey: true,
    requiresBaseUrl: false,
    supportsStreaming: true,
    modelExamples: ["gpt-4.1", "gpt-4o-mini"],
    docsUrl: "https://platform.openai.com/docs/api-reference",
  },
  {
    id: "anthropic",
    label: "Anthropic Claude",
    description: "Anthropic's Messages API with streaming support.",
    requiresKey: true,
    requiresBaseUrl: false,
    supportsStreaming: true,
    modelExamples: ["claude-sonnet-4-5", "claude-opus-4-1"],
    docsUrl: "https://docs.anthropic.com/en/api/messages",
  },
  {
    id: "deepseek",
    label: "DeepSeek",
    description:
      "DeepSeek's OpenAI-compatible API. Works with reasoner and chat models.",
    requiresKey: true,
    requiresBaseUrl: false,
    supportsStreaming: true,
    modelExamples: ["deepseek-chat", "deepseek-reasoner"],
    docsUrl: "https://api-docs.deepseek.com",
  },
  {
    id: "gemini",
    label: "Google Gemini",
    description: "Google's Generative Language API with streaming support.",
    requiresKey: true,
    requiresBaseUrl: false,
    supportsStreaming: true,
    modelExamples: ["gemini-2.5-pro", "gemini-2.5-flash"],
    docsUrl: "https://ai.google.dev/api",
  },
  {
    id: "custom",
    label: "Custom endpoint",
    description:
      "Any OpenAI-compatible endpoint, including local servers, gateways and self-hosted models.",
    requiresKey: false,
    requiresBaseUrl: true,
    supportsStreaming: true,
    modelExamples: [],
  },
  {
    id: "demo",
    label: "Local analysis (demo)",
    description:
      "No model. Runs AntiSlop's deterministic design intelligence, inspector and rules engine. Clearly labelled in every response.",
    requiresKey: false,
    requiresBaseUrl: false,
    supportsStreaming: false,
    modelExamples: [],
  },
];

export function getProviderInfo(id: string): ProviderInfo | undefined {
  return PROVIDERS.find((provider) => provider.id === id);
}

const DEFAULTS = {
  openai: "https://api.openai.com/v1",
  deepseek: "https://api.deepseek.com/v1",
  anthropic: "https://api.anthropic.com",
  gemini: "https://generativelanguage.googleapis.com/v1beta",
  opencode: "http://127.0.0.1:4096",
};

/** Resolve settings from explicit values first, then documented env vars. */
export function resolveProviderSettings(
  input: Partial<ProviderSettings> = {},
  env: NodeJS.ProcessEnv = process.env,
): ProviderSettings {
  const provider = (input.provider || env.ANTISLOP_PROVIDER || "demo").toLowerCase();
  const model = input.model ?? env.ANTISLOP_MODEL ?? "";
  const prefixMap: Record<string, string> = {
    openai: "ANTISLOP_OPENAI",
    deepseek: "ANTISLOP_DEEPSEEK",
    anthropic: "ANTISLOP_ANTHROPIC",
    gemini: "ANTISLOP_GEMINI",
    custom: "ANTISLOP_CUSTOM",
    opencode: "ANTISLOP_OPENCODE",
  };
  const prefix = prefixMap[provider];
  const envKey = prefix ? env[`${prefix}_API_KEY`] : undefined;
  const envBase = prefix ? env[`${prefix}_BASE_URL`] : undefined;

  const baseUrl =
    input.baseUrl ??
    envBase ??
    (provider === "opencode" ? env.ANTISLOP_OPENCODE_URL : undefined) ??
    DEFAULTS[provider as keyof typeof DEFAULTS];

  const settings: ProviderSettings = {
    provider,
    model,
    baseUrl,
    apiKey: input.apiKey ?? envKey,
    temperature: input.temperature,
    maxTokens: input.maxTokens,
    headers: input.headers,
    extraBody: input.extraBody,
    opencode: input.opencode ?? {
      serverUrl: env.ANTISLOP_OPENCODE_URL,
      directory: env.ANTISLOP_OPENCODE_DIRECTORY,
    },
  };
  return settings;
}

export function createProvider(settings: ProviderSettings): ChatProvider {
  const info = getProviderInfo(settings.provider);
  if (!info) {
    throw new ProviderError(
      `Unknown provider "${settings.provider}". Available: ${PROVIDERS.map((provider) => provider.id).join(", ")}.`,
      { provider: settings.provider, kind: "config" },
    );
  }

  switch (settings.provider) {
    case "demo":
      throw new ProviderError(
        "Demo mode runs locally and does not create a model provider. Remove the provider to use demo analysis.",
        { provider: "demo", kind: "config" },
      );
    case "opencode":
      return new OpenCodeProvider(settings);
    case "anthropic":
      return new AnthropicProvider(settings);
    case "gemini":
      return new GeminiProvider(settings);
    case "openai":
      return new OpenAICompatibleProvider(
        {
          ...settings,
          baseUrl: settings.baseUrl ?? DEFAULTS.openai,
        },
        "OpenAI",
      );
    case "deepseek":
      return new OpenAICompatibleProvider(
        {
          ...settings,
          baseUrl: settings.baseUrl ?? DEFAULTS.deepseek,
        },
        "DeepSeek",
      );
    case "custom":
      if (!settings.baseUrl) {
        throw new ProviderError("A custom provider requires a base URL.", {
          provider: "custom",
          kind: "config",
        });
      }
      return new OpenAICompatibleProvider(settings, "Custom endpoint");
    default:
      throw new ProviderError(`Provider "${settings.provider}" is not implemented.`, {
        provider: settings.provider,
        kind: "config",
      });
  }
}

export function providerStatus(
  env: NodeJS.ProcessEnv = process.env,
): Array<ProviderInfo & { configured: boolean; detail: string }> {
  return PROVIDERS.map((info) => {
    if (info.id === "demo") {
      return { ...info, configured: true, detail: "Always available; no model call." };
    }
    if (info.id === "opencode") {
      const url = env.ANTISLOP_OPENCODE_URL ?? DEFAULTS.opencode;
      return {
        ...info,
        configured: true,
        detail: `Server expected at ${url}. OpenCode owns its own credentials.`,
      };
    }
    const settings = resolveProviderSettings({ provider: info.id, model: env.ANTISLOP_MODEL ?? "" }, env);
    const configured = info.requiresKey ? Boolean(settings.apiKey) : Boolean(settings.baseUrl);
    return {
      ...info,
      configured,
      detail: configured
        ? "Credentials are configured on the server."
        : info.requiresKey
          ? `Set ${info.id === "custom" ? "ANTISLOP_CUSTOM_API_KEY" : `ANTISLOP_${info.id.toUpperCase()}_API_KEY`} on the server.`
          : "Set a base URL on the server.",
    };
  });
}
