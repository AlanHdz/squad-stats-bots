export class RiotApiError extends Error {

  constructor(
    public readonly status: number,
    public readonly path: string,
    message?: string
  ) {
    super(message ?? `Riot API respondio ${status} en ${path}`)
    this.name = 'RiotApiError';
  }

}

export class RiotRateLimitError extends RiotApiError {
  constructor(path: string, public readonly retryAfterMs: number) {
    super(429, path, `Rate limit de Riot en ${path}; reintentar en ${retryAfterMs}`);
    this.name = 'RiotRateLimitError';
  }
}