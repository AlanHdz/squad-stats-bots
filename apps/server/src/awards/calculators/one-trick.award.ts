import { AwardCalculator } from "../award.types";

export const oneTrickAward: AwardCalculator = {
  key: 'one-trick',
  title: 'Main de un solo campeón',
  better: 'max',
  minToWin: 50,
  score: (games) => {
    const counts = new Map<string, number>();
    for (const g of games) {
      counts.set(g.championName, (counts.get(g.championName) ?? 0 ) + 1);
    }
    return (Math.max(...counts.values()) / games.length) * 100;
  },
  describe: (value) => `${Math.round(value)}% de sus partidas con el mismo campeón`
}