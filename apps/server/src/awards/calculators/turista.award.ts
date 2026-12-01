import { AwardCalculator } from "../award.types";


export const turistaAward: AwardCalculator = {
  key: 'turista',
  title: 'El Turista',
  better: 'min',
  score: (games) => {
    const damage = games.reduce((sum, g) => sum + g.damageToChampions, 0);
    const minutes = games.reduce((sum, g) => sum + g.durationSec, 0) / 60;
    return damage / minutes;
  },
  describe: (value) => `${Math.round(value)} de daño por minuto`
}