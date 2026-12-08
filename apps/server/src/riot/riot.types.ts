export interface AccountDto {
  puuid: string;
  gameName: string;
  tagLine: string;
}

export interface SummonetDto {
  puuid: string;
  profileIconId: number;
  summonerLevel: number;
  revisionDate: number;
}

export interface MatchParticipantDto {
  puuid: string;
  championId: number;
  championName: string;
  teamId: number;
  teamPosition: string;
  win: boolean;
  kills: number;
  deaths: number;
  assists: number;
  totalMinionsKilled: number;
  neutralMinionsKilled: number;
  totalDamageDealtToChampions: number;
  visionScore: number;
  goldEarned: number;
  goldSpent: number;
  wardsPlaced: number;
  turretKills: number;
  pentaKills: number;
  gameEndedInEarlySurrender: boolean;
}

export interface MatchDto {
  metadata: {
    matchId: string;
    participants: string[]
  };
  info: {
    queueId: number;
    gameType: string;
    gameMode: string;
    gameStartTimestamp: number;
    gameDuration: number;
    gameVersion: string;
    participants: MatchParticipantDto[];
  }
}

export interface ActiveGameDto {
  gameId: number;
  gameQueueConfigId: number;
  gameStartTime: number;
  participants: {
    puuid: string;
    championId: number;
    teamId: number;
  }[];
}