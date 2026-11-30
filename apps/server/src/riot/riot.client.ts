import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Env } from "../config/env.schema";
import { RiotApiError, RiotRateLimitError } from "./riot.error";
import { AccountDto, ActiveGameDto, MatchDto, SummonetDto } from "./riot.types";


type Query = Record<string, string | number | undefined>;

@Injectable()
export class RiotClient {
  private readonly apiKey: string;
  private readonly region: string;
  private readonly defaultPlatform: string;

  constructor(config: ConfigService<Env, true>) {
    this.apiKey = config.get('RIOT_API_KEY', { infer: true })
    this.region = config.get('RIOT_REGION', { infer: true })
    this.defaultPlatform = config.get('RIOT_PLATFORM', { infer: true })
  }

  getAccountByRiotId(gameName: string, tagLine: string) {
    return this.request<AccountDto>(
      this.region, `/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(gameName)}/${encodeURIComponent(tagLine)}`
    )
  }

  getSummonetByPuuid(puuid: string, platform = this.defaultPlatform) {
    return this.request<SummonetDto>(platform, `/lol/summoner/v4/summoners/by-puuid/${puuid}`);
  }

  async getMatchIds(
    puuid: string,
    opts: { startTime?: number, endTime?: number; start?: number, count?: number } = {}
  ) {
    const ids = await this.request<string[]>(
      this.region, `/lol/match/v5/matches/by-puuid/${puuid}/ids`,
      { count: 100, ...opts }
    );

    return ids ?? [];
  }

  getMatch(matchId: string) {
    return this.request<MatchDto>(this.region, `/lol/match/v5/matches/${matchId}`);
  }

  getActiveGame(puuid: string, platform = this.defaultPlatform) {
    return this.request<ActiveGameDto>(
      platform,
      `/lol/spectator/v5/active-games/by-summoner/${puuid}`
    );
  }

  private async request<T>(host: string, path: string, query: Query = {}): Promise<T | null> {
    const url = new URL(path, `https://${host}.api.riotgames.com`);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }

    const res = await fetch(url, {
      headers: { 'X-Riot-Token': this.apiKey },
      signal: AbortSignal.timeout(10_000)
    });

    if (res.status === 404) return null

    if (res.status === 429) {
      const retryAfterSec = Number(res.headers.get('Retry-After') ?? 10);
      throw new RiotRateLimitError(url.pathname, retryAfterSec * 1000);
    }

    if (!res.ok) throw new RiotApiError(res.status, url.pathname);

    return (await res.json()) as T;

  }

}