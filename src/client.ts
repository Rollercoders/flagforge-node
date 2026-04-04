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

export class FlagForgeClient {
  private readonly host: string;
  private readonly apiKey: string;
  private readonly timeout: number;

  constructor(options: FlagForgeClientOptions) {
    this.host = options.host.replace(/\/$/, '');
    this.apiKey = options.apiKey;
    this.timeout = options.timeout ?? 5000;
  }

  async evaluateAll(context: EvaluationContext = {}): Promise<FlagResults> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeout);

    let response: Response;
    try {
      response = await fetch(`${this.host}/api/evaluate/all`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(context),
        signal: controller.signal,
      });
    } catch (err) {
      throw new FlagForgeError(
        err instanceof Error ? err.message : 'Network error'
      );
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      throw new FlagForgeError(`HTTP ${response.status}: ${response.statusText}`);
    }

    let data: unknown;
    try {
      data = await response.json();
    } catch {
      throw new FlagForgeError('Invalid JSON response');
    }

    if (typeof data !== 'object' || data === null || Array.isArray(data)) {
      throw new FlagForgeError('Invalid JSON response');
    }

    return data as FlagResults;
  }

  async isEnabled(flagKey: string, context: EvaluationContext = {}): Promise<boolean> {
    const results = await this.evaluateAll(context);
    return results[flagKey] === true;
  }

  async isEnabledSafe(flagKey: string, context: EvaluationContext = {}): Promise<boolean> {
    try {
      return await this.isEnabled(flagKey, context);
    } catch {
      return false;
    }
  }

  async evaluateMany(flagKeys: string[], context: EvaluationContext = {}): Promise<FlagResults> {
    const all = await this.evaluateAll(context);
    return Object.fromEntries(flagKeys.map((k) => [k, all[k] === true]));
  }
}
