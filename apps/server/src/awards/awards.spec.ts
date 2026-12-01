import { AwardCalculator, AwardGame, PlayerWeek } from './award.types';
import { ALL_AWARDS } from './calculators';
import { adictoAward } from './calculators/adicto.award';
import { carryAward } from './calculators/carry.award';
import { feederAward } from './calculators/feeder.award';
import { mrWardAward } from './calculators/mr-ward.award';
import { oneTrickAward } from './calculators/one-trick.award';
import { rachaMalditaAward } from './calculators/racha-maldita.award';
import { turistaAward } from './calculators/turista.award';
import { pickWinners } from './pick-winners';

let seq = 0;

// Partida "promedio" con valores neutros; cada test sobrescribe solo lo que le importa.
function game(overrides: Partial<AwardGame> = {}): AwardGame {
  seq += 1;
  return {
    matchId: `LA1_${seq}`,
    gameStartAt: new Date(Date.UTC(2026, 11, 1, 0, seq)),
    durationSec: 30 * 60,
    win: true,
    kills: 5,
    deaths: 5,
    assists: 5,
    damageToChampions: 20_000,
    visionScore: 20,
    championName: 'Ahri',
    ...overrides,
  };
}

function player(playerId: string, games: AwardGame[]): PlayerWeek {
  return { playerId, games };
}

describe('pickWinners', () => {
  it('regresa vacío si no hay jugadores', () => {
    expect(pickWinners(feederAward, [])).toEqual([]);
  });

  it('declara empate cuando los valores redondeados son iguales', () => {
    const fakeAward: AwardCalculator = {
      key: 'fake',
      title: 'Fake',
      better: 'max',
      score: (games) => games[0].kills / 3,
      describe: String,
    };

    const winners = pickWinners(fakeAward, [
      player('a', [game({ kills: 10 })]), // 3.3333…
      player('b', [game({ kills: 10 })]),
      player('c', [game({ kills: 9 })]),
    ]);

    expect(winners.map((w) => w.playerId)).toEqual(['a', 'b']);
    expect(winners[0].value).toBe(3.33);
  });

  it("con better 'min' gana el valor más bajo", () => {
    const lowestDeaths: AwardCalculator = { ...feederAward, key: 'low', better: 'min' };

    const winners = pickWinners(lowestDeaths, [
      player('a', [game({ deaths: 2 })]),
      player('b', [game({ deaths: 8 })]),
    ]);

    expect(winners.map((w) => w.playerId)).toEqual(['a']);
  });

  it('no entrega el premio si el mejor valor no llega a minToWin', () => {
    const strict: AwardCalculator = { ...feederAward, key: 'strict', minToWin: 10 };

    expect(pickWinners(strict, [player('a', [game({ deaths: 9 })])])).toEqual([]);
  });
});

describe('El Feeder', () => {
  it('gana quien tiene más muertes promedio, no más muertes totales', () => {
    const winners = pickWinners(feederAward, [
      // 30 muertes en 6 partidas = 5.0 promedio
      player('muchas-partidas', Array.from({ length: 6 }, () => game({ deaths: 5 }))),
      // 21 muertes en 3 partidas = 7.0 promedio
      player('feeder', [game({ deaths: 6 }), game({ deaths: 7 }), game({ deaths: 8 })]),
    ]);

    expect(winners).toEqual([{ awardKey: 'feeder', playerId: 'feeder', value: 7, games: 3 }]);
  });

  it('describe el valor con un decimal', () => {
    expect(feederAward.describe(7)).toBe('7.0 muertes por partida');
  });
});

describe('Mr. Ward', () => {
  it('gana el mayor visionScore promedio', () => {
    const winners = pickWinners(mrWardAward, [
      player('a', [game({ visionScore: 30 }), game({ visionScore: 30 }), game({ visionScore: 30 })]),
      player('b', [game({ visionScore: 10 }), game({ visionScore: 20 }), game({ visionScore: 30 })]),
    ]);

    expect(winners.map((w) => [w.playerId, w.value])).toEqual([['a', 30]]);
  });
});

describe('El Turista', () => {
  it('usa daño total entre minutos totales, no el promedio por partida', () => {
    const winners = pickWinners(turistaAward, [
      // 2,000 en 10 min (200/min) + 48,000 en 50 min (960/min)
      // total: 50,000 / 60 min = 833.33  ·  promedio por partida sería 580
      player('a', [
        game({ durationSec: 10 * 60, damageToChampions: 2_000 }),
        game({ durationSec: 50 * 60, damageToChampions: 48_000 }),
      ]),
      // 700/min en ambas
      player('b', [
        game({ durationSec: 30 * 60, damageToChampions: 21_000 }),
        game({ durationSec: 30 * 60, damageToChampions: 21_000 }),
      ]),
    ]);

    expect(winners.map((w) => [w.playerId, w.value])).toEqual([['b', 700]]);
  });
});

describe('Racha maldita', () => {
  const L = () => game({ win: false });
  const W = () => game({ win: true });

  it('cuenta la racha de derrotas SEGUIDAS más larga', () => {
    const winners = pickWinners(rachaMalditaAward, [
      player('a', [L(), L(), W(), L(), L(), L()]), // racha de 3, aunque perdió 5
      player('b', [W(), L(), L(), W()]),
    ]);

    expect(winners.map((w) => [w.playerId, w.value])).toEqual([['a', 3]]);
  });

  it('no se entrega si nadie llegó a 3 derrotas seguidas', () => {
    expect(pickWinners(rachaMalditaAward, [player('a', [L(), L(), W(), L()])])).toEqual([]);
  });
});

describe('El Carry', () => {
  it('calcula el KDA de la semana completa, no el promedio por partida', () => {
    const winners = pickWinners(carryAward, [
      // (10+0+10+0) / 10 = 2  ·  promedio por partida sería (20 + 0) / 2 = 10
      player('a', [
        game({ kills: 10, deaths: 0, assists: 10 }),
        game({ kills: 0, deaths: 10, assists: 0 }),
      ]),
      // (15+15) / 6 = 5
      player('b', [
        game({ kills: 5, deaths: 2, assists: 5 }),
        game({ kills: 5, deaths: 2, assists: 5 }),
        game({ kills: 5, deaths: 2, assists: 5 }),
      ]),
    ]);

    expect(winners.map((w) => [w.playerId, w.value])).toEqual([['b', 5]]);
  });

  it('con cero muertes divide entre 1', () => {
    expect(carryAward.score([game({ kills: 4, deaths: 0, assists: 6 })])).toBe(10);
  });
});

describe('Main de un solo campeón', () => {
  it('gana el mayor porcentaje con su campeón más jugado', () => {
    const winners = pickWinners(oneTrickAward, [
      player('a', [
        game({ championName: 'Yasuo' }),
        game({ championName: 'Yasuo' }),
        game({ championName: 'Yasuo' }),
        game({ championName: 'Ahri' }),
      ]),
      player('b', [
        game({ championName: 'Ahri' }),
        game({ championName: 'Lux' }),
        game({ championName: 'Zed' }),
      ]),
    ]);

    expect(winners.map((w) => [w.playerId, w.value])).toEqual([['a', 75]]);
  });

  it('no se entrega si nadie repite campeón en al menos la mitad', () => {
    const winners = pickWinners(oneTrickAward, [
      player('a', [
        game({ championName: 'Ahri' }),
        game({ championName: 'Lux' }),
        game({ championName: 'Zed' }),
      ]),
    ]);

    expect(winners).toEqual([]);
  });
});

describe('El Adicto', () => {
  it('suma las horas jugadas', () => {
    const winners = pickWinners(adictoAward, [
      player('a', Array.from({ length: 3 }, () => game({ durationSec: 30 * 60 }))), // 1.5 h
      player('b', Array.from({ length: 4 }, () => game({ durationSec: 45 * 60 }))), // 3 h
    ]);

    expect(winners.map((w) => [w.playerId, w.value])).toEqual([['b', 3]]);
  });
});

describe('ALL_AWARDS', () => {
  it('tiene los 7 premios con keys únicas', () => {
    const keys = ALL_AWARDS.map((a) => a.key);
    expect(keys).toHaveLength(7);
    expect(new Set(keys).size).toBe(keys.length);
  });
});