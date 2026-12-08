import type { LcuGame } from './lcu-game.schema';
import { isRemake, lcuMatchId, shouldStore, toLcuParticipantRows } from './lcu-match';

const stats = {
  win: true, kills: 10, deaths: 2, assists: 7,
  totalMinionsKilled: 40, neutralMinionsKilled: 2, totalDamageDealtToChampions: 30000,
  visionScore: 5, goldEarned: 14000, goldSpent: 13000, wardsPlaced: 1, turretKills: 2,
  pentaKills: 0, gameEndedInEarlySurrender: false,
  playerAugment1: 101, playerAugment2: 0, playerAugment3: 205,
  playerAugment4: 0, playerAugment5: 0, playerAugment6: 0,
};

const game = (over: Partial<LcuGame> = {}): LcuGame => ({
  gameId: 123, platformId: 'LA1', gameCreation: 1765000000000, gameDuration: 1100,
  gameMode: 'KIWI', gameType: 'MATCHED_GAME', gameVersion: '16.24.1', queueId: 2400,
  participants: [
    { participantId: 1, teamId: 100, championId: 103, stats },
    { participantId: 2, teamId: 200, championId: 62, stats: { ...stats, win: false } },
  ],
  participantIdentities: [
    { participantId: 1, player: { puuid: 'yo', gameName: 'Yo', tagLine: 'LAN' } },
    { participantId: 2, player: { puuid: 'desconocido', gameName: 'Otro', tagLine: 'LAN' } },
  ],
  ...over,
});

describe('lcu-match', () => {
  it('arma el id igual que match-v5', () => {
    expect(lcuMatchId(game())).toBe('LA1_123');
  });

  it('guarda Mayhem y personalizadas, no práctica ni otras colas', () => {
    expect(shouldStore(game())).toBe(true);
    expect(shouldStore(game({ queueId: 3270, gameType: 'CUSTOM_GAME' }))).toBe(true);
    expect(shouldStore(game({ gameType: 'CUSTOM_GAME', gameMode: 'PRACTICETOOL' }))).toBe(false);
    expect(shouldStore(game({ queueId: 450 }))).toBe(false);
  });

  it('una personalizada corta no es remake', () => {
    expect(isRemake(game({ gameDuration: 200 }))).toBe(true);
    expect(isRemake(game({ gameDuration: 200, gameType: 'CUSTOM_GAME' }))).toBe(false);
  });

  it('solo crea filas de jugadores registrados y limpia aumentos vacíos', () => {
    const rows = toLcuParticipantRows(game(), new Map([['yo', 'player-1']]), new Map([[103, 'Ahri']]));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ playerId: 'player-1', championName: 'Ahri', cs: 42, augments: [101, 205] });
  });

  it('si Data Dragon no conoce al campeón usa un nombre de respaldo', () => {
    const rows = toLcuParticipantRows(game(), new Map([['yo', 'p']]), new Map());
    expect(rows[0].championName).toBe('Champion103');
  });
});