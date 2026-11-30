export const RIOT_QUEUE = 'riot';
export const SYNC_QUEUE = 'sync';

// Jobs de la cola "riot" cada uno hace un request a Riot
export const RiotJob = {
  AccountByRiotId: 'account-by-riot-id',
  SummonerByPuuid: 'summoner-by-puuid',
  MatchIds: 'match-ids',
  FetchMatch: 'fetch-match'
} as const;

// Jobs de la cola sync solamente orquestan, nunca llaman a Riot.
export const SyncJob = {
  SyncAll: 'sync-all'
} as const;

export interface AccountByRiotData {
  gameName: string;
  tagLine: string;
}

export interface SummonerByPuuidData {
  puuid: string;
}

export interface MatchIdsData {
  playerId: string;
}

export interface FetchMatchData {
  matchId: string;
}