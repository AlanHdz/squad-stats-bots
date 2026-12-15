import { ApiError, type Api } from "./api.ts";
import type { CurrentSummoner } from "../lcu/history.ts";
import type { Lcu } from "../lcu/lcu.ts";
import { log } from "../system/log.ts";
import { saveState, type State } from "../system/store.ts";

const FIRST_CHECK_DELAY_MS = 30_000;
const RETRY_MS = 60_000;
const BLOCKED_MS = 30 * 60_000;

type Step =
  | { kind: 'start' }
  | { kind: 'waiting'; iconId: number; expiresAt: number; nextCheckAt: number }
  | { kind: 'paused'; until: number }
  | { kind: 'verified' }

const setIcon = (lcu: Lcu, profileIconId: number) =>
  lcu.put('/lol-summoner/v1/current-summoner/icon', { profileIconId });

export class Verifier {
  readonly #api: Api;
  readonly #state: State;
  #puuid: string | null = null;
  #step: Step = { kind: 'start' };

  constructor(api: Api, state: State) {
    this.#api = api;
    this.#state = state;
  }

  invalidate() {
    this.#step = { kind: 'start' };
  }

  async ensure(lcu: Lcu, me: CurrentSummoner): Promise<boolean> {
    if (this.#puuid !== me.puuid) {
      this.#puuid = me.puuid;
      this.#step = { kind: 'start' }
    }
    try {
      return await this.#advance(lcu, me);
    } catch (err) {
      await this.#onError(lcu, me, err);
      return false
    }
  }

  async #advance(lcu: Lcu, me: CurrentSummoner): Promise<boolean> {
    const step = this.#step;
    const now = Date.now();

    switch (step.kind) {
      case 'verified':
        return true;

      case 'paused':
        if (now >= step.until) this.#step = { kind: 'start' };
        return false;

      case 'start': {
        const result = await this.#api.verifyStart({ puuid: me.puuid, gameName: me.gameName, tagLine: me.tagLine });
        if (result.verified) {
          await this.#finish(lcu, me);
          return true;
        }

        await this.#rememberOriginalIcon(me); // Antes de que cambie el icono
        await setIcon(lcu, result.iconId);
        log.info(`Verificando tu cuenta: puse el ícono ${result.iconId} un momento; lo regreso al terminar`);
        this.#step = {
          kind: 'waiting',
          iconId: result.iconId,
          expiresAt: Date.parse(result.expiresAt),
          nextCheckAt: now + FIRST_CHECK_DELAY_MS
        };
        return false
      }

      case 'waiting': {
        if (now >= step.expiresAt) {
          this.#step = { kind: 'start' };
          return false;
        }

        if (me.profileIconId !== step.iconId) await setIcon(lcu, step.iconId);
        if (now < step.nextCheckAt) return false;

        const result = await this.#api.verifyCheck();
        if (result.verified) {
          await this.#finish(lcu, me);
          return true
        }
        step.nextCheckAt = now + result.retryAfterSec * 1000;
        return false

      }
    }
  }

  async #finish(lcu: Lcu, me: CurrentSummoner) {
    if (await this.#restoreIcon(lcu, me)) log.info('Cuenta verificada. Regresé tu ícono original');
    this.#step = { kind: 'verified' };
  }

  async #rememberOriginalIcon(me: CurrentSummoner) {
    if (me.puuid in this.#state.originalIcons) return;
    this.#state.originalIcons[me.puuid] = me.profileIconId;
    await saveState(this.#state);
  }

  async #restoreIcon(lcu: Lcu, me: CurrentSummoner) {
    const original = this.#state.originalIcons[me.puuid];
    if (original === undefined) return false;
    await setIcon(lcu, original);
    delete this.#state.originalIcons[me.puuid];
    await saveState(this.#state);
    return true;
  }

  async #onError(lcu: Lcu, me: CurrentSummoner, err: unknown) {
    const status = err instanceof ApiError ? err.status : null;
    if (status === 410) {
      // El reto expiró en el servidor: pedimos otro.
      this.#step = { kind: 'start' };
      return;
    }

    const blocked = status === 401 || status === 403;
    const pauseMs = blocked ? BLOCKED_MS : RETRY_MS;
    this.#step = { kind: 'paused', until: Date.now() + pauseMs };
    log.warn(`Verificación: ${(err as Error).message}. Reintento en ${pauseMs / 60_000} min`);

    // Si no nos van a dejar verificar, no dejamos el ícono cambiado.
    if (blocked) await this.#restoreIcon(lcu, me).catch(() => { });
  }

}