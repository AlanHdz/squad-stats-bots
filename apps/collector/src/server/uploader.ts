import { ApiError, type Api } from "./api.ts";
import { gameDetail, matchKey, shouldUpload, uploadableHistory } from "../lcu/history.ts";
import { LcuError, type Lcu } from "../lcu/lcu.ts";
import { log } from "../system/log.ts";
import { saveState, type State } from "../system/store.ts";
import type { Verifier } from "./verifier.ts";
const FATAL_PAUSE_MS = 30 * 60_000;

export type Outcome = 'done' | 'retry';

export class Uploader {
  readonly #api: Api;
  readonly #state: State;
  readonly #verifier: Verifier;
  readonly #uploaded: Set<string>;
  #pausedUntil = 0;

  constructor(api: Api, state: State, verifier: Verifier) {
    this.#api = api;
    this.#state = state;
    this.#verifier = verifier;
    this.#uploaded = new Set(state.uploaded);
  }

  async uploadGame(lcu: Lcu, puuid: string, gameId: number): Promise<Outcome> {
    if (Date.now() < this.#pausedUntil) return 'retry';

    let detail;

    try {
      detail = await gameDetail(lcu, gameId);
    } catch (err) {
      if (err instanceof LcuError && err.status === 404) return 'retry';
      throw err;
    }

    const key = matchKey(detail);
    if (this.#uploaded.has(key) || !shouldUpload(detail)) return 'done';

    try {
      const result = await this.#api.postMatch(puuid, detail);
      log.info(`${result.stored ? 'Subida' : 'Ignorada por el servidor'}: ${key}`);
    } catch (err) {
      if (!(err instanceof ApiError)) throw err;
      log.error(`${key}: ${err.message}`);
      if (err.status === 428) this.#verifier.invalidate();
      if (err.fatal) this.#pausedUntil = Date.now() + FATAL_PAUSE_MS;
      return 'retry'
    }

    this.#uploaded.add(key);
    this.#state.uploaded.push(key);
    await saveState(this.#state);
    return 'done'

  }
  
  async catchUp(lcu: Lcu, puuid: string): Promise<boolean> {
    const pending = (await uploadableHistory(lcu)).filter((g) => !this.#uploaded.has(matchKey(g)));
    if (pending.length === 0) return true;

    log.info(`Poniéndome al día: ${pending.length} partida(s)`);
    for (const game of pending.toReversed()) {
      if ((await this.uploadGame(lcu, puuid, game.gameId)) === 'retry') {
        log.warn('Pausé la puesta al día; reintento en unos minutos');
        return false;
      }
    }
    return true;
  }
  
}