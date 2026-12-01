import { AwardCalculator } from "../award.types";

export const carryAward: AwardCalculator = {
  key: 'carry',
  title: 'El Carry',
  better: 'max',
  score: (games) => {
    const kills = games.reduce((sum, g) => sum + g.kills, 0);
    const assists = games.reduce((sum, g) => sum + g.assists, 0);
    const deaths = games.reduce((sum, g) => sum + g.deaths, 0);
    return (kills + assists) / Math.max(1, deaths);
  },
  describe: (value) => `KDA de ${value.toFixed(2)}`
}