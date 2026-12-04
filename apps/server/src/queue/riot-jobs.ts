export const RIOT_QUEUE = 'riot';
export const SYNC_QUEUE = 'sync';

// Jobs de la cola "riot" cada uno hace un request a Riot
export const RiotJob = {
  AccountByRiotId: 'account-by-riot-id',
  SummonerByPuuid: 'summoner-by-puuid',
  MatchIds: 'match-ids',
  FetchMatch: 'fetch-match',
  BackfillPage: 'backfill-page',
} as const;

// Jobs de la cola sync solamente orquestan, nunca llaman a Riot.
export const SyncJob = {
  SyncAll: 'sync-all',
  WeeklyAwards: 'weekly-awards'
} as const;

// Inicio del año en America/Monterrey UTC-6
export const BACKFILL_SINCE_SEC = Math.floor(
  new Date('2026-01-01T00:00:00-06:00').getTime() / 1000,
)

export const BACKFILL_PAGE_SIZE = 100;

export const BACKFILL_PRIORITY = 10;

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

export interface BackfillPageData {
  playerId: string;
  startTime: number;
  endTime: number;
  start: number;
}

export function backFillPageJobId(page: BackfillPageData) {
  return `backfill-page_${page.playerId}_${page.endTime}_${page.start}`;
}

export const DISCORD_QUEUE = 'discord';

export const DiscordJob = {
  PublishWeeklyAwards: 'publish-weekly-awards'
} as const;

export interface PublishAwardsData {
  guildId: string;
  weekStartMs: number;
}

export function publisAwardsJobId(guildId: string, weekStart: Date) {
  return `publish-awards_${guildId}_${weekStart.getTime()}`;
}