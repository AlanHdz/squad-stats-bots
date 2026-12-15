import { APP_KEY, SERVER_URL, VERSION } from "../config.ts";

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }

  get fatal() {
    return this.status === 401 || this.status === 403
  }
}

export interface MatchResult {
  matchId: string;
  stored: boolean;
}

export type VerifyStartResult = | { verified: true } | { verified: false; iconId: number; expiresAt: string }

export type VerifyCheckResult = | { verified: true } | { verified: false; retryAfterSec: number };

const VERIFY_TIMEOUT_MS = 40_000;

export class Api {

  readonly #installId: string;

  constructor(installId: string) {
    this.#installId = installId
  }

  async postMatch(puuid: string, game: unknown): Promise<MatchResult> {
    const res = await this.#post('/collector/matches', { puuid, game }, 30_000);
    return (await res.json()) as MatchResult;
  }

  async postPresence(presence: {
    puuid: string;
    phase: string;
    queueId: number | null;
    gameMode: string | null;
    gameId: number | null;
  }) {
    await this.#post('/collector/presence', presence, 5_000);
  }

  async verifyStart(me: { puuid: string; gameName: string; tagLine: string }): Promise<VerifyStartResult> {
    const res = await this.#post('/collector/verify/start', me, VERIFY_TIMEOUT_MS);
    return (await res.json()) as VerifyStartResult;
  }

  async verifyCheck(): Promise<VerifyCheckResult> {
    const res = await this.#post('/collector/verify/check', {}, VERIFY_TIMEOUT_MS);
    return (await res.json()) as VerifyCheckResult;
  }

  async #post(path: string, body: unknown, timeOutMs: number): Promise<Response> {
    let res: Response;
    try {
      res = await fetch(`${SERVER_URL}${path}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${APP_KEY}`,
          'X-Install-Id': this.#installId,
          'Content-Type': 'application/json',
          'User-Agent': `squad-stats-collector/${VERSION}`
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeOutMs)
      });
    } catch (err) {
      throw new ApiError(0, `No pude conectar al servidor: ${(err as Error).message}`);
    }

    if (res.ok) return res;
    if (res.status === 401) throw new ApiError(401, 'El servidor rechazo esta version del collector');
    if (res.status == 403) throw new ApiError(403, 'Esta cuenta de LoL no esta registrada en el bot');
    throw new ApiError(res.status, await errorMessage(res))
  }

}

async function errorMessage(res: Response) {
    const text = await res.text();
    try {
      const { message } = JSON.parse(text) as { message?: unknown };
      if (typeof message === 'string') return message;
    } catch {
      
    }
    return `El servido respondió ${res.status}: ${text.slice(0, 200)}`
  }