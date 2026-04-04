export class FlagForgeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FlagForgeError';
  }
}

export interface FlagForgeClientOptions {
  host: string;
  apiKey: string;
  timeout?: number;
}

export interface EvaluationContext {
  userId?: string;
  attributes?: Record<string, unknown>;
}

export type FlagResults = Record<string, boolean>;

// Placeholder — implementato nel Task 3
export class FlagForgeClient {
  constructor(_options: FlagForgeClientOptions) {}
}
