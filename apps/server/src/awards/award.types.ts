export interface AwardGame {
  matchId: string;
  gameStartAt: Date;
  durationSec: number;
  win: boolean;
  kills: number;
  deaths: number;
  assists: number;
  damageToChampions: number;
  visionScore: number;
  championName: string;
}

export interface PlayerWeek {
  playerId: string;
  games: AwardGame[]
}

export interface AwardCalculator {
  key: string;
  title: string;
  better: 'max' | 'min';
  minToWin?: number;
  score(games: AwardGame[]): number;
  describe(value: number): string;
}

export interface AwardWinner {
  awardKey: string;
  playerId: string;
  value: number;
  games: number;
}