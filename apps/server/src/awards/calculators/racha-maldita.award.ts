import { AwardCalculator } from "../award.types";

export const rachaMalditaAward: AwardCalculator = {
  key: 'racha-maldita',
  title: 'Racha Maldita',
  better: 'max',
  minToWin: 3,
  score: (games) => {
    let longest = 0;
    let current = 0;
    for (const g of games) {
      current = g.win ? 0 : current + 1;
      longest = Math.max(longest, current);
    }
    return longest
  },
  describe: (value) => `${value} derrotas seguidas`
}