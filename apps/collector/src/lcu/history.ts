import type { Lcu } from './lcu.ts';

export const MAYHEM_QUEUE_ID = 2400;
const HISTORY_SIZE = 200;
const SKIPPED_CUSTOM_MODES = new Set(['PRACTICETOOL', 'TUTORIAL']);

export interface CurrentSummoner {
  puuid: string;
  gameName: string;
  tagLine: string;
  profileIconId: number;
}

export interface HistoryGame {
  gameId: number;
  platformId: string;
  queueId: number;
  gameType: string;
  gameMode: string;
  gameCreation: number;
}

interface History {
  games?: { games?: HistoryGame[] };
}

export const matchKey = (game: { platformId: string; gameId: number }) => `${game.platformId}_${game.gameId}`;

export const shouldUpload = (game: HistoryGame) =>
    game.gameType === 'CUSTOM_GAME' ? !SKIPPED_CUSTOM_MODES.has(game.gameMode) : game.queueId === MAYHEM_QUEUE_ID;

export function currentSummoner(lcu: Lcu) {
  return lcu.getOrNull<CurrentSummoner>('/lol-summoner/v1/current-summoner');
}

export async function uploadableHistory(lcu: Lcu): Promise<HistoryGame[]> {
  const history = await lcu.get<History>(
    `/lol-match-history/v1/products/lol/current-summoner/matches?begIndex=0&endIndex=${HISTORY_SIZE - 1}`,
    120_000
  );
  return (history.games?.games ?? []).filter(shouldUpload);
}

export function gameDetail(lcu: Lcu, gameId: number) {
  return lcu.get<HistoryGame & Record<string, unknown>>(`/lol-match-history/v1/games/${gameId}`, 30_000);
}

export interface GameflowSession {
  phase: string;
  gameData?: {
    gameId?: number;
    queue?: { id?: number; gameMode?: string }
  }
}

export function gameflowSession(lcu: Lcu) {
  return lcu.getOrNull<GameflowSession>('/lol-gameflow/v1/session');
}