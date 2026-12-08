import { matchCategory } from './match-category';

describe('matchCategory', () => {
  it('una personalizada es CUSTOM aunque traiga cola de Mayhem', () => {
    expect(matchCategory({ queueId: 3270, gameType: 'CUSTOM_GAME', gameMode: 'KIWI' })).toBe('CUSTOM');
  });

  it('clasifica las colas de matchmaking', () => {
    expect(matchCategory({ queueId: 420 })).toBe('RANKED_SOLO');
    expect(matchCategory({ queueId: 440 })).toBe('RANKED_FLEX');
    expect(matchCategory({ queueId: 490 })).toBe('NORMAL');
    expect(matchCategory({ queueId: 2400, gameType: 'MATCHED_GAME' })).toBe('ARAM_MAYHEM');
  });

  it('Arena se reconoce por cola o por modo', () => {
    expect(matchCategory({ queueId: 1750 })).toBe('ARENA');
    expect(matchCategory({ queueId: 9999, gameMode: 'CHERRY' })).toBe('ARENA');
  });

  it('lo desconocido es OTHER', () => {
    expect(matchCategory({ queueId: 710 })).toBe('OTHER');
  });
});