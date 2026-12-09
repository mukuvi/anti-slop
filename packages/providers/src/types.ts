export interface ProviderSettings {
  provider: string;
  model: string;
  baseUrl?: string;
  apiKey?: string;
  temperature?: number;
  maxTokens?: number;
  headers?: Record<string, string>;
  /** Provider-specific body fields, for example reasoning settings. */
  extraBody?: Record<string, unknown>;
  /** OpenCode server mode settings. */
  opencode?: {
    serverUrl?: string;
    directory?: string;
    providerID?: string;
    agent?: string;
  };
}

export interface ProviderInfo {
  id: string;
  label: string;
  description: string;
  requiresKey: boolean;
  requiresBaseUrl: boolean;
  supportsStreaming: boolean;
  /** Example model ids, never used as a hardcoded default. */
  modelExamples: string[];
  docsUrl?: string;
}

export type ProviderErrorKind =
  | "auth"
  | "rate_limit"
  | "network"
  | "config"
  | "server"
  | "aborted"
  | "unknown";

export class ProviderError extends Error {
  readonly provider: string;
  readonly kind: ProviderErrorKind;
  readonly status?: number;

  constructor(
    message: string,
    options: {
      provider: string;
      kind?: ProviderErrorKind;
      status?: number;
      cause?: unknown;
    },
  ) {
    super(message);
    this.name = "ProviderError";
    this.provider = options.provider;
    this.kind = options.kind ?? "unknown";
    this.status = options.status;
    if (options.cause !== undefined) {
      (this as Error & { cause?: unknown }).cause = options.cause;
    }
  }
}
